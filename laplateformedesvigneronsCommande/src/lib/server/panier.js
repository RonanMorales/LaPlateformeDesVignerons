import sql from '$lib/server/db';
import { fail } from '@sveltejs/kit';
import { ID_PRODUIT_SAUT_PALIER, PALIERS_QUANTITE } from '$lib/constants.js';

export function getIndexPalier(totalBouteillesEligibles) {
    if (totalBouteillesEligibles >= 360) return 3;
    if (totalBouteillesEligibles >= 150) return 2;
    if (totalBouteillesEligibles >= 90) return 1;
    return 0;
}

export function calculerSautPalier(totalBouteillesEligibles, { sautPalierAuto = false, codePromoValide = false }) {
    const indexBase = getIndexPalier(totalBouteillesEligibles);
    const sautDemande = Boolean(sautPalierAuto) || Boolean(codePromoValide);

    const indexEffectif = sautDemande ? Math.min(indexBase + 1, PALIERS_QUANTITE.length - 1) : indexBase;
    const aSauteUnPalier = indexEffectif > indexBase;

    const palierBase = PALIERS_QUANTITE[indexBase];
    const palierEffectif = PALIERS_QUANTITE[indexEffectif];

    return {
        indexBase,
        indexEffectif,
        palierBase,
        palierEffectif,
        aSauteUnPalier,
        bouteillesManquantes: aSauteUnPalier ? Math.max(0, palierEffectif - totalBouteillesEligibles) : 0
    };
}

export function getPrixParIndexPalier(produit, indexPalier, isRevendeur) {
    const prefix = isRevendeur ? 'tarif_rev_' : 'tarif_pro_';
    const numeroPalier = indexPalier + 1;
    return Number(produit[`${prefix}${numeroPalier}`]) || 0;
}

export async function ajouterProduitAuPanier(userId, produitId, quantite) {
    if (Number(produitId) === ID_PRODUIT_SAUT_PALIER) {
        return fail(400, { message: 'Ce produit technique ne peut pas être ajouté au panier.' });
    }

    try {
        let resultPanier = await sql`
            INSERT INTO panier (id_client)
            VALUES (${userId})
            ON CONFLICT (id_client) 
            DO UPDATE SET mis_a_jour_le = CURRENT_TIMESTAMP
            RETURNING id_panier
        `;

        const idPanier = resultPanier[0].id_panier;

        const [existingLine] = await sql`
            SELECT quantite FROM ligne_panier WHERE id_panier = ${idPanier} AND numero_produit = ${produitId}
        `;
        let targetQty = (existingLine?.quantite || 0) + quantite;

        const [pInfo] = await sql`
            SELECT p.vente_unite, p.vente_douzaine, promo.type_promo, promo.seuil_achat, promo.quantite_offerte
            FROM produit p
            LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion AND NOW() BETWEEN promo.date_debut AND promo.date_fin
            WHERE p.numero_produit = ${produitId}
        `;

        if (pInfo && !pInfo.vente_unite) {
            const stepSize = pInfo.vente_douzaine ? 12 : 6;
            const seuil = Number(pInfo.seuil_achat) || 0;
            const hasLotOffert = pInfo.type_promo === 'LOT_OFFERT' && seuil > 0;

            if (hasLotOffert) {
                let bestP = stepSize;
                let minDiff = Infinity;

                // Recherche de la quantité payée idéale pour tomber sur un carton plein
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

        await sql`
            INSERT INTO ligne_panier (id_panier, numero_produit, quantite)
            VALUES (${idPanier}, ${produitId}, ${targetQty})
            ON CONFLICT (id_panier, numero_produit) 
            DO UPDATE SET quantite = ${targetQty}
        `;

        const stats = await sql`
            SELECT SUM(quantite) as total 
            FROM ligne_panier 
            WHERE id_panier = ${idPanier}
        `;

        return {
            success: true,
            totalItems: parseInt(stats[0].total) || 0
        };
    } catch (error) {
        console.error("Erreur service panier:", error);
        throw error;
    }
}