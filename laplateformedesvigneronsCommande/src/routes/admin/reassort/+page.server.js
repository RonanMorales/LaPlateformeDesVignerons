import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') {
        throw redirect(302, '/connexion');
    }

    try {
        const demandes = await sql`
            SELECT 
                dr.id AS id_demande, 
                dr.created_at AS date_demande,
                dr.statut,
                dr.date_livraison_souhaitee,
                dr.quantite_souhaitee,
                dr.message,
                p.numero_produit,
                p.nom as produit_nom,
                p.image_url,
                p.quantite as stock_actuel,
                u.email as client_email,
                c.code_tarif
            FROM demande_reassort dr
            JOIN produit p ON dr.numero_produit = p.numero_produit
            JOIN utilisateur u ON dr.id_client = u.id_utilisateur
            JOIN client c ON u.id_utilisateur = c.id_utilisateur
            ORDER BY 
                CASE WHEN dr.statut = 'EN_ATTENTE' THEN 1 ELSE 2 END,
                dr.created_at DESC
        `;

        return { demandes };
    } catch (err) {
        console.error("Erreur au chargement des réassorts :", err);
        return { demandes: [] };
    }
}

/** @type {import('./$types').Actions} */
export const actions = {
    traiter: async ({ request, locals }) => {
        if (!locals.user || locals.user.role !== 'ADMIN') {
            return fail(403, { error: 'Non autorisé' });
        }

        const formData = await request.formData();
        const idDemande = formData.get('idDemande');

        if (!idDemande) {
            return fail(400, { error: 'Identifiant de demande manquant.' });
        }

        try {
            await sql`
                UPDATE demande_reassort 
                SET statut = 'TRAITE' 
                WHERE id = ${idDemande}
            `;
            return { success: true };
        } catch (err) {
            console.error("Erreur traitement réassort :", err);
            return fail(500, { error: 'Erreur technique lors de la mise à jour.' });
        }
    },

    supprimer: async ({ request, locals }) => {
        if (!locals.user || locals.user.role !== 'ADMIN') {
            return fail(403, { error: 'Non autorisé' });
        }

        const formData = await request.formData();
        const idDemande = formData.get('idDemande');

        try {
            await sql`
                DELETE FROM demande_reassort 
                WHERE id = ${idDemande}
            `;
            return { success: true };
        } catch (err) {
            console.error("Erreur suppression réassort :", err);
            return fail(500, { error: 'Erreur lors de la suppression.' });
        }
    }
};