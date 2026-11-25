import { redirect } from '@sveltejs/kit';
import sql from '$lib/server/db';
import jwt from 'jsonwebtoken';
import { env } from '$env/dynamic/private';
import { initCron, initCronCommandes, initCronPaniers, testerMailsRelance } from '$lib/server/cron';

initCron();
initCronCommandes();
initCronPaniers();
// testerMailsRelance();

export async function handle({ event, resolve }) {
	let protocol = event.url.protocol;
	const forwardedProto = event.request.headers.get('x-forwarded-proto');
	if (forwardedProto) {
		protocol = `${forwardedProto}:`;
	}

	if (protocol === 'http:' && !event.url.hostname.includes('localhost')) {
		throw redirect(301, `https://${event.url.host}${event.url.pathname}${event.url.search}`);
	}

	const sessionToken = event.cookies.get('session');

	if (sessionToken) {
		try {
			const sessionUser = jwt.verify(sessionToken, env.JWT_SECRET);

			if (sessionUser.tarif && !sessionUser.code_tarif) {
				sessionUser.code_tarif = sessionUser.tarif.trim();
			}

			const [accountStatus] = await sql`
                SELECT type, message
                FROM statut_compte 
                WHERE id_utilisateur = ${sessionUser.id}
            `;
			const [clientSettings] = await sql`
                SELECT COALESCE(saut_palier_auto, FALSE) AS saut_palier_auto
                FROM client
                WHERE id_utilisateur = ${sessionUser.id}
            `;

			event.locals.user = {
				...sessionUser,
				statut: accountStatus?.type || 'EN_ATTENTE',
				statutMessage: accountStatus?.message || 'Votre compte est en attente de validation.',
				saut_palier_auto: clientSettings?.saut_palier_auto || false
			};
		} catch (e) {
			console.error('Erreur de session (Token invalide) :', e);
			event.cookies.delete('session', { path: '/' });
			event.locals.user = null;
		}
	} else {
		event.locals.user = null;
	}

	const { user } = event.locals;
	const url = event.url.pathname;

	if (url.startsWith('/admin') && user?.role !== 'ADMIN') {
		throw redirect(303, `/connexion?redirectTo=${url}`);
	}

	if (
		user?.role === 'ADMIN' &&
		!url.startsWith('/admin') &&
		!url.startsWith('/images') &&
		!url.startsWith('/api') &&
		url !== '/deconnexion'
	) {
		throw redirect(303, '/admin');
	}

	if (
		(url.startsWith('/panier') || url.startsWith('/favoris') || url.startsWith('/compte')) &&
		!user
	) {
		throw redirect(303, `/connexion?redirectTo=${url}`);
	}

	return await resolve(event);
}
