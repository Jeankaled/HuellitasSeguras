const jwt = require('jsonwebtoken');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'clave_secreta_test_huellitas';
const verificarToken = require('../../middlewares/verificarToken');

describe('Pruebas Unitarias - Middleware verificarToken (JWT)', () => {
    let req, res, next;

    beforeEach(() => {
        req = {
            headers: {},
            header(nombre) {
                return this.headers[nombre.toLowerCase()];
            }
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis()
        };
        next = jest.fn();
    });

    test('CP-UNI-01: Debe rechazar petición sin cabecera Authorization (401 o 403)', () => {
        verificarToken(req, res, next);
        expect([401, 403]).toContain(res.status.mock.calls[0][0]);
        expect(next).not.toHaveBeenCalled();
    });

    test('CP-UNI-02: Debe rechazar un token JWT manipulado o inválido', () => {
        req.headers['authorization'] = 'Bearer token.falso.invalido';
        verificarToken(req, res, next);
        expect([401, 403]).toContain(res.status.mock.calls[0][0]);
        expect(next).not.toHaveBeenCalled();
    });

    test('CP-UNI-03: Debe permitir el paso e inyectar refugio_id con un token válido', () => {
        const payload = { id: 1, rol: 'Admin', refugio_id: 2 };
        const tokenValido = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
        req.headers['authorization'] = `Bearer ${tokenValido}`;

        verificarToken(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(req.usuario).toBeDefined();
        expect(req.usuario.refugio_id).toBe(2);
    });
});