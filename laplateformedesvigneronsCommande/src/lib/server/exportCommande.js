// exportCommande.js
import fs from 'fs';
import path from 'path';
import os from 'os';
import * as ftp from "basic-ftp";
import sql from './db.js';
import { env } from '$env/dynamic/private';

/**
 * @param {number} numeroCommande 
 */
export async function exporterCommandeVersFTP(numeroCommande) {
    const clientFtp = new ftp.Client();

    try {
        const lignes = await sql`
            WITH TotalCommande AS (
                SELECT numero_commande, SUM(total_ht) as total_ht_commande
                FROM ligne_commande
                GROUP BY numero_commande
            )
            SELECT 
                c.numero_commande,
                u.email AS mail_client,
                'LACCORDDIVIN_' || c.numero_commande AS reference_commande_client,
                TO_CHAR(c.date_heure_commande, 'YYYY-MM-DD HH24:MI:SS') AS date_heure_commande,
                c.frais_livraison AS montant_livraison,
                c.transporteur,
                tc.total_ht_commande AS total_ht,
                ROW_NUMBER() OVER(ORDER BY lc.id_ligne_commande ASC) AS numero_ligne,
                lc.numero_produit AS numero_produit_vitisoft,
                p.nom AS designation,
                lc.quantite,
                lc.taux_tva,
                lc.prix_unitaire_ht_final AS prix_unitaire,
                lc.prix_unitaire_ht_brut AS prix_unitaire_sans_remise,
                lc.montant_remise_unitaire,
                lc.total_ht AS total_ht_ligne
            FROM commande c
            JOIN utilisateur u ON c.id_client = u.id_utilisateur
            JOIN ligne_commande lc ON c.numero_commande = lc.numero_commande
            JOIN produit p ON lc.numero_produit = p.numero_produit
            JOIN TotalCommande tc ON c.numero_commande = tc.numero_commande
            WHERE c.numero_commande = ${numeroCommande}
            ORDER BY lc.id_ligne_commande ASC;
        `;

        if (lignes.length === 0) {
            throw new Error(`Aucune ligne trouvée pour la commande n°${numeroCommande}`);
        }

        const enTetes = [
            "numéro_commande", "mail_client", "reference_commande_client", "date_heure_commande",
            "montant_livraison", "transporteur", "Total_HT", "numéro_ligne", "numéro_produit_vitisoft",
            "quantité", "taux_tva", "prix_unitaire", "prix_unitaire_sans_remise",
            "montant_remise_unitaire", "total_ht_ligne"
        ];
        const lignesCSV = lignes.map(ligne => {
            return [
                ligne.numero_commande,
                ligne.mail_client,
                ligne.reference_commande_client,
                ligne.date_heure_commande,
                ligne.montant_livraison,
                ligne.transporteur,
                ligne.total_ht,
                ligne.numero_ligne,
                ligne.numero_produit_vitisoft,
                ligne.quantite,
                ligne.taux_tva,
                ligne.prix_unitaire,
                ligne.prix_unitaire_sans_remise,
                ligne.montant_remise_unitaire,
                ligne.total_ht_ligne
            ].join(';');
        });

        const contenuCSV = [enTetes.join(';'), ...lignesCSV].join('\r\n');

        const nomFichier = `commande_${numeroCommande}_${Date.now()}.csv`;
        const cheminLocal = path.join(os.tmpdir(), nomFichier);
        fs.writeFileSync(cheminLocal, contenuCSV, 'utf-8');

        await clientFtp.access({
            host: env.FTP_COMMANDE_HOST,
            user: env.FTP_COMMANDE_USER,
            password: env.FTP_COMMANDE_PASSWORD,
            secure: false
        });

        const cheminDistant = `${nomFichier}`;
        await clientFtp.uploadFrom(cheminLocal, cheminDistant);

        fs.unlinkSync(cheminLocal);

        return { success: true, message: `Commande ${numeroCommande} exportée avec succès.` };

    } catch (erreur) {
        console.error(`Erreur lors de l'export FTP de la commande ${numeroCommande}:`, erreur);
        return { success: false, error: erreur.message };
    } finally {
        clientFtp.close();
    }
}

export async function exporterToutesLesCommandesEnAttente() {
    try {
        const commandesEnAttente = await sql`
            SELECT numero_commande 
            FROM commande 
            WHERE transmis_ftp = false
        `;

        if (commandesEnAttente.length === 0) {
            console.log("Aucune nouvelle commande à exporter.");
            return;
        }

        console.log(`${commandesEnAttente.length} commande(s) à exporter trouvée(s).`);

        for (const cmd of commandesEnAttente) {
            const resultat = await exporterCommandeVersFTP(cmd.numero_commande);

            if (resultat.success) {
                await sql`
                    UPDATE commande 
                    SET transmis_ftp = true 
                    WHERE numero_commande = ${cmd.numero_commande}
                `;
                console.log(`Commande ${cmd.numero_commande} transmise.`);
            } else {
                console.error(`Échec pour la commande ${cmd.numero_commande}`);
            }
        }
    } catch (erreur) {
        console.error("Erreur globale lors du traitement des commandes en attente :", erreur);
    }
}