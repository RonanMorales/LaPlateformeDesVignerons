import { synchroniserCatalogue } from '$lib/server/importProduits.js';
import sql from '$lib/server/db.js';

/** @type {import('./$types').PageServerLoad} */
export async function load() {
    try {
        const [totalRes] = await sql`SELECT COUNT(*) FROM produit`;
        const [activeRes] = await sql`SELECT COUNT(*) FROM produit WHERE actif = true`;

        const now = new Date();
        const nextRun = new Date();
        nextRun.setHours(2, 0, 0, 0);

        if (now >= nextRun) {
            nextRun.setDate(nextRun.getDate() + 1);
        }

        const diffMs = nextRun - now;
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

        return {
            totalProduits: parseInt(totalRes.count) || 0,
            activeProduits: parseInt(activeRes.count) || 0,
            nextRunIn: { hours: diffHours, minutes: diffMinutes }
        };
    } catch (err) {
        console.error("Erreur chargement stats import:", err);
        return {
            totalProduits: 0,
            activeProduits: 0,
            nextRunIn: { hours: 0, minutes: 0 }
        };
    }
}

/** @type {import('./$types').Actions} */
export const actions = {
    lancerImport: async () => {
        try {
            await synchroniserCatalogue();
            return {
                success: true,
                message: "La synchronisation du catalogue avec Vitisoft a été effectuée avec succès."
            };
        } catch (err) {
            console.error("Erreur action import:", err);
            return { success: false, error: err instanceof Error ? err.message : "Erreur inconnue" };
        }
    }
};