import sql from '$lib/server/db';
import { error, fail } from '@sveltejs/kit';
import { ajouterProduitAuPanier } from '$lib/server/panier';
import { boutonFavoris } from '$lib/server/favoris';
import { CodeTarif, ID_PRODUIT_SAUT_PALIER } from '$lib/constants.js';
import { sendEmail } from '$lib/server/mailer';
import { emailDemandeReassort } from '$lib/server/email';
import { env } from '$env/dynamic/private';

export async function load({ params, locals }) {
    const userId = locals.user?.id ?? null;

    let codeTarif = CodeTarif.PRO_FRANCO;
    let client = [];

    if (userId) {
        client = await sql`SELECT code_tarif FROM client WHERE id_utilisateur = ${userId}`;
        if (client.length > 0) {
            codeTarif = client[0].code_tarif;
        }
    }

    const priceSql = codeTarif === CodeTarif.REVENDEURS_FRANCO
        ? sql`LEAST(p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4)`
        : sql`LEAST(p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4)`;

    const [produit] = await sql`
        SELECT p.*, ${priceSql} as prix_affiche,
            promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte,
            (SELECT COUNT(*) FROM favoris f WHERE f.numero_produit = p.numero_produit AND f.id_client = ${userId}) > 0 as is_favori
        FROM produit p 
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion
        WHERE p.numero_produit = ${params.id}
          AND p.numero_produit <> ${ID_PRODUIT_SAUT_PALIER}
          AND p.actif = TRUE
    `;

    if (!produit) throw error(404, "Produit non trouvé");

    const produitCategories = await sql`
        SELECT id_categorie FROM produit_categorie WHERE numero_produit = ${params.id}
    `;
    const categoriesIds = produitCategories.map(c => c.id_categorie);

    return {
        produit,
        categoriesIds,
        user: userId ? {
            ...locals.user,
            code_tarif: client[0]?.code_tarif ?? null
        } : null
    };
}

export const actions = {
    ajouterAuPanier: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401, { message: "Non connecté" });
        const formData = await request.formData();
        const produitId = formData.get('produitId');
        const quantite = parseInt(formData.get('quantite'));
        return await ajouterProduitAuPanier(user.id, produitId, quantite);
    },
    actionFavoris: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401, { message: "Non connecté" });
        const formData = await request.formData();
        return await boutonFavoris(user.id, formData.get('produitId'));
    },
    demanderReassort: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401, { message: "Non connecté" });

        const formData = await request.formData();
        const numero_produit = formData.get('numero_produit');
        const quantite = formData.get('quantite');
        const date = formData.get('date');
        const message = formData.get('message');

        const errors = {};

        if (!quantite || parseInt(quantite) <= 0) {
            errors.quantite = "Veuillez indiquer une quantité supérieure à 0.";
        }
        if (!date || date.trim() === "") {
            errors.date = "La date de livraison souhaitée est obligatoire.";
        }

        if (Object.keys(errors).length > 0) {
            return fail(400, {
                errors,
                values: { quantite, date, message },
                reassortError: true
            });
        }

        try {
            await sql`
                INSERT INTO demande_reassort (id_client, numero_produit, quantite_souhaitee, date_livraison_souhaitee, message)
                VALUES (${user.id}, ${numero_produit}, ${quantite}, ${date}, ${message})
            `;
            const [prod] = await sql`SELECT nom FROM produit WHERE numero_produit = ${numero_produit}`;

            try {
                const mailOptions = await emailDemandeReassort(user.email, prod?.nom, numero_produit, quantite, date, message);
                await sendEmail(mailOptions);
            } catch (mailError) {
                console.error("Erreur lors de l'envoi de l'e-mail de réassort :", mailError);
            }
            return { success: true, message: 'Votre demande a été envoyée avec succès !' };
        } catch (err) {
            console.error(err);
            return fail(500, { error: "Une erreur technique est survenue lors de l'envoi." });
        }
    }
}