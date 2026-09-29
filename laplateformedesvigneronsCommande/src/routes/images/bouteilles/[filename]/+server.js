import fs from 'node:fs/promises';
import path from 'node:path';
import { error } from '@sveltejs/kit';

/** @type {import('./$types').RequestHandler} */
export async function GET({ params }) {
    const { filename } = params;

    const filePath = path.join(process.cwd(), 'uploads', 'images', 'bouteilles', filename);

    try {
        const fileBuffer = await fs.readFile(filePath);

        const ext = path.extname(filename).toLowerCase();
        let contentType = 'image/jpeg';
        if (ext === '.png') contentType = 'image/png';
        else if (ext === '.webp') contentType = 'image/webp';
        else if (ext === '.gif') contentType = 'image/gif';
        else if (ext === '.svg') contentType = 'image/svg+xml';

        return new Response(fileBuffer, {
            headers: { 'Content-Type': contentType }
        });
    } catch (err) {
        throw error(500, {
            message: `👉 ROUTE ACCESSIBLE ! Mais Node n'a pas trouvé le fichier. Il a cherché au chemin exact : ${filePath}. Erreur système : ${err.message}`
        });
    }
}