import sql from '$lib/server/db';

export async function GET({ url }) {

    const produits = await sql`SELECT numero_produit FROM produit WHERE actif = TRUE`;
    const baseUrl = "https://www.commande.laplateformedesvignerons.com";
    const today = new Date().toISOString().split('T')[0]; // Format : YYYY-MM-DD

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">

        <url>
            <loc>${baseUrl}/</loc>
            <lastmod>${today}</lastmod>
            <changefreq>daily</changefreq>
            <priority>1.0</priority>
        </url>
        
        <url>
            <loc>${baseUrl}/contact</loc>
            <lastmod>${today}</lastmod>
            <changefreq>monthly</changefreq>
            <priority>0.7</priority>
        </url>

        <url>
            <loc>${baseUrl}/mentions-legales</loc>
            <lastmod>${today}</lastmod>
            <changefreq>monthly</changefreq>
            <priority>0.3</priority>
        </url>
        <url>
            <loc>${baseUrl}/politique-de-confidentialite</loc>
            <lastmod>${today}</lastmod>
            <changefreq>monthly</changefreq>
            <priority>0.3</priority>
        </url>
        <url>
            <loc>${baseUrl}/gestion-des-cookies</loc>
            <lastmod>${today}</lastmod>
            <changefreq>monthly</changefreq>
            <priority>0.3</priority>
        </url>
        ${produits.map(p => `
        <url>
            <loc>${baseUrl}/produit/${p.numero_produit}</loc>
            <changefreq>weekly</changefreq>
            <priority>0.8</priority>
        </url>`).join('')}
    </urlset>`.trim();

    return new Response(sitemap, {
        headers: {
            'Content-Type': 'application/xml',
            'Cache-Control': 'public, max-age=3600'
        }
    });
}