import sql from '$lib/server/db.js';
import { ID_PRODUIT_SAUT_PALIER, PALIERS_QUANTITE } from '$lib/constants.js';

const CATEGORIES_EXCLUES = [2, 3, 18];

export function getPalierTarif(totalBouteilles) {
    let palier = 1;
    for (let index = 0; index < PALIERS_QUANTITE.length; index += 1) {
        if (totalBouteilles >= PALIERS_QUANTITE[index]) palier = index + 1;
    }
    return palier;
}

export async function getGroupesTarifDegressif(numeroProduits) {
    const ids = [...new Set(numeroProduits.map(Number).filter(Number.isInteger))];
    if (ids.length === 0) return new Map();

    const rows = await sql`
        WITH RECURSIVE categories_produit AS (
            SELECT pc.numero_produit, c.id_categorie, c.nom, c.parent_id
            FROM produit_categorie pc
            JOIN categorie c ON c.id_categorie = pc.id_categorie
            WHERE pc.numero_produit = ANY(${ids})

            UNION ALL

            SELECT cp.numero_produit, parent.id_categorie, parent.nom, parent.parent_id
            FROM categories_produit cp
            JOIN categorie parent ON parent.id_categorie = cp.parent_id
        )
        , groupes_exclus AS (
            SELECT DISTINCT ON (numero_produit) numero_produit, id_categorie
            FROM categories_produit
            WHERE id_categorie = ANY(${CATEGORIES_EXCLUES})
            ORDER BY numero_produit, id_categorie
        )
        SELECT p.numero_produit,
               p.numero_produit <> ${ID_PRODUIT_SAUT_PALIER}
               AND COALESCE(p.eligible_tarif_degressif, FALSE)
               AND ge.numero_produit IS NULL AS eligible_tarif_degressif,
               ge.id_categorie AS categorie_palier_exclue
        FROM produit p
        LEFT JOIN groupes_exclus ge ON ge.numero_produit = p.numero_produit
        WHERE p.numero_produit = ANY(${ids})
    `;

    return new Map(
        rows.map((row) => [
            Number(row.numero_produit),
            {
                eligible: row.eligible_tarif_degressif,
                categorieExclue: row.categorie_palier_exclue === null
                    ? null
                    : Number(row.categorie_palier_exclue)
            }
        ])
    );
}
