import { fail, redirect } from '@sveltejs/kit';
import sql from '$lib/server/db';
import bcrypt from 'bcrypt';
import { requestPasswordReset } from '$lib/server/auth';
import { ID_PRODUIT_SAUT_PALIER } from '$lib/constants.js';

export async function load({ locals, url }) {
    if (!locals.user) {
        throw redirect(302, '/connexion');
    }

    const tab = url.searchParams.get('tab') || 'informations';

    const commandes = await sql`
        SELECT 
            numero_commande, 
            date_heure_commande, 
            statut, 
            montant_total 
        FROM commande 
        WHERE id_client = ${locals.user.id}
        ORDER BY date_heure_commande DESC
    `;

    const orderedProducts = await sql`
    SELECT 
        p.numero_produit,
        p.nom,
        p.appellation,
        p.cuvee,
        p.image_url,
        p.vente_unite,
        p.vente_douzaine,
        p.quantite, 
        promo.type_promo, 
        promo.valeur_reduction, 
        promo.seuil_achat, 
        promo.quantite_offerte,
        MAX(c.date_heure_commande) as date_derniere_commande,
        SUM(lc.quantite) as quantite_totale
    FROM produit p
    LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion 
        AND NOW() BETWEEN promo.date_debut AND promo.date_fin
    JOIN ligne_commande lc ON p.numero_produit = lc.numero_produit
    JOIN commande c ON lc.numero_commande = c.numero_commande
    WHERE c.id_client = ${locals.user.id}
      AND p.numero_produit <> ${ID_PRODUIT_SAUT_PALIER}
    GROUP BY 
        p.numero_produit, 
        p.nom, 
        p.appellation, 
        p.cuvee, 
        p.image_url,
        p.vente_unite,
        p.vente_douzaine, 
        p.quantite,
        promo.type_promo, 
        promo.valeur_reduction, 
        promo.seuil_achat, 
        promo.quantite_offerte
    ORDER BY date_derniere_commande DESC
`;

    const [userPrefs] = await sql`SELECT accepte_relances FROM utilisateur WHERE id_utilisateur = ${locals.user.id}`;

    return {
        user: locals.user,
        accepte_relances: userPrefs?.accepte_relances ?? true,
        commandes: commandes,
        orderedProducts: orderedProducts,
        tab
    };
}

export const actions = {
    updatePassword: async ({ request, locals }) => {
        const data = await request.formData();
        const currentPassword = data.get('currentPassword');
        const newPassword = data.get('newPassword');
        const confirmPassword = data.get('confirmPassword');

        const errors = {};

        if (!currentPassword) errors.currentPassword = "Votre mot de passe actuel est requis.";
        if (!newPassword) errors.newPassword = "Veuillez choisir un nouveau mot de passe.";
        if (!confirmPassword) errors.confirmPassword = "Veuillez confirmer le nouveau mot de passe.";

        if (Object.keys(errors).length > 0) return fail(400, { errors });

        if (newPassword !== confirmPassword) {
            return fail(400, {
                errors: { confirmPassword: "Les nouveaux mots de passe ne correspondent pas." }
            });
        }

        if (!locals.user?.id) return fail(401, { error: "Session expirée." });

        const users = await sql`SELECT mot_de_passe FROM utilisateur WHERE id_utilisateur = ${locals.user.id}`;
        const user = users[0];

        const valid = await bcrypt.compare(currentPassword.toString(), user.mot_de_passe);
        if (!valid) {
            return fail(400, {
                errors: { currentPassword: "Ce n'est pas votre mot de passe actuel." }
            });
        }

        const hashed = await bcrypt.hash(newPassword.toString(), 10);
        await sql`UPDATE utilisateur SET mot_de_passe = ${hashed} WHERE id_utilisateur = ${locals.user.id}`;

        return { success: true, message: "Mot de passe mis à jour !" };
    },

    sendResetEmail: async ({ locals, url }) => {
        await requestPasswordReset(locals.user.email, url.origin);
        return { resetSent: true };
    },
    
    updatePreferences: async ({ request, locals }) => {
        if (!locals.user) return fail(401, { error: "Session expirée." });
        const data = await request.formData();
        const accepte = data.get('accepte_relances') === 'on';

        try {
            await sql`UPDATE utilisateur SET accepte_relances = ${accepte} WHERE id_utilisateur = ${locals.user.id}`;
            return { success: true, message: "Préférences mises à jour." };
        } catch (err) {
            return fail(500, { error: "Erreur lors de la mise à jour." });
        }
    }
};