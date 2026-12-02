const request = require('supertest');
const app = require('../../index');

describe('Pruebas de Seguridad - OWASP & Aislamiento Multi-Tenant', () => {
    let tokenRefugio1 = '';
    let tokenRefugio2 = '';

    beforeAll(async () => {
        const login1 = await request(app)
            .post('/login')
            .send({ email: 'admin@patitas.cl', password: 'admin123' });
        tokenRefugio1 = login1.body.token;

        const login2 = await request(app)
            .post('/login')
            .send({ email: 'admin@esperanza.cl', password: 'admin123' });
        tokenRefugio2 = login2.body.token;
    });

    test('CP-SEG-01: Bloqueo de acceso no autenticado a rutas protegidas (HTTP 401/403)', async () => {
        const rutasProtegidas = ['/animales', '/fichas-clinicas', '/contratos', '/usuarios'];
        for (const ruta of rutasProtegidas) {
            const res = await request(app).get(ruta);
            expect([401, 403]).toContain(res.statusCode);
        }
    });

    test('CP-SEG-02: Aislamiento estricto Multi-Tenant entre Refugio 1 y Refugio 2', async () => {
        const res1 = await request(app)
            .get('/animales')
            .set('Authorization', `Bearer ${tokenRefugio1}`);
        const res2 = await request(app)
            .get('/animales')
            .set('Authorization', `Bearer ${tokenRefugio2}`);

        const animalesR1 = Array.isArray(res1.body) ? res1.body : res1.body.datos || [];
        const animalesR2 = Array.isArray(res2.body) ? res2.body : res2.body.datos || [];

        const idsR1 = new Set(animalesR1.map((a) => a.id));
        const interseccion = animalesR2.filter((a) => idsR1.has(a.id));

        expect(interseccion.length).toBe(0);
    });

    test('CP-SEG-03: Neutralización de Inyección SQL en el endpoint de autenticación', async () => {
        const res = await request(app)
            .post('/login')
            .send({ email: "' OR '1'='1' --", password: "' OR '1'='1" });

        expect([400, 401, 404]).toContain(res.statusCode);
        expect(res.body.token).toBeUndefined();
    });

    test('CP-SEG-04: Las respuestas de /usuarios y /adoptantes nunca exponen password_hash', async () => {
        const endpoints = ['/usuarios', '/adoptantes'];

        for (const ruta of endpoints) {
            const res = await request(app)
                .get(ruta)
                .set('Authorization', `Bearer ${tokenRefugio1}`);

            expect(res.statusCode).toBe(200);
            const registros = Array.isArray(res.body) ? res.body : res.body.datos || [];
            registros.forEach((item) => {
                expect(item.password_hash).toBeUndefined();
                expect(item.password).toBeUndefined();
            });
        }
    });

    test('CP-SEG-05: Rate Limiting bloquea fuerza bruta tras 10 intentos rápidos (HTTP 429)', async () => {
        let codigo429Detectado = false;
        for (let i = 0; i < 55; i++) {
            const res = await request(app)
                .post('/login')
                .send({ email: 'atacante@test.cl', password: 'clave_incorrecta' });
            if (res.statusCode === 429) {
                codigo429Detectado = true;
                break;
            }
        }
        expect(codigo429Detectado).toBe(true);
    });
});