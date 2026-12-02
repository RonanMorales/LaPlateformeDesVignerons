import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';
import { StatutCommande, CodeTarif } from '$lib/constants.js';
import {
    getGroupesTarifDegressif,
    getPalierTarif
} from '$lib/server/tarifDegressif.js';

async function computeStagedOrder(idClient, stagedItems) {
    if (!idClient) return { items: [], orderTotal: 0, fraisLivraison: 0, tauxRemise: 0, montantRemiseClient: 0 };

    const [client] = await sql`
        SELECT c.code_tarif, COALESCE(r.taux_remise, 0) as taux_remise 
        FROM client c 
        LEFT JOIN remise_client_taux r ON c.id_utilisateur = r.id_utilisateur 
        WHERE c.id_utilisateur = ${idClient}
    `;
    const codeTarif = client?.code_tarif || CodeTarif.PRO_FRANCO;
    const tauxRemise = Number(client?.taux_remise) || 0;

    if (!stagedItems || stagedItems.length === 0) {
        return { items: [], orderTotal: 0, fraisLivraison: 0, tauxRemise, montantRemiseClient: 0 };
    }

    const productIds = stagedItems.map(i => parseInt(i.numero_produit));
    const productsInfo = await sql`
        SELECT p.*, promo.type_promo, promo.valeur_reduction, promo.seuil_achat, promo.quantite_offerte,
               CAST(COALESCE(CASE 
                   WHEN c3.id_categorie IS NOT NULL THEN c3.ordre 
                   WHEN c2.id_categorie IS NOT NULL THEN c2.ordre 
                   ELSE c1.ordre 
               END, 99) AS integer) AS root_ordre,
               CAST(COALESCE(CASE 
                   WHEN c3.id_categorie IS NOT NULL THEN c2.ordre 
                   WHEN c2.id_categorie IS NOT NULL THEN c1.ordre 
                   ELSE 99 
               END, 99) AS integer) AS parent_ordre
        FROM produit p
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion AND NOW() BETWEEN promo.date_debut AND promo.date_fin
        LEFT JOIN (
            SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie
            FROM produit_categorie
        ) pc ON p.numero_produit = pc.numero_produit
        LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
        LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
        LEFT JOIN categorie c3 ON c2.parent_id = c3.id_categorie
        WHERE p.numero_produit = ANY(${productIds})
    `;
    const prodMap = new Map(productsInfo.map(p => [p.numero_produit, p]));
    const groupesTarifProduits = await getGroupesTarifDegressif(productIds);
    for (const produit of productsInfo) {
        const groupe = groupesTarifProduits.get(Number(produit.numero_produit));
        produit.eligible_tarif_degressif = groupe?.eligible === true;
        produit.categorie_palier_exclue = groupe?.categorieExclue ?? null;
    }

    for (const item of stagedItems) {
        const pInfo = prodMap.get(parseInt(item.numero_produit));
        if (!pInfo) continue;
        
        const stepSize = pInfo.vente_unite ? 1 : (pInfo.vente_douzaine ? 12 : 6);
        
        if (!pInfo.vente_unite) {
            const seuil = Number(pInfo.seuil_achat) || 0;
            const hasLotOffert = pInfo.type_promo === 'LOT_OFFERT' && seuil > 0;
            
            if (hasLotOffert) {
                let requestedPaid = item.quantite;
                let bestP = stepSize;
                let minDiff = Infinity;
                
                for (let p = 1; p <= requestedPaid + stepSize * 2; p++) {
                    let free = Math.floor(p / seuil) * (Number(pInfo.quantite_offerte) || 0);
                    let totalPhys = p + free;
                    
                    if (totalPhys % stepSize === 0) {
                        let diff = Math.abs(p - requestedPaid);
                        if (diff < minDiff) {
                            minDiff = diff;
                            bestP = p;
                        }
                    }
                }
                item.quantite = bestP; 
            } else {
                item.quantite = Math.max(stepSize, Math.round(item.quantite / stepSize) * stepSize);
            }
        }
    }

    stagedItems.sort((a, b) => {
        const pA = prodMap.get(parseInt(a.numero_produit));
        const pB = prodMap.get(parseInt(b.numero_produit));
        if (!pA && !pB) return 0;
        if (!pA) return 1;
        if (!pB) return -1;
        if (pA.root_ordre !== pB.root_ordre) return pA.root_ordre - pB.root_ordre;
        if (pA.parent_ordre !== pB.parent_ordre) return pA.parent_ordre - pB.parent_ordre;
        return (pA.nom || '').localeCompare(pB.nom || '');
    });

    let totalEligibleQty = 0;
    const quantitesParCategorie = new Map();
    for (const item of stagedItems) {
        const pInfo = prodMap.get(parseInt(item.numero_produit));
        if (!pInfo) continue;

        let extra = 0;
        const seuil = Number(pInfo.seuil_achat) || 0;
        if (pInfo.type_promo === 'LOT_OFFERT' && seuil > 0 && item.quantite >= seuil) {
            const multiplicateur = Math.floor(item.quantite / seuil);
            extra = (Number(pInfo.quantite_offerte) || 0) * multiplicateur;
        }

        if (pInfo.categorie_palier_exclue !== null) {
            const categorie = Number(pInfo.categorie_palier_exclue);
            quantitesParCategorie.set(
                categorie,
                (quantitesParCategorie.get(categorie) || 0) + Number(item.quantite) + extra
            );
        } else if (pInfo.eligible_tarif_degressif) {
            totalEligibleQty += item.quantite + extra;
        }
    }

    const tier = getPalierTarif(totalEligibleQty);

    let totalHTLignesNet = 0;
    let montantRemiseClientGlobal = 0;
    let totalBouteillesPourLivraison = 0;
    let computedItems = [];

    for (const item of stagedItems) {
        const pInfo = prodMap.get(parseInt(item.numero_produit));
        if (!pInfo) continue;

        totalBouteillesPourLivraison += item.quantite;

        const prefix = codeTarif === CodeTarif.REVENDEURS_FRANCO ? 'tarif_rev_' : 'tarif_pro_';
        const tierProduit = pInfo.categorie_palier_exclue !== null
            ? getPalierTarif(quantitesParCategorie.get(Number(pInfo.categorie_palier_exclue)) || 0)
            : tier;
        const prixDuPalier = Number(pInfo[prefix + tierProduit]) || 0;

        let prixFinalUnitaire = prixDuPalier;
        if (pInfo.type_promo) {
            if (pInfo.type_promo === 'POURCENTAGE') {
                const reduction = Number(pInfo.valeur_reduction) || 0;
                prixFinalUnitaire = prixDuPalier * (1 - reduction / 100);
            } else if (pInfo.type_promo === 'MONTANT_FIXE') {
                const reduction = Number(pInfo.valeur_reduction) || 0;
                prixFinalUnitaire = Math.max(0, prixDuPalier - reduction);
            }
        }

        let remiseClientUnitaire = 0;
        if (pInfo.eligible_remise_speciale && tauxRemise > 0) {
            remiseClientUnitaire = prixFinalUnitaire * (tauxRemise / 100);
            prixFinalUnitaire -= remiseClientUnitaire;
        }

        let totalHTLigne = prixFinalUnitaire * item.quantite;
        totalHTLignesNet += totalHTLigne;
        montantRemiseClientGlobal += (remiseClientUnitaire * item.quantite);

        computedItems.push({
            numero_produit: item.numero_produit,
            quantite: item.quantite,
            nom: pInfo.nom,
            image_url: pInfo.image_url,
            vente_unite: pInfo.vente_unite,
            vente_douzaine: pInfo.vente_douzaine,
            prix_unitaire_ht_final: prixFinalUnitaire,
            total_ht: totalHTLigne,
            taux_tva: pInfo.taux_tva,
            prix_unitaire_ht_brut: prixDuPalier,
            montant_remise_unitaire: prixDuPalier - prixFinalUnitaire,
            is_promo_line: false
        });

        const seuil = Number(pInfo.seuil_achat) || 0;
        if (pInfo.type_promo === 'LOT_OFFERT' && seuil > 0 && item.quantite >= seuil) {
            const multiplicateur = Math.floor(item.quantite / seuil);
            const qOfferte = (Number(pInfo.quantite_offerte) || 0) * multiplicateur;

            if (qOfferte > 0) {
                totalBouteillesPourLivraison += qOfferte;
                computedItems.push({
                    numero_produit: item.numero_produit,
                    quantite: qOfferte,
                    nom: `${pInfo.nom} (Offert - Promotion)`,
                    image_url: pInfo.image_url,
                    vente_unite: true,
                    vente_douzaine: pInfo.vente_douzaine,
                    prix_unitaire_ht_final: 0,
                    total_ht: 0,
                    taux_tva: pInfo.taux_tva,
                    prix_unitaire_ht_brut: 0,
                    montant_remise_unitaire: 0,
                    is_promo_line: true
                });
            }
        }
    }

    const fraisPort = totalBouteillesPourLivraison === 0 ? 0 : (totalBouteillesPourLivraison < 36 ? 30 : 0);
    const montantTotalFinal = totalHTLignesNet + fraisPort;

    return {
        items: computedItems,
        orderTotal: montantTotalFinal,
        fraisLivraison: fraisPort,
        tauxRemise,
        montantRemiseClient: montantRemiseClientGlobal
    };
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') throw redirect(302, '/connexion');

    const clients = await sql`SELECT u.id_utilisateur, u.email FROM utilisateur u JOIN client c ON u.id_utilisateur = c.id_utilisateur ORDER BY u.email ASC`;
    const produits = await sql`SELECT numero_produit, nom, vente_unite, vente_douzaine FROM produit ORDER BY nom ASC`;

    return { clients, produits };
}

/** @type {import('./$types').Actions} */
export const actions = {
    updateSandbox: async ({ request }) => {
        const formData = await request.formData();
        const idClient = formData.get('idClient') ? Number(formData.get('idClient')) : null;
        const actionType = formData.get('actionType');
        const currentItemsRaw = formData.get('currentItems');
        let stagedItems = JSON.parse(currentItemsRaw || '[]').filter(i => !i.is_promo_line);

        if (actionType === 'ADD') {
            const produitId = parseInt(formData.get('produitId'));
            const quantite = parseInt(formData.get('quantite'));
            if (produitId && quantite > 0) {
                const existing = stagedItems.find(i => parseInt(i.numero_produit) === produitId);
                if (existing) existing.quantite += quantite;
                else stagedItems.push({ numero_produit: produitId, quantite });
            }
        } else if (actionType === 'QTY_CHANGE') {
            const produitId = parseInt(formData.get('produitId'));
            const newQty = parseInt(formData.get('quantite'));
            if (newQty <= 0) {
                stagedItems = stagedItems.filter(i => parseInt(i.numero_produit) !== produitId);
            } else {
                const item = stagedItems.find(i => parseInt(i.numero_produit) === produitId);
                if (item) item.quantite = newQty;
            }
        }

        const computed = await computeStagedOrder(idClient, stagedItems);
        return { success: true, ...computed, idClientSelected: idClient };
    },

    finaliserCreation: async ({ request }) => {
        const formData = await request.formData();
        const idClient = formData.get('idClient') ? Number(formData.get('idClient')) : null;
        const currentItemsRaw = formData.get('currentItems');
        const stagedItems = JSON.parse(currentItemsRaw || '[]').filter(i => !i.is_promo_line);

        if (!idClient) return fail(400, { error: "Veuillez sélectionner un client rattaché." });
        if (stagedItems.length === 0) return fail(400, { error: "Impossible de créer une commande vide." });

        const computed = await computeStagedOrder(idClient, stagedItems);

        try {
            await sql.begin(async (sql) => {
                const [commande] = await sql`
                    INSERT INTO commande (id_client, date_heure_commande, statut, montant_total, frais_livraison, transporteur, commentaire, transmis_ftp) 
                    VALUES (${idClient}, NOW(), ${StatutCommande.PREPARATION}, ${computed.orderTotal}, ${computed.fraisLivraison}, ${computed.fraisLivraison > 0 ? 'transporteur' : ''}, 'Commande créée par l''administration', false) 
                    RETURNING numero_commande
                `;

                const linesToInsert = computed.items.map(item => ({
                    numero_commande: commande.numero_commande,
                    numero_produit: item.numero_produit,
                    quantite: item.quantite,
                    taux_tva: item.taux_tva,
                    prix_unitaire_ht_brut: item.prix_unitaire_ht_brut,
                    montant_remise_unitaire: item.montant_remise_unitaire,
                    prix_unitaire_ht_final: item.prix_unitaire_ht_final,
                    total_ht: item.total_ht
                }));

                await sql`INSERT INTO ligne_commande ${sql(linesToInsert)}`;
            });

            throw redirect(303, '/admin/commandes?status=created');
        } catch (err) {
            if (err.status === 303) throw err;
            console.error(err);
            return fail(500, { error: "Erreur technique lors de l'écriture en base." });
        }
    }
};