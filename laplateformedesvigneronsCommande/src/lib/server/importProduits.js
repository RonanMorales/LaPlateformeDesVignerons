import fs from 'fs';
import * as ftp from "basic-ftp";
import { parse } from 'csv-parse/sync';
import sql from './db.js';
import { env } from '$env/dynamic/private';

const parsePrice = (val) => {
    if (!val) return 0;
    return parseFloat(val.toString().replace(',', '.').replace(/\s/g, '')) || 0;
};

export async function synchroniserCatalogue() {
    const client = new ftp.Client();
    const localPath = "./temp_produits.csv";

    try {
        console.log("Connexion au serveur FTP :", env.FTP_HOST);
        await client.access({
            host: env.FTP_HOST,
            user: env.FTP_USER,
            password: env.FTP_PASSWORD
        });

        await client.downloadTo(localPath, "produits.csv");
        client.close();

        const fileContent = fs.readFileSync(localPath, 'latin1');

        const records = parse(fileContent, {
            columns: true,
            skip_empty_lines: true,
            delimiter: ';',
            trim: true,
            relax_quotes: true,
            relax_column_count: true
        });

        console.log(`Fichier lu : ${records.length} lignes trouvées.`);
        let ajouts = 0;

        for (const r of records) {
            const getVal = (patterns) => {
                const key = Object.keys(r).find(k => patterns.some(p => k.includes(p)));
                return key ? r[key] : null;
            };

            const num = parseInt(getVal(['Num', 'Vitisoft']));
            const nom = getVal(['D', 'signation']);
            const stock = parseInt(getVal(['Stock'])) || 0;
            const taux_tva = parsePrice(getVal(['Taux TVA']));

            if (!num) continue;

            await sql`
                INSERT INTO produit (
                    numero_produit, 
                    nom, 
                    quantite,
                    tarif_pro_1, tarif_pro_2, tarif_pro_3, tarif_pro_4,
                    tarif_rev_1, tarif_rev_2, tarif_rev_3, tarif_rev_4,
                    taux_tva
                )
                VALUES (
                    ${num}, 
                    ${nom}, 
                    ${stock},
                    ${parsePrice(getVal(['ProFR1']))}, 
                    ${parsePrice(getVal(['ProFR2']))}, 
                    ${parsePrice(getVal(['ProFR3']))}, 
                    ${parsePrice(getVal(['ProFR4']))},
                    ${parsePrice(getVal(['RevFR1']))}, 
                    ${parsePrice(getVal(['RevFR2']))}, 
                    ${parsePrice(getVal(['RevFR3']))}, 
                    ${parsePrice(getVal(['RevFR4']))},
                    ${taux_tva}
                )
                ON CONFLICT (numero_produit) 
                DO UPDATE SET 
                    nom = EXCLUDED.nom,
                    quantite = EXCLUDED.quantite,
                    tarif_pro_1 = EXCLUDED.tarif_pro_1,
                    tarif_pro_2 = EXCLUDED.tarif_pro_2,
                    tarif_pro_3 = EXCLUDED.tarif_pro_3,
                    tarif_pro_4 = EXCLUDED.tarif_pro_4,
                    tarif_rev_1 = EXCLUDED.tarif_rev_1,
                    tarif_rev_2 = EXCLUDED.tarif_rev_2,
                    tarif_rev_3 = EXCLUDED.tarif_rev_3,
                    tarif_rev_4 = EXCLUDED.tarif_rev_4,
                    taux_tva = EXCLUDED.taux_tva
            `;
            ajouts++;
        }

        console.log(`Synchronisation réussie : ${ajouts} produits mis à jour.`);
        if (fs.existsSync(localPath)) fs.unlinkSync(localPath);

    } catch (err) {
        console.error("[CRON] Erreur :", err);
    }
}