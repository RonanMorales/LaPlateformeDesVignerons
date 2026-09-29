import sql from '$lib/server/db';
import { sendEmail } from '$lib/server/mailer';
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
        await sendEmail({
            to: email,
            subject: "Réinitialisation de votre mot de passe",
            html: `
        <div style="font-family: sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 32px; border-radius: 16px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
            <h2 style="color: #5C1230; margin-top: 0; margin-bottom: 24px; font-size: 22px; border-bottom: 2px solid #5C1230; padding-bottom: 10px;">
                Réinitialisation de votre mot de passe
            </h2>
            
            <p style="font-size: 15px; color: #1a202c;">Bonjour,</p>
            
            <p style="font-size: 14px; color: #4a5568;">
                Nous avons reçu une demande de réinitialisation de mot de passe pour votre espace professionnel sur **La Plateforme des Vignerons (Laccord Divin)**.
            </p>
            
            <p style="font-size: 14px; color: #4a5568;">
                Pour choisir un nouveau mot de passe sécurisé, veuillez cliquer sur le bouton d'action ci-dessous :
            </p>
            
            <p style="margin-top: 30px; margin-bottom: 30px; text-align: center;">
                <a href="${resetLink}" style="background-color: #5C1230; color: white; padding: 14px 28px; text-decoration: none; font-weight: bold; border-radius: 8px; display: inline-block; box-shadow: 0 4px 10px rgba(92, 18, 48, 0.2); transition: all 0.2s ease;">
                    Réinitialiser mon mot de passe
                </a>
            </p>
            
            <div style="background-color: #f7fafc; padding: 15px; border-radius: 8px; margin-top: 20px; border: 1px solid #edf2f7;">
                <p style="margin: 0; font-size: 13px; color: #718096; italic">
                    <strong>Sécurité :</strong> Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet e-mail en toute sécurité. Votre mot de passe actuel restera parfaitement inchangé.
                </p>
            </div>

            <p style="font-size: 14px; color: #2d3748; margin-top: 24px; line-height: 1.4;">
                Cordialement,<br>
                <strong>L'équipe La Plateforme des Vignerons</strong>
            </p>

            <p style="font-size: 11px; color: #718096; margin-top: 35px; border-top: 1px dashed #e2e8f0; padding-top: 15px; line-height: 1.4;">
                Ce lien de réinitialisation est valable pendant 1 heure. Si le bouton ci-dessus ne fonctionne pas, copiez-collez l'adresse suivante directement dans votre navigateur internet :<br>
                <a href="${resetLink}" style="color: #5C1230; word-break: break-all;">${resetLink}</a>
            </p>
        </div>
    `
        });

        return { success: true };
    }

    return { success: true };
}