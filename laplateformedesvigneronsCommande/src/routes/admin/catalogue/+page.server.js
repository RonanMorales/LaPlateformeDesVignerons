import sql from '$lib/server/db.js';

/** @type {import('./$types').PageServerLoad} */
export async function load() {
    try {
        const produits = await sql`
            SELECT p.*, COALESCE(array_agg(pc.id_categorie), '{}') as categories_ids
            FROM produit p
            LEFT JOIN produit_categorie pc ON p.numero_produit = pc.numero_produit
            GROUP BY p.numero_produit
            ORDER BY p.numero_produit DESC
        `;

        const categories = await sql`
            SELECT id_categorie, nom, parent_id 
            FROM categorie 
            ORDER BY parent_id IS NOT NULL, ordre ASC, nom ASC
        `;

        return {
            produits: produits || [],
            categories: categories || []
        };
    } catch (error) {
        console.error("Erreur lors du chargement du catalogue :", error);
        return {
            produits: [],
            categories: [],
            error: "Impossible de charger les produits."
        };
    }
}