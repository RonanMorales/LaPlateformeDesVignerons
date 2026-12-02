import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';
import { ID_PRODUIT_SAUT_PALIER } from '$lib/constants.js';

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
		const codesPromo = await sql`
			SELECT cp.id, cp.code, cp.type_offre, cp.pourcentage_reduction,
			       cp.seuil_bouteilles, cp.nombre_paliers_sautes,
			       cp.numero_produit_offert, cp.quantite_offerte, cp.date_debut,
			       cp.date_fin, cp.actif, cp.nb_utilisations, cp.limite_utilisations,
			       p.nom AS produit_offert_nom
			FROM code_promo cp
			LEFT JOIN produit p ON p.numero_produit = cp.numero_produit_offert
			ORDER BY cp.id DESC
		`;
		const produitsCodePromo = await sql`
			SELECT numero_produit, nom
			FROM produit
			WHERE actif = TRUE AND numero_produit <> ${ID_PRODUIT_SAUT_PALIER}
			ORDER BY nom ASC
		`;
		return { promotions, codesPromo, produitsCodePromo };
	} catch (err) {
		console.error('Erreur chargement promotions:', err);
		return {
			promotions: [],
			codesPromo: [],
			produitsCodePromo: [],
			error: 'Impossible de charger les promotions.'
		};
	}
}

/** @type {import('./$types').Actions} */
export const actions = {
	creerCodePromo: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { codeSuccess: false, codeError: 'Non autorisé.' });
		}

		const data = await request.formData();
		const code = data.get('code')?.toString().trim().toUpperCase() || '';
		const typeOffre = data.get('type_offre')?.toString() || '';
		const dateDebut = data.get('date_debut')?.toString() || '';
		const dateFin = data.get('date_fin')?.toString() || '';
		const limiteRaw = data.get('limite_utilisations')?.toString().trim() || '';
		const actif = data.get('actif') === 'on';
		const limiteUtilisations = limiteRaw === '' ? null : Number(limiteRaw);
		const seuilBouteillesRaw = data.get('seuil_bouteilles')?.toString().trim() || '';
		const seuilBouteilles = seuilBouteillesRaw === '' ? null : Number(seuilBouteillesRaw);
		const paliersSautesRaw = data.get('nombre_paliers_sautes')?.toString().trim() || '';
		const nombrePaliersSautes = paliersSautesRaw === '' ? null : Number(paliersSautesRaw);
		const pourcentageRaw = data.get('pourcentage_reduction')?.toString().trim() || '';
		const pourcentageReduction = pourcentageRaw === '' ? null : Number(pourcentageRaw);
		const produitOffertRaw = data.get('numero_produit_offert')?.toString() || '';
		const numeroProduitOffert = produitOffertRaw === '' ? null : Number(produitOffertRaw);
		const quantiteRaw = data.get('quantite_offerte')?.toString().trim() || '';
		const quantiteOfferte = quantiteRaw === '' ? null : Number(quantiteRaw);
		const typesOffre = [
			'SAUT_PALIER',
			'SAUT_PALIER_CONDITIONNEL',
			'POURCENTAGE_COMMANDE',
			'PRODUIT_OFFERT'
		];

		if (!/^[A-Z0-9][A-Z0-9_-]{0,49}$/.test(code)) {
			return fail(400, {
				codeSuccess: false,
				codeError: 'Le code doit contenir au maximum 50 lettres, chiffres, tirets ou underscores.'
			});
		}
		if (!typesOffre.includes(typeOffre)) {
			return fail(400, { codeSuccess: false, codeError: 'Type d’offre invalide.' });
		}
		if (
			typeOffre === 'POURCENTAGE_COMMANDE' &&
			(pourcentageReduction === null ||
				!Number.isFinite(pourcentageReduction) ||
				pourcentageReduction <= 0 ||
				pourcentageReduction > 100)
		) {
			return fail(400, {
				codeSuccess: false,
				codeError: 'Le pourcentage doit être supérieur à 0 et inférieur ou égal à 100.'
			});
		}
		if (
			typeOffre === 'PRODUIT_OFFERT' &&
			(numeroProduitOffert === null ||
				quantiteOfferte === null ||
				!Number.isInteger(numeroProduitOffert) ||
				numeroProduitOffert < 1 ||
				!Number.isInteger(quantiteOfferte) ||
				quantiteOfferte < 1)
		) {
			return fail(400, {
				codeSuccess: false,
				codeError: 'Sélectionnez un produit et une quantité offerte valides.'
			});
		}
		if (
			typeOffre === 'SAUT_PALIER_CONDITIONNEL' &&
			(!Number.isInteger(seuilBouteilles) ||
				seuilBouteilles < 1 ||
				!Number.isInteger(nombrePaliersSautes) ||
				nombrePaliersSautes < 1 ||
				nombrePaliersSautes > 3)
		) {
			return fail(400, {
				codeSuccess: false,
				codeError: 'Saisissez un seuil de bouteilles positif et entre 1 et 3 paliers sautés.'
			});
		}
		if (!dateDebut || !dateFin || !Number.isFinite(Date.parse(dateDebut)) || !Number.isFinite(Date.parse(dateFin))) {
			return fail(400, { codeSuccess: false, codeError: 'Veuillez saisir des dates valides.' });
		}
		if (new Date(dateDebut) >= new Date(dateFin)) {
			return fail(400, {
				codeSuccess: false,
				codeError: 'La date de fin doit être après la date de début.'
			});
		}
		if (limiteUtilisations !== null && (!Number.isInteger(limiteUtilisations) || limiteUtilisations < 1)) {
			return fail(400, {
				codeSuccess: false,
				codeError: 'La limite d’utilisations doit être un entier supérieur à zéro.'
			});
		}

		try {
			if (typeOffre === 'PRODUIT_OFFERT') {
				const [produit] = await sql`
					SELECT numero_produit
					FROM produit
					WHERE numero_produit = ${numeroProduitOffert}
					  AND actif = TRUE
					  AND numero_produit <> ${ID_PRODUIT_SAUT_PALIER}
				`;
				if (!produit) {
					return fail(400, {
						codeSuccess: false,
						codeError: 'Le produit offert sélectionné est introuvable ou inactif.'
					});
				}
			}

			await sql`
				INSERT INTO code_promo (
					code, type_offre, pourcentage_reduction, seuil_bouteilles,
					nombre_paliers_sautes, numero_produit_offert,
					quantite_offerte, date_debut, date_fin, actif, limite_utilisations
				)
				VALUES (
					${code}, ${typeOffre},
					${typeOffre === 'POURCENTAGE_COMMANDE' ? pourcentageReduction : null},
					${typeOffre === 'SAUT_PALIER_CONDITIONNEL' ? seuilBouteilles : null},
					${typeOffre === 'SAUT_PALIER_CONDITIONNEL' ? nombrePaliersSautes : null},
					${typeOffre === 'PRODUIT_OFFERT' ? numeroProduitOffert : null},
					${typeOffre === 'PRODUIT_OFFERT' ? quantiteOfferte : null},
					${dateDebut}, ${dateFin}, ${actif}, ${limiteUtilisations}
				)
			`;
			return { codeSuccess: true, codeMessage: `Le code ${code} a été créé.` };
		} catch (err) {
			if (err && typeof err === 'object' && 'code' in err && err.code === '23505') {
				return fail(409, { codeSuccess: false, codeError: 'Ce code promo existe déjà.' });
			}
			console.error('Erreur SQL création code promo:', err);
			return fail(500, { codeSuccess: false, codeError: 'Impossible de créer le code promo.' });
		}
	},

	basculerCodePromo: async ({ request, locals }) => {
		if (!locals.user || locals.user.role !== 'ADMIN') {
			return fail(403, { codeSuccess: false, codeError: 'Non autorisé.' });
		}

		const data = await request.formData();
		const id = Number(data.get('id'));
		const actif = data.get('actif') === 'true';
		if (!Number.isInteger(id) || id < 1) {
			return fail(400, { codeSuccess: false, codeError: 'Identifiant de code promo invalide.' });
		}

		try {
			const [codePromo] = await sql`
				UPDATE code_promo
				SET actif = ${actif}
				WHERE id = ${id}
				RETURNING code
			`;
			if (!codePromo) {
				return fail(404, { codeSuccess: false, codeError: 'Code promo introuvable.' });
			}
			return {
				codeSuccess: true,
				codeMessage: `Le code ${codePromo.code} est maintenant ${actif ? 'actif' : 'désactivé'}.`
			};
		} catch (err) {
			console.error('Erreur SQL modification code promo:', err);
			return fail(500, { codeSuccess: false, codeError: 'Impossible de modifier le code promo.' });
		}
	},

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