import sql from '$lib/server/db';

export async function ajouterProduitAuPanier(userId, produitId, quantite) {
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