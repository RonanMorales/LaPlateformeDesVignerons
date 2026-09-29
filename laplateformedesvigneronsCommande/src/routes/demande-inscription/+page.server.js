import { fail } from '@sveltejs/kit';
import { sendEmail } from '$lib/server/mailer';
import { nouvelleInscription } from '$lib/server/email';

export const actions = {
    default: async ({ request }) => {
        const data = await request.formData();
        const sameAddress = data.get('sameAddress') === 'true';
        const toStringValue = (value) => value == null ? '' : String(value);

        const fields = {
            entreprise: toStringValue(data.get('entreprise')),
            email: toStringValue(data.get('email')),
            telephone: toStringValue(data.get('telephone')),
            jours: toStringValue(data.get('jours_reception')),
            debut: toStringValue(data.get('horaire_debut')),
            fin: toStringValue(data.get('horaire_fin')),
            email_facturation: toStringValue(data.get('email_facturation')),
            f_adresse: toStringValue(data.get('f_adresse')),
            f_cp: toStringValue(data.get('f_cp')),
            f_ville: toStringValue(data.get('f_ville')),
            l_adresse: toStringValue(data.get('l_adresse')),
            l_cp: toStringValue(data.get('l_cp')),
            l_ville: toStringValue(data.get('l_ville')),
            commentaire: toStringValue(data.get('commentaire')),
            cgv: toStringValue(data.get('cgv')),
            typeEtablissement: toStringValue(data.get('etablissement'))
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

        try {
            const mailOptions = await nouvelleInscription(fields.entreprise, fields.email, fields.telephone, fields.typeEtablissement, fields.email_facturation, fields.f_adresse, fields.f_cp, fields.f_ville, fields.l_adresse, fields.l_cp, fields.l_ville, fields.jours, fields.debut, fields.fin, fields.commentaire);
            await sendEmail(mailOptions);
            return { success: true, message: "Votre demande a été envoyée avec succès !" };
        } catch (error) {
            return fail(500, { error: "Une erreur est survenue lors de l'envoi de votre demande. Veuillez réessayer plus tard." });
        }
    }
};