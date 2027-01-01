import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { rutaInterna } from '#lib/server/rutas.ts';

// Destino del redirect de Google OAuth (flujo PKCE de Supabase).
export const GET: RequestHandler = async ({ url, locals: { supabase } }) => {
	const code = url.searchParams.get('code');
	const next = rutaInterna(url.searchParams.get('next'), '/');

	if (code) {
		const { error } = await supabase.auth.exchangeCodeForSession(code);
		if (!error) {
			redirect(303, next);
		}
	}

	redirect(303, '/?error=auth');
};
