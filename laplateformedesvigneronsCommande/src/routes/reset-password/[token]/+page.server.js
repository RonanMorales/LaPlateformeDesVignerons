import { error, fail, redirect } from '@sveltejs/kit';
import sql from '$lib/server/db';
import bcrypt from 'bcrypt';

export async function load({ params }) {
    const { token } = params;

    const [resetRequest] = await sql`
        SELECT id_utilisateur FROM password_reset 
        WHERE token = ${token} AND expire_at > NOW()
    `;

    if (!resetRequest) {
        throw error(400, "Le lien de réinitialisation est invalide ou a expiré.");
    }

    return { token };
}

export const actions = {
    default: async ({ request, params }) => {
        const data = await request.formData();
        const password = data.get('password')?.toString() || '';
        const confirmPassword = data.get('confirmPassword')?.toString() || '';
        const { token } = params;

        if (password !== confirmPassword) {
            return fail(400, { error: "Les mots de passe ne correspondent pas." });
        }

        if (password.length < 8) {
            return fail(400, { error: "Le mot de passe doit contenir au moins 8 caractères." });
        }
        if (!/[A-Z]/.test(password)) {
            return fail(400, { error: "Le mot de passe doit contenir au moins une lettre majuscule." });
        }
        if (!/[0-9]/.test(password)) {
            return fail(400, { error: "Le mot de passe doit contenir au moins un chiffre." });
        }
        if (!/[^A-Za-z0-9]/.test(password)) {
            return fail(400, { error: "Le mot de passe doit contenir au moins un caractère spécial." });
        }

        const [resetRequest] = await sql`
            SELECT id_utilisateur FROM password_reset 
            WHERE token = ${token} AND expire_at > NOW()
        `;

        if (!resetRequest) return fail(400, { error: "Lien expiré." });

        const hashed = await bcrypt.hash(password, 10);

        await sql.begin(async (sql) => {
            await sql`UPDATE utilisateur SET mot_de_passe = ${hashed} WHERE id_utilisateur = ${resetRequest.id_utilisateur}`;
            await sql`DELETE FROM password_reset WHERE id_utilisateur = ${resetRequest.id_utilisateur}`;
        });

        throw redirect(303, '/connexion?reset=success');
    }
};