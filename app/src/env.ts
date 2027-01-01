import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Variables de entorno de la app. Desde SvelteKit 3 hay que declararlas aquí: la que no esté en
 * esta lista no existe para el código (ni en `$app/env/public` ni en `$app/env/private`).
 * Los valores de ejemplo y para qué sirve cada una están en `.env.example`.
 */

// sin `schema`, la variable es obligatoria; con esta función puede faltar
const opcional = (valor: string | undefined) => valor;

export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: { public: true, static: true },
	PUBLIC_SUPABASE_ANON_KEY: { public: true, static: true },
	GEMINI_API_KEY: { schema: opcional },
	GEMINI_MODELO: { schema: opcional },
	VOYAGE_API_KEY: { schema: opcional },
	VOYAGE_MODELO: { schema: opcional },
	GOOGLE_SERVICE_ACCOUNT_JSON: { schema: opcional },
	RESEND_API_KEY: { schema: opcional },
	RESEND_FROM: { schema: opcional },
	DESCUBRE_IA: { schema: opcional },
	MOSTRAR_DEMO: { schema: opcional }
});
