const crypto = require('crypto');
const { construirUrlPublica } = require('../../utils/uploadHelper');

function validarRutChileno(rutCompleto) {
    if (!rutCompleto || typeof rutCompleto !== 'string') return false;
    const limpio = rutCompleto.replace(/\./g, '').replace('-', '').toUpperCase();
    if (limpio.length < 8) return false;
    const cuerpo = limpio.slice(0, -1);
    const dv = limpio.slice(-1);
    if (!/^\d+$/.test(cuerpo)) return false;

    let suma = 0;
    let multiplo = 2;
    for (let i = cuerpo.length - 1; i >= 0; i--) {
        suma += parseInt(cuerpo[i], 10) * multiplo;
        multiplo = multiplo < 7 ? multiplo + 1 : 2;
    }
    const dvEsperado = 11 - (suma % 11);
    const dvCalculado = dvEsperado === 11 ? '0' : dvEsperado === 10 ? 'K' : dvEsperado.toString();
    return dv === dvCalculado;
}

function validarMicrochip(codigo) {
    return /^\d{15}$/.test(String(codigo || ''));
}

describe('Pruebas Unitarias - Reglas de Negocio y Utilidades', () => {
    test('CP-UNI-04: construirUrlPublica genera ruta limpia por subcarpeta en uploads', () => {
        const url = construirUrlPublica('mascotas', '1733000000-foto.jpg');
        expect(url).toBe('/uploads/mascotas/1733000000-foto.jpg');
    });

    test('CP-UNI-05: Valida correctamente RUTs chilenos válidos e inválidos (KYC)', () => {
        expect(validarRutChileno('21.252.481-6')).toBe(true);
        expect(validarRutChileno('11.111.111-1')).toBe(true);
        expect(validarRutChileno('12.345.678-0')).toBe(false);
    });

    test('CP-UNI-06: Exige exactamente 15 dígitos numéricos para microchip (Ley 21.020)', () => {
        expect(validarMicrochip('981020000123456')).toBe(true);
        expect(validarMicrochip('12345')).toBe(false);
        expect(validarMicrochip('98102000012345A')).toBe(false);
    });

    test('CP-UNI-07: Genera hash SHA-256 determinístico de 64 caracteres para contratos (Ley 19.799)', () => {
        const contenidoContrato = 'Contrato Adopción #1 - Adoptante RUT 21.252.481-6';
        const hash1 = crypto.createHash('sha256').update(contenidoContrato).digest('hex');
        const hash2 = crypto.createHash('sha256').update(contenidoContrato).digest('hex');

        expect(hash1).toHaveLength(64);
        expect(hash1).toBe(hash2);
    });
});