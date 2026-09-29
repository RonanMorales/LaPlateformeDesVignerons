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

/**
 * @param {string} email 
 * @param {string} lienActivation
 */
export async function envoyerEmailBienvenue(email, lienActivation) {
    const mailOptions = {
        from: '"Plateforme Vignerons" <contact@laplateformedesvignerons.com>',
        to: email,
        subject: 'Création de votre espace professionnel - La Plateforme des Vignerons',
        html: `
    <div style="font-family: sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 32px; border-radius: 16px; bg-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
            <h2 style="color: #5C1230; margin-top: 0; margin-bottom: 24px; font-size: 22px; border-bottom: 2px solid #5C1230; padding-bottom: 10px;">
                Bienvenue sur votre espace La Plateforme des Vignerons 
            </h2>
            
            <p style="font-size: 15px; font-weight: bold; color: #1a202c;">Chers clients,</p>
            
            <p style="font-size: 14px; color: #4a5568;">
                Afin de faciliter vos commandes et de vous offrir un service plus rapide et plus pratique, nous avons le plaisir de vous informer que nous avons mis en place notre nouvelle plateforme de commande en ligne dédiée à nos clients professionnels.
            </p>
            
            <p style="font-size: 14px; color: #4a5568; font-weight: bold;">
                Désormais, toutes vos commandes devront être effectuées directement via ce site internet. Le tableau Excel que nous utilisions jusqu'à présent ne vous sera plus utile.
            </p>
            
            <div style="background-color: #f7fafc; border-left: 4px solid #5C1230; padding: 15px; margin: 20px 0; border-radius: 4px;">
                <p style="margin-top: 0; font-weight: bold; font-size: 14px; color: #2d3748;">Grâce à cette plateforme, vous pourrez notamment :</p>
                <ul style="margin-bottom: 0; padding-left: 20px; font-size: 13px; color: #4a5568; line-height: 1.8;">
                    <li>Passer vos commandes en quelques clics ;</li>
                    <li>Accéder aux fiches produits et à vos tarifs pro directement ;</li>
                    <li>Consulter notre catalogue et nos disponibilités de stock en temps réel ;</li>
                    <li>Retrouver l’historique complet de vos commandes passées ;</li>
                    <li>Gagner un temps précieux dans le traitement de vos demandes.</li>
                </ul>
            </div>

            <p style="font-size: 14px; color: #4a5568; margin-bottom: 8px;">
                Un compte professionnel a déjà été configuré pour votre structure. Il vous suffit maintenant de l'activer en choisissant votre mot de passe sécurisé.
            </p>

            <p style="font-size: 14px; color: #2d3748; background-color: #edf2f7; padding: 10px 15px; border-radius: 8px; display: inline-block; margin-top: 5px;">
                <strong>Votre identifiant de connexion :</strong> <span style="color: #5C1230; font-family: monospace;">${email}</span>
            </p>

            <p style="margin-top: 30px; margin-bottom: 30px; text-align: center;">
                <a href="${lienActivation}" style="background-color: #5C1230; color: white; padding: 14px 28px; text-decoration: none; font-weight: bold; border-radius: 8px; display: inline-block; box-shadow: 0 4px 10px rgba(92, 18, 48, 0.2); transition: all 0.2s ease;">
                    Activer mon compte & choisir mon mot de passe
                </a>
            </p>

            <p style="font-size: 14px; color: #4a5568;">
                Bien entendu, notre équipe reste à votre entière disposition pour vous accompagner lors de votre première connexion ou pour toute question concernant l’utilisation de la plateforme.
            </p>

            <p style="font-size: 14px; color: #4a5568; margin-bottom: 0; margin-top: 20px;">
                Nous vous remercions pour votre confiance et sommes heureux de continuer à vous accompagner au quotidien.
            </p>

            <p style="font-size: 14px; color: #2d3748; margin-top: 24px; line-height: 1.4;">
                Cordialement,<br>
                <strong>L'équipe La Plateforme des Vignerons</strong>
            </p>

            <p style="font-size: 11px; color: #718096; margin-top: 35px; border-top: 1px dashed #e2e8f0; padding-top: 15px; line-height: 1.4;">
                Si le bouton ci-dessus ne fonctionne pas, copiez-collez l'adresse suivante directement dans votre navigateur internet :<br>
                <a href="${lienActivation}" style="color: #5C1230; word-break: break-all;">${lienActivation}</a>
            </p>
        </div>
        `
    };

    return transporter.sendMail(mailOptions);
}