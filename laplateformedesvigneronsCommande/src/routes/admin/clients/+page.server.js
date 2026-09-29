import sql from '$lib/server/db.js';
import { redirect } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') {
        throw redirect(302, '/connexion');
    }

    try {
        const clients = await sql`
            SELECT 
                u.id_utilisateur,
                u.email,
                c.code_tarif,
                COALESCE(r.taux_remise, 0) as taux_remise,
                COALESCE(sc.type, 'EN_ATTENTE') as statut,
                NOT EXISTS (
                    SELECT 1 
                    FROM password_reset pr
                    WHERE pr.id_utilisateur = u.id_utilisateur
                      AND pr.expire_at > NOW() + INTERVAL '90 years'
                ) AS compte_active
            FROM utilisateur u
            JOIN client c ON u.id_utilisateur = c.id_utilisateur
            LEFT JOIN remise_client_taux r ON u.id_utilisateur = r.id_utilisateur
            LEFT JOIN statut_compte sc ON u.id_utilisateur = sc.id_utilisateur
            ORDER BY u.id_utilisateur DESC
        `;

        return {
            clients: clients || []
        };
    } catch (err) {
        console.error('Erreur chargement liste clients admin :', err);
        return { clients: [] };
    }
}