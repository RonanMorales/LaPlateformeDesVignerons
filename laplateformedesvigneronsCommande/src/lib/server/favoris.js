import sql from '$lib/server/db';

/**
 * @param {number} userId 
 * @param {number} produitId 
 * @returns {Promise<{isFavori: boolean}>}
 */
export async function boutonFavoris(userId, produitId) {
    try {
        const existing = await sql`
            SELECT 1 FROM favoris 
            WHERE id_client = ${userId} AND numero_produit = ${produitId}
        `;

        if (existing.length > 0) {
            await sql`
                DELETE FROM favoris 
                WHERE id_client = ${userId} AND numero_produit = ${produitId}
            `;
            return { isFavori: false };
        } else {
            await sql`
                INSERT INTO favoris (id_client, numero_produit) 
                VALUES (${userId}, ${produitId})
            `;
            return { isFavori: true };
        }
    } catch (error) {
        console.error("Erreur service favoris :", error);
        throw error;
    }
}