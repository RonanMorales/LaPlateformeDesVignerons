import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') {
        throw redirect(302, '/connexion');
    }

	try {
		const promotions = await sql`
			SELECT * FROM promotion 
			ORDER BY date_debut DESC
		`;
		return { promotions };
	} catch (err) {
		console.error('Erreur chargement promotions:', err);
		return { promotions: [], error: 'Impossible de charger les promotions.' };
	}
}

/** @type {import('./$types').Actions} */
export const actions = {
	creerPromo: async ({ request }) => {
		const data = await request.formData();
		
		const nom_promo = data.get('nom_promo') || '';
		const type_promo = data.get('type_promo') || '';
		const valeur_reduction = data.get('valeur_reduction') ? Number(data.get('valeur_reduction')) : 0;
		const seuil_achat = data.get('seuil_achat') ? parseInt(data.get('seuil_achat')) : 0;
		const quantite_offerte = data.get('quantite_offerte') ? parseInt(data.get('quantite_offerte')) : 0;
		const date_debut = data.get('date_debut') || '';
		const date_fin = data.get('date_fin') || '';

		if (!nom_promo || !type_promo || !date_debut || !date_fin) {
			return fail(400, { success: false, error: 'Veuillez remplir tous les champs obligatoires (*).' });
		}

		if (new Date(date_debut) >= new Date(date_fin)) {
			return fail(400, { success: false, error: 'La date de fin doit être après la date de début.' });
		}

		try {
			await sql`
				INSERT INTO promotion (nom_promo, type_promo, valeur_reduction, seuil_achat, quantite_offerte, date_debut, date_fin)
				VALUES (${nom_promo}, ${type_promo}, ${valeur_reduction}, ${seuil_achat}, ${quantite_offerte}, ${date_debut}, ${date_fin})
			`;
			return { success: true, message: 'La promotion a été créée avec succès !' };
		} catch (err) {
			console.error('Erreur SQL insertion promotion:', err);
			return fail(500, { success: false, error: 'Erreur lors de la sauvegarde.' });
		}
	},

	modifierPromo: async ({ request }) => {
		const data = await request.formData();
		const id_promotion = data.get('id_promotion');
		
		const nom_promo = data.get('nom_promo') || '';
		const type_promo = data.get('type_promo') || '';
		const valeur_reduction = data.get('valeur_reduction') ? Number(data.get('valeur_reduction')) : 0;
		const seuil_achat = data.get('seuil_achat') ? parseInt(data.get('seuil_achat')) : 0;
		const quantite_offerte = data.get('quantite_offerte') ? parseInt(data.get('quantite_offerte')) : 0;
		const date_debut = data.get('date_debut') || '';
		const date_fin = data.get('date_fin') || '';

		if (!id_promotion || !nom_promo || !type_promo || !date_debut || !date_fin) {
			return fail(400, { success: false, error: 'Données manquantes pour la modification.' });
		}

		if (new Date(date_debut) >= new Date(date_fin)) {
			return fail(400, { success: false, error: 'La date de fin doit être après la date de début.' });
		}

		try {
			await sql`
				UPDATE promotion 
				SET nom_promo = ${nom_promo},
				    type_promo = ${type_promo},
				    valeur_reduction = ${valeur_reduction},
				    seuil_achat = ${seuil_achat},
				    quantite_offerte = ${quantite_offerte},
				    date_debut = ${date_debut},
				    date_fin = ${date_fin}
				WHERE id_promotion = ${id_promotion}
			`;
			return { success: true, message: 'La promotion a été mise à jour avec succès !' };
		} catch (err) {
			console.error('Erreur SQL update promotion:', err);
			return fail(500, { success: false, error: 'Erreur lors de la mise à jour.' });
		}
	},

	supprimerPromo: async ({ request }) => {
		const data = await request.formData();
		const id_promotion = data.get('id_promotion');

		if (!id_promotion) return fail(400, { success: false, error: 'ID promotion manquant.' });

		try {
			await sql.begin(async (sql) => {
				await sql`UPDATE produit SET id_promotion = NULL WHERE id_promotion = ${id_promotion}`;
				await sql`DELETE FROM promotion WHERE id_promotion = ${id_promotion}`;
			});

			return { success: true, message: 'Promotion supprimée et produits dissociés avec succès.' };
		} catch (err) {
			console.error('Erreur SQL suppression promotion:', err);
			return fail(500, { success: false, error: 'Erreur lors de la suppression.' });
		}
	}
};