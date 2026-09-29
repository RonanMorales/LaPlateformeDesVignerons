import { redirect } from '@sveltejs/kit';

export const actions = {
    default: ({ cookies }) => {

        cookies.delete('session', { path: '/' });
        
        throw redirect(303, '/');
    }
};