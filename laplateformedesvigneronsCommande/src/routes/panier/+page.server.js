import sql from '$lib/server/db';
import { redirect, fail } from '@sveltejs/kit';
import { sendEmail } from '$lib/server/mailer';
import { nouvelleCommande } from '$lib/server/email';
import { calculerFraisLivraison } from '$lib/utils/frais.js';
import { CodeTarif, ID_PRODUIT_SAUT_PALIER, PALIERS_QUANTITE } from '$lib/constants';
import { dev } from '$app/environment';

const CODE_PROMO_COOKIE = 'code_promo';

async function trouverCodePromoActif(code) {
    const [promo] = await sql`
        SELECT cp.id, cp.code, cp.type_offre, cp.pourcentage_reduction,
               cp.numero_produit_offert, cp.quantite_offerte,
               p.nom AS produit_offert_nom, p.image_url AS produit_offert_image,
               p.eligible_tarif_degressif AS produit_offert_eligible_tarif_degressif
        FROM code_promo cp
        LEFT JOIN produit p ON p.numero_produit = cp.numero_produit_offert
        WHERE UPPER(cp.code) = ${code.trim().toUpperCase()}
          AND cp.actif = TRUE
          AND NOW() BETWEEN cp.date_debut AND cp.date_fin
          AND (
              cp.limite_utilisations IS NULL
              OR COALESCE(cp.nb_utilisations, 0) < cp.limite_utilisations
          )
          AND (
              cp.type_offre <> 'PRODUIT_OFFERT'
              OR p.actif = TRUE
          )
    `;
    return promo || null;
}

function definirCodePromoCookie(cookies, code) {
    cookies.set(CODE_PROMO_COOKIE, code, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: !dev,
        maxAge: 60 * 60 * 24 * 30
    });
}

function obtenirPalier(totalEligibleQty, sautPalier) {
    let tier = 1;
    if (totalEligibleQty >= 360) tier = 4;
    else if (totalEligibleQty >= 150) tier = 3;
    else if (totalEligibleQty >= 90) tier = 2;
    else if (totalEligibleQty >= 36) tier = 1;

    return sautPalier ? Math.min(tier + 1, 4) : tier;
}

async function recalculerPrixPanier(userId, cartItems, tauxRemise, sautPalier, quantiteEligibleOfferte) {
    const totalEligibleQty = cartItems.reduce((acc, item) => {
        let extra = 0;
        const seuil = Number(item.seuil_achat) || 0;
        if (item.type_promo === 'LOT_OFFERT' && seuil > 0 && item.quantite >= seuil) {
            const multiplicateur = Math.floor(item.quantite / seuil);
            extra = (Number(item.quantite_offerte) || 0) * multiplicateur;
        }
        return item.eligible_tarif_degressif ? acc + item.quantite + extra : acc;
    }, quantiteEligibleOfferte);

    const tier = obtenirPalier(totalEligibleQty, sautPalier);

    for (const item of cartItems) {
        const prefix = item.code_tarif === CodeTarif.REVENDEURS_FRANCO ? 'tarif_rev_' : 'tarif_pro_';
        const prixDuPalier = Number(item[prefix + tier]);
        let prixFinalUnitaire = prixDuPalier;

        if (item.type_promo) {
            if (item.type_promo === 'POURCENTAGE') {
                const reduction = Number(item.valeur_reduction) || 0;
                prixFinalUnitaire = prixDuPalier * (1 - reduction / 100);
            } else if (item.type_promo === 'MONTANT_FIXE') {
                const reduction = Number(item.valeur_reduction) || 0;
                prixFinalUnitaire = Math.max(0, prixDuPalier - reduction);
            }
        }

        if (item.eligible_remise_speciale && tauxRemise > 0) {
            prixFinalUnitaire -= (prixFinalUnitaire * (tauxRemise / 100));
        }

        let totalHT = prixFinalUnitaire * item.quantite;

        await sql`
            UPDATE ligne_panier SET
                prix_unitaire_ht_brut = ${prixDuPalier},
                montant_remise_unitaire = ${prixDuPalier - prixFinalUnitaire},
                prix_unitaire_ht_final = ${prixFinalUnitaire},
                total_ht = ${totalHT}
            WHERE id_ligne = ${item.id_ligne}
        `;
    }
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals, cookies }) {
    if (!locals.user) throw redirect(302, '/connexion');
    const userId = locals.user.id;

    const items = await sql`
        SELECT 
            lp.id_ligne, lp.quantite, p.numero_produit, p.eligible_tarif_degressif,
            p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4,
            p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4,
            p.eligible_remise_speciale, c.code_tarif,
            promo.type_promo, promo.valeur_reduction, promo.seuil_achat, promo.quantite_offerte
        FROM ligne_panier lp
        JOIN panier pan ON lp.id_panier = pan.id_panier
        JOIN produit p ON lp.numero_produit = p.numero_produit
        JOIN client c ON pan.id_client = c.id_utilisateur
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion 
              AND NOW() BETWEEN promo.date_debut AND promo.date_fin
        WHERE pan.id_client = ${userId}
    `;

    const remiseResult = await sql`SELECT taux_remise FROM remise_client_taux WHERE id_utilisateur = ${userId}`;
    const tauxRemise = remiseResult[0]?.taux_remise || 0;
    const [client] = await sql`
        SELECT saut_palier_auto
        FROM client
        WHERE id_utilisateur = ${userId}
    `;

    let promoActive = null;
    let promoError = null;
    const codePromoCookie = cookies.get(CODE_PROMO_COOKIE);
    if (codePromoCookie) {
        promoActive = await trouverCodePromoActif(codePromoCookie);
        if (!promoActive) {
            cookies.delete(CODE_PROMO_COOKIE, { path: '/' });
            promoError = 'Ce code promo n’est plus valide.';
        }
    }

    const sautPalier = Boolean(client?.saut_palier_auto) || promoActive?.type_offre === 'SAUT_PALIER';
    const quantiteEligibleOfferte =
        promoActive?.type_offre === 'PRODUIT_OFFERT' &&
        promoActive.produit_offert_eligible_tarif_degressif
            ? Number(promoActive.quantite_offerte) || 0
            : 0;

    if (items.length > 0) {
        await recalculerPrixPanier(userId, items, tauxRemise, sautPalier, quantiteEligibleOfferte);
    }

    const updatedItems = await sql`
        SELECT 
            lp.*, p.nom, p.image_url, p.vente_unite, p.vente_douzaine,
            p.eligible_remise_speciale, p.eligible_tarif_degressif,
            p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4,
            p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4,
            c.code_tarif,
            promo.type_promo, promo.seuil_achat, promo.quantite_offerte, promo.valeur_reduction
        FROM ligne_panier lp
        JOIN produit p ON lp.numero_produit = p.numero_produit
        JOIN panier pan ON lp.id_panier = pan.id_panier
        JOIN client c ON pan.id_client = c.id_utilisateur
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion 
              AND NOW() BETWEEN promo.date_debut AND promo.date_fin
        LEFT JOIN (
            SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie
            FROM produit_categorie
        ) pc ON p.numero_produit = pc.numero_produit
        LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
        LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
        LEFT JOIN categorie c3 ON c2.parent_id = c3.id_categorie
        WHERE pan.id_client = ${userId}
        ORDER BY 
             CAST(COALESCE(CASE 
                 WHEN c3.id_categorie IS NOT NULL THEN c3.ordre 
                 WHEN c2.id_categorie IS NOT NULL THEN c2.ordre 
                 ELSE c1.ordre 
             END, 99) AS integer) ASC,
             CAST(COALESCE(CASE 
                 WHEN c3.id_categorie IS NOT NULL THEN c2.ordre 
                 WHEN c2.id_categorie IS NOT NULL THEN c1.ordre 
                 ELSE 99 
             END, 99) AS integer) ASC,
             p.nom ASC, 
             lp.id_ligne ASC
    `;

    let itemsAffiches = [];
    for (const item of updatedItems) {
        itemsAffiches.push({
            ...item,
            prix_unitaire: Number(item.prix_unitaire_ht_final),
            total_ht: Number(item.total_ht)
        });

        const seuil = Number(item.seuil_achat) || 0;
        if (item.type_promo === 'LOT_OFFERT' && seuil > 0 && item.quantite >= seuil) {
            const multiplicateur = Math.floor(item.quantite / seuil);
            const qOfferte = (Number(item.quantite_offerte) || 0) * multiplicateur;

            if (qOfferte > 0) {
                itemsAffiches.push({
                    id_ligne: `virtual-promo-${item.id_ligne}`,
                    quantite: qOfferte,
                    numero_produit: item.numero_produit,
                    nom: `${item.nom} (Offert - Promotion)`,
                    image_url: item.image_url,
                    vente_unite: true,
                    vente_douzaine: item.vente_douzaine,
                    prix_unitaire: 0,
                    total_ht: 0,
                    prix_unitaire_ht_brut: 0,
                    montant_remise_unitaire: 0,
                    prix_unitaire_ht_final: 0,
                    is_promo_line: true,
                    eligible_tarif_degressif: item.eligible_tarif_degressif
                });
            }
        }
    }

    return { items: itemsAffiches, promoActive, promoError };
}

/** @type {import('./$types').Actions} */
export const actions = {
    updateQuantite: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401);
        const formData = await request.formData();
        const idLigne = formData.get('idLigne');
        let targetQty = parseInt(formData.get('quantite'));

        if (targetQty <= 0) {
            await sql`DELETE FROM ligne_panier WHERE id_ligne = ${idLigne}`;
        } else {
            // Lecture des règles du produit avant modification de la quantité
            const [pInfo] = await sql`
                SELECT p.vente_unite, p.vente_douzaine, promo.type_promo, promo.seuil_achat, promo.quantite_offerte
                FROM ligne_panier lp
                JOIN produit p ON lp.numero_produit = p.numero_produit
                LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion AND NOW() BETWEEN promo.date_debut AND promo.date_fin
                WHERE lp.id_ligne = ${idLigne}
            `;

            if (pInfo && !pInfo.vente_unite) {
                const stepSize = pInfo.vente_douzaine ? 12 : 6;
                const seuil = Number(pInfo.seuil_achat) || 0;
                const hasLotOffert = pInfo.type_promo === 'LOT_OFFERT' && seuil > 0;

                if (hasLotOffert) {
                    let bestP = stepSize;
                    let minDiff = Infinity;

                    // Ajustement automatique pour ne pas casser de cartons avec la promotion
                    for (let p = 1; p <= targetQty + stepSize * 2; p++) {
                        let free = Math.floor(p / seuil) * (Number(pInfo.quantite_offerte) || 0);
                        let totalPhys = p + free;

                        if (totalPhys % stepSize === 0) {
                            let diff = Math.abs(p - targetQty);
                            if (diff < minDiff) {
                                minDiff = diff;
                                bestP = p;
                            }
                        }
                    }
                    targetQty = bestP;
                } else {
                    targetQty = Math.max(stepSize, Math.round(targetQty / stepSize) * stepSize);
                }
            }

            await sql`UPDATE ligne_panier SET quantite = ${targetQty} WHERE id_ligne = ${idLigne}`;
        }

        const stats = await sql`
            SELECT SUM(lp.quantite) as total FROM ligne_panier lp
            JOIN panier p ON lp.id_panier = p.id_panier
            WHERE p.id_client = ${user.id}
        `;
        const totalItems = parseInt(stats[0]?.total) || 0;

        if (totalItems === 0) {
            await sql`DELETE FROM panier WHERE id_client = ${user.id}`;
        }

        return { totalItems };
    },

    removeItem: async ({ request, locals }) => {
        const user = locals.user;
        if (!user) return fail(401);
        const formData = await request.formData();
        await sql`DELETE FROM ligne_panier WHERE id_ligne = ${formData.get('idLigne')}`;

        const stats = await sql`
            SELECT SUM(lp.quantite) as total FROM ligne_panier lp
            JOIN panier p ON lp.id_panier = p.id_panier
            WHERE p.id_client = ${user.id}
        `;
        const totalItems = parseInt(stats[0]?.total) || 0;

        if (totalItems === 0) {
            await sql`DELETE FROM panier WHERE id_client = ${user.id}`;
        }

        return { totalItems };
    },

    appliquerCodePromo: async ({ request, locals, cookies }) => {
        if (!locals.user) return fail(401, { promoError: 'Connectez-vous pour utiliser un code promo.' });

        const formData = await request.formData();
        const code = formData.get('code_promo')?.toString().trim().toUpperCase() || '';
        if (!code) return fail(400, { promoError: 'Saisissez un code promo.' });

        try {
            const promo = await trouverCodePromoActif(code);
            if (!promo) {
                return fail(400, { promoError: 'Code promo invalide, inactif, expiré ou déjà épuisé.' });
            }

            definirCodePromoCookie(cookies, promo.code);
            let promoSuccess = `Code ${promo.code} appliqué.`;
            if (promo.type_offre === 'SAUT_PALIER') {
                promoSuccess = `Code ${promo.code} appliqué : saut de palier activé.`;
            } else if (promo.type_offre === 'POURCENTAGE_COMMANDE') {
                promoSuccess = `Code ${promo.code} appliqué : ${promo.pourcentage_reduction}% de remise sur le total HT des produits.`;
            } else if (promo.type_offre === 'PRODUIT_OFFERT') {
                promoSuccess = `Code ${promo.code} appliqué : ${promo.quantite_offerte} bouteille(s) de ${promo.produit_offert_nom} offerte(s).`;
            }
            return { promoSuccess };
        } catch (error) {
            console.error('Erreur validation code promo:', error);
            return fail(500, { promoError: 'Impossible de vérifier ce code promo pour le moment.' });
        }
    },

    retirerCodePromo: async ({ locals, cookies }) => {
        if (!locals.user) return fail(401, { promoError: 'Connectez-vous pour modifier votre code promo.' });
        cookies.delete(CODE_PROMO_COOKIE, { path: '/' });
        return { promoSuccess: 'Code promo retiré.' };
    },

    validerCommande: async ({ request, locals, cookies }) => {
        const user = locals.user;
        if (!user) return fail(401);
        const formData = await request.formData();
        const commentaireValue = formData.get('commentaire');
        const commentaire = typeof commentaireValue === 'string' ? commentaireValue : '';

        try {
            const codePromoCookie = cookies.get(CODE_PROMO_COOKIE);
            const promoActive = codePromoCookie
                ? await trouverCodePromoActif(codePromoCookie)
                : null;
            if (codePromoCookie && !promoActive) {
                cookies.delete(CODE_PROMO_COOKIE, { path: '/' });
                return fail(400, { message: 'Le code promo n’est plus valide. Vérifiez-le avant de commander.' });
            }

            const cartItems = await sql`
                SELECT lp.*, p.eligible_remise_speciale, p.taux_tva, p.nom,
                       p.eligible_tarif_degressif,
                       p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4,
                       p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4,
                       c.code_tarif,
                       promo.type_promo, promo.valeur_reduction, promo.seuil_achat,
                       promo.quantite_offerte
                FROM ligne_panier lp
                JOIN panier pan ON lp.id_panier = pan.id_panier
                JOIN produit p ON lp.numero_produit = p.numero_produit
                JOIN client c ON c.id_utilisateur = pan.id_client
                LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion AND NOW() BETWEEN promo.date_debut AND promo.date_fin
                LEFT JOIN (
                    SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie
                    FROM produit_categorie
                ) pc ON p.numero_produit = pc.numero_produit
                LEFT JOIN categorie c1 ON pc.id_categorie = c1.id_categorie
                LEFT JOIN categorie c2 ON c1.parent_id = c2.id_categorie
                LEFT JOIN categorie c3 ON c2.parent_id = c3.id_categorie
                WHERE pan.id_client = ${user.id}
                ORDER BY 
                     CAST(COALESCE(CASE 
                         WHEN c3.id_categorie IS NOT NULL THEN c3.ordre 
                         WHEN c2.id_categorie IS NOT NULL THEN c2.ordre 
                         ELSE c1.ordre 
                     END, 99) AS integer) ASC,
                     CAST(COALESCE(CASE 
                         WHEN c3.id_categorie IS NOT NULL THEN c2.ordre 
                         WHEN c2.id_categorie IS NOT NULL THEN c1.ordre 
                         ELSE 99 
                     END, 99) AS integer) ASC,
                     p.nom ASC, 
                     lp.id_ligne ASC
            `;

            if (cartItems.length === 0) return fail(400, { message: 'Panier vide' });

            const remiseResult = await sql`SELECT taux_remise FROM remise_client_taux WHERE id_utilisateur = ${user.id}`;
            const tauxRemise = Number(remiseResult[0]?.taux_remise) || 0;
            const [client] = await sql`
                SELECT code_tarif, saut_palier_auto
                FROM client
                WHERE id_utilisateur = ${user.id}
            `;
            const codeTarif = client?.code_tarif || CodeTarif.PRO_FRANCO;
            const sautePalierDemande =
                Boolean(client?.saut_palier_auto) || promoActive?.type_offre === 'SAUT_PALIER';

            let produitOffert = null;
            if (promoActive?.type_offre === 'PRODUIT_OFFERT') {
                [produitOffert] = await sql`
                    SELECT numero_produit, taux_tva, eligible_tarif_degressif
                    FROM produit
                    WHERE numero_produit = ${promoActive.numero_produit_offert}
                      AND actif = TRUE
                `;
                if (!produitOffert) {
                    return fail(400, { message: 'Le produit offert de ce code promo n’est plus disponible.' });
                }
            }

            let totalEligibleQty = 0;
            for (const item of cartItems) {
                if (!item.eligible_tarif_degressif) continue;
                totalEligibleQty += Number(item.quantite) || 0;
                const seuil = Number(item.seuil_achat) || 0;
                if (item.type_promo === 'LOT_OFFERT' && seuil > 0) {
                    totalEligibleQty +=
                        Math.floor(Number(item.quantite) / seuil) * (Number(item.quantite_offerte) || 0);
                }
            }
            if (produitOffert?.eligible_tarif_degressif) {
                totalEligibleQty += Number(promoActive.quantite_offerte) || 0;
            }

            const palierBase = obtenirPalier(totalEligibleQty, false);
            const tier = obtenirPalier(totalEligibleQty, sautePalierDemande);
            const sautPalierApplique = tier > palierBase;
            const quantiteDecalage = sautPalierApplique
                ? Math.max(0, PALIERS_QUANTITE[tier - 1] - totalEligibleQty)
                : 0;
            let produitSautPalier = null;
            if (quantiteDecalage > 0) {
                [produitSautPalier] = await sql`
                    SELECT numero_produit, taux_tva
                    FROM produit
                    WHERE numero_produit = ${ID_PRODUIT_SAUT_PALIER}
                `;
                if (!produitSautPalier) {
                    return fail(500, { message: 'Le produit technique de saut de palier est introuvable.' });
                }
            }
            const tauxRemiseCodePromo =
                promoActive?.type_offre === 'POURCENTAGE_COMMANDE'
                    ? Number(promoActive.pourcentage_reduction) || 0
                    : 0;
            const prefix = codeTarif === CodeTarif.REVENDEURS_FRANCO ? 'tarif_rev_' : 'tarif_pro_';
            const lignesPourCommande = [];
            let totalHTLignes = 0;
            let totalHTAvantCodePromo = 0;
            let montantRemiseCompteTotal = 0;
            let totalBouteillesPourLivraison = 0;

            for (const item of cartItems) {
                const quantite = Number(item.quantite) || 0;
                totalBouteillesPourLivraison += quantite;
                const prixDuPalier = Number(item[prefix + tier]) || 0;
                let prixFinalUnitaire = prixDuPalier;

                if (item.type_promo === 'POURCENTAGE') {
                    prixFinalUnitaire *= 1 - (Number(item.valeur_reduction) || 0) / 100;
                } else if (item.type_promo === 'MONTANT_FIXE') {
                    prixFinalUnitaire = Math.max(0, prixFinalUnitaire - (Number(item.valeur_reduction) || 0));
                }

                if (item.eligible_remise_speciale && tauxRemise > 0) {
                    const remiseCompteUnitaire = prixFinalUnitaire * (tauxRemise / 100);
                    montantRemiseCompteTotal += remiseCompteUnitaire * quantite;
                    prixFinalUnitaire -= remiseCompteUnitaire;
                }

                totalHTAvantCodePromo += prixFinalUnitaire * quantite;
                if (tauxRemiseCodePromo > 0) {
                    prixFinalUnitaire *= 1 - tauxRemiseCodePromo / 100;
                }

                const totalHTLigne = prixFinalUnitaire * quantite;
                totalHTLignes += totalHTLigne;
                lignesPourCommande.push({
                    numero_produit: item.numero_produit,
                    quantite,
                    taux_tva: item.taux_tva,
                    prix_unitaire_ht_brut: prixDuPalier,
                    montant_remise_unitaire: prixDuPalier - prixFinalUnitaire,
                    prix_unitaire_ht_final: prixFinalUnitaire,
                    total_ht: totalHTLigne
                });

                const seuil = Number(item.seuil_achat) || 0;
                if (item.type_promo === 'LOT_OFFERT' && seuil > 0 && quantite >= seuil) {
                    const qOfferte = Math.floor(quantite / seuil) * (Number(item.quantite_offerte) || 0);
                    if (qOfferte > 0) {
                        totalBouteillesPourLivraison += qOfferte;
                        lignesPourCommande.push({
                            numero_produit: item.numero_produit,
                            quantite: qOfferte,
                            taux_tva: item.taux_tva,
                            prix_unitaire_ht_brut: 0,
                            montant_remise_unitaire: 0,
                            prix_unitaire_ht_final: 0,
                            total_ht: 0
                        });
                    }
                }
            }

            if (produitOffert) {
                const quantiteOfferte = Number(promoActive.quantite_offerte) || 0;
                totalBouteillesPourLivraison += quantiteOfferte;
                lignesPourCommande.push({
                    numero_produit: produitOffert.numero_produit,
                    quantite: quantiteOfferte,
                    taux_tva: produitOffert.taux_tva,
                    prix_unitaire_ht_brut: 0,
                    montant_remise_unitaire: 0,
                    prix_unitaire_ht_final: 0,
                    total_ht: 0
                });
            }

            if (produitSautPalier) {
                lignesPourCommande.push({
                    numero_produit: ID_PRODUIT_SAUT_PALIER,
                    quantite: quantiteDecalage,
                    taux_tva: produitSautPalier.taux_tva,
                    prix_unitaire_ht_brut: 0,
                    montant_remise_unitaire: 0,
                    prix_unitaire_ht_final: 0,
                    total_ht: 0
                });
            }

            const montantRemiseCodePromo = Math.max(
                0,
                Math.round((totalHTAvantCodePromo - totalHTLignes + Number.EPSILON) * 100) / 100
            );

            const result = await sql.begin(async (sql) => {
                if (promoActive) {
                    const [promoUtilisee] = await sql`
                        UPDATE code_promo
                        SET nb_utilisations = COALESCE(nb_utilisations, 0) + 1
                        WHERE id = ${promoActive.id}
                          AND actif = TRUE
                          AND NOW() BETWEEN date_debut AND date_fin
                          AND (
                              limite_utilisations IS NULL
                              OR COALESCE(nb_utilisations, 0) < limite_utilisations
                          )
                        RETURNING id
                    `;
                    if (!promoUtilisee) throw new Error('CODE_PROMO_INVALIDE');
                }

                const fraisPort = calculerFraisLivraison(totalBouteillesPourLivraison);
                const montantTotal = totalHTLignes + fraisPort;
                const transporteur = fraisPort > 0 ? "transporteur" : "";

                const [commande] = await sql`
                    INSERT INTO commande (
                        id_client, statut, montant_total, commentaire, frais_livraison, transporteur,
                        code_promo_id, saut_palier_applique, montant_remise_code_promo
                    )
                    VALUES (
                        ${user.id}, 'PREPARATION', ${montantTotal}, ${commentaire}, ${fraisPort}, ${transporteur},
                        ${promoActive?.id || null}, ${sautPalierApplique}, ${montantRemiseCodePromo}
                    )
                    RETURNING numero_commande
                `;

                const lignesFinales = lignesPourCommande.map(l => ({ ...l, numero_commande: commande.numero_commande }));
                await sql`INSERT INTO ligne_commande ${sql(lignesFinales)}`;

                await sql`DELETE FROM ligne_panier WHERE id_panier = (SELECT id_panier FROM panier WHERE id_client = ${user.id})`;
                await sql`DELETE FROM panier WHERE id_client = ${user.id}`;

                return {
                    success: true,
                    numeroCommande: commande.numero_commande,
                    montantTotal,
                    montantRemiseCompte: montantRemiseCompteTotal,
                    montantRemiseCodePromo
                };
            });

            cookies.delete(CODE_PROMO_COOKIE, { path: '/' });

            try {
                const mailOptions = await nouvelleCommande(user.email, result, commentaire);
                await sendEmail(mailOptions);
            } catch (mailError) {
                console.error("Erreur envoi mail :", mailError);
            }

            return { success: true, numeroCommande: result.numeroCommande };
        } catch (error) {
            if (error instanceof Error && error.message === 'CODE_PROMO_INVALIDE') {
                return fail(400, { message: 'Ce code promo vient d’expirer ou d’atteindre sa limite d’utilisation.' });
            }
            console.error('Erreur validation:', error);
            return fail(500, { message: 'Erreur lors de la validation' });
        }
    }
};