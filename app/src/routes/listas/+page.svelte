<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { toast } from 'svelte-sonner';
	import { Globe, HardDrive, ListChecks, Lock, Trash2 } from '@lucide/svelte';
	import { browser } from '$app/env';
	import { SvelteSet } from 'svelte/reactivity';
	import { socialLocal } from '#lib/social/local.svelte.ts';
	import { crearOcupado } from '#lib/acciones.svelte.ts';
	import { accionRetardada, avisoDeshacible } from '#lib/deshacer.ts';

	let { data } = $props();

	// evita el doble clic mientras la petición está en vuelo
	const ocupado = crearOcupado();
	// listas borradas hace un instante: fuera de la pantalla ya, en la base de datos aún no
	const borradas = new SvelteSet<string>();
	const listas = $derived(data.listas.filter((l: any) => !borradas.has(l.id)));
	$effect(() => {
		if (browser) socialLocal.cargar();
	});

	async function alternarPublica(lista: { id: string; publica: boolean; nombre: string }) {
		if (ocupado.activo) return;
		await ocupado.envolver(async () => {
			const { error } = await data.supabase
				.from('lista')
				.update({ publica: !lista.publica })
				.eq('id', lista.id);
			if (error) {
				toast.error('No se pudo cambiar la visibilidad');
				return;
			}
			if (!lista.publica) {
				await navigator.clipboard
					.writeText(`${location.origin}/listas/${lista.id}`)
					.catch(() => {});
				toast.success('Lista pública — enlace copiado al portapapeles');
			} else {
				toast.success('Lista privada de nuevo');
			}
			await refreshAll();
		});
	}

	/**
	 * Sin cuenta las listas viven en este dispositivo: borrar es reescribir el `localStorage`, así
	 * que no hay nada que retardar — se borra y el «Deshacer» la devuelve a su sitio.
	 */
	function borrarLocal(lista: { id: string; nombre: string; recursos: string[] }) {
		socialLocal.borrarLista(lista.id);
		avisoDeshacible({
			mensaje: `Lista «${lista.nombre}» borrada`,
			deshacer: () => socialLocal.restaurarLista({ ...lista })
		});
	}

	/** Borrar sin `confirm()`: la lista desaparece al momento y hay siete segundos para deshacerlo. */
	function borrar(lista: { id: string; nombre: string }) {
		if (borradas.has(lista.id)) return;
		borradas.add(lista.id);
		accionRetardada({
			mensaje: `Lista «${lista.nombre}» borrada`,
			descripcion: 'Los recursos no se tocan.',
			ejecutar: async () => {
				const { error } = await data.supabase.from('lista').delete().eq('id', lista.id);
				return error?.message ?? null;
			},
			ondeshacer: () => borradas.delete(lista.id),
			onhecho: async () => {
				await refreshAll();
				borradas.delete(lista.id);
			}
		});
	}
</script>

<svelte:head><title>Mis listas · Banco de Recursos MCM</title></svelte:head>

<main class="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6">
	<h1 class="font-display text-3xl font-bold">Mis listas</h1>

	{#if !data.session}
		{#if browser && socialLocal.listas.length}
			<div class="flex items-start gap-2 rounded-xl border border-warm/40 bg-warm/10 p-3 text-sm">
				<HardDrive class="mt-0.5 size-4 shrink-0" />
				<p class="text-pretty">
					Estas listas viven <strong>solo en este dispositivo</strong>. Entra con Google y se
					guardarán en tu cuenta automáticamente.
				</p>
			</div>
			<ul class="flex flex-col gap-3">
				{#each socialLocal.listas as lista (lista.id)}
					<li class="flex items-center gap-3 rounded-xl border bg-card p-4">
						<div class="flex min-w-0 flex-1 flex-col gap-0.5">
							<span class="font-semibold">{lista.nombre}</span>
							<span class="text-xs text-muted-foreground tabular-nums">
								{lista.recursos.length}
								{lista.recursos.length === 1 ? 'recurso' : 'recursos'}
							</span>
						</div>
						<Button
							variant="ghost"
							size="icon"
							class="text-muted-foreground hover:text-destructive"
							aria-label={`Borrar la lista ${lista.nombre}`}
							onclick={() => borrarLocal(lista)}
						>
							<Trash2 class="size-4" />
						</Button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-muted-foreground">
				Guarda cualquier recurso en una lista desde su ficha — sin necesidad de cuenta.
			</p>
		{/if}
	{:else if !listas.length}
		<div class="flex flex-col items-start gap-3 rounded-xl border border-dashed p-8">
			<ListChecks class="size-6 text-muted-foreground" />
			<p class="text-sm text-muted-foreground text-pretty">
				Aún no tienes listas. Abre cualquier recurso y usa el botón de guardar en lista para
				empezar una — «Campamento 2026» se monta solo.
			</p>
			<Button href="/" variant="outline" size="sm">Ir al catálogo</Button>
		</div>
	{:else}
		<ul class="flex flex-col gap-3">
			{#each listas as lista (lista.id)}
				<li
					class="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-accent/40"
				>
					<a href={`/listas/${lista.id}`} class="flex min-w-0 flex-1 flex-col gap-0.5">
						<span class="flex items-center gap-2 font-semibold">
							{lista.nombre}
							{#if lista.publica}
								<Badge variant="secondary" class="gap-1 text-[10px]"
									><Globe class="size-2.5" /> Pública</Badge
								>
							{/if}
						</span>
						<span class="text-xs text-muted-foreground tabular-nums">
							{lista.num_recursos}
							{lista.num_recursos === 1 ? 'recurso' : 'recursos'}
						</span>
					</a>
					<Button
						variant="ghost"
						size="icon"
						aria-label={lista.publica ? 'Hacer privada' : 'Hacer pública y copiar enlace'}
						disabled={ocupado.activo}
						onclick={() => alternarPublica(lista)}
					>
						{#if lista.publica}<Lock class="size-4" />{:else}<Globe class="size-4" />{/if}
					</Button>
					<Button
						variant="ghost"
						size="icon"
						class="text-muted-foreground hover:text-destructive"
						aria-label="Borrar lista"
						disabled={ocupado.activo}
						onclick={() => borrar(lista)}
					>
						<Trash2 class="size-4" />
					</Button>
				</li>
			{/each}
		</ul>
	{/if}
</main>
