import { fail } from '@sveltejs/kit';
import { sendEmail } from '$lib/server/mailer';
import { env } from '$env/dynamic/private';

export const actions = {
    default: async ({ request }) => {
        const data = await request.formData();
        const sameAddress = data.get('sameAddress') === 'true';

        const fields = {
            entreprise: data.get('entreprise'),
            email: data.get('email'),
            telephone: data.get('telephone'),
            jours: data.get('jours_reception'),
            debut: data.get('horaire_debut'),
            fin: data.get('horaire_fin'),
            email_facturation: data.get('email_facturation'),
            f_adresse: data.get('f_adresse'),
            f_cp: data.get('f_cp'),
            f_ville: data.get('f_ville'),
            l_adresse: data.get('l_adresse'),
            l_cp: data.get('l_cp'),
            l_ville: data.get('l_ville'),
            commentaire: data.get('commentaire'),
            cgv: data.get('cgv'),
            typeEtablissement: data.get('etablissement')
        };

        if (sameAddress) {
            fields.l_adresse = fields.f_adresse;
            fields.l_cp = fields.f_cp;
            fields.l_ville = fields.f_ville;
        }

        const errors = {};

        if (!fields.entreprise) errors.entreprise = "Le nom de l'entreprise est requis.";
        if (!fields.email || (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w+)+$/.test(fields.email))) errors.email = "Un email valide est requis.";
        if (!fields.telephone) errors.telephone = "Le numéro de téléphone est requis.";

        if (fields.email_facturation && !/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w+)+$/.test(fields.email_facturation)) {
            errors.email_facturation = "Un email de facturation valide est requis.";
        }
        if (!fields.f_adresse) errors.f_adresse = "L'adresse de facturation est requise.";
        if (!fields.f_cp) errors.f_cp = "Le code postal est requis.";
        if (!fields.f_ville) errors.f_ville = "La ville est requise.";

        if (!fields.l_adresse) errors.l_adresse = "L'adresse de livraison est requise.";
        if (!fields.l_cp) errors.l_cp = "Le code postal est requis.";
        if (!fields.l_ville) errors.l_ville = "La ville est requise.";

        if (!fields.jours || fields.jours === "") {
            errors.jours = "Veuillez sélectionner au moins un jour de réception.";
        }

        if (!fields.cgv) {
            errors.cgv = "Vous devez accepter les CGV pour continuer.";
        }

        if (Object.keys(errors).length > 0) {
            return fail(400, { errors, values: fields });
        }

        const html = `
            <div style="font-family: sans-serif; line-height: 1.6; color: #333;">
                <h2 style="color: #5C1230;">Nouvelle demande d'inscription</h2>
                <p><strong>Entreprise :</strong> ${fields.entreprise}</p>
                <p><strong>Email :</strong> ${fields.email}</p>
                <p><strong>Téléphone :</strong> ${fields.telephone}</p>
                <p><strong>Type d'établissement :</strong> ${fields.typeEtablissement}</p>
                <hr>
                <h3>Facturation</h3>
                <p><strong>Email de facturation :</strong> ${fields.email_facturation}</p>
                <p>${fields.f_adresse}, ${fields.f_cp} ${fields.f_ville}</p>
                <hr>
                <h3>Livraison</h3>
                <p>${fields.l_adresse}, ${fields.l_cp} ${fields.l_ville}</p>
                <p><strong>Jours :</strong> ${fields.jours}</p>
                <p><strong>Créneau :</strong> ${fields.debut}h à ${fields.fin}h</p>
                <p><strong>Commentaire :</strong> ${fields.commentaire || 'Aucun'}</p>
            </div>
        `;

        try {
            await sendEmail({
                to: env.SMTP_USER,
                subject: `Nouvelle inscription : ${fields.entreprise}`,
                html
            });
            return { success: true, message: "Votre demande a été envoyée avec succès !" };
        } catch (error) {
            return fail(500, { error: "Une erreur est survenue lors de l'envoi de votre demande. Veuillez réessayer plus tard." });
        }
    }
};