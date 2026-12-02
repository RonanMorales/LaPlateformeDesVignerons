import sql from '$lib/server/db.js';
import { error, fail, redirect } from '@sveltejs/kit';
import {
    StatutCommande,
    CodeTarif,
    ID_PRODUIT_SAUT_PALIER,
    PALIERS_QUANTITE
} from '$lib/constants.js';
import {
    getGroupesTarifDegressif,
    getPalierTarif
} from '$lib/server/tarifDegressif.js';

function extraireIdsLignesGratuites(items) {
    return items
        .filter((item) => item.is_promo_line && Number.isInteger(Number(item.id_ligne_commande)))
        .map((item) => Number(item.id_ligne_commande));
}

async function computeStagedOrder(numeroCommande, stagedItems, retainedFreeLineIds = null) {
    if (!stagedItems) return { items: [], orderTotal: 0, fraisLivraison: 0, tauxRemise: 0, montantRemiseClient: 0 };

    const [order] = await sql`
        SELECT id_client, code_promo_id, saut_palier_applique
        FROM commande
        WHERE numero_commande = ${numeroCommande}
    `;
    if (!order) return null;

    const [codePromo] = order.code_promo_id
        ? await sql`
            SELECT type_offre, pourcentage_reduction, numero_produit_offert,
                   quantite_offerte, seuil_bouteilles, nombre_paliers_sautes
            FROM code_promo
            WHERE id = ${order.code_promo_id}
        `
        : [null];

    const [client] = await sql`
        SELECT c.code_tarif, COALESCE(r.taux_remise, 0) as taux_remise 
        FROM client c 
        LEFT JOIN remise_client_taux r ON c.id_utilisateur = r.id_utilisateur 
        WHERE c.id_utilisateur = ${order.id_client}
    `;
    const codeTarif = client?.code_tarif || CodeTarif.PRO_FRANCO;
    const tauxRemise = Number(client?.taux_remise) || 0;

    const productIds = stagedItems.map(i => parseInt(i.numero_produit));
    const productsInfo = await sql`
        SELECT p.*, promo.type_promo, promo.valeur_reduction, promo.seuil_achat, promo.quantite_offerte 
        FROM produit p 
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion AND NOW() BETWEEN promo.date_debut AND promo.date_fin 
        WHERE p.numero_produit = ANY(${productIds})
    `;
    const prodMap = new Map(productsInfo.map(p => [p.numero_produit, p]));
    const lignesGratuitesEnregistrees = await sql`
        SELECT lc.id_ligne_commande, lc.numero_produit, lc.quantite, lc.taux_tva,
               lc.prix_unitaire_ht_brut, lc.montant_remise_unitaire,
               lc.prix_unitaire_ht_final, lc.total_ht,
               p.nom, p.image_url, p.vente_unite, p.vente_douzaine,
               p.eligible_tarif_degressif
        FROM ligne_commande lc
        JOIN produit p ON p.numero_produit = lc.numero_produit
        WHERE lc.numero_commande = ${numeroCommande}
          AND COALESCE(lc.prix_unitaire_ht_final, 0) = 0
        ORDER BY lc.id_ligne_commande ASC
    `;
    const lignesGratuites = retainedFreeLineIds === null
        ? lignesGratuitesEnregistrees
        : lignesGratuitesEnregistrees.filter((ligne) =>
            retainedFreeLineIds.includes(Number(ligne.id_ligne_commande))
        );
    const groupesTarifProduits = await getGroupesTarifDegressif([
        ...productIds,
        ...lignesGratuites.map((ligne) => ligne.numero_produit)
    ]);
    for (const produit of productsInfo) {
        const groupe = groupesTarifProduits.get(Number(produit.numero_produit));
        produit.eligible_tarif_degressif = groupe?.eligible === true;
        produit.categorie_palier_exclue = groupe?.categorieExclue ?? null;
    }
    for (const ligne of lignesGratuites) {
        const groupe = groupesTarifProduits.get(Number(ligne.numero_produit));
        ligne.eligible_tarif_degressif = groupe?.eligible === true;
        ligne.categorie_palier_exclue = groupe?.categorieExclue ?? null;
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
                
                // On cherche la quantité payée idéale autour de la demande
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

    let totalEligibleQty = 0;
    const quantitesParCategorie = new Map();
    for (const item of stagedItems) {
        const pInfo = prodMap.get(parseInt(item.numero_produit));
        if (!pInfo) continue;

        if (pInfo.categorie_palier_exclue !== null) {
            const categorie = Number(pInfo.categorie_palier_exclue);
            quantitesParCategorie.set(
                categorie,
                (quantitesParCategorie.get(categorie) || 0) + Number(item.quantite)
            );
        } else if (pInfo.eligible_tarif_degressif) {
            totalEligibleQty += item.quantite;
        }
    }
    for (const ligne of lignesGratuites) {
        if (Number(ligne.numero_produit) === ID_PRODUIT_SAUT_PALIER) continue;
        if (ligne.categorie_palier_exclue !== null) {
            const categorie = Number(ligne.categorie_palier_exclue);
            quantitesParCategorie.set(
                categorie,
                (quantitesParCategorie.get(categorie) || 0) + Number(ligne.quantite)
            );
        } else if (ligne.eligible_tarif_degressif) {
            totalEligibleQty += Number(ligne.quantite);
        }
    }

    const palierBase = getPalierTarif(totalEligibleQty);
    let tier = palierBase;
    let nombrePaliersSautes = 0;
    if (order.saut_palier_applique && totalEligibleQty > 0) {
        nombrePaliersSautes =
            codePromo?.type_offre === 'SAUT_PALIER_CONDITIONNEL' &&
            totalEligibleQty >= Number(codePromo.seuil_bouteilles)
                ? Number(codePromo.nombre_paliers_sautes) || 0
                : 1;
        tier = Math.min(tier + nombrePaliersSautes, PALIERS_QUANTITE.length);
    }
    const quantiteDecalage =
        order.saut_palier_applique && totalEligibleQty > 0 && tier > palierBase
            ? Math.max(0, PALIERS_QUANTITE[tier - 1] - totalEligibleQty)
            : 0;
    const conserverQuantiteSautEnregistree = retainedFreeLineIds === null;
    const indexLigneSautPalier = lignesGratuites.findIndex(
        (ligne) => Number(ligne.numero_produit) === ID_PRODUIT_SAUT_PALIER
    );
    if (indexLigneSautPalier >= 0) {
        if (quantiteDecalage > 0) {
            if (!conserverQuantiteSautEnregistree) {
                lignesGratuites[indexLigneSautPalier].quantite = quantiteDecalage;
            }
        } else if (!conserverQuantiteSautEnregistree) {
            lignesGratuites.splice(indexLigneSautPalier, 1);
        }
    }

    let totalHTLignesNet = 0;
    let totalHTAvantCodePromo = 0;
    let montantRemiseClientGlobal = 0;
    let totalBouteillesPourLivraison = 0;
    let computedItems = [];
    const tauxRemiseCodePromo = codePromo?.type_offre === 'POURCENTAGE_COMMANDE'
        ? Number(codePromo.pourcentage_reduction) || 0
        : 0;

    for (const item of stagedItems) {
        const pInfo = prodMap.get(parseInt(item.numero_produit));
        if (!pInfo) continue;

        totalBouteillesPourLivraison += item.quantite;

        const prefix = codeTarif === CodeTarif.REVENDEURS_FRANCO ? 'tarif_rev_' : 'tarif_pro_';
        const tierProduit = pInfo.categorie_palier_exclue !== null
            ? getPalierTarif(
                quantitesParCategorie.get(Number(pInfo.categorie_palier_exclue)) || 0
            )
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

        totalHTAvantCodePromo += prixFinalUnitaire * item.quantite;
        if (tauxRemiseCodePromo > 0) {
            prixFinalUnitaire *= 1 - tauxRemiseCodePromo / 100;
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
            prix_unitaire_ht_brut: prixDuPalier,
            montant_remise_unitaire: prixDuPalier - prixFinalUnitaire,
            prix_unitaire_ht_final: prixFinalUnitaire,
            total_ht: totalHTLigne,
            taux_tva: pInfo.taux_tva,
            is_promo_line: false
        });

    }

    for (const ligne of lignesGratuites) {
        if (Number(ligne.numero_produit) !== ID_PRODUIT_SAUT_PALIER) {
            totalBouteillesPourLivraison += Number(ligne.quantite);
        }
        computedItems.push({
            id_ligne: `free-order-line-${ligne.id_ligne_commande}`,
            id_ligne_commande: ligne.id_ligne_commande,
            numero_produit: ligne.numero_produit,
            quantite: ligne.quantite,
            nom: Number(ligne.numero_produit) === ID_PRODUIT_SAUT_PALIER
                ? `${ligne.nom} (Saut de palier)`
                : `${ligne.nom} (Offert)`,
            image_url: ligne.image_url,
            vente_unite: ligne.vente_unite,
            vente_douzaine: ligne.vente_douzaine,
            taux_tva: ligne.taux_tva,
            prix_unitaire_ht_brut: ligne.prix_unitaire_ht_brut,
            montant_remise_unitaire: ligne.montant_remise_unitaire,
            prix_unitaire_ht_final: ligne.prix_unitaire_ht_final,
            total_ht: ligne.total_ht,
            is_promo_line: true,
            is_tier_skip_line: Number(ligne.numero_produit) === ID_PRODUIT_SAUT_PALIER
        });
    }

    const montantRemiseCodePromo = Math.max(
        0,
        Math.round((totalHTAvantCodePromo - totalHTLignesNet + Number.EPSILON) * 100) / 100
    );
    const fraisPort = totalBouteillesPourLivraison === 0 ? 0 : (totalBouteillesPourLivraison < 36 ? 30 : 0);
    const montantTotalFinal = totalHTLignesNet + fraisPort;

    return {
        items: computedItems,
        orderTotal: montantTotalFinal,
        fraisLivraison: fraisPort,
        tauxRemise,
        montantRemiseClient: montantRemiseClientGlobal,
        montantRemiseCodePromo
    };
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') throw redirect(302, '/connexion');

    const { id } = params;

    const [order] = await sql`
        SELECT c.*, u.email as client_email 
        FROM commande c 
        JOIN utilisateur u ON c.id_client = u.id_utilisateur 
        WHERE c.numero_commande = ${id}
    `;
    if (!order) throw error(404, "Commande introuvable");

    const items = await sql`
        SELECT lc.*, p.nom, p.image_url, p.vente_unite, p.vente_douzaine 
        FROM ligne_commande lc 
        JOIN produit p ON lc.numero_produit = p.numero_produit 
        WHERE lc.numero_commande = ${id} AND lc.prix_unitaire_ht_final > 0 
        ORDER BY lc.id_ligne_commande ASC
    `;

    const produits = await sql`SELECT numero_produit, nom, vente_unite, vente_douzaine FROM produit ORDER BY nom ASC`;

    const computedInit = await computeStagedOrder(id, items);

    return {
        order,
        items: computedInit ? computedInit.items : items,
        produits,
        orderTotal: computedInit ? computedInit.orderTotal : order.montant_total,
        fraisLivraison: computedInit ? computedInit.fraisLivraison : order.frais_livraison,
        tauxRemise: computedInit ? computedInit.tauxRemise : 0,
        montantRemiseClient: computedInit ? computedInit.montantRemiseClient : 0,
        montantRemiseCodePromo: computedInit
            ? computedInit.montantRemiseCodePromo
            : Number(order.montant_remise_code_promo) || 0
    };
}

/** @type {import('./$types').Actions} */
export const actions = {
    updateStatut: async ({ request, params }) => {
        const formData = await request.formData();
        const nouveauStatut = formData.get('statut');
        const currentItemsRaw = formData.get('currentItems');
        const orderItems = JSON.parse(currentItemsRaw || '[]');
        let stagedItems = orderItems.filter(i => !i.is_promo_line);
        const retainedFreeLineIds = extraireIdsLignesGratuites(orderItems);

        if (!nouveauStatut || !Object.values(StatutCommande).includes(nouveauStatut)) {
            return fail(400, { error: 'Statut de commande invalide.' });
        }

        try {
            await sql`UPDATE commande SET statut = ${nouveauStatut} WHERE numero_commande = ${params.id}`;
            const computed = await computeStagedOrder(params.id, stagedItems, retainedFreeLineIds);
            return { success: true, statut: nouveauStatut, ...computed };
        } catch (err) {
            console.error(err);
            return fail(500, { error: 'Erreur technique lors du changement de statut.' });
        }
    },

    updateQuantite: async ({ request, params }) => {
        const formData = await request.formData();
        const produitId = parseInt(formData.get('produitId'));
        const newQty = parseInt(formData.get('quantite'));
        const currentItemsRaw = formData.get('currentItems');

        const orderItems = JSON.parse(currentItemsRaw || '[]');
        let stagedItems = orderItems.filter(i => !i.is_promo_line);
        const retainedFreeLineIds = extraireIdsLignesGratuites(orderItems);

        if (newQty <= 0) {
            stagedItems = stagedItems.filter(i => parseInt(i.numero_produit) !== produitId);
        } else {
            const item = stagedItems.find(i => parseInt(i.numero_produit) === produitId);
            if (item) item.quantite = newQty;
        }

        const computed = await computeStagedOrder(params.id, stagedItems, retainedFreeLineIds);
        return { success: true, ...computed };
    },

    removeFreeItem: async ({ request, params, locals }) => {
        if (!locals.user || locals.user.role !== 'ADMIN') return fail(403);

        const formData = await request.formData();
        const currentItemsRaw = formData.get('currentItems');
        const lineId = Number(formData.get('id_ligne_commande'));
        const orderItems = JSON.parse(currentItemsRaw || '[]');
        const stagedItems = orderItems.filter(i => !i.is_promo_line);
        const retainedFreeLineIds = extraireIdsLignesGratuites(orderItems);

        if (!Number.isInteger(lineId) || !retainedFreeLineIds.includes(lineId)) {
            return fail(400, { error: 'Ligne gratuite invalide.' });
        }

        const computed = await computeStagedOrder(
            params.id,
            stagedItems,
            retainedFreeLineIds.filter(id => id !== lineId)
        );
        return { success: true, ...computed };
    },

    addItem: async ({ request, params }) => {
        const formData = await request.formData();
        const produitId = parseInt(formData.get('produitId'));
        const quantite = parseInt(formData.get('quantite'));
        const currentItemsRaw = formData.get('currentItems');

        const orderItems = JSON.parse(currentItemsRaw || '[]');
        let stagedItems = orderItems.filter(i => !i.is_promo_line);
        const retainedFreeLineIds = extraireIdsLignesGratuites(orderItems);

        if (!produitId || isNaN(quantite) || quantite <= 0) return fail(400, { error: "Quantité invalide" });

        const existing = stagedItems.find(i => parseInt(i.numero_produit) === produitId);
        if (existing) {
            existing.quantite += quantite;
        } else {
            stagedItems.push({ numero_produit: produitId, quantite });
        }

        const computed = await computeStagedOrder(params.id, stagedItems, retainedFreeLineIds);
        return { success: true, ...computed };
    },

    finaliserModification: async ({ request, params }) => {
        const formData = await request.formData();
        const currentItemsRaw = formData.get('currentItems');
        const statut = formData.get('statut');

        const orderItems = JSON.parse(currentItemsRaw || '[]');
        const stagedItems = orderItems.filter(i => !i.is_promo_line);
        const retainedFreeLineIds = extraireIdsLignesGratuites(orderItems);
        const computed = await computeStagedOrder(params.id, stagedItems, retainedFreeLineIds);

        if (!computed) return fail(500, { error: "Erreur de calcul applicatif." });

        try {
            await sql.begin(async (sql) => {
                await sql`DELETE FROM ligne_commande WHERE numero_commande = ${params.id}`;

                if (computed.items.length > 0) {
                    const linesToInsert = computed.items.map(item => ({
                        numero_commande: params.id,
                        numero_produit: item.numero_produit,
                        quantite: item.quantite,
                        taux_tva: item.taux_tva,
                        prix_unitaire_ht_brut: item.prix_unitaire_ht_brut,
                        montant_remise_unitaire: item.montant_remise_unitaire,
                        prix_unitaire_ht_final: item.prix_unitaire_ht_final,
                        total_ht: item.total_ht
                    }));
                    await sql`INSERT INTO ligne_commande ${sql(linesToInsert)}`;
                }

                const transporteur = computed.fraisLivraison > 0 ? "transporteur" : "";

                await sql`
                    UPDATE commande 
                    SET montant_total = ${computed.orderTotal}, frais_livraison = ${computed.fraisLivraison},
                        montant_remise_code_promo = ${computed.montantRemiseCodePromo},
                        transporteur = ${transporteur}, statut = ${statut}, transmis_ftp = false
                    WHERE numero_commande = ${params.id}
                `;
            });
            throw redirect(303, '/admin/commandes?status=success');
        } catch (err) {
            if (err.status === 303) throw err;
            console.error(err);
            return fail(500, { error: "Erreur technique lors de la sauvegarde définitive." });
        }
    }
};