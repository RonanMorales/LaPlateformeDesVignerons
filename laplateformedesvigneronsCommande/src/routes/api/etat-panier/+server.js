import { json } from '@sveltejs/kit';

export async function GET({ locals }) {
	if (!locals.user) {
		return json({ authenticated: false }, { headers: { 'cache-control': 'no-store' } });
	}

	return json(
		{
			authenticated: true,
			saut_palier_auto: Boolean(locals.user.saut_palier_auto)
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
}
