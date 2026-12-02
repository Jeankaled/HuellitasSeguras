import { describe, test, expect } from 'vitest';

function validarRutChileno(rut) {
    if (!rut || typeof rut !== 'string') return false;
    const limpio = rut.replace(/[^0-9kK]/g, '').toUpperCase();
    if (limpio.length < 8) return false;
    const cuerpo = limpio.slice(0, -1);
    const dv = limpio.slice(-1);
    if (!/^\d+$/.test(cuerpo)) return false;

    let suma = 0;
    let mul = 2;
    for (let i = cuerpo.length - 1; i >= 0; i--) {
        suma += Number(cuerpo[i]) * mul;
        mul = mul === 7 ? 2 : mul + 1;
    }
    const res = 11 - (suma % 11);
    const esperado = res === 11 ? '0' : res === 10 ? 'K' : String(res);
    return dv === esperado;
}

function resolverUrlRecurso(ruta, apiBase = 'http://localhost:3000') {
    if (!ruta) return null;
    if (ruta.startsWith('http') || ruta.startsWith('blob:')) return ruta;
    return `${apiBase}${ruta}`;
}

describe('Pruebas Unitarias Frontend - Huellita Segura (React/Vite)', () => {
    test('CP-FE-01: Acepta RUT chileno válido con puntos y guión (KYC Adoptante)', () => {
        expect(validarRutChileno('21.252.481-6')).toBe(true);
        expect(validarRutChileno('11.111.111-1')).toBe(true);
    });

    test('CP-FE-02: Rechaza RUT con dígito verificador adulterado o vacío', () => {
        expect(validarRutChileno('21.252.481-9')).toBe(false);
        expect(validarRutChileno('')).toBe(false);
    });

    test('CP-FE-03: Concatena VITE_API_URL a rutas relativas de /uploads y respeta URLs externas', () => {
        expect(resolverUrlRecurso('/uploads/mascotas/foto.jpg')).toBe('http://localhost:3000/uploads/mascotas/foto.jpg');
        expect(resolverUrlRecurso('https://ejemplo.cl/logo.png')).toBe('https://ejemplo.cl/logo.png');
        expect(resolverUrlRecurso(null)).toBeNull();
    });
});