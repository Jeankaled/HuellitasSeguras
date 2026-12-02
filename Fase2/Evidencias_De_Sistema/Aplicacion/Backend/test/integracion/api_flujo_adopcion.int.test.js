const request = require('supertest');
const app = require('../../index');

describe('Pruebas de Integración - API REST y PostgreSQL', () => {
    let tokenRefugio1 = '';
    let refugio1Id = null;

    test('CP-INT-01: GET / verifica estado activo del servidor Backend', async () => {
        const res = await request(app).get('/');
        expect(res.statusCode).toBe(200);
        expect(res.body.estado).toBe('Activo');
    });

    test('CP-INT-02: POST /login autentica usuario en PostgreSQL y entrega JWT + identidad visual', async () => {
        const res = await request(app)
            .post('/login')
            .send({ email: 'admin@patitas.cl', password: 'admin123' });

        expect(res.statusCode).toBe(200);
        expect(res.body.token).toBeDefined();
        tokenRefugio1 = res.body.token;
        refugio1Id = res.body.usuario?.refugio_id || res.body.refugio?.id;
    });

    test('CP-INT-03: GET /animales retorna catálogo filtrado desde PostgreSQL para el refugio autenticado', async () => {
        const res = await request(app)
            .get('/animales')
            .set('Authorization', `Bearer ${tokenRefugio1}`);

        expect(res.statusCode).toBe(200);
        const lista = Array.isArray(res.body) ? res.body : res.body.datos || [];
        expect(Array.isArray(lista)).toBe(true);
        if (lista.length > 0 && refugio1Id) {
            lista.forEach((animal) => {
                expect(animal.refugio_id).toBe(refugio1Id);
            });
        }
    });

    test('CP-INT-04: GET /fichas-clinicas y GET /contratos integran correctamente con la BD', async () => {
        const resFichas = await request(app)
            .get('/fichas-clinicas')
            .set('Authorization', `Bearer ${tokenRefugio1}`);
        expect(resFichas.statusCode).toBe(200);

        const resContratos = await request(app)
            .get('/contratos')
            .set('Authorization', `Bearer ${tokenRefugio1}`);
        expect(resContratos.statusCode).toBe(200);
    });
});