import cron from 'node-cron';
import { synchroniserCatalogue } from './importProduits.js';
import { exporterToutesLesCommandesEnAttente } from './exportCommande.js';
import { envoyerRelance1, envoyerRelance2 } from './email.js';
import { sendEmail } from './mailer.js';
import sql from '$lib/server/db';

export function initCron() {
    cron.schedule('0 2 * * *', () => {
        console.log("Lancement de l'importation automatique...");
        synchroniserCatalogue();
    });

    synchroniserCatalogue();
}

export function initCronCommandes() {
    cron.schedule('0 */2 * * *', async () => {
        console.log("Lancement de l'exportation automatique des commandes");
        await exporterToutesLesCommandesEnAttente();
        console.log("Exportation automatique des commandes terminée");
    });

    exporterToutesLesCommandesEnAttente();
}

function genererTableauArticlesHtml(articles) {
    let html = `
    <div style="background-color: #f7fafc; padding: 20px; border-radius: 8px; margin: 25px 0; border: 1px solid #edf2f7;">
        <h3 style="margin-top: 0; color: #2d3748; font-size: 15px; border-bottom: 2px solid #5C1230; padding-bottom: 8px; display: inline-block;">Actuellement dans votre panier :</h3>
        <ul style="list-style: none; padding: 0; margin: 0;">`;

    for (const art of articles) {
        const imageAbsolue = art.image_url
            ? `https://commande.laplateformedesvignerons.com${art.image_url}`
            : 'https://commande.laplateformedesvignerons.com/placeholder-wine.png';

        html += `
            <li style="padding: 12px 0; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center;">
                <!-- Miniature du produit -->
                <div style="margin-right: 15px; flex-shrink: 0;">
                    <img src="${imageAbsolue}" alt="Bouteille" style="height: 60px; width: auto; max-width: 45px; object-fit: contain; border-radius: 4px; border: 1px solid #e2e8f0; background-color: #ffffff; padding: 2px;" />
                </div>
                
                <!-- Détails du produit -->
                <div style="flex-grow: 1;">
                    <span style="color: #2d3748; font-weight: bold; font-size: 14px;">${art.nom}</span><br/>
                    <span style="color: #a0aec0; font-size: 11px; font-family: monospace;">Réf: #${art.numero_produit}</span>
                </div>
                
                <!-- Quantité -->
                <div style="flex-shrink: 0; margin-left: 10px;">
                    <span style="background-color: #edf2f7; color: #4a5568; padding: 4px 10px; border-radius: 6px; font-weight: bold; font-size: 12px; white-space: nowrap;">x ${art.quantite}</span>
                </div>
            </li>`;
    }

    html += `</ul></div>`;
    return html;
}

export function initCronPaniers() {
    cron.schedule('0 10 * * *', async () => {
        console.log('[CRON] Démarrage de l\'analyse des paniers...');

        try {
            await sql.begin(async (tx) => {
                const vieuxPaniers = await tx`
                    SELECT id_panier FROM panier 
                    WHERE mis_a_jour_le < NOW() - INTERVAL '45 days'
                `;
                if (vieuxPaniers.length > 0) {
                    const ids = vieuxPaniers.map(p => p.id_panier);
                    await tx`DELETE FROM ligne_panier WHERE id_panier = ANY(${ids})`;
                    await tx`DELETE FROM panier WHERE id_panier = ANY(${ids})`;
                    console.log(`[CRON] Nettoyage : ${vieuxPaniers.length} paniers expirés supprimés.`);
                }
            });

            const paniersARelancer = await sql`
                SELECT p.id_panier, p.mis_a_jour_le, p.relance_1_envoyee, p.relance_2_envoyee, u.email
                FROM panier p
                JOIN utilisateur u ON p.id_client = u.id_utilisateur
                WHERE u.accepte_relances = TRUE
            `;

            const now = new Date();

            for (const panier of paniersARelancer) {
                const dateMaj = new Date(panier.mis_a_jour_le);
                const diffTime = Math.abs(now - dateMaj);
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

                if ((diffDays >= 5 && diffDays < 21 && !panier.relance_1_envoyee) ||
                    (diffDays >= 21 && diffDays < 45 && !panier.relance_2_envoyee)) {

                    const articles = await sql`
                        SELECT lp.quantite, p.nom, p.numero_produit 
                        FROM ligne_panier lp
                        JOIN produit p ON lp.numero_produit = p.numero_produit
                        WHERE lp.id_panier = ${panier.id_panier}
                    `;

                    if (articles.length === 0) continue;

                    const listeArticlesHtml = genererTableauArticlesHtml(articles);

                    if (diffDays >= 5 && diffDays < 21 && !panier.relance_1_envoyee) {
                        try {
                            const mailOptions1 = await envoyerRelance1(panier.email, listeArticlesHtml);
                            await sendEmail(mailOptions1);
                            await sql`UPDATE panier SET relance_1_envoyee = TRUE WHERE id_panier = ${panier.id_panier}`;
                            console.log(`[CRON] Relance 1 envoyée à ${panier.email}`);
                        } catch (err) {
                            console.error(`[CRON] Erreur envoi relance 1 à ${panier.email}:`, err);
                        }
                    }

                    if (diffDays >= 21 && diffDays < 45 && !panier.relance_2_envoyee) {
                        try {
                            const mailOptions2 = await envoyerRelance2(panier.email, listeArticlesHtml);
                            await sendEmail(mailOptions2);
                            await sql`UPDATE panier SET relance_2_envoyee = TRUE WHERE id_panier = ${panier.id_panier}`;
                            console.log(`[CRON] Relance 2 envoyée à ${panier.email}`);
                        } catch (err) {
                            console.error(`[CRON] Erreur envoi relance 2 à ${panier.email}:`, err);
                        }
                    }
                }
            }
        } catch (error) {
            console.error('[CRON] Erreur globale lors de l\'analyse des paniers :', error);
        }
    });
}


// export async function testerMailsRelance() {
//     const emailTest = 'morales.ronan1200@gmail.com';
//     console.log(`[TEST] Démarrage du test d'e-mail de relance pour : ${emailTest}`);

//     try {
//         // 1. Récupération des articles spécifiques à ce compte test
//         const articles = await sql`
//             SELECT lp.quantite, p.nom, p.numero_produit, p.image_url
//             FROM ligne_panier lp
//             JOIN produit p ON lp.numero_produit = p.numero_produit
//             JOIN panier pan ON lp.id_panier = pan.id_panier
//             JOIN utilisateur u ON pan.id_client = u.id_utilisateur
//             WHERE u.email = ${emailTest}
//         `;

//         if (articles.length === 0) {
//             console.log(`[TEST] ERREUR : Le panier de ${emailTest} est vide. Ajoutez des articles en base pour voir le rendu.`);
//             return;
//         }

//         // 2. Génération du bloc HTML des articles
//         const listeArticlesHtml = genererTableauArticlesHtml(articles);

//         // 3. Envoi forcé de la Relance 1
//         console.log('[TEST] Expédition de la Relance 1 en cours...');
//         const mailOptions1 = await envoyerRelance1(emailTest, listeArticlesHtml);
//         await sendEmail(mailOptions1);

//         // 4. Envoi forcé de la Relance 2
//         console.log('[TEST] Expédition de la Relance 2 en cours...');
//         const mailOptions2 = await envoyerRelance2(emailTest, listeArticlesHtml);
//         await sendEmail(mailOptions2);

//         console.log('[TEST] ✅ Succès ! Les deux e-mails ont été envoyés.');

//     } catch (error) {
//         console.error('[TEST] ❌ Erreur lors de l\'envoi des e-mails de test :', error);
//     }
// }