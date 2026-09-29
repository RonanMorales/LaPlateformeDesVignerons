import sql from '$lib/server/db.js';
import { fail, redirect } from '@sveltejs/kit';
import { CodeTarif } from '$lib/constants.js';
import { sendEmail } from '$lib/server/mailer.js';
import { envoyerEmailBienvenue } from '$lib/server/email.js';
import bcrypt from 'bcrypt';
import crypto from 'crypto';

/** @type {import('./$types').PageServerLoad} */
export async function load({ locals }) {
    if (!locals.user || locals.user.role !== 'ADMIN') {
        throw redirect(302, '/connexion');
    }
    return {};
}

async function creeEtInviteClient(sqlClient, { email, codeTarif, tauxRemise, origin }) {
    const cleanEmail = email.trim().toLowerCase();
    const [existing] = await sqlClient`SELECT id_utilisateur FROM utilisateur WHERE email = ${cleanEmail}`;

    if (existing) {
        return { success: false, reason: `L'adresse ${cleanEmail} est déjà rattachée à un compte.` };
    }

    const tempPassword = crypto.randomBytes(8).toString('hex');
    const hashed = await bcrypt.hash(tempPassword, 10);

    const [newUser] = await sqlClient`
        INSERT INTO utilisateur (email, mot_de_passe)
        VALUES (${cleanEmail}, ${hashed})
        RETURNING id_utilisateur
    `;

    await sqlClient`
        INSERT INTO client (id_utilisateur, code_tarif)
        VALUES (${newUser.id_utilisateur}, ${codeTarif})
    `;

    await sqlClient`
        INSERT INTO remise_client_taux (id_utilisateur, taux_remise)
        VALUES (${newUser.id_utilisateur}, ${tauxRemise || 0})
    `;

    await sqlClient`
        INSERT INTO statut_compte(id_utilisateur, type, message) 
        VALUES(${newUser.id_utilisateur}, 'ACTIF', '')
    `;

    const token = crypto.randomUUID();
    await sqlClient`
        INSERT INTO password_reset (id_utilisateur, token, expire_at)
        VALUES (${newUser.id_utilisateur}, ${token}, NOW() + INTERVAL '99 years')
    `;

    const lienActivation = `${origin}/reset-password/${token}`;

    const mailOptions = await envoyerEmailBienvenue(cleanEmail, lienActivation);

    return { success: true, mailOptions };
}

function parseCSVFullText(text, delimiter) {
    const lines = [];
    let currentLine = [];
    let currentField = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === '"') {
            if (inQuotes && text[i + 1] === '"') {
                currentField += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === delimiter && !inQuotes) {
            currentLine.push(currentField.trim());
            currentField = '';
        } else if ((char === '\r' || char === '\n') && !inQuotes) {
            currentLine.push(currentField.trim());
            if (currentLine.some(f => f !== '')) {
                lines.push(currentLine);
            }
            currentLine = [];
            currentField = '';
            if (char === '\r' && text[i + 1] === '\n') {
                i++;
            }
        } else {
            currentField += char;
        }
    }
    if (currentField !== '' || currentLine.length > 0) {
        currentLine.push(currentField.trim());
        if (currentLine.some(f => f !== '')) lines.push(currentLine);
    }
    return lines;
}

/** @type {import('./$types').Actions} */
export const actions = {
    ajouterManuel: async ({ request, url }) => {
        const data = await request.formData();
        const email = data.get('email');
        const codeTarif = data.get('code_tarif');
        const tauxRemise = parseFloat(data.get('taux_remise')) || 0;

        if (!email || !codeTarif) {
            return fail(400, { success: false, error: 'L\'email et le code tarif sont requis.' });
        }

        try {
            let res;

            // 1. Écriture en base de données (Ultra rapide, sans timeout)
            await sql.begin(async (tx) => {
                res = await creeEtInviteClient(tx, { email, codeTarif, tauxRemise, origin: url.origin });
            });

            if (!res.success) return fail(400, { success: false, error: res.reason });

            // 2. Envoi de l'e-mail HORS de la transaction
            if (res.mailOptions) {
                try {
                    await sendEmail(res.mailOptions);
                } catch (e) {
                    console.error("Erreur d'envoi SMTP :", e);
                    return { success: true, message: `Le compte pour ${email} a bien été créé, mais l'e-mail d'invitation n'a pas pu être envoyé.` };
                }
            }

            return { success: true, message: `Le compte pour ${email} a été créé avec sa remise de ${tauxRemise}%.` };
        } catch (err) {
            console.error(err);
            return fail(500, { success: false, error: 'Erreur technique serveur.' });
        }
    },

    importerFichier: async ({ request, url }) => {
        const data = await request.formData();
        const file = data.get('fichier_clients');

        if (!file || !(file instanceof File) || file.size === 0) {
            return fail(400, { success: false, error: 'Veuillez soumettre un fichier valide.' });
        }

        try {
            const rawText = await file.text();
            const cleanText = rawText.replace(/^\uFEFF/, '');
            const premiereLigne = cleanText.split(/[\r\n]+/)[0] || '';
            const delimiter = premiereLigne.includes(';') ? ';' : ',';
            const parsedRows = parseCSVFullText(cleanText, delimiter);

            if (parsedRows.length <= 1) {
                return fail(400, { success: false, error: 'Le fichier ne contient aucune ligne de données.' });
            }

            const headers = parsedRows[0].map(h =>
                h.toLowerCase()
                    .replace(/[\r\n]+/g, ' ')
                    .replace(/\s+/g, ' ')
                    .trim()
            );
            const emailIdx = headers.findIndex(h => h.includes('adresse mail') || h === 'email' || h === 'mail');
            const serifIdx = headers.findIndex(h => h === 'tarif');
            const remiseIdx = headers.findIndex(h => h.includes('remise'));

            if (emailIdx === -1 || serifIdx === -1) {
                return fail(400, {
                    success: false,
                    error: "Colonnes introuvables. Le fichier doit contenir les en-têtes 'Tarif' et 'Adresse Mail'."
                });
            }

            let successCount = 0;
            let errorsReport = [];

            for (let i = 1; i < parsedRows.length; i++) {
                const row = parsedRows[i];
                if (row.length <= Math.max(emailIdx, serifIdx)) continue;

                const rawEmailField = row[emailIdx];
                const rawTarifField = row[serifIdx];
                const rawRemiseField = (remiseIdx !== -1 && row[remiseIdx] !== undefined) ? row[remiseIdx].trim() : '0';

                if (!rawEmailField || !rawTarifField) continue;

                const emails = rawEmailField.split(';').map(e => e.trim()).filter(Boolean);
                let codeTarif = CodeTarif.PRO_FRANCO;
                if (rawTarifField.toUpperCase().includes('REV')) {
                    codeTarif = CodeTarif.REVENDEURS_FRANCO;
                } else if (rawTarifField.toUpperCase().includes('PRO')) {
                    codeTarif = CodeTarif.PRO_FRANCO;
                }

                let tauxRemise = 0;
                if (rawRemiseField && rawRemiseField !== '0' && rawRemiseField !== '') {
                    let cleanRemise = rawRemiseField.replace('%', '').trim();
                    cleanRemise = cleanRemise.replace(',', '.');
                    let parsedPrice = parseFloat(cleanRemise) || 0;
                    if (parsedPrice > 0 && parsedPrice < 1) {
                        tauxRemise = parsedPrice * 100;
                    } else {
                        tauxRemise = parsedPrice;
                    }
                }

                for (const email of emails) {
                    if (!email.includes('@')) {
                        errorsReport.push(`Ligne ${i + 1}: Adresse e-mail invalide (${email})`);
                        continue;
                    }
                    try {
                        let result;

                        await sql.begin(async (tx) => {
                            result = await creeEtInviteClient(tx, { email, codeTarif, tauxRemise, origin: url.origin });
                        });

                        if (result.success) {
                            successCount++;

                            if (result.mailOptions) {
                                try {
                                    await sendEmail(result.mailOptions);
                                } catch (e) {
                                    console.error(`Erreur d'envoi d'e-mail pour ${email} :`, e);
                                    errorsReport.push(`Ligne ${i + 1} (${email}): Compte créé mais échec d'envoi de l'email.`);
                                }
                            }
                        } else {
                            errorsReport.push(`Ligne ${i + 1} (${email}): ${result.reason}`);
                        }
                    } catch (rowError) {
                        errorsReport.push(`Ligne ${i + 1} (${email}): Échec d'écriture en base.`);
                    }
                }
            }

            return {
                success: true,
                importReport: {
                    totalLinesProcessed: parsedRows.length - 1,
                    successCount,
                    errors: errorsReport
                }
            };
        } catch (err) {
            console.error('Erreur import global:', err);
            return fail(500, { success: false, error: 'Échec critique lors de l\'analyse du document.' });
        }
    }
};