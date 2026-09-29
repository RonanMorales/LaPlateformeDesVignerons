import sql from '$lib/server/db';

export async function load() {
    const historique = await sql`
        SELECT 
            h.terme_recherche, 
            h.date_heure, 
            h.nb_resultats,
            u.email as utilisateur_email
        FROM historique_recherche h
        LEFT JOIN utilisateur u ON h.id_utilisateur = u.id_utilisateur
        ORDER BY h.date_heure DESC
        LIMIT 100
    `;

    return { historique };
}