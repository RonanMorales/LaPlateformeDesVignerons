import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';
import { StatutCommande } from '$lib/constants.js';

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') {
        throw redirect(302, '/connexion');
    }

    try {
        const commandes = await sql`
            SELECT 
                c.numero_commande, 
                c.date_heure_commande, 
                c.statut, 
                c.montant_total, 
                c.commentaire,
                c.frais_livraison,
                c.transporteur,
                u.email as client_email
            FROM commande c
            JOIN utilisateur u ON c.id_client = u.id_utilisateur
            ORDER BY c.date_heure_commande DESC
        `;

        return {
            commandes: commandes || []
        };
    } catch (err) {
        console.error('Erreur chargement des commandes admin :', err);
        return {
            commandes: [],
            error: 'Impossible de charger le registre des commandes.'
        };
    }
}

/** @type {import('./$types').Actions} */
export const actions = {
    modifierStatut: async ({ request }) => {
        const data = await request.formData();
        const numeroCommande = data.get('numeroCommande');
        const nouveauStatut = data.get('statut');

        if (!numeroCommande || !nouveauStatut) {
            return fail(400, { success: false, error: 'Données de mise à jour manquantes.' });
        }
        if (!Object.values(StatutCommande).includes(nouveauStatut)) {
            return fail(400, { success: false, error: 'Statut de commande invalide.' });
        }

        try {
            await sql`
                UPDATE commande 
                SET statut = ${nouveauStatut} 
                WHERE numero_commande = ${numeroCommande}
            `;
            return { success: true, message: `La commande #${numeroCommande} a bien été mise à jour.` };
        } catch (err) {
            console.error('Erreur SQL lors de l\'update du statut commande :', err);
            return fail(500, { success: false, error: 'Erreur technique lors de la sauvegarde.' });
        }
    }
};