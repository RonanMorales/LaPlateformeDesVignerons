import { exporterToutesLesCommandesEnAttente } from '$lib/server/exportCommande.js';
import sql from '$lib/server/db.js';

/** @type {import('./$types').PageServerLoad} */
export async function load() {
    const commandesAExporter = await sql`
        SELECT c.numero_commande, c.date_heure_commande, c.montant_total, u.email as client_email
        FROM commande c
        JOIN utilisateur u ON c.id_client = u.id_utilisateur
        WHERE c.transmis_ftp = false
        ORDER BY c.date_heure_commande ASC
    `;

    const historiqueExports = await sql`
        SELECT c.numero_commande, c.date_heure_commande, c.montant_total, u.email as client_email
        FROM commande c
        JOIN utilisateur u ON c.id_client = u.id_utilisateur
        WHERE c.transmis_ftp = true
        ORDER BY c.date_heure_commande DESC
        LIMIT 10
    `;

    const now = new Date();
    const nextRun = new Date();
    const currentHour = now.getHours();
    const nextHour = currentHour + (2 - (currentHour % 2));
    nextRun.setHours(nextHour, 0, 0, 0);

    const diffMs = nextRun - now;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    return {
        commandes: commandesAExporter,
        historique: historiqueExports,
        nextRunIn: { hours: diffHours, minutes: diffMinutes }
    };
}

/** @type {import('./$types').Actions} */
export const actions = {
    lancerExport: async () => {
        try {
            await exporterToutesLesCommandesEnAttente();
            return {
                success: true,
                message: "L'exportation des nouvelles commandes vers le serveur FTP logistique a été traitée."
            };
        } catch (err) {
            console.error("Erreur action export:", err);
            return { success: false, error: err instanceof Error ? err.message : "Erreur technique d'exportation" };
        }
    }
};