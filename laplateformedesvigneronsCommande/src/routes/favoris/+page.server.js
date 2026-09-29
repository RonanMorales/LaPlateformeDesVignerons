import { ajouterProduitAuPanier } from '$lib/server/panier';
import { boutonFavoris } from '$lib/server/favoris';
import sql from '$lib/server/db';
import { redirect, fail } from '@sveltejs/kit';
import { CodeTarif } from '$lib/constants';

export async function load({ locals }) {
    if (!locals.user) throw redirect(302, '/connexion');

    const client = await sql`SELECT code_tarif FROM client WHERE id_utilisateur = ${locals.user.id}`;
    const codeTarif = client[0]?.code_tarif || CodeTarif.PRO_FRANCO;
    const priceSql = codeTarif === CodeTarif.REVENDEURS_FRANCO
        ? sql`LEAST(p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4)`
        : sql`LEAST(p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4)`;

    const favoris = await sql`
        SELECT p.*, ${priceSql} as prix_affiche, true as is_favori,
               promo.nom_promo, promo.type_promo, promo.valeur_reduction, 
               promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte
        FROM produit p
        JOIN favoris f ON p.numero_produit = f.numero_produit
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion
        WHERE f.id_client = ${locals.user.id} AND p.actif = TRUE
        ORDER BY p.nom ASC
    `;

    return { favoris };
}

export const actions = {
    actionFavoris: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401, { message: "Non connecté" });

        const formData = await request.formData();
        const produitId = formData.get('produitId');

        if (!produitId) return fail(400, { message: "ID produit manquant" });

        try {
            return await boutonFavoris(user.id, produitId);
        } catch (error) {
            return fail(500, { message: "Erreur technique" });
        }
    },

    ajouterAuPanier: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401, { message: "Non connecté" });

        const formData = await request.formData();
        const produitId = formData.get('produitId');
        const quantite = parseInt(formData.get('quantite'));

        if (!produitId || isNaN(quantite)) {
            return fail(400, { message: "Données invalides" });
        }

        try {
            const result = await ajouterProduitAuPanier(user.id, produitId, quantite);
            return result;
        } catch (error) {
            return fail(500, { message: "Erreur technique" });
        }
    }
};