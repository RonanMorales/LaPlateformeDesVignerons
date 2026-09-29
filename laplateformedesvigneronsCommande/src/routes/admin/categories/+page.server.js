import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') {
        throw redirect(302, '/connexion');
    }
    const categories = await sql`
        SELECT id_categorie, nom, parent_id, est_cochable, ordre 
        FROM categorie 
        ORDER BY ordre ASC, nom ASC
    `;

    return { categories };
}

/** @type {import('./$types').Actions} */
export const actions = {
    ajouter: async ({ request, locals }) => {
        if (!locals.user || locals.user.role !== 'ADMIN') return fail(403, { error: 'Non autorisé.' });

        const data = await request.formData();
        const nom = data.get('nom')?.toString().trim();
        const parent_id = data.get('parent_id') ? parseInt(data.get('parent_id')) : null;
        const est_cochable = data.get('est_cochable') === 'on';
        const ordre = parseInt(data.get('ordre') || '0');

        if (!nom) {
            return fail(400, { error: 'Le nom de la catégorie est obligatoire.' });
        }

        try {
            await sql`
                INSERT INTO categorie (nom, parent_id, est_cochable, ordre)
                VALUES (${nom}, ${parent_id}, ${est_cochable}, ${ordre})
            `;
            return { success: true, message: `La catégorie "${nom}" a été créée avec succès !` };
        } catch (err) {
            console.error(err);
            return fail(500, { error: 'Erreur technique lors de la création de la catégorie.' });
        }
    },

    modifier: async ({ request, locals }) => {
        if (!locals.user || locals.user.role !== 'ADMIN') return fail(403, { error: 'Non autorisé.' });

        const data = await request.formData();
        const id_categorie = parseInt(data.get('id_categorie'));
        const nom = data.get('nom')?.toString().trim();
        const parent_id = data.get('parent_id') ? parseInt(data.get('parent_id')) : null;
        const est_cochable = data.get('est_cochable') === 'on';
        const ordre = parseInt(data.get('ordre') || '0');

        if (!id_categorie || !nom) {
            return fail(400, { error: 'Données incomplètes pour la modification.' });
        }

        if (id_categorie === parent_id) {
            return fail(400, { error: 'Une catégorie ne peut pas être sa propre catégorie parente.' });
        }

        try {
            await sql`
                UPDATE categorie 
                SET nom = ${nom}, parent_id = ${parent_id}, est_cochable = ${est_cochable}, ordre = ${ordre}
                WHERE id_categorie = ${id_categorie}
            `;
            return { success: true, message: `La catégorie "${nom}" a été mise à jour !` };
        } catch (err) {
            console.error(err);
            return fail(500, { error: 'Erreur technique lors de la mise à jour.' });
        }
    },

    supprimer: async ({ request, locals }) => {
        if (!locals.user || locals.user.role !== 'ADMIN') return fail(403, { error: 'Non autorisé.' });

        const data = await request.formData();
        const id_categorie = parseInt(data.get('id_categorie'));

        if (!id_categorie) return fail(400, { error: 'Identifiant de catégorie manquant.' });

        try {
            const [enfant] = await sql`SELECT id_categorie FROM categorie WHERE parent_id = ${id_categorie} LIMIT 1`;
            if (enfant) {
                return fail(400, { error: 'Impossible de supprimer : cette catégorie possède des sous-catégories dépendantes.' });
            }

            const [produitLie] = await sql`SELECT numero_produit FROM produit_categorie WHERE id_categorie = ${id_categorie} LIMIT 1`;
            if (produitLie) {
                return fail(400, { error: 'Impossible de supprimer : des produits du catalogue sont encore associés à cette catégorie.' });
            }

            await sql`DELETE FROM categorie WHERE id_categorie = ${id_categorie}`;
            return { success: true, message: 'Catégorie supprimée définitivement.' };
        } catch (err) {
            console.error(err);
            return fail(500, { error: 'Erreur technique lors de la suppression.' });
        }
    }
};