import sql from '$lib/server/db.js';
import { error, redirect } from '@sveltejs/kit';
import { ID_PRODUIT_SAUT_PALIER } from '$lib/constants.js';

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, locals }) {
    if (!locals.user) throw redirect(302, '/connexion');
    const { id } = params;

    try {
        const [order] = await sql`
            SELECT * FROM commande 
            WHERE numero_commande = ${id} AND id_client = ${locals.user.id}
        `;

        if (!order) {
            throw error(404, { message: 'Commande non trouvée' });
        }

        const [codePromo] = order.code_promo_id
            ? await sql`
                SELECT type_offre, pourcentage_reduction
                FROM code_promo
                WHERE id = ${order.code_promo_id}
            `
            : [null];

        const items = await sql`
            SELECT 
                lc.id_ligne_commande,
                lc.numero_commande,
                lc.numero_produit,
                lc.quantite,
                lc.taux_tva,
                lc.prix_unitaire_ht_brut,
                lc.montant_remise_unitaire,
                lc.prix_unitaire_ht_final,
                lc.total_ht,
                p.nom,
                p.image_url,
                p.eligible_remise_speciale
            FROM ligne_commande lc
            JOIN produit p ON lc.numero_produit = p.numero_produit
            -- 🎯 APPORT : On importe les jointures hiérarchiques identiques au panier
            LEFT JOIN (
                SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie
                FROM produit_categorie
            ) pc ON p.numero_produit = pc.numero_produit
            LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
            LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
            LEFT JOIN categorie c3 ON c2.parent_id = c3.id_categorie
            WHERE lc.numero_commande = ${id}
              AND lc.numero_produit <> ${ID_PRODUIT_SAUT_PALIER}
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
                 lc.id_ligne_commande ASC
        `;

        const remiseResult = await sql`
            SELECT taux_remise FROM remise_client_taux 
            WHERE id_utilisateur = ${locals.user.id}
        `;
        const tauxRemise = remiseResult[0]?.taux_remise || 0;

        return {
            order,
            items,
            tauxRemise: Number(tauxRemise),
            tauxRemiseCodePromo: codePromo?.type_offre === 'POURCENTAGE_COMMANDE'
                ? Number(codePromo.pourcentage_reduction) || 0
                : 0
        };
    } catch (err) {
        console.error('Erreur chargement détail commande:', err);
        throw error(500, { message: 'Erreur interne lors du chargement de la commande' });
    }
}