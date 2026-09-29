import sql from '$lib/server/db';

/**
 * @param {number|null} userId - ID de l'utilisateur ou null si visiteur
 * @param {string} terme - Le texte recherché
 * @param {number} nbResultats - Le nombre de produits trouvés
 */

export async function enregistrerRecherche(userId, terme, nbResultats) {
    if (!terme || terme.trim().length < 2) return;

    try {
        await sql`
            INSERT INTO historique_recherche (id_utilisateur, terme_recherche, nb_resultats)
            VALUES (${userId || null}, ${terme.trim()}, ${nbResultats})
        `;
    } catch (error) {
        console.error("Erreur lors de l'enregistrement de l'historique:", error);
    }
}