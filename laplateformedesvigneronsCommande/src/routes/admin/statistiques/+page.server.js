import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') {
        throw redirect(302, '/connexion');
    }

    try {
        const kpisQuery = sql`
            SELECT 
                COALESCE(SUM(montant_total), 0) as ca_total,
                COUNT(numero_commande) as nb_commandes,
                COALESCE(AVG(montant_total), 0) as panier_moyen,
                COALESCE((SELECT SUM(quantite) FROM ligne_commande lc JOIN commande co ON lc.numero_commande = co.numero_commande WHERE co.statut != 'ANNULER'), 0) as total_bouteilles
            FROM commande 
            WHERE statut != 'ANNULER'
        `;

        const topVentesQuery = sql`
            SELECT p.numero_produit, p.nom, p.image_url, 
                   SUM(lc.quantite) as total_bouteilles,
                   SUM(lc.total_ht) as total_ca
            FROM ligne_commande lc
            JOIN produit p ON lc.numero_produit = p.numero_produit
            JOIN commande c ON lc.numero_commande = c.numero_commande
            WHERE c.statut != 'ANNULER'
            GROUP BY p.numero_produit, p.nom, p.image_url
            ORDER BY total_bouteilles DESC
            LIMIT 10
        `;

        const alertesStockQuery = sql`
            SELECT numero_produit, nom, quantite, image_url
            FROM produit
            WHERE actif = TRUE AND quantite <= 36
            ORDER BY quantite ASC
            LIMIT 10
        `;

        const fraisPortQuery = sql`
            SELECT 
                COUNT(*) FILTER (WHERE frais_livraison > 0) as nb_avec_frais,
                COUNT(*) FILTER (WHERE frais_livraison = 0) as nb_franco,
                COALESCE(SUM(frais_livraison), 0) as total_frais_port
            FROM commande
            WHERE statut != 'ANNULER'
        `;

        const suiviFtpQuery = sql`
            SELECT 
                COUNT(*) FILTER (WHERE transmis_ftp = TRUE) as synchronisees,
                COUNT(*) FILTER (WHERE transmis_ftp = FALSE) as en_attente
            FROM commande
            WHERE statut != 'ANNULER'
        `;

        const topClientsQuery = sql`
            SELECT u.email, 
                   COUNT(c.numero_commande) as total_commandes,
                   SUM(c.montant_total) as cumul_achats
            FROM commande c
            JOIN utilisateur u ON c.id_client = u.id_utilisateur
            WHERE c.statut != 'ANNULER'
            GROUP BY u.email
            ORDER BY cumul_achats DESC
            LIMIT 10
        `;

        const recherchesInfructueusesQuery = sql`
            SELECT terme_recherche, COUNT(*) as occurrence
            FROM historique_recherche
            WHERE nb_resultats = 0
            GROUP BY terme_recherche
            ORDER BY occurrence DESC
            LIMIT 10
        `;

        const repartitionTarifsQuery = sql`
            SELECT c.code_tarif,
                   COUNT(DISTINCT co.numero_commande) as commandes_count,
                   SUM(co.montant_total) as ca_branche
            FROM commande co
            JOIN client c ON co.id_client = c.id_utilisateur
            WHERE co.statut != 'ANNULER'
            GROUP BY c.code_tarif
        `;

        const paniersProduitsQuery = sql`
            SELECT p.numero_produit, p.nom, p.image_url, p.quantite as stock_actuel,
                   SUM(lp.quantite) as quantite_dans_paniers,
                   COUNT(DISTINCT pan.id_client) as nb_paniers_actifs
            FROM ligne_panier lp
            JOIN panier pan ON lp.id_panier = pan.id_panier
            JOIN produit p ON lp.numero_produit = p.numero_produit
            GROUP BY p.numero_produit, p.nom, p.image_url, p.quantite
            ORDER BY quantite_dans_paniers DESC
        `;

        const paniersDetailsQuery = sql`
            SELECT u.email, p.nom as produit_nom, p.numero_produit, lp.quantite, p.image_url
            FROM ligne_panier lp
            JOIN panier pan ON lp.id_panier = pan.id_panier
            JOIN utilisateur u ON pan.id_client = u.id_utilisateur
            JOIN produit p ON lp.numero_produit = p.numero_produit
            ORDER BY pan.id_client ASC, p.nom ASC
        `;

        const activeCartsQuery = sql`
            SELECT u.email, pan.id_panier, pan.mis_a_jour_le,
                   SUM(lp.quantite) as total_bouteilles,
                   SUM(lp.total_ht) as total_ht
            FROM panier pan
            JOIN utilisateur u ON pan.id_client = u.id_utilisateur
            JOIN ligne_panier lp ON pan.id_panier = lp.id_panier
            GROUP BY u.email, pan.id_panier, pan.mis_a_jour_le
            ORDER BY pan.mis_a_jour_le DESC
        `;

        const [
            kpis, topVentes, alertesStock, fraisPort, suiviFtp,
            topClients, recherchesInfructueuses, repartitionTarifs,
            paniersProduits, paniersDetails, activeCarts
        ] = await Promise.all([
            kpisQuery, topVentesQuery, alertesStockQuery, fraisPortQuery, suiviFtpQuery,
            topClientsQuery, recherchesInfructueusesQuery, repartitionTarifsQuery,
            paniersProduitsQuery, paniersDetailsQuery, activeCartsQuery
        ]);

        return {
            stats: {
                kpis: kpis[0],
                topVentes,
                alertesStock,
                fraisPort: fraisPort[0],
                suiviFtp: suiviFtp[0],
                topClients,
                recherchesInfructueuses,
                repartitionTarifs,
                paniersProduits,
                paniersDetails,
                activeCarts
            }
        };

    } catch (error) {
        console.error("Erreur d'extraction des statistiques :", error);
        return { error: "Impossible de gérer le registre analytique." };
    }
}

/** @type {import('./$types').Actions} */
export const actions = {
    viderPanierClient: async ({ request, locals }) => {
        if (!locals.user || locals.user.role !== 'ADMIN') {
            return fail(403, { error: 'Non autorisé' });
        }

        const data = await request.formData();
        const idPanier = data.get('id_panier');

        if (!idPanier) {
            return fail(400, { error: 'Identifiant de panier manquant.' });
        }

        try {
            await sql.begin(async (tx) => {
                await tx`DELETE FROM ligne_panier WHERE id_panier = ${idPanier}`;
                await tx`DELETE FROM panier WHERE id_panier = ${idPanier}`;
            });
            return { message: 'Le panier de ce client a été vidé avec succès.' };
        } catch (error) {
            console.error("Erreur suppression panier :", error);
            return fail(500, { error: 'Erreur technique lors de la suppression du panier.' });
        }
    }
};