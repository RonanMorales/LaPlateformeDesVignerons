import { env } from '$env/dynamic/private';
/**
 * @param {string} email 
 * @param {string} lienActivation
 */
export async function envoyerEmailBienvenue(email, lienActivation) {
    const mailOptions = {
        from: '"La Plateforme Des Vignerons" <contact@laplateformedesvignerons.com>',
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

    return mailOptions;
}

/**
 * @param {string} email 
 * @param {string} listeArticlesHtml
 */
export async function envoyerRelance1(email, listeArticlesHtml) {
    const mailOptions = {
        from: '"La Plateforme Des Vignerons" <contact@laplateformedesvignerons.com>',
        to: email,
        subject: 'Votre panier vous attend',
        html: `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: auto;">
            <h2 style="color: #5C1230;">Votre panier n'attend que vous ! </h2>
            <p>Bonjour,</p>
            <p>Il semblerait que vous ayez laissé quelques pépites de côté sur La Plateforme des Vignerons...</p>
            
            ${listeArticlesHtml}

            <p>Vos bouteilles sont toujours bien au chaud. N'attendez pas trop, les stocks de certains domaines évoluent très vite !</p>
            <div style="text-align: center; margin: 35px 0;">
                <a href="https://commande.laplateformedesvignerons.com/panier" style="background-color: #5C1230; color: white; padding: 14px 28px; text-decoration: none; font-weight: bold; border-radius: 8px; display: inline-block;">
                    Retrouver mon panier
                </a>
            </div>
            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
            <p style="font-size: 11px; color: #999;">
                Conformément au RGPD, si vous ne souhaitez plus recevoir de rappels pour vos paniers en attente, vous pouvez les désactiver à tout moment depuis l'onglet <strong>Mes informations</strong> de votre <a href="https://commande.laplateformedesvignerons.com/compte" style="color: #5C1230;">Espace Client</a>.
            </p>
        </div>
    `};
    return mailOptions;
}

/**
 * @param {string} email 
 * @param {string} listeArticlesHtml
 */
export async function envoyerRelance2(email, listeArticlesHtml) {
    const mailOptions = {
        from: '"La Plateforme Des Vignerons" <contact@laplateformedesvignerons.com>',
        to: email,
        subject: 'Dernier rappel pour votre sélection',
        html: `
        <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: auto;">
            <h2 style="color: #5C1230;">Dernier rappel pour votre sélection</h2>
            <p>Bonjour,</p>
            <p>Votre panier est en attente depuis plusieurs semaines sur La Plateforme des Vignerons.</p>
            
            ${listeArticlesHtml}

            <p>Afin de permettre à d’autres professionnels de profiter de nos disponibilités, cette sélection sera prochainement annulée et votre panier vidé.</p>
            <p>Si vous souhaitez conserver ces bouteilles et finaliser votre commande, c’est le moment de le faire :</p>
            <div style="text-align: center; margin: 35px 0;">
                <a href="https://commande.laplateformedesvignerons.com/panier" style="background-color: #5C1230; color: white; padding: 14px 28px; text-decoration: none; font-weight: bold; border-radius: 8px; display: inline-block;">
                    Finaliser ma commande
                </a>
            </div>
            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
            <p style="font-size: 11px; color: #999;">
                Pour ne plus recevoir ces rappels, rendez-vous dans l'onglet <strong>Mes informations</strong> de votre <a href="https://commande.laplateformedesvignerons.com/compte" style="color: #5C1230;">Espace Client</a>.
            </p>
        </div>
    `};

    return mailOptions;
}


/**
 * @param {string} entreprise
 * @param {string} email
 * @param {string} telephone
 * @param {string} typeEtablissement
 * @param {string} email_facturation
 * @param {string} f_adresse
 * @param {string} f_cp
 * @param {string} f_ville
 * @param {string} l_adresse
 * @param {string} l_cp
 * @param {string} l_ville
 * @param {string} jours
 * @param {string} debut
 * @param {string} fin
 * @param {string} commentaire
 */
export async function nouvelleInscription(
    entreprise,
    email,
    telephone,
    typeEtablissement,
    email_facturation,
    f_adresse,
    f_cp,
    f_ville,
    l_adresse,
    l_cp,
    l_ville,
    jours,
    debut,
    fin,
    commentaire
) {
    const mailOptions = {
        from: '"La Plateforme Des Vignerons" <contact@laplateformedesvignerons.com>',
        to: env.SMTP_USER,
        subject: `Nouvelle Inscription : ${entreprise}`,
        html: `
            <div style="font-family: sans-serif; line-height: 1.6; color: #333;">
                <h2 style="color: #5C1230;">Nouvelle demande d'inscription</h2>
                <p><strong>Entreprise :</strong> ${entreprise}</p>
                <p><strong>Email :</strong> ${email}</p>
                <p><strong>Téléphone :</strong> ${telephone}</p>
                <p><strong>Type d'établissement :</strong> ${typeEtablissement}</p>
                <hr>
                <h3>Facturation</h3>
                <p><strong>Email de facturation :</strong> ${email_facturation}</p>
                <p>${f_adresse}, ${f_cp} ${f_ville}</p>
                <hr>
                <h3>Livraison</h3>
                <p>${l_adresse}, ${l_cp} ${l_ville}</p>
                <p><strong>Jours :</strong> ${jours}</p>
                <p><strong>Créneau :</strong> ${debut}h à ${fin}h</p>
                <p><strong>Commentaire :</strong> ${commentaire || 'Aucun'}</p>
            </div>
        `};

    return mailOptions;
}

/**
 * @param {string} email
 * @param {{numeroCommande: string|number, montantTotal: number, montantRemiseCompte: number}} result
 * @param {string} commentaire
 */
export async function nouvelleCommande(email, result, commentaire) {
    const mailOptions = {
        from: '"La Plateforme Des Vignerons" <contact@laplateformedesvignerons.com>',
        to: env.SMTP_USER,
        subject: `Nouvelle commande : ${email} - n° ${result.numeroCommande}`,
        html: `
                <h1>Nouvelle Commande n° ${result.numeroCommande}</h1>
                <p><strong>Client :</strong> ${email}</p>
                <p><strong>Montant Total :</strong> ${Number(result.montantTotal).toFixed(2)} € HT</p>
                <p><strong>Remise de compte incluse :</strong> ${Number(result.montantRemiseCompte).toFixed(2)} €</p>
                <p><strong>Commentaire :</strong> ${commentaire || 'Aucun'}</p>
            `};

    return mailOptions;
}

/**
 * @param {string} email
 * @param {string} resetLink
 */
export async function emailResetMotDePasse(email, resetLink) {
    return {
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
        </div>`
    };
}

/**
 * @param {string} emailClient
 * @param {string} numeroProduit
 * @param {string} produitNom
 * @param {number} quantite
 * @param {Date} date
 * @param {string} message
 * 
 */
export async function emailDemandeReassort(emailClient, produitNom, numeroProduit, quantite, date, message) {
    return {
        to: env.SMTP_USER,
        subject: `Demande Réassort : ${produitNom || 'Produit #' + numeroProduit} - ${quantite} bouteilles`,
        html: `
        <div style="font-family: sans-serif; line-height: 1.6; color: #333;">
            <h2 style="color: #5C1230; border-bottom: 2px solid #5C1230; padding-bottom: 8px;">Nouvelle demande de réassort</h2>
            <p><strong>Compte Client :</strong> ${emailClient}</p>
            <p><strong>Produit demandé :</strong> ${produitNom || 'Référence inconnue'} (Réf: #${numeroProduit})</p>
            <p><strong>Quantité souhaitée :</strong> <span style="font-size: 16px; font-weight: bold; color: #5C1230;">${quantite} bouteilles</span></p>
            <p><strong>Date de livraison max souhaitée :</strong> ${new Date(date).toLocaleDateString('fr-FR')}</p>
            <hr style="border: none; border-top: 1px dashed #ccc; margin: 20px 0;">
            <p><strong>Message ou consigne du professionnel :</strong></p>
            <blockquote style="background: #f9f9f9; border-left: 4px solid #5C1230; padding: 12px; font-style: italic; color: #555;">
                "${message?.trim() || 'Aucun message particulier laissé par le client.'}"
            </blockquote>
        </div>`
    };
}