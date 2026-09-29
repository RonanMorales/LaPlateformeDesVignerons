import nodemailer from 'nodemailer';
import { env } from '$env/dynamic/private';

const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT),
    secure: Number(env.SMTP_PORT) === 465,
    auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
    },
});

export async function sendEmail(mailOptions) {
    try {
        if (!mailOptions.from) {
            mailOptions.from = `"La Plateforme Des Vignerons" <${env.SMTP_USER}>`;
        }

        const info = await transporter.sendMail(mailOptions);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error("Erreur Mailer Service :", error);
        throw error;
    }
}