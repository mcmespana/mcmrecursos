const PROPIA = 'http://app.invalid';

/**
 * Destino tras iniciar sesión (`?next=`). Solo se admiten rutas de la propia app: cualquier otra
 * cosa (una URL entera, `//otra.web`, `/\otra.web`…) se ignora y se va al destino por defecto.
 * Sin esto, un enlace preparado al login podía mandar a quien entraba a una web ajena.
 */
export function rutaInterna(next: string | null, porDefecto: string): string {
	if (!next?.startsWith('/')) return porDefecto;
	const url = new URL(next, PROPIA);
	const ruta = url.pathname + url.search + url.hash;
	return url.origin === PROPIA && !ruta.startsWith('//') ? ruta : porDefecto;
}
