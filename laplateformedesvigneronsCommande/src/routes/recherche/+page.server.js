import { ajouterProduitAuPanier } from '$lib/server/panier.js';
import { boutonFavoris } from '$lib/server/favoris';
import sql from '$lib/server/db';
import { fail } from '@sveltejs/kit';
import { CodeTarif } from '$lib/constants';

function calculerLevenshtein(a, b) {
    const matrice = [];
    for (let i = 0; i <= a.length; i++) matrice[i] = [i];
    for (let j = 0; j <= b.length; j++) matrice[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            matrice[i][j] = Math.min(
                matrice[i - 1][j] + 1,
                matrice[i][j - 1] + 1,
                matrice[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            );
        }
    }
    return matrice[a.length][b.length];
}

function nettoyerChaine(str) {
    return (str || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export async function load({ locals, url }) {
    const userId = locals.user?.id || 0;
    const q = url.searchParams.get('q') || '';
    const selectedCats = url.searchParams.get('categories')?.split(',').filter(Boolean).map(Number) || [];
    const filter = url.searchParams.get('filter') || '';

    const itemsPerPage = 12;
    const currentPage = parseInt(url.searchParams.get('p')) || 1;
    const offset = (currentPage - 1) * itemsPerPage;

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

    let filterMatch = sql``;
    if (filter === 'promotions') {
        filterMatch = sql`AND p.id_promotion IS NOT NULL AND EXISTS (SELECT 1 FROM promotion promo WHERE promo.id_promotion = p.id_promotion AND NOW() BETWEEN promo.date_debut AND promo.date_fin)`;
    } else if (filter === 'incontournables') {
        filterMatch = sql`AND p.incontournable = TRUE`;
    } else if (filter === 'nouveautes') {
        filterMatch = sql`AND p.nouveaute = TRUE`;
    }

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
                AND p.actif = TRUE ${filterMatch}
            `;
            if (resBounds) {
                dbBounds.min = Math.floor(Number(resBounds.min_p)) || 0;
                dbBounds.max = Math.ceil(Number(resBounds.max_p)) || 180;
            }
        } else {
            const [resBounds] = await sql`
                SELECT MIN(${priceSql}) as min_p, MAX(${priceSql}) as max_p 
                FROM produit p
                WHERE p.actif = TRUE ${filterMatch}
            `;
            if (resBounds) {
                dbBounds.min = Math.floor(Number(resBounds.min_p)) || 0;
                dbBounds.max = Math.ceil(Number(resBounds.max_p)) || 180;
            }
        }
    }

    const minPrice = url.searchParams.get('minPrice') ? Number(url.searchParams.get('minPrice')) : dbBounds.min;
    const maxPrice = url.searchParams.get('maxPrice') ? Number(url.searchParams.get('maxPrice')) : dbBounds.max;

    let candidatsRaw = [];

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
            ${filterMatch}
        `;

        candidatsRaw = await sql`
            SELECT p.*, ${priceSql} as prix_affiche,
                promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte,
                (SELECT COUNT(*) FROM favoris f WHERE f.numero_produit = p.numero_produit AND f.id_client = ${userId}) > 0 as is_favori,
                CAST(COALESCE(CASE WHEN c2.parent_id IS NULL THEN c1.ordre ELSE c2.ordre END, '99') AS integer) AS cat_ordre
            FROM produit p
            LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion
            LEFT JOIN (
                SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie FROM produit_categorie
            ) pc ON p.numero_produit = pc.numero_produit
            LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
            LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
            WHERE p.numero_produit IN (${baseFilter})
        `;
    } else {
        candidatsRaw = await sql`
            SELECT p.*, ${priceSql} as prix_affiche,
                promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte,
                (SELECT COUNT(*) FROM favoris f WHERE f.numero_produit = p.numero_produit AND f.id_client = ${userId}) > 0 as is_favori,
                CAST(COALESCE(CASE WHEN c2.parent_id IS NULL THEN c1.ordre ELSE c2.ordre END, '99') AS integer) AS cat_ordre
            FROM produit p 
            LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion
            LEFT JOIN (
                SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie FROM produit_categorie
            ) pc ON p.numero_produit = pc.numero_produit
            LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
            LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
            WHERE p.actif = TRUE AND ${priceSql} >= ${minPrice} AND ${priceSql} <= ${maxPrice} ${filterMatch}
        `;
    }

    let fichesFiltréesEtTriées = candidatsRaw;
    const qNettoye = nettoyerChaine(q).trim();

    if (qNettoye.length >= 2) {
        const qMots = qNettoye.split(/\s+/).filter(Boolean);

        const resultatsScores = candidatsRaw.map(p => {
            const tNom = nettoyerChaine(p.nom);
            const tApp = nettoyerChaine(p.appellation);
            const tCuv = nettoyerChaine(p.cuvee);
            const tCep = nettoyerChaine(p.cepage);
            const tTyp = nettoyerChaine(p.type_vin);

            const texteGlobal = `${tNom} ${tApp} ${tCuv} ${tCep} ${tTyp}`;
            const motsProduit = texteGlobal.split(/\s+/).filter(Boolean);

            let scorePertinence = 0;
            let tousLesMotsPresents = true;

            for (const motRecherche of qMots) {
                if (texteGlobal.includes(motRecherche)) {
                    scorePertinence += 10;
                    continue;
                }

                let meilleurScoreFuzzy = 0;
                for (const motProduit of motsProduit) {
                    if (motProduit.length < 3) continue;
                    const distance = calculerLevenshtein(motRecherche, motProduit);
                    const maxFautesAutorisees = motRecherche.length > 5 ? 2 : 1;
                    if (distance <= maxFautesAutorisees) {
                        const gainRatio = 5 * (1 - distance / Math.max(motRecherche.length, motProduit.length));
                        if (gainRatio > meilleurScoreFuzzy) meilleurScoreFuzzy = gainRatio;
                    }
                }

                if (meilleurScoreFuzzy > 0) {
                    scorePertinence += meilleurScoreFuzzy;
                } else {
                    tousLesMotsPresents = false;
                }
            }

            if (tousLesMotsPresents) scorePertinence += 100;

            return { produit: p, score: scorePertinence };
        });

        fichesFiltréesEtTriées = resultatsScores
            .filter(item => item.score > 0)
            .sort((a, b) => b.score - a.score || a.produit.cat_ordre - b.produit.cat_ordre || a.produit.nom.localeCompare(b.produit.nom))
            .map(item => item.produit);
    } else {
        fichesFiltréesEtTriées.sort((a, b) => a.cat_ordre - b.cat_ordre || a.nom.localeCompare(b.nom));
    }

    const totalItems = fichesFiltréesEtTriées.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    const produitsPaginés = fichesFiltréesEtTriées.slice(offset, offset + itemsPerPage);

    const allCategories = await sql`
        SELECT id_categorie, nom, parent_id, est_cochable, ordre 
        FROM categorie 
        ORDER BY ordre ASC`;

    return {
        catalogue: produitsPaginés,
        categories: allCategories,
        priceBounds: dbBounds,
        pagination: { currentPage, totalPages, totalItems }
    };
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