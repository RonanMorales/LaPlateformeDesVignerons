import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';
import crypto from 'crypto';
import { sendEmail } from '$lib/server/mailer';
import { envoyerEmailBienvenue } from '$lib/server/email';

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') {
        throw redirect(302, '/connexion');
    }
    const idUtilisateur = params.id;
    try {
        const [client] = await sql`
            SELECT u.id_utilisateur, u.email, c.code_tarif, 
                   COALESCE(r.taux_remise, 0) as taux_remise, 
                   COALESCE(sc.type, 'EN_ATTENTE') as statut_type, COALESCE(sc.message, '') as statut_message
            FROM utilisateur u
            JOIN client c ON u.id_utilisateur = c.id_utilisateur
            LEFT JOIN remise_client_taux r ON u.id_utilisateur = r.id_utilisateur
            LEFT JOIN statut_compte sc ON u.id_utilisateur = sc.id_utilisateur
            WHERE u.id_utilisateur = ${idUtilisateur}
        `;
        if (!client) throw redirect(302, '/admin/clients');
        return { client };
    } catch (err) {
        throw redirect(302, '/admin/clients');
    }
}

/** @type {import('./$types').Actions} */
export const actions = {
    modifier: async ({ request, params }) => {
        const id = params.id;
        const data = await request.formData();

        const email = data.get('email')?.toString().trim();
        const codeTarif = data.get('code_tarif')?.toString();
        const tauxRemise = parseFloat(data.get('taux_remise')) || 0;
        const statutType = data.get('statut_type')?.toString();
        const statutMessage = data.get('statut_message')?.toString() || '';

        if (!email || !codeTarif || !statutType) {
            return fail(400, { success: false, error: 'Veuillez remplir l\'ensemble des champs obligatoires.' });
        }

        try {
            await sql.begin(async (tx) => {
                await tx`UPDATE utilisateur SET email = ${email} WHERE id_utilisateur = ${id}`;

                await tx`UPDATE client SET code_tarif = ${codeTarif} WHERE id_utilisateur = ${id}`;

                await tx`
                    INSERT INTO remise_client_taux (id_utilisateur, taux_remise)
                    VALUES (${id}, ${tauxRemise})
                    ON CONFLICT (id_utilisateur) DO UPDATE SET taux_remise = EXCLUDED.taux_remise
                `;

                await tx`
                    INSERT INTO statut_compte (id_utilisateur, type, message)
                    VALUES (${id}, ${statutType}, ${statutMessage})
                    ON CONFLICT (id_utilisateur) DO UPDATE SET type = EXCLUDED.type, message = EXCLUDED.message
                `;
            });

            return { success: true, message: 'La fiche du compte client a bien été mise à jour.' };
        } catch (err) {
            console.error('Erreur SQL lors de l\'update du profil client :', err);
            return fail(500, { success: false, error: 'Une erreur imprévue est survenue sur la base de données.' });
        }
    },

    supprimer: async ({ params }) => {
        const id = params.id;
        try {
            await sql.begin(async (tx) => {
                await tx`DELETE FROM remise_client_taux WHERE id_utilisateur = ${id}`;
                await tx`DELETE FROM statut_compte WHERE id_utilisateur = ${id}`;
                await tx`DELETE FROM password_reset WHERE id_utilisateur = ${id}`;
                await tx`DELETE FROM ligne_panier WHERE id_panier = (SELECT id_panier FROM panier WHERE id_client = ${id})`;
                await tx`DELETE FROM panier WHERE id_client = ${id}`;
                await tx`DELETE FROM client WHERE id_utilisateur = ${id}`;
                await tx`DELETE FROM utilisateur WHERE id_utilisateur = ${id}`;
            });
            return { success: true };
        } catch (err) {
            console.error('Échec de la suppression définitive du compte :', err);
            if (err.code === '23503') {
                return fail(400, {
                    success: false,
                    error: "Ce professionnel possède un historique d'achats ou de factures enregistrées. Impossible de supprimer sa fiche pour des raisons comptables. Veuillez plutôt passer son état d'accès sur 'BLOQUE' ci-contre pour invalider définitivement sa connexion."
                });
            }
            return fail(500, { success: false, error: 'Échec serveur lors du traitement de suppression.' });
        }
    },

    renvoyerInvitation: async ({ params, locals, url }) => {
        if (!locals.user || locals.user.role !== 'ADMIN') {
            return fail(403, { error: 'Non autorisé.' });
        }
        const idUtilisateur = params.id;

        try {
            const [client] = await sql`SELECT email FROM utilisateur WHERE id_utilisateur = ${idUtilisateur}`;
            if (!client) return fail(404, { error: 'Client introuvable.' });

            const token = crypto.randomUUID();

            await sql.begin(async (tx) => {
                await tx`DELETE FROM password_reset WHERE id_utilisateur = ${idUtilisateur}`;
                await tx`
                    INSERT INTO password_reset (id_utilisateur, token, expire_at)
                    VALUES (${idUtilisateur}, ${token}, NOW() + INTERVAL '99 years')
                `;
            });

            const lienActivation = `${url.origin}/reset-password/${token}`;

            const mailOptions = await envoyerEmailBienvenue(client.email, lienActivation);
            await sendEmail(mailOptions);

            return { success: true, message: "L'e-mail de bienvenue et d'activation a été renvoyé avec succès !" };
        } catch (err) {
            console.error(err);
            return fail(500, { error: "Erreur technique lors de la génération ou de l'envoi de l'e-mail." });
        }
    }
};