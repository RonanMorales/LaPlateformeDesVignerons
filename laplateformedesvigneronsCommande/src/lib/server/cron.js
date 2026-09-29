import cron from 'node-cron';
import { synchroniserCatalogue } from './importProduits.js';
import { exporterToutesLesCommandesEnAttente } from './exportCommande.js';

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