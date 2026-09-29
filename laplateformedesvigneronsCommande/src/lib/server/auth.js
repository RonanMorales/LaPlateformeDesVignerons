import sql from '$lib/server/db';
import { sendEmail } from '$lib/server/mailer';
import { emailResetMotDePasse } from '$lib/server/email'; 
import crypto from 'crypto';

/**
 * @param {string} email 
 * @param {string} origin 
 */
export async function requestPasswordReset(email, origin) {
    if (!email) throw new Error("Email requis");

    const [user] = await sql`SELECT id_utilisateur FROM utilisateur WHERE email = ${email}`;

    if (user) {
        const token = crypto.randomUUID();

        await sql`DELETE FROM password_reset WHERE id_utilisateur = ${user.id_utilisateur}`;
        await sql`INSERT INTO password_reset (id_utilisateur, token) VALUES (${user.id_utilisateur}, ${token})`;

        const resetLink = `${origin}/reset-password/${token}`;
        const mailOptions = await emailResetMotDePasse(email, resetLink);
        await sendEmail(mailOptions);

        return { success: true };
    }

    return { success: true };
}