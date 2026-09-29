import sql from '$lib/server/db';
import { redirect, fail } from '@sveltejs/kit';
import { sendEmail } from '$lib/server/mailer';
import { env } from '$env/dynamic/private';
import { calculerFraisLivraison } from '$lib/utils/frais.js';
import { CodeTarif } from '$lib/constants';

async function recalculerPrixPanier(userId, cartItems, tauxRemise) {
    const totalEligibleQty = cartItems.reduce((acc, item) => {
        let extra = 0;
        const seuil = Number(item.seuil_achat) || 0;
        if (item.type_promo === 'LOT_OFFERT' && seuil > 0 && item.quantite >= seuil) {
            const multiplicateur = Math.floor(item.quantite / seuil);
            extra = (Number(item.quantite_offerte) || 0) * multiplicateur;
        }
        return item.eligible_tarif_degressif ? acc + item.quantite + extra : acc;
    }, 0);

    let tier = 1;
    if (totalEligibleQty >= 360) tier = 4;
    else if (totalEligibleQty >= 150) tier = 3;
    else if (totalEligibleQty >= 90) tier = 2;
    else if (totalEligibleQty >= 36) tier = 1;

    for (const item of cartItems) {
        const prefix = item.code_tarif === CodeTarif.REVENDEURS_FRANCO ? 'tarif_rev_' : 'tarif_pro_';
        const prixDuPalier = Number(item[prefix + tier]);
        let prixFinalUnitaire = prixDuPalier;

        if (item.type_promo) {
            if (item.type_promo === 'POURCENTAGE') {
                const reduction = Number(item.valeur_reduction) || 0;
                prixFinalUnitaire = prixDuPalier * (1 - reduction / 100);
            } else if (item.type_promo === 'MONTANT_FIXE') {
                const reduction = Number(item.valeur_reduction) || 0;
                prixFinalUnitaire = Math.max(0, prixDuPalier - reduction);
            }
        }

        if (item.eligible_remise_speciale && tauxRemise > 0) {
            prixFinalUnitaire -= (prixFinalUnitaire * (tauxRemise / 100));
        }

        let totalHT = prixFinalUnitaire * item.quantite;

        await sql`
            UPDATE ligne_panier SET
                prix_unitaire_ht_brut = ${prixDuPalier},
                montant_remise_unitaire = ${prixDuPalier - prixFinalUnitaire},
                prix_unitaire_ht_final = ${prixFinalUnitaire},
                total_ht = ${totalHT}
            WHERE id_ligne = ${item.id_ligne}
        `;
    }
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user) throw redirect(302, '/connexion');
    const userId = locals.user.id;

    const items = await sql`
        SELECT 
            lp.id_ligne, lp.quantite, p.numero_produit, p.eligible_tarif_degressif,
            p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4,
            p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4,
            p.eligible_remise_speciale, c.code_tarif,
            promo.type_promo, promo.valeur_reduction, promo.seuil_achat, promo.quantite_offerte
        FROM ligne_panier lp
        JOIN panier pan ON lp.id_panier = pan.id_panier
        JOIN produit p ON lp.numero_produit = p.numero_produit
        JOIN client c ON pan.id_client = c.id_utilisateur
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion 
              AND NOW() BETWEEN promo.date_debut AND promo.date_fin
        WHERE pan.id_client = ${userId}
    `;

    const remiseResult = await sql`SELECT taux_remise FROM remise_client_taux WHERE id_utilisateur = ${userId}`;
    const tauxRemise = remiseResult[0]?.taux_remise || 0;

    if (items.length > 0) {
        await recalculerPrixPanier(userId, items, tauxRemise);
    }

    const updatedItems = await sql`
        SELECT 
            lp.*, p.nom, p.image_url, p.vente_unite, p.vente_douzaine,
            p.eligible_remise_speciale, p.eligible_tarif_degressif,
            p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4,
            p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4,
            c.code_tarif,
            promo.type_promo, promo.seuil_achat, promo.quantite_offerte, promo.valeur_reduction
        FROM ligne_panier lp
        JOIN produit p ON lp.numero_produit = p.numero_produit
        JOIN panier pan ON lp.id_panier = pan.id_panier
        JOIN client c ON pan.id_client = c.id_utilisateur
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion 
              AND NOW() BETWEEN promo.date_debut AND promo.date_fin
        LEFT JOIN (
            SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie
            FROM produit_categorie
        ) pc ON p.numero_produit = pc.numero_produit
        LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
        LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
        LEFT JOIN categorie c3 ON c2.parent_id = c3.id_categorie
        WHERE pan.id_client = ${userId}
        ORDER BY 
             CAST(COALESCE(CASE 
                 WHEN c3.id_categorie IS NOT NULL THEN c3.ordre 
                 WHEN c2.id_categorie IS NOT NULL THEN c2.ordre 
                 ELSE c1.ordre 
             END, 99) AS integer) ASC,
             CAST(COALESCE(CASE 
                 WHEN c3.id_categorie IS NOT NULL THEN c2.ordre 
                 WHEN c2.id_categorie IS NOT NULL THEN c1.ordre 
                 ELSE 99 
             END, 99) AS integer) ASC,
             p.nom ASC, 
             lp.id_ligne ASC
    `;

    let itemsAffiches = [];
    for (const item of updatedItems) {
        itemsAffiches.push({
            ...item,
            prix_unitaire: Number(item.prix_unitaire_ht_final),
            total_ht: Number(item.total_ht)
        });

        const seuil = Number(item.seuil_achat) || 0;
        if (item.type_promo === 'LOT_OFFERT' && seuil > 0 && item.quantite >= seuil) {
            const multiplicateur = Math.floor(item.quantite / seuil);
            const qOfferte = (Number(item.quantite_offerte) || 0) * multiplicateur;

            if (qOfferte > 0) {
                itemsAffiches.push({
                    id_ligne: `virtual-promo-${item.id_ligne}`,
                    quantite: qOfferte,
                    numero_produit: item.numero_produit,
                    nom: `${item.nom} (Offert - Promotion)`,
                    image_url: item.image_url,
                    vente_unite: true,
                    vente_douzaine: item.vente_douzaine,
                    prix_unitaire: 0,
                    total_ht: 0,
                    prix_unitaire_ht_brut: 0,
                    montant_remise_unitaire: 0,
                    prix_unitaire_ht_final: 0,
                    is_promo_line: true,
                    eligible_tarif_degressif: item.eligible_tarif_degressif
                });
            }
        }
    }

    return { items: itemsAffiches };
}

/** @type {import('./$types').Actions} */
export const actions = {
    updateQuantite: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401);
        const formData = await request.formData();
        const idLigne = formData.get('idLigne');
        let targetQty = parseInt(formData.get('quantite'));

        if (targetQty <= 0) {
            await sql`DELETE FROM ligne_panier WHERE id_ligne = ${idLigne}`;
        } else {
            // Lecture des règles du produit avant modification de la quantité
            const [pInfo] = await sql`
                SELECT p.vente_unite, p.vente_douzaine, promo.type_promo, promo.seuil_achat, promo.quantite_offerte
                FROM ligne_panier lp
                JOIN produit p ON lp.numero_produit = p.numero_produit
                LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion AND NOW() BETWEEN promo.date_debut AND promo.date_fin
                WHERE lp.id_ligne = ${idLigne}
            `;

            if (pInfo && !pInfo.vente_unite) {
                const stepSize = pInfo.vente_douzaine ? 12 : 6;
                const seuil = Number(pInfo.seuil_achat) || 0;
                const hasLotOffert = pInfo.type_promo === 'LOT_OFFERT' && seuil > 0;

                if (hasLotOffert) {
                    let bestP = stepSize;
                    let minDiff = Infinity;

                    // Ajustement automatique pour ne pas casser de cartons avec la promotion
                    for (let p = 1; p <= targetQty + stepSize * 2; p++) {
                        let free = Math.floor(p / seuil) * (Number(pInfo.quantite_offerte) || 0);
                        let totalPhys = p + free;

                        if (totalPhys % stepSize === 0) {
                            let diff = Math.abs(p - targetQty);
                            if (diff < minDiff) {
                                minDiff = diff;
                                bestP = p;
                            }
                        }
                    }
                    targetQty = bestP;
                } else {
                    targetQty = Math.max(stepSize, Math.round(targetQty / stepSize) * stepSize);
                }
            }

            await sql`UPDATE ligne_panier SET quantite = ${targetQty} WHERE id_ligne = ${idLigne}`;
        }

        const stats = await sql`
            SELECT SUM(lp.quantite) as total FROM ligne_panier lp
            JOIN panier p ON lp.id_panier = p.id_panier
            WHERE p.id_client = ${user.id}
        `;
        const totalItems = parseInt(stats[0]?.total) || 0;

        if (totalItems === 0) {
            await sql`DELETE FROM panier WHERE id_client = ${user.id}`;
        }

        return { totalItems };
    },

    removeItem: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401);
        const formData = await request.formData();
        await sql`DELETE FROM ligne_panier WHERE id_ligne = ${formData.get('idLigne')}`;

        const stats = await sql`
            SELECT SUM(lp.quantite) as total FROM ligne_panier lp
            JOIN panier p ON lp.id_panier = p.id_panier
            WHERE p.id_client = ${user.id}
        `;
        const totalItems = parseInt(stats[0]?.total) || 0;

        if (totalItems === 0) {
            await sql`DELETE FROM panier WHERE id_client = ${user.id}`;
        }

        return { totalItems };
    },

    validerCommande: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401);
        const formData = await request.formData();
        const commentaire = formData.get('commentaire') || '';

        try {
            const cartItems = await sql`
                SELECT lp.*, p.eligible_remise_speciale, p.taux_tva, p.nom,
                       promo.type_promo, promo.seuil_achat, promo.quantite_offerte
                FROM ligne_panier lp
                JOIN panier pan ON lp.id_panier = pan.id_panier
                JOIN produit p ON lp.numero_produit = p.numero_produit
                LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion AND NOW() BETWEEN promo.date_debut AND promo.date_fin
                LEFT JOIN (
                    SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie
                    FROM produit_categorie
                ) pc ON p.numero_produit = pc.numero_produit
                LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
                LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
                LEFT JOIN categorie c3 ON c2.parent_id = c3.id_categorie
                WHERE pan.id_client = ${user.id}
                ORDER BY 
                     CAST(COALESCE(CASE 
                         WHEN c3.id_categorie IS NOT NULL THEN c3.ordre 
                         WHEN c2.id_categorie IS NOT NULL THEN c2.ordre 
                         ELSE c1.ordre 
                     END, 99) AS integer) ASC,
                     CAST(COALESCE(CASE 
                         WHEN c3.id_categorie IS NOT NULL THEN c2.ordre 
                         WHEN c2.id_categorie IS NOT NULL THEN c1.ordre 
                         ELSE 99 
                     END, 99) AS integer) ASC,
                     p.nom ASC, 
                     lp.id_ligne ASC
            `;

            if (cartItems.length === 0) return fail(400, { message: 'Panier vide' });

            const remiseResult = await sql`SELECT taux_remise FROM remise_client_taux WHERE id_utilisateur = ${user.id}`;
            const tauxRemise = remiseResult[0]?.taux_remise || 0;

            const totalHTLignes = cartItems.reduce((acc, item) => acc + Number(item.total_ht), 0);

            let montantRemiseCompteTotal = 0;
            for (const item of cartItems) {
                if (item.eligible_remise_speciale && tauxRemise > 0) {
                    const brutLigneHT = Number(item.total_ht) / (1 - tauxRemise / 100);
                    montantRemiseCompteTotal += (brutLigneHT * (tauxRemise / 100));
                }
            }

            const result = await sql.begin(async (sql) => {
                const lignesPourCommande = [];
                let totalBouteillesPourLivraison = 0;

                for (const item of cartItems) {
                    totalBouteillesPourLivraison += item.quantite;
                    lignesPourCommande.push({
                        numero_produit: item.numero_produit,
                        quantite: item.quantite,
                        taux_tva: item.taux_tva,
                        prix_unitaire_ht_brut: item.prix_unitaire_ht_brut,
                        montant_remise_unitaire: item.montant_remise_unitaire,
                        prix_unitaire_ht_final: item.prix_unitaire_ht_final,
                        total_ht: item.total_ht
                    });

                    const seuil = Number(item.seuil_achat) || 0;
                    if (item.type_promo === 'LOT_OFFERT' && seuil > 0 && item.quantite >= seuil) {
                        const multiplicateur = Math.floor(item.quantite / seuil);
                        const qOfferte = (Number(item.quantite_offerte) || 0) * multiplicateur;

                        if (qOfferte > 0) {
                            totalBouteillesPourLivraison += qOfferte;
                            lignesPourCommande.push({
                                numero_produit: item.numero_produit,
                                quantite: qOfferte,
                                taux_tva: item.taux_tva,
                                prix_unitaire_ht_brut: 0,
                                montant_remise_unitaire: 0,
                                prix_unitaire_ht_final: 0,
                                total_ht: 0
                            });
                        }
                    }
                }

                const fraisPort = calculerFraisLivraison(totalBouteillesPourLivraison);
                const montantTotal = totalHTLignes + fraisPort;
                const transporteur = fraisPort > 0 ? "transporteur" : "";

                const [commande] = await sql`
                    INSERT INTO commande (id_client, statut, montant_total, commentaire, frais_livraison, transporteur)
                    VALUES (${user.id}, 'PREPARATION', ${montantTotal}, ${commentaire}, ${fraisPort}, ${transporteur})
                    RETURNING numero_commande
                `;

                const lignesFinales = lignesPourCommande.map(l => ({ ...l, numero_commande: commande.numero_commande }));
                await sql`INSERT INTO ligne_commande ${sql(lignesFinales)}`;

                await sql`DELETE FROM ligne_panier WHERE id_panier = (SELECT id_panier FROM panier WHERE id_client = ${user.id})`;
                await sql`DELETE FROM panier WHERE id_client = ${user.id}`;

                return { success: true, numeroCommande: commande.numero_commande, montantTotal, montantRemiseCompte: montantRemiseCompteTotal };
            });

            const html = `
                <h1>Nouvelle Commande n° ${result.numeroCommande}</h1>
                <p><strong>Client :</strong> ${user.email}</p>
                <p><strong>Montant Total :</strong> ${Number(result.montantTotal).toFixed(2)} € HT</p>
                <p><strong>Remise de compte incluse :</strong> ${Number(result.montantRemiseCompte).toFixed(2)} €</p>
                <p><strong>Commentaire :</strong> ${commentaire || 'Aucun'}</p>
            `;

            try {
                await sendEmail({ to: env.SMTP_USER, subject: `Nouvelle commande : ${user.email} - n° ${result.numeroCommande}`, html });
            } catch (mailError) {
                console.error("Erreur envoi mail :", mailError);
            }

            return { success: true, numeroCommande: result.numeroCommande };
        } catch (error) {
            console.error('Erreur validation:', error);
            return fail(500, { message: 'Erreur lors de la validation' });
        }
    }
};