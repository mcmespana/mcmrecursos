# CLAUDE.md — Guía para agentes

## Qué es este proyecto

Banco de Recursos del Movimiento Consolación para el Mundo (MCM): catálogo web de recursos
de tiempo libre (actividades, vídeos, materiales) enlazados a Google Drive o URLs externas,
con búsqueda facetada instantánea, valoraciones, favoritos, listas y flujo de envío/revisión.

## Flujo de trabajo: spec-driven

1. **Antes de implementar una funcionalidad, lee su spec** en `docs/specs/`. Si no existe,
   créala a partir de `docs/specs/_TEMPLATE.md` y valídala con el usuario antes de codificar.
2. Las decisiones de arquitectura viven en `docs/01-arquitectura.md`. No las contradigas
   sin actualizar el documento.
3. El esquema de BD es la suma de `supabase/migrations/*.sql`, en orden. Nunca edites una
   migración ya aplicada: crea una nueva.
4. **`docs/03-roadmap.md` enseña solo lo que queda por hacer.** Todo lo ya cerrado se traslada
   a `docs/archivo/roadmap-historico.md` en cuanto se termina — no dejes que el roadmap
   activo vuelva a acumular fases enteras ya hechas, es justo lo que se limpió el
   2026-08-10 porque agobiaba abrirlo. La tabla de estado de specs está en `docs/00-vision.md`.

## Comandos

```bash
cd app
npm run dev      # servidor de desarrollo
npm run check    # svelte-check + typecheck (debe quedar a 0 errores)
npm run build    # build de producción
```

## Diseño

**Antes de tocar cualquier cosa visual, lee `design.md` (raíz del repo).** Es el sistema de
diseño compartido por las cuatro apps MCM (`mcmbank`, `mcmrecursos`, `mcmshop`,
`mcmvotaciones`): color, tipografía, espacio, movimiento, estados de acción, patrón de
deshacer, accesibilidad, microcopia y la lista de anti-defaults. Su §7 describe esta app y su
§8 apunta a `design-plans/`, con la deuda de diseño en planes ejecutables.

`docs/04-diseno.md` sigue siendo la fuente canónica **del detalle** de esta app (tesis
visual, layout, dataviz). `design.md` es el marco común. Si se contradicen, gana `design.md`
y hay que corregir el 04 en el mismo commit.

## Skills de diseño y animación

De Emil Kowalski (<https://aiforui.dev/skills>), en `.agents/skills/` (`.claude/skills/` son
enlaces). Actualizar: `npx skills@latest update -p --prune`.

**`design.md` manda sobre cualquier skill** (duraciones, curvas, componentes, anti-defaults).

Las curvas que traen las skills (`--ease-out`, `--ease-in-out`, `--ease-drawer`) son las de
`design.md` §3.4 con otro nombre: usa `--ease-brio`, `--ease-vaiven` y `--ease-cajon`, y si el
CSS aún no las tiene, defínelas con esos nombres.

Los ejemplos de las skills son de React: aquí tradúcelos a Svelte 5 (transiciones de Svelte o CSS)
y no instales librerías de React. Lo que salga de `ui-research` entra en la spec (`docs/specs/`).

### Úsalas sin preguntar

Di en una línea cuál vas a usar y por qué.

| Cuando… | Skill |
|---|---|
| vas a crear o cambiar una animación, transición o efecto al pulsar | `emil-design-eng`, **antes** de escribirlo |
| algo se arrastra o se desliza con el dedo, como una hoja que se cierra tirando | `gestures` |
| varias cosas se animan a la vez (lista escalonada, cambio de vista) | `choreograph` |
| vas a dar por terminado un cambio que toca animaciones | `improve-animations review`, solo sobre el diff. Con *Block*, arregla antes de entregar |
| una animación va a tirones, sobra o se rompe al pulsar rápido | `improve-animations` (`performance`, `remove` o `interrupt`) |
| algo salta al cargar o al actualizarse | `fix-layout-shift`, solo en ese punto |
| va bien en el ordenador y mal en el móvil | `mobile-native` |
| te describo un efecto que no sé nombrar | `animation-vocabulary` |
| pido algo **nuevo y grande**: una pantalla o un flujo sin patrón en esta app, en `design.md` §4 ni en las otras apps MCM | `ui-research`, **antes** de diseñar |

Un `hover` que solo cambia de color no cuenta como animación: no dispara `emil-design-eng` ni la revisión.
Si lo nuevo y grande no es de interfaz, investiga igual (documentación oficial y cómo está ya
resuelto en el repo) y cuéntamelo antes de construir.

### Pregunta antes

Una sola pregunta, diciendo qué harías y cuánto abarca:

- pasadas sobre varias pantallas o toda la app (`improve-animations audit` o `find`, o cualquier
  otra skill aplicada a todo);
- `break-ui` al terminar una pantalla nueva que pinta datos reales (nombres, importes, listas);
- `ui-research` para un módulo nuevo entero hecho con patrones conocidos, o si no está claro que lo
  nuevo sea tan grande;
- cualquiera que vaya a instalar dependencias o a dejar código de prueba en el repo.

Si ya lo he pedido con ese alcance, no vuelvas a preguntar.

### Solo si yo las pido

Su autor las bloquea para que no se disparen solas. Si encajan, sugiérelas en una línea; si te
digo que sí, lee su `SKILL.md` y síguelo.

- `/prototype`: no me decido y quiero ver varias versiones.
- `/learn-taste`: al final de una sesión en la que te he corregido. Escribe en `design.md`, en
  minúsculas: no crees otro `DESIGN.md`. Si la regla va en §1–6, se cambia en los cuatro repos.
- `/find-me-a-prompt`: tengo tiempo y quiero ver qué merece la pena mejorar.
- `/ask-emil`: no sé cuál toca.

Los `/dsb-*` (repasos en masa), igual: solo si los pido.

### No uses ninguna

Para textos, bugs de lógica, datos, SQL, API o cambiar un color por su token. No las encadenes
por sistema ni repitas la misma revisión sobre el mismo diff.

## Convenciones

- **Svelte 5 con runes** (`$state`, `$derived`, `$props`) — modo runes forzado en `vite.config.ts`.
  Nada de sintaxis legacy (`export let`, `$:`).
- **Componentes UI**: shadcn-svelte en `app/src/lib/components/ui/` (generados, se pueden
  retocar). Componentes propios en `app/src/lib/components/`. Añadir más primitivas con
  `npx shadcn-svelte@latest add <componente> -y`.
- **Tema**: variables en `app/src/app.css`. El acento de marca es `--primary` (teal) y
  `--warm` (ámbar) para la capa social. Soporte claro/oscuro vía clase `.dark`
  (mode-watcher). El sistema de diseño completo está en `docs/04-diseno.md` — síguelo.
- **Tipografías**: Bricolage Grotesque Variable (display, h1/h2) y Figtree Variable
  (resto), autoalojadas vía Fontsource e importadas en `app.css`.
- **Idioma**: interfaz y contenido en español. Código (variables, funciones) en inglés;
  tablas y columnas de BD en español (coherente con otros proyectos MCM).
- **Supabase**: cliente vía `@supabase/ssr` (patrón hooks + locals de SvelteKit).
  Toda tabla con RLS activado y políticas explícitas. Los roles se definen en
  `docs/specs/SPEC-001-auth-usuarios.md`.
- **SvelteKit 3**: los imports de `app/src/lib` van con `#lib/…` (antes `$lib`), y las variables
  de entorno se declaran en `app/src/env.ts`: la que no esté ahí no existe para el código.
- **Iconos**: `@lucide/svelte`.

## Estado del proyecto Supabase

El Banco de Recursos vive en el **esquema Postgres `recursos`** del proyecto compartido
`mcmvotaciones` (`sjhxhsdckvungsrbquve`, org "MCM Developers") — no hay hueco free para un
proyecto propio (ver AD-6 en `docs/01-arquitectura.md`). Reglas:

- **Todo lo del banco va en el esquema `recursos`**, nunca en `public` (que es de la app
  de votaciones y no se toca). Los clientes JS llevan `db: { schema: 'recursos' }`.
- El esquema está expuesto en PostgREST vía `alter role authenticator set pgrst.db_schemas`
  (tras cada cambio DDL: `notify pgrst, 'reload schema';`).
- Las migraciones se aplican con el MCP de Supabase (`apply_migration`) y se versionan
  también en `supabase/migrations/` — mira el último número ahí para saber por dónde vas,
  no confíes en un número fijo escrito en un doc: sube con cada sesión.
- Google OAuth como proveedor de Auth está configurado desde 2026-07-27; sigue existiendo
  el login alternativo por email+contraseña en `/entrar` para administración.

## Qué no hacer

- No crear PRs sin que se pidan.
- No tocar los proyectos Supabase `mcmvotaciones` ni `mcmbank` (son otras apps en producción).
- No introducir librerías de estado globales ni frameworks CSS adicionales.
