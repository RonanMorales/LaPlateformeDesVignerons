import sql from '$lib/server/db';

export async function load({ locals }) {
    let cartCount = 0;
    let remiseTaux = 0;

    if (locals.user) {
        const result = await sql`
            SELECT SUM(lp.quantite) as total 
            FROM ligne_panier lp
            JOIN panier p ON lp.id_panier = p.id_panier
            WHERE p.id_client = ${locals.user.id}
        `;
        cartCount = parseInt(result[0]?.total) || 0;

        const remise = await sql`
            SELECT taux_remise FROM remise_client_taux 
            WHERE id_utilisateur = ${locals.user.id}
        `;
        remiseTaux = remise[0]?.taux_remise || 0;
    }

    return {
        user: locals.user,
        cartCount,
        remiseTaux: Number(remiseTaux)
    };
}