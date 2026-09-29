import sql from '$lib/server/db.js';
import { error, fail } from '@sveltejs/kit';
import fs from 'node:fs/promises';
import path from 'node:path';

/** @type {import('./$types').PageServerLoad} */
export async function load({ params }) {
    const id = params.id;

    try {
        const [produit] = await sql`
			SELECT * FROM produit WHERE numero_produit = ${id}
		`;

        if (!produit) {
            throw error(404, { message: 'Produit non trouvé' });
        }

        const allCategories = await sql`
			SELECT id_categorie, nom, parent_id, est_cochable, ordre 
			FROM categorie 
			ORDER BY ordre ASC`;

        const currentRelations = await sql`
            SELECT id_categorie FROM produit_categorie WHERE numero_produit = ${id}
        `;
        const checkedCategoryIds = currentRelations.map(r => r.id_categorie) || [];

        const allPromotions = await sql`SELECT id_promotion, nom_promo FROM promotion ORDER BY nom_promo ASC`;

        return {
            produit,
            categories: allCategories,
            checkedCategoryIds,
            promotions: allPromotions
        };
    } catch (err) {
        console.error('Erreur chargement produit:', err);
        throw error(500, { message: 'Erreur interne du serveur' });
    }
}

/** @type {import('./$types').Actions} */
export const actions = {
    modifier: async ({ request, params }) => {
        const id = params.id;
        const data = await request.formData();

        const cuvee = data.get('cuvee') || '';
        const domaine = data.get('domaine') || '';
        const appellation = data.get('appellation') || '';
        const type_vin = data.get('type_vin') || '';
        const cepage = data.get('cepage') || '';
        const viti_vinit = data.get('viti_vinit') || '';
        const garde = data.get('garde') || '';
        const saison = data.get('saison') || '';
        const profil_degustatif = data.get('profil_degustatif') || '';
        const accord_mets_vins = data.get('accord_mets_vins') || '';
        const conseil_informations = data.get('conseil_informations') || '';

        const vente_unite = data.has('vente_unite');
        const vente_douzaine = data.has('vente_douzaine');
        const incontournable = data.has('incontournable');
        const nouveaute = data.has('nouveaute');
        const actif = data.has('actif');
        const eligible_remise_speciale = data.has('eligible_remise_speciale');
        const eligible_tarif_degressif = data.has('eligible_tarif_degressif');
        const selectedCategories = data.getAll('categories').map(Number);

        const id_promotion = data.get('id_promotion') ? Number(data.get('id_promotion')) : null;

        if (appellation.length > 255) {
            return fail(400, { success: false, error: "L'appellation est trop longue (maximum 255 caractères)." });
        }
        if (type_vin.length > 100) {
            return fail(400, { success: false, error: "Le type de vin est trop long (maximum 100 caractères)." });
        }
        if (cepage.length > 255) {
            return fail(400, { success: false, error: "Le cépage est trop long (maximum 255 caractères)." });
        }
        if (viti_vinit.length > 255) {
            return fail(400, { success: false, error: "Le champ Viti/Vinit est trop long (maximum 255 caractères)." });
        }
        if (garde.length > 100) {
            return fail(400, { success: false, error: "Le champ Garde est trop long (maximum 100 caractères)." });
        }
        if (saison.length > 100) {
            return fail(400, { success: false, error: "La saison est trop longue (maximum 100 caractères)." });
        }

        const imageFile = data.get('image_file');
        let image_url = data.get('current_image_url') || '';

        if (imageFile && imageFile instanceof File && imageFile.size > 0) {
            const MAX_SIZE = 3 * 1024 * 1024;
            if (imageFile.size > MAX_SIZE) {
                return fail(400, { success: false, error: "L'image est trop lourde. (Max 3 Mo)." });
            }

            try {
                const cleanFileName = imageFile.name.replace(/\s+/g, '-');
                const uploadFolder = path.join(process.cwd(), 'uploads', 'images', 'bouteilles');
                await fs.mkdir(uploadFolder, { recursive: true });
                const finalFilePath = path.join(uploadFolder, cleanFileName);

                const arrayBuffer = await imageFile.arrayBuffer();
                await fs.writeFile(finalFilePath, Buffer.from(arrayBuffer));
                image_url = `/images/bouteilles/${cleanFileName}`;
            } catch (err) {
                console.error("Erreur image :", err);
                return fail(500, { success: false, error: "Impossible de sauvegarder le fichier image." });
            }
        }

        try {
            await sql.begin(async (sql) => {
                await sql`
					UPDATE produit 
					SET 
						image_url = ${image_url},
						cuvee = ${cuvee},
						domaine = ${domaine},
						appellation = ${appellation},
						type_vin = ${type_vin},
						cepage = ${cepage},
						viti_vinit = ${viti_vinit},
						garde = ${garde},
						saison = ${saison},
						profil_degustatif = ${profil_degustatif},
						accord_mets_vins = ${accord_mets_vins},
						conseil_informations = ${conseil_informations},
						vente_unite = ${vente_unite},
                        vente_douzaine = ${vente_douzaine},
						actif = ${actif},
						eligible_remise_speciale = ${eligible_remise_speciale},
                        eligible_tarif_degressif = ${eligible_tarif_degressif},
                        date_mise_nouveaute = CASE 
                            WHEN ${nouveaute}::boolean = TRUE AND nouveaute = FALSE THEN NOW()
                            WHEN ${nouveaute}::boolean = FALSE THEN NULL 
                            ELSE date_mise_nouveaute 
                        END,
                        nouveaute = ${nouveaute},
                        date_mise_incontournable = CASE 
                            WHEN ${incontournable}::boolean = TRUE AND incontournable = FALSE THEN NOW()
                            WHEN ${incontournable}::boolean = FALSE THEN NULL 
                            ELSE date_mise_incontournable 
                        END,
                        incontournable = ${incontournable},
                        date_mise_promotion = CASE 
                            WHEN ${id_promotion}::integer IS NOT NULL AND (id_promotion IS NULL OR id_promotion != ${id_promotion}::integer) THEN NOW()
                            WHEN ${id_promotion}::integer IS NULL THEN NULL
                            ELSE date_mise_promotion 
                        END,
                        id_promotion = ${id_promotion}
					WHERE numero_produit = ${id}
				`;

                await sql`DELETE FROM produit_categorie WHERE numero_produit = ${id}`;

                if (selectedCategories.length > 0) {
                    const rowsToInsert = selectedCategories.map(catId => [id, catId]);
                    await sql`
                        INSERT INTO produit_categorie (numero_produit, id_categorie) 
                        VALUES ${sql(rowsToInsert)}
                    `;
                }
            });

            return { success: true, message: 'Fiche produit mise à jour avec succès.' };
        } catch (err) {
            console.error('Erreur SQL:', err);
            return fail(500, { success: false, error: 'Une erreur est survenue lors de la sauvegarde.' });
        }
    },
    supprimer: async ({ params }) => {
        const id = params.id;
        try {
            await sql.begin(async (sql) => {
                await sql`DELETE FROM produit_categorie WHERE numero_produit = ${id}`;
                await sql`DELETE FROM ligne_panier WHERE numero_produit = ${id}`;
                await sql`DELETE FROM produit WHERE numero_produit = ${id}`;
            });
            return { success: true };
        } catch (err) {
            console.error('Erreur lors de la suppression :', err);
            if (err.code === '23503') {
                return fail(400, {
                    success: false,
                    error: "Ce produit apparaît dans des commandes passées. Décochez plutôt la case 'Actif' pour le masquer du site."
                });
            }
            return fail(500, { success: false, error: 'Erreur interne lors de la suppression.' });
        }
    }
};