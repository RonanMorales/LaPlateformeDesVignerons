import sql from '$lib/server/db';
import { json } from '@sveltejs/kit';
import { CodeTarif } from '$lib/constants';
import { enregistrerRecherche } from '$lib/server/historique';

function calculerLevenshtein(a, b) {
    const matrice = [];
    for (let i = 0; i <= a.length; i++) matrice[i] = [i];
    for (let j = 0; j <= b.length; j++) matrice[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            matrice[i][j] = Math.min(
                matrice[i - 1][j] + 1,
                matrice[i][j - 1] + 1,
                matrice[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            );
        }
    }
    return matrice[a.length][b.length];
}

function nettoyerChaine(str) {
    return (str || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export async function GET({ url, locals }) {
    const q = url.searchParams.get('q');
    const save = url.searchParams.get('save') === 'true';

    if (!q || q.length < 2) return json([]);

    const userId = locals.user?.id || 0;
    let codeTarif = CodeTarif.PRO_FRANCO;

    if (userId > 0) {
        const client = await sql`SELECT code_tarif FROM client WHERE id_utilisateur = ${userId}`;
        if (client.length > 0 && client[0].code_tarif) {
            codeTarif = client[0].code_tarif.trim();
        }
    }

    const estRevendeur = codeTarif === CodeTarif.REVENDEURS_FRANCO || codeTarif.includes('REVENDEURS');

    const priceSql = estRevendeur
        ? sql`LEAST(p.tarif_rev_1, p.tarif_rev_2, p.tarif_rev_3, p.tarif_rev_4)`
        : sql`LEAST(p.tarif_pro_1, p.tarif_pro_2, p.tarif_pro_3, p.tarif_pro_4)`;

    const qNettoye = nettoyerChaine(q).trim();
    const qMots = qNettoye.split(/\s+/).filter(Boolean);

    const tousLesProduits = await sql`
        SELECT p.*, ${priceSql} as prix_affiche,
            promo.nom_promo, promo.type_promo, promo.valeur_reduction, promo.date_debut, promo.date_fin, promo.seuil_achat, promo.quantite_offerte,
            (SELECT COUNT(*) FROM favoris f WHERE f.numero_produit = p.numero_produit AND f.id_client = ${userId}) > 0 as is_favori
        FROM produit p
        LEFT JOIN promotion promo ON p.id_promotion = promo.id_promotion
        WHERE p.actif = TRUE
    `;

    const fichesScorees = tousLesProduits.map(p => {
        const tNom = nettoyerChaine(p.nom);
        const tApp = nettoyerChaine(p.appellation);
        const tCuv = nettoyerChaine(p.cuvee);
        const tCep = nettoyerChaine(p.cepage);
        const tTyp = nettoyerChaine(p.type_vin);

        const texteGlobalDuProduit = `${tNom} ${tApp} ${tCuv} ${tCep} ${tTyp}`;
        const motsProduit = texteGlobalDuProduit.split(/\s+/).filter(Boolean);

        let scorePertinence = 0;
        let tousLesMotsPresents = true;

        for (const motRecherche of qMots) {
            if (texteGlobalDuProduit.includes(motRecherche)) {
                scorePertinence += 10;
                continue;
            }

            let meilleurScoreFuzzy = 0;
            for (const motProduit of motsProduit) {
                if (motProduit.length < 3) continue;
                const distance = calculerLevenshtein(motRecherche, motProduit);
                const maxFautesAutorisees = motRecherche.length > 5 ? 2 : 1;

                if (distance <= maxFautesAutorisees) {
                    const gainRatio = 5 * (1 - distance / Math.max(motRecherche.length, motProduit.length));
                    if (gainRatio > meilleurScoreFuzzy) meilleurScoreFuzzy = gainRatio;
                }
            }

            if (meilleurScoreFuzzy > 0) {
                scorePertinence += meilleurScoreFuzzy;
            } else {
                tousLesMotsPresents = false;
            }
        }

        if (tousLesMotsPresents) {
            scorePertinence += 100;
        }

        return { produit: p, score: scorePertinence };
    });

    const fichesTriees = fichesScorees
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score || a.produit.nom.localeCompare(b.produit.nom))
        .map(item => item.produit);

    const top6 = fichesTriees.slice(0, 6);
    const totalReel = fichesTriees.length;

    top6.forEach(p => p.total_reel = totalReel);

    if (save && q.trim().length > 0) {
        await enregistrerRecherche(userId > 0 ? userId : null, q, totalReel);
    }

    return json(top6);
}