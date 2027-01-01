<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { invalidate } from '$app/navigation';
	import { ModeWatcher, toggleMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';
	import { Toaster } from '#lib/components/ui/sonner/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Avatar from '#lib/components/ui/avatar/index.ts';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.ts';
	import {
		BookOpen,
		Inbox,
		ListChecks,
		LogOut,
		Moon,
		Route,
		Send,
		Shield,
		Sparkles,
		Sun
	} from '@lucide/svelte';
	import OnboardingMcm from '#lib/components/OnboardingMcm.svelte';
	import ModalBienvenida from '#lib/components/comunidad/ModalBienvenida.svelte';
	import PanelSugerencias from '#lib/components/comunidad/PanelSugerencias.svelte';
	import BotonSugerencias from '#lib/components/comunidad/BotonSugerencias.svelte';
	import { comunidad } from '#lib/comunidad/estado.svelte.ts';
	import CampanaAvisos from '#lib/components/avisos/CampanaAvisos.svelte';
	import BarraProgreso from '#lib/components/BarraProgreso.svelte';
	import PaletaComandos from '#lib/components/PaletaComandos.svelte';
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { goto, refreshAll } from '$app/navigation';
	import { socialLocal } from '#lib/social/local.svelte.ts';

	let { data, children } = $props();

	// Reejecuta los load que dependen de 'supabase:auth' cuando cambia la sesión.
	$effect(() => {
		const { data: authData } = data.supabase.auth.onAuthStateChange((_event, newSession) => {
			if (newSession?.expires_at !== data.session?.expires_at) {
				invalidate('supabase:auth');
			}
		});
		return () => authData.subscription.unsubscribe();
	});

	const usuario = $derived(data.session?.user);

	/**
	 * El panel tiene su propio buzón de avisos y tareas (SPEC-016): un flotante de sugerencias
	 * ahí sería una segunda bandeja para la misma gente, y la sugerencia de un editor sobre su
	 * propia herramienta es una tarea, no un aviso de fuera.
	 */
	const enPanel = $derived(page.url.pathname.startsWith('/admin'));

	/**
	 * El modal de «has llegado muy pronto» sale solo en la primera visita del día, y nunca más
	 * en cuanto alguien deja su correo (`comunidad.iniciar()` lo decide leyendo el navegador).
	 *
	 * Los 900 ms de espera no son decoración: si el modal aparece a la vez que la página, tapa
	 * el banco antes de que se haya visto, y entonces «te avisamos cuando haya contenido» no
	 * significa nada porque no se ha visto de qué contenido se habla. Primero se ve la
	 * herramienta funcionando, después se explica qué le falta.
	 *
	 * No sale en el panel ni en `/enviar`: quien está catalogando ya está dentro, y a quien
	 * viene a aportar material no se le corta con una lista de espera.
	 */
	$effect(() => {
		if (!browser || enPanel || page.url.pathname === '/enviar') return;
		if (!comunidad.iniciar()) return;
		const t = setTimeout(() => comunidad.abrirBienvenida('auto'), 900);
		return () => clearTimeout(t);
	});
	/** El buzón es del equipo editor: quien no administra nada no tiene qué mirar ahí. */
	const puedeAdministrar = $derived(
		!!data.perfil && ['edicion_local', 'editor', 'administrador'].includes(data.perfil.rol)
	);
	const avatarUrl = $derived(usuario?.user_metadata?.avatar_url as string | undefined);
	const nombreUsuario = $derived(
		(usuario?.user_metadata?.full_name as string | undefined) ?? usuario?.email ?? ''
	);

	async function entrarConGoogle() {
		const { error } = await data.supabase.auth.signInWithOAuth({
			provider: 'google',
			options: { redirectTo: `${location.origin}/auth/callback` }
		});
		if (error) toast.error('No se pudo iniciar sesión', { description: error.message });
	}

	async function salir() {
		await data.supabase.auth.signOut();
	}

	// Al llegar con sesión, lo guardado en este dispositivo se funde con la cuenta.
	let migrando = false;
	$effect(() => {
		if (!browser || !data.session || migrando) return;
		socialLocal.cargar();
		if (!socialLocal.hayDatos()) return;
		migrando = true;
		migrarLocal(data.session.user.id).finally(() => (migrando = false));
	});

	// Los envíos hechos sin cuenta desde este dispositivo también se quedan con quien entra.
	let reclamandoEnvios = false;
	$effect(() => {
		if (!browser || !data.session || reclamandoEnvios) return;
		socialLocal.cargar();
		if (!socialLocal.dispositivo) return;
		reclamandoEnvios = true;
		data.supabase
			.rpc('reclamar_envios', { dispositivo: socialLocal.dispositivo })
			.then(({ data: cuantos }: { data: number | null }) => {
				if (cuantos) {
					toast.success(
						cuantos === 1
							? 'Tu envío de este dispositivo ya está en tu cuenta'
							: `Tus ${cuantos} envíos de este dispositivo ya están en tu cuenta`
					);
				}
			});
	});

	async function migrarLocal(uid: string) {
		const sb = data.supabase;
		try {
			if (socialLocal.favoritos.size) {
				await sb.from('favorito').upsert(
					[...socialLocal.favoritos].map((recurso_id) => ({ recurso_id, perfil_id: uid })),
					{ onConflict: 'recurso_id,perfil_id', ignoreDuplicates: true }
				);
			}
			if (socialLocal.usos.size) {
				await sb.from('uso').upsert(
					[...socialLocal.usos].map((recurso_id) => ({ recurso_id, perfil_id: uid })),
					{ onConflict: 'recurso_id,perfil_id', ignoreDuplicates: true }
				);
			}
			for (const [recurso_id, estrellas] of socialLocal.valoraciones) {
				await sb
					.from('valoracion')
					.upsert({ recurso_id, perfil_id: uid, estrellas }, { onConflict: 'recurso_id,perfil_id' });
			}
			if (socialLocal.dispositivo) {
				await sb.rpc('reclamar_valoraciones', { dispositivo: socialLocal.dispositivo });
			}
			for (const lista of socialLocal.listas) {
				if (!lista.nombre) continue;
				const { data: creada } = await sb
					.from('lista')
					.insert({ perfil_id: uid, nombre: lista.nombre })
					.select('id')
					.single();
				if (creada && lista.recursos.length) {
					await sb.from('lista_recurso').insert(
						lista.recursos.map((recurso_id) => ({ lista_id: creada.id, recurso_id }))
					);
				}
			}
			socialLocal.limpiar();
			toast.success('Lo guardado en este dispositivo ya está en tu cuenta ✨');
			refreshAll();
		} catch {
			toast.error('No se pudo migrar todo lo guardado en el dispositivo');
		}
	}
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<ModeWatcher />
<BarraProgreso />
<Toaster richColors position="bottom-center" />

<!--
	Solo si no ha dicho ya «ahora no» (`onboarding_mcm_omitido`, migración 00027). Antes eso vivía
	en `localStorage`, así que la app volvía a preguntar en cada dispositivo y cada vez que alguien
	vaciaba el navegador.
-->
{#if browser && data.perfil && !data.perfil.mcm_local_id && !data.perfil.onboarding_mcm_omitido && data.mcmLocales.length}
	<OnboardingMcm
		supabase={data.supabase}
		perfilId={data.perfil.id}
		mcmLocales={data.mcmLocales}
	/>
{/if}

<ModalBienvenida total={data.enEspera ?? 0} />
<PanelSugerencias />
{#if browser && !enPanel}
	<BotonSugerencias />
{/if}

<div class="flex min-h-svh flex-col">
	<!--
		Saltar al contenido: la cabecera trae paleta, Descubre, enviar, tema y cuenta, y sin este
		enlace hay que tabular por todo eso en cada página antes de llegar al catálogo.
	-->
	<a
		href="#contenido"
		class="sr-only rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
	>
		Saltar al contenido
	</a>
	<header class="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
		<div class="mx-auto flex h-14 w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6">
			<a href="/" class="flex items-center gap-2 font-display text-lg font-bold">
				<span
					class="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"
				>
					<BookOpen class="size-4" />
				</span>
				<span class="hidden sm:inline">Banco de Recursos</span>
				<span class="text-primary">MCM</span>
			</a>
			<div class="ml-auto flex items-center gap-2">
				<PaletaComandos supabase={data.supabase} {puedeAdministrar} />
				{#if puedeAdministrar && data.perfil}
					<CampanaAvisos supabase={data.supabase} uid={data.perfil.id} />
				{/if}
				<Button variant="ghost" size="sm" href="/descubre">
					<Sparkles class="size-4" /> <span class="hidden sm:inline">Descubre</span>
				</Button>
				<!-- Itinerarios y Descubre son la misma familia: mirar sin buscar. Mismo trato. -->
				<Button variant="ghost" size="sm" href="/itinerarios" aria-label="Itinerarios">
					<Route class="size-4" /> <span class="hidden sm:inline">Itinerarios</span>
				</Button>
				<!--
					En móvil va solo el icono, como Descubre: con la etiqueta no cabe (logo, lupa,
					campana, tema y cuenta ya llenan la fila a 390 px). Lo que NO puede seguir
					pasando es que desaparezca — de esta acción depende que entre material, y
					esconderla del todo la dejaba solo dentro de la paleta, detrás de una lupa.
				-->
				<Button variant="ghost" size="sm" href="/enviar" class="toque" aria-label="Enviar recurso">
					<Send class="size-4" /> <span class="hidden sm:inline">Enviar recurso</span>
				</Button>
				<Button
					variant="ghost"
					size="icon"
					class="toque"
					onclick={toggleMode}
					aria-label="Cambiar entre tema claro y oscuro"
				>
					<Sun class="size-4 scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90" />
					<Moon
						class="absolute size-4 scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0"
					/>
				</Button>
				{#if usuario}
					<DropdownMenu.Root>
						<DropdownMenu.Trigger
							class="rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						>
							<Avatar.Root class="size-8">
								<Avatar.Image src={avatarUrl} alt={nombreUsuario} />
								<Avatar.Fallback class="bg-primary/15 text-xs text-primary">
									{nombreUsuario.charAt(0).toUpperCase()}
								</Avatar.Fallback>
							</Avatar.Root>
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="end" class="min-w-48">
							<DropdownMenu.Label class="flex flex-col">
								<span class="truncate">{nombreUsuario}</span>
								<span class="truncate text-xs font-normal text-muted-foreground">
									{usuario.email}
								</span>
							</DropdownMenu.Label>
							<DropdownMenu.Separator />
							<DropdownMenu.Item onclick={() => goto('/listas')}>
								<ListChecks class="size-4" /> Mis listas
							</DropdownMenu.Item>
							<DropdownMenu.Item onclick={() => goto('/envios')}>
								<Inbox class="size-4" /> Mis envíos
							</DropdownMenu.Item>
							{#if puedeAdministrar}
								<DropdownMenu.Item onclick={() => goto('/admin')}>
									<Shield class="size-4" /> Administración
								</DropdownMenu.Item>
							{/if}
							<DropdownMenu.Separator />
							<DropdownMenu.Item onclick={salir}>
								<LogOut class="size-4" /> Salir
							</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				{:else}
					<!--
						Dice a dónde lleva (F18 de docs/06-reflexion-uiux.md): este botón no ofrece
						elegir, va directo a Google, y un «Entrar» a secas hacía esperar un formulario.
						El acceso por correo del equipo sigue en /entrar, con su enlace discreto en el
						pie — eso se queda como está, es deliberado.
					-->
					<Button size="sm" onclick={entrarConGoogle}>
						Entrar<span class="hidden sm:inline">&nbsp;con Google</span>
					</Button>
				{/if}
			</div>
		</div>
	</header>

	<div id="contenido" class="flex-1">
		{@render children()}
	</div>

	<footer class="border-t py-6">
		<div class="mx-auto flex max-w-[1600px] flex-col items-center gap-2 px-4">
			<div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
				<a href="/sugerencias" class="text-muted-foreground transition-colors hover:text-primary">
					Sugerencias
				</a>
				<a href="/enviar" class="text-muted-foreground transition-colors hover:text-primary">
					Enviar un recurso
				</a>
				<!--
					El aviso de la lista de espera desaparece en cuanto alguien deja su correo: seguir
					ofreciéndoselo a quien ya está apuntado es decirle que no nos acordamos.
				-->
				{#if browser && !comunidad.apuntado}
					<button
						type="button"
						class="text-muted-foreground transition-colors hover:text-primary"
						onclick={() => comunidad.abrirBienvenida('boton')}
					>
						Avisadme cuando haya material
					</button>
				{/if}
			</div>
			<p class="text-center text-xs text-muted-foreground">
				Banco de Recursos <a
					href="/entrar"
					title="Acceso"
					aria-label="Acceso al panel"
					class="px-0.5 text-muted-foreground no-underline transition-colors hover:text-primary">·</a
				> Movimiento Consolación para el Mundo
			</p>
		</div>
	</footer>
</div>
