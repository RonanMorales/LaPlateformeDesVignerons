import { ajouterProduitAuPanier } from '$lib/server/panier.js';
import { boutonFavoris } from '$lib/server/favoris';
import sql from '$lib/server/db';
import { fail } from '@sveltejs/kit';
import { CodeTarif } from '$lib/constants';
import redis from '$lib/server/redis';

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals, url }) {
    const userId = locals.user?.id || 0;
    const selectedCats = url.searchParams.get('categories')?.split(',').filter(Boolean).map(Number) || [];
    const itemsPerPage = 12;
    const currentPage = parseInt(url.searchParams.get('p')) || 1;
    const offset = (currentPage - 1) * itemsPerPage;
    const minPriceParam = url.searchParams.get('minPrice');
    const maxPriceParam = url.searchParams.get('maxPrice');

    const cacheKey = `shop:home:user:${userId}:cats:${selectedCats.join('-')}:page:${currentPage}:prices:${minPriceParam || 'all'}-${maxPriceParam || 'all'}`;

    try {
        const cachedData = await redis.get(cacheKey);
        if (cachedData) {
            return JSON.parse(cachedData);
        }
    } catch (err) {
        console.error('Erreur lecture Redis:', err);
    }

    let codeTarifClient = CodeTarif.PRO_FRANCO;
    if (userId > 0) {
        const clientResult = await sql`SELECT code_tarif FROM client WHERE id_utilisateur = ${userId}`;
        if (clientResult.length > 0 && clientResult[0].code_tarif) {
            codeTarifClient = clientResult[0].code_tarif.trim();
        }
    }

    const estRevendeur = codeTarifClient === CodeTarif.REVENDEURS_FRANCO || codeTarifClient.includes('REVENDEURS');

    const priceSql = estRevendeur
        ? sql`LEAST(p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4)`
        : sql`LEAST(p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4)`;

    let dbBounds = { min: 0, max: 180 };
    if (userId > 0) {
        if (selectedCats.length > 0) {
            const [resBounds] = await sql`
                WITH RECURSIVE descendants AS (
                    SELECT id_categorie AS starting_id, id_categorie AS descendant_id
                    FROM categorie
                    WHERE id_categorie = ANY(${selectedCats})
                    UNION ALL
                    SELECT d.starting_id, c.id_categorie
                    FROM categorie c
                    INNER JOIN descendants d ON c.parent_id = d.descendant_id
                ),
                strict_descendants AS (
                    SELECT starting_id, descendant_id 
                    FROM descendants 
                    WHERE starting_id != descendant_id
                ),
                leaf_selections AS (
                    SELECT id_categorie 
                    FROM categorie
                    WHERE id_categorie = ANY(${selectedCats})
                    AND id_categorie NOT IN (
                        SELECT starting_id 
                        FROM strict_descendants 
                        WHERE descendant_id = ANY(${selectedCats})
                    )
                ),
                final_expanded_categories AS (
                    SELECT id_categorie FROM leaf_selections
                    UNION ALL
                    SELECT c.id_categorie
                    FROM categorie c
                    INNER JOIN final_expanded_categories fec ON c.parent_id = fec.id_categorie
                )
                SELECT MIN(${priceSql}) as min_p, MAX(${priceSql}) as max_p 
                FROM produit p
                INNER JOIN produit_categorie pc ON p.numero_produit = pc.numero_produit
                WHERE pc.id_categorie IN (SELECT id_categorie FROM final_expanded_categories)
                AND p.actif = TRUE
            `;
            if (resBounds) {
                dbBounds.min = Math.floor(Number(resBounds.min_p)) || 0;
                dbBounds.max = Math.ceil(Number(resBounds.max_p)) || 180;
            }
        } else {
            const [resBounds] = await sql`
                SELECT MIN(${priceSql}) as min_p, MAX(${priceSql}) as max_p 
                FROM produit p
                WHERE p.actif = TRUE
            `;
            if (resBounds) {
                dbBounds.min = Math.floor(Number(resBounds.min_p)) || 0;
                dbBounds.max = Math.ceil(Number(resBounds.max_p)) || 180;
            }
        }
    }

    const minPrice = url.searchParams.get('minPrice') ? Number(url.searchParams.get('minPrice')) : dbBounds.min;
    const maxPrice = url.searchParams.get('maxPrice') ? Number(url.searchParams.get('maxPrice')) : dbBounds.max;

    let catalogueQuery;
    let countQuery;

    if (selectedCats.length > 0) {
        const baseFilter = sql`
            WITH RECURSIVE descendants AS (
                SELECT id_categorie AS starting_id, id_categorie AS descendant_id
                FROM categorie
                WHERE id_categorie = ANY(${selectedCats})
                UNION ALL
                SELECT d.starting_id, c.id_categorie
                FROM categorie c
                INNER JOIN descendants d ON c.parent_id = d.descendant_id
            ),
            strict_descendants AS (
                SELECT starting_id, descendant_id 
                FROM descendants 
                WHERE starting_id != descendant_id
            ),
            leaf_selections AS (
                SELECT id_categorie 
                FROM categorie
                WHERE id_categorie = ANY(${selectedCats})
                AND id_categorie NOT IN (
                    SELECT starting_id 
                    FROM strict_descendants 
                    WHERE descendant_id = ANY(${selectedCats})
                )
            ),
            final_expanded_categories AS (
                SELECT id_categorie FROM leaf_selections
                UNION ALL
                SELECT c.id_categorie
                FROM categorie c
                INNER JOIN final_expanded_categories fec ON c.parent_id = fec.id_categorie
            )
            SELECT DISTINCT p.numero_produit
            FROM produit p
            INNER JOIN produit_categorie pc ON p.numero_produit = pc.numero_produit
            WHERE pc.id_categorie IN (SELECT id_categorie FROM final_expanded_categories)
            AND p.actif = TRUE 
            AND ${priceSql} >= ${minPrice} AND ${priceSql} <= ${maxPrice}
        `;

        catalogueQuery = sql`
            SELECT p.*, ${priceSql} as prix_affiche,
                promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte,
                (SELECT COUNT(*) FROM favoris f WHERE f.numero_produit = p.numero_produit AND f.id_client = ${userId}) > 0 as is_favori
            FROM produit p
            LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion
            LEFT JOIN (
                SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie FROM produit_categorie
            ) pc ON p.numero_produit = pc.numero_produit
            LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
            LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
            WHERE p.numero_produit IN (${baseFilter})
            ORDER BY 
                CAST(COALESCE(CASE WHEN c2.parent_id IS NULL THEN c1.ordre ELSE c2.ordre END, '99') AS integer) ASC,
                p.nom ASC
            LIMIT ${itemsPerPage} OFFSET ${offset}
        `;

        countQuery = sql`
            SELECT COUNT(*) FROM (${baseFilter}) as subq
        `;
    } else {
        catalogueQuery = sql`
            SELECT p.*, ${priceSql} as prix_affiche,
                promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte,
                (SELECT COUNT(*) FROM favoris f WHERE f.numero_produit = p.numero_produit AND f.id_client = ${userId}) > 0 as is_favori
            FROM produit p 
            LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion
            LEFT JOIN (
                SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie FROM produit_categorie
            ) pc ON p.numero_produit = pc.numero_produit
            LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
            LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
            WHERE p.actif = TRUE AND ${priceSql} >= ${minPrice} AND ${priceSql} <= ${maxPrice}
            ORDER BY 
                CAST(COALESCE(CASE WHEN c2.parent_id IS NULL THEN c1.ordre ELSE c2.ordre END, '99') AS integer) ASC,
                p.nom ASC
            LIMIT ${itemsPerPage} OFFSET ${offset}
        `;
        countQuery = sql`SELECT COUNT(*) FROM produit p WHERE p.actif = TRUE AND ${priceSql} >= ${minPrice} AND ${priceSql} <= ${maxPrice}`;
    }

    const [totalResult, products] = await Promise.all([countQuery, catalogueQuery]);
    const totalItems = parseInt(totalResult[0].count);
    const totalPages = Math.ceil(totalItems / itemsPerPage);

    const allCategories = await sql`
        SELECT id_categorie, nom, parent_id, est_cochable, ordre 
        FROM categorie 
        ORDER BY ordre ASC`;

    const incontournables = await sql`
    SELECT p.*, ${priceSql} as prix_affiche, promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte 
    FROM produit p 
    LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion 
    WHERE p.incontournable = TRUE AND p.actif = TRUE
    ORDER BY p.date_mise_incontournable DESC NULLS LAST, p.nom ASC`;

    const nouveautes = await sql`
    SELECT p.*, ${priceSql} as prix_affiche, promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte 
    FROM produit p 
    LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion 
    WHERE p.nouveaute = TRUE AND p.actif = TRUE
    ORDER BY p.date_mise_nouveaute DESC NULLS LAST`;

    const promotions = await sql`
    SELECT p.*, ${priceSql} as prix_affiche, promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte
    FROM produit p
    JOIN promotion promo ON p.id_promotion = promo.id_promotion
    WHERE p.actif = TRUE 
      AND NOW() BETWEEN promo.date_debut AND promo.date_fin
    ORDER BY p.date_mise_promotion DESC NULLS LAST, promo.valeur_reduction DESC`;

    const finalData = {
        incontournables,
        nouveautes,
        promotions,
        catalogue: products,
        categories: allCategories,
        priceBounds: { min: dbBounds.min, max: dbBounds.max },
        activePrices: { min: minPrice, max: maxPrice },
        pagination: { currentPage, totalPages, totalItems }
    };

    try {
        await redis.set(cacheKey, JSON.stringify(finalData), 'EX', 300);
    } catch (err) {
        console.error('Erreur écriture Redis:', err);
    }

    return finalData;
}

export const actions = {
    actionFavoris: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401, { message: "Non connecté" });
        const formData = await request.formData();
        const produitId = formData.get('produitId');
        if (!produitId) return fail(400, { message: "ID produit manquant" });
        try { return await boutonFavoris(user.id, produitId); } catch (error) { return fail(500, { message: "Erreur technique" }); }
    },
    ajouterAuPanier: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401, { message: "Non connecté" });
        const formData = await request.formData();
        const produitId = formData.get('produitId');
        const quantite = parseInt(formData.get('quantite'));
        if (!produitId || isNaN(quantite)) return fail(400, { message: "Données invalides" });
        try { return await ajouterProduitAuPanier(user.id, produitId, quantite); } catch (error) { return fail(500, { message: "Erreur technique" }); }
    }
};