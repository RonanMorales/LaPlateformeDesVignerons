import sql from '$lib/server/db';
import bcrypt from 'bcrypt';
import { fail, redirect } from '@sveltejs/kit';
import { requestPasswordReset } from '$lib/server/auth';
import jwt from 'jsonwebtoken';
import { env } from '$env/dynamic/private';

export const actions = {
    login: async ({ request, cookies }) => {
        const data = await request.formData();
        const email = data.get('email')?.toString().trim().toLowerCase();
        const password = data.get('password');

        const errors = {};
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!email) {
            errors.email = "Veuillez renseigner votre adresse email.";
        } else if (!emailRegex.test(email.trim())) {
            errors.email = "Cette adresse email n'est pas valide.";
        }

        if (!password) {
            errors.password = "Le mot de passe est obligatoire pour se connecter.";
        }

        if (Object.keys(errors).length > 0) {
            return fail(400, { errors });
        }

        const [user] = await sql`
            SELECT 
                u.*, 
                c.code_tarif, 
                sc.type AS statut_type,
                CASE 
                    WHEN a.id_utilisateur IS NOT NULL THEN 'ADMIN'
                    WHEN c.id_utilisateur IS NOT NULL THEN 'CLIENT'
                    ELSE 'VISITEUR'
                END AS role
            FROM utilisateur u
            LEFT JOIN administrateur a ON u.id_utilisateur = a.id_utilisateur
            LEFT JOIN client c ON u.id_utilisateur = c.id_utilisateur
            LEFT JOIN statut_compte sc ON u.id_utilisateur = sc.id_utilisateur
            WHERE u.email = ${email}`;

        if (!user) {
            return fail(400, {
                errors: { email: "Aucun compte n'est associé à cet email." }
            });
        }

        const validPassword = await bcrypt.compare(password, user.mot_de_passe);

        if (!validPassword) {
            return fail(400, {
                errors: { password: "Le mot de passe est incorrect." }
            });
        }

        const sessionData = {
            id: user.id_utilisateur,
            email: user.email,
            role: user.role,
            statut: user.statut_type,
            code_tarif: user.code_tarif ? user.code_tarif.trim() : ''
        };

        const token = jwt.sign(sessionData, env.JWT_SECRET, { expiresIn: '1d' });

        cookies.set('session', token, {
            path: '/',
            httpOnly: true,
            sameSite: 'strict',
            secure: process.env.NODE_ENV === 'production',
            maxAge: 60 * 60 * 24 // 1 jour
        });

        const redirectTo = data.get('redirectTo')?.toString();

        if (user.role === 'ADMIN') {
            const cible = redirectTo?.startsWith('/admin') ? redirectTo : '/admin';
            const separateur = cible.includes('?') ? '&' : '?';
            throw redirect(303, cible + separateur + 'login=success');
        }

        if (redirectTo && redirectTo.startsWith('/')) {
            const separateur = redirectTo.includes('?') ? '&' : '?';
            throw redirect(303, redirectTo + separateur + 'login=success');
        }

        throw redirect(303, '/?login=success');
    },

    requestReset: async ({ request, url }) => {
        const data = await request.formData();
        const email = data.get('email');

        if (!email) {
            return fail(400, { errors: { email: "Indiquez votre email pour recevoir le lien." } });
        }

        await requestPasswordReset(email, url.origin);

        return { resetSent: true };
    }
};