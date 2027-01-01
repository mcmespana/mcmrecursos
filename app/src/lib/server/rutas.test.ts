import { describe, expect, it } from 'vitest';
import { rutaInterna } from './rutas';

describe('rutaInterna', () => {
	it('deja pasar las rutas de la app', () => {
		expect(rutaInterna('/admin', '/')).toBe('/admin');
		expect(rutaInterna('/listas/abc?x=1#y', '/')).toBe('/listas/abc?x=1#y');
	});

	it('usa el destino por defecto si no hay ruta', () => {
		expect(rutaInterna(null, '/admin')).toBe('/admin');
		expect(rutaInterna('', '/admin')).toBe('/admin');
		expect(rutaInterna('listas', '/admin')).toBe('/admin');
	});

	it.each([
		'https://otra.invalid/x',
		'//otra.invalid/x',
		'/\\otra.invalid/x',
		'/\t/otra.invalid/x',
		'/..//otra.invalid/x',
		'javascript:alert(1)'
	])('no sale de la app con %j', (next) => {
		expect(rutaInterna(next, '/')).toBe('/');
	});
});
