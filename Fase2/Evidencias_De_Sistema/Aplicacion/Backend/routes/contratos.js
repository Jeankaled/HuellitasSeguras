const express = require('express');
const router = express.Router();
const db = require('../db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const nodemailer = require('nodemailer');
const { generarContratoPDF } = require('../utils/generarContratoPDF');


const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${file.fieldname}${path.extname(file.originalname)}`);
    }
});

const fileFilter = (req, file, cb) => {
    const tiposPermitidos = /jpeg|jpg|png|webp|pdf/;
    const extValida = tiposPermitidos.test(path.extname(file.originalname).toLowerCase());
    const mimeValido = tiposPermitidos.test(file.mimetype);
    if (extValida && mimeValido) return cb(null, true);
    cb(new Error('Formato no válido. Solo se permiten imágenes (PNG, JPG, WEBP) o PDF.'));
};

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter
});

const subirArchivosContrato = upload.fields([
    { name: 'firma_imagen', maxCount: 1 },
    { name: 'pdf', maxCount: 1 }
]);


const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

function guardarFirmaBase64(dataUrl, contratoId) {
    if (!dataUrl || typeof dataUrl !== 'string') return { url: null, rutaFisica: null };

    if (dataUrl.startsWith('/uploads/')) {
        const rutaLocal = path.join(__dirname, '..', dataUrl.replace(/^\//, ''));
        return { url: dataUrl, rutaFisica: fs.existsSync(rutaLocal) ? rutaLocal : null };
    }
    if (dataUrl.startsWith('http')) {
        return { url: dataUrl, rutaFisica: null };
    }

    const matches = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
    if (!matches) return { url: null, rutaFisica: null };

    const extension = matches[1] === 'jpeg' ? 'jpg' : matches[1];
    const buffer = Buffer.from(matches[2], 'base64');
    const nombreArchivo = `firma-contrato-${contratoId}-${Date.now()}.${extension}`;
    const rutaFisica = path.join(uploadsDir, nombreArchivo);

    fs.writeFileSync(rutaFisica, buffer);
    return {
        url: `/uploads/${nombreArchivo}`,
        rutaFisica
    };
}


router.get('/', async (req, res) => {
    try {
        const { postulacion_id, animal_id } = req.query;

        if (req.usuario.rol === 'Adoptante') {
            let query = `
                SELECT c.*,
                       c.pdf_url AS contrato_pdf_url,
                       a.nombre AS nombre_animal,
                       a.especie AS especie_animal,
                       a.raza AS raza_animal,
                       a.sexo AS sexo_animal,
                       a.microchip AS microchip_animal,
                       a.foto AS foto_animal,
                       r.nombre_organizacion AS nombre_refugio,
                       r.rut AS rut_refugio,
                       r.direccion AS direccion_refugio,
                       r.telefono AS telefono_refugio,
                       r.logo_url AS logo_refugio,
                       r.color_principal,
                       fc.esterilizado,
                       fc.vacunas_al_dia,
                       fc.peso_kg,
                       fc.observaciones_medicas
                FROM Contratos_Adopcion c
                LEFT JOIN Animales a ON c.animal_id = a.id
                LEFT JOIN Refugios r ON c.refugio_id = r.id
                LEFT JOIN Fichas_Clinicas fc ON fc.animal_id = a.id
                WHERE c.adoptante_id = $1
            `;
            const params = [req.usuario.id];

            if (postulacion_id) {
                params.push(postulacion_id);
                query += ` AND c.postulacion_id = $${params.length}`;
            }

            query += ` ORDER BY c.id DESC;`;
            const resultado = await db.query(query, params);
            return res.json({
                mensaje: 'Mis contratos de adopción',
                cantidad: resultado.rowCount,
                datos: resultado.rows
            });
        }

        const refugio_id = req.usuario.refugio_id;
        let query = `
            SELECT c.*,
                   c.pdf_url AS contrato_pdf_url,
                   a.nombre AS nombre_animal,
                   a.especie AS especie_animal,
                   a.microchip AS microchip_animal,
                   a.foto AS foto_animal,
                   ad.nombre_completo AS nombre_adoptante,
                   ad.rut AS rut_adoptante,
                   ad.email AS correo_adoptante,
                   ad.telefono AS telefono_adoptante,
                   ad.direccion AS direccion_adoptante
            FROM Contratos_Adopcion c
            LEFT JOIN Animales a ON c.animal_id = a.id
            LEFT JOIN Adoptantes ad ON c.adoptante_id = ad.id
            WHERE c.refugio_id = $1
        `;
        const params = [refugio_id];

        if (postulacion_id) {
            params.push(postulacion_id);
            query += ` AND c.postulacion_id = $${params.length}`;
        }
        if (animal_id) {
            params.push(animal_id);
            query += ` AND c.animal_id = $${params.length}`;
        }

        query += ` ORDER BY c.id DESC;`;
        const resultado = await db.query(query, params);
        res.json({
            mensaje: 'Contratos del refugio obtenidos',
            cantidad: resultado.rowCount,
            datos: resultado.rows
        });
    } catch (error) {
        console.error('Error al listar contratos:', error);
        res.status(500).json({ error: 'Error interno al consultar los contratos' });
    }
});

router.get('/postulacion/:postulacionId', async (req, res) => {
    try {
        const { postulacionId } = req.params;
        if (isNaN(postulacionId)) {
            return res.status(400).json({ error: 'ID de postulación no válido' });
        }

        const esAdoptante = req.usuario.rol === 'Adoptante';
        const filtroRol = esAdoptante ? 'c.adoptante_id = $2' : 'c.refugio_id = $2';
        const idPropietario = esAdoptante ? req.usuario.id : req.usuario.refugio_id;

        const query = `
            SELECT c.*,
                   c.pdf_url AS contrato_pdf_url,
                   a.nombre AS nombre_animal, a.especie AS especie_animal, a.raza AS raza_animal,
                   a.sexo AS sexo_animal, a.microchip AS microchip_animal, a.foto AS foto_animal,
                   r.nombre_organizacion AS nombre_refugio, r.rut AS rut_refugio,
                   r.direccion AS direccion_refugio, r.telefono AS telefono_refugio,
                   r.logo_url AS logo_refugio, r.color_principal,
                   ad.nombre_completo AS nombre_adoptante, ad.rut AS rut_adoptante,
                   ad.email AS correo_adoptante, ad.telefono AS telefono_adoptante, ad.direccion AS direccion_adoptante,
                   fc.esterilizado, fc.vacunas_al_dia, fc.peso_kg, fc.diagnostico_ingreso, fc.observaciones_medicas
            FROM Contratos_Adopcion c
            LEFT JOIN Animales a ON c.animal_id = a.id
            LEFT JOIN Refugios r ON c.refugio_id = r.id
            LEFT JOIN Adoptantes ad ON c.adoptante_id = ad.id
            LEFT JOIN Fichas_Clinicas fc ON fc.animal_id = a.id
            WHERE c.postulacion_id = $1 AND ${filtroRol}
            ORDER BY c.id DESC
            LIMIT 1;
        `;

        const resultado = await db.query(query, [postulacionId, idPropietario]);
        if (resultado.rowCount === 0) {
            return res.status(404).json({ error: 'Aún no existe un contrato emitido para esta postulación.' });
        }

        res.json({
            mensaje: 'Contrato obtenido con éxito',
            datos: resultado.rows[0]
        });
    } catch (error) {
        console.error('Error al consultar contrato por postulación:', error);
        res.status(500).json({ error: 'Error interno al consultar el contrato' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        if (isNaN(id)) {
            return res.status(400).json({ error: 'ID de contrato no válido' });
        }

        const esAdoptante = req.usuario.rol === 'Adoptante';
        const filtroRol = esAdoptante ? 'c.adoptante_id = $2' : 'c.refugio_id = $2';
        const idPropietario = esAdoptante ? req.usuario.id : req.usuario.refugio_id;

        const query = `
            SELECT c.*,
                   c.pdf_url AS contrato_pdf_url,
                   a.nombre AS nombre_animal, a.especie AS especie_animal, a.raza AS raza_animal,
                   a.sexo AS sexo_animal, a.microchip AS microchip_animal, a.foto AS foto_animal,
                   r.nombre_organizacion AS nombre_refugio, r.rut AS rut_refugio,
                   r.direccion AS direccion_refugio, r.telefono AS telefono_refugio,
                   r.logo_url AS logo_refugio, r.color_principal,
                   ad.nombre_completo AS nombre_adoptante, ad.rut AS rut_adoptante,
                   ad.email AS correo_adoptante, ad.telefono AS telefono_adoptante, ad.direccion AS direccion_adoptante,
                   fc.esterilizado, fc.vacunas_al_dia, fc.peso_kg, fc.diagnostico_ingreso, fc.observaciones_medicas
            FROM Contratos_Adopcion c
            LEFT JOIN Animales a ON c.animal_id = a.id
            LEFT JOIN Refugios r ON c.refugio_id = r.id
            LEFT JOIN Adoptantes ad ON c.adoptante_id = ad.id
            LEFT JOIN Fichas_Clinicas fc ON fc.animal_id = a.id
            WHERE c.id = $1 AND ${filtroRol};
        `;

        const resultado = await db.query(query, [id, idPropietario]);
        if (resultado.rowCount === 0) {
            return res.status(404).json({ error: 'Contrato no encontrado o sin permisos para verlo' });
        }

        res.json({
            mensaje: 'Detalle de contrato obtenido',
            datos: resultado.rows[0]
        });
    } catch (error) {
        console.error('Error al obtener contrato por ID:', error);
        res.status(500).json({ error: 'Error interno al consultar el contrato' });
    }
});


router.post('/', async (req, res) => {
    try {
        if (req.usuario.rol === 'Adoptante' || !req.usuario.refugio_id) {
            return res.status(403).json({ error: 'Solo el personal de la fundación puede emitir contratos.' });
        }

        const refugio_id = req.usuario.refugio_id;
        const { postulacion_id, pdf_url } = req.body;

        if (!postulacion_id) {
            return res.status(400).json({ error: 'Debes indicar el ID de la postulación (postulacion_id).' });
        }

        const postulacionQuery = await db.query(
            `SELECT p.*, a.nombre AS nombre_animal, ad.email AS correo_adoptante, ad.nombre_completo AS nombre_adoptante
             FROM Postulaciones p
             LEFT JOIN Animales a ON p.animal_id = a.id
             LEFT JOIN Adoptantes ad ON p.adoptante_id = ad.id
             WHERE p.id = $1 AND p.refugio_id = $2`,
            [postulacion_id, refugio_id]
        );

        if (postulacionQuery.rowCount === 0) {
            return res.status(404).json({ error: 'Postulación no encontrada o no pertenece a tu fundación.' });
        }

        const postulacion = postulacionQuery.rows[0];

        const existente = await db.query(
            'SELECT *, pdf_url AS contrato_pdf_url FROM Contratos_Adopcion WHERE postulacion_id = $1 AND refugio_id = $2 LIMIT 1',
            [postulacion_id, refugio_id]
        );

        if (existente.rowCount > 0) {
            return res.status(200).json({
                mensaje: 'Esta postulación ya tiene un contrato emitido.',
                datos: existente.rows[0]
            });
        }

        const codigoOtp = String(Math.floor(100000 + Math.random() * 900000));
        const pdfInicial = pdf_url || '/uploads/contrato-base-adopcion.pdf';

        const nuevoContrato = await db.query(
            `INSERT INTO Contratos_Adopcion
             (refugio_id, animal_id, adoptante_id, postulacion_id, pdf_url, codigo_otp_firma, estado_firma)
             VALUES ($1, $2, $3, $4, $5, $6, 'enviado')
             RETURNING *, pdf_url AS contrato_pdf_url`,
            [refugio_id, postulacion.animal_id, postulacion.adoptante_id, postulacion_id, pdfInicial, codigoOtp]
        );

        await db.query(
            `UPDATE Postulaciones SET estado_postulacion = 'Contrato Enviado' WHERE id = $1`,
            [postulacion_id]
        );

        await db.query(
            'INSERT INTO Historial_Postulaciones (postulacion_id, accion, detalle) VALUES ($1, $2, $3)',
            [postulacion_id, 'Contrato de adopción enviado', `La fundación emitió el contrato digital para ${postulacion.nombre_animal}.`]
        );

        try {
            if (process.env.EMAIL_USER && process.env.EMAIL_PASS && postulacion.correo_adoptante) {
                await transporter.sendMail({
                    from: `"Huellita Segura" <${process.env.EMAIL_USER}>`,
                    to: postulacion.correo_adoptante,
                    subject: `¡Tu contrato de adopción para ${postulacion.nombre_animal} está listo! 🐾`,
                    html: `
                        <div style="font-family: Arial, sans-serif; color: #334155;">
                            <h2>Hola, ${postulacion.nombre_adoptante}</h2>
                            <p>La fundación ha emitido el <strong>Contrato de Adopción Responsable</strong> para <strong>${postulacion.nombre_animal}</strong>.</p>
                            <p>Tu código de verificación de firma (OTP) es: <strong style="font-size: 18px; letter-spacing: 2px;">${codigoOtp}</strong></p>
                            <p>Ingresa a tu cuenta en Huellita Segura para revisarlo y firmarlo digitalmente.</p>
                        </div>
                    `
                });
            }
        } catch (mailError) {
            console.error('Advertencia al enviar correo de contrato:', mailError.message);
        }

        res.status(201).json({
            mensaje: 'Contrato generado y enviado al adoptante con éxito',
            datos: nuevoContrato.rows[0]
        });
    } catch (error) {
        console.error('Error al crear contrato:', error);
        res.status(500).json({ error: 'Error interno al emitir el contrato' });
    }
});

router.post('/:id/solicitar-otp', async (req, res) => {
    try {
        const { id } = req.params;
        if (req.usuario.rol !== 'Adoptante') {
            return res.status(403).json({ error: 'Solo el adoptante titular puede solicitar el código OTP.' });
        }

        const contratoRes = await db.query(
            `SELECT c.id, c.estado_firma, ad.email, ad.nombre_completo, a.nombre AS nombre_animal
             FROM Contratos_Adopcion c
             JOIN Adoptantes ad ON c.adoptante_id = ad.id
             JOIN Animales a ON c.animal_id = a.id
             WHERE c.id = $1 AND c.adoptante_id = $2`,
            [id, req.usuario.id]
        );

        if (contratoRes.rowCount === 0) {
            return res.status(404).json({ error: 'Contrato no encontrado o no te pertenece.' });
        }

        if (String(contratoRes.rows[0].estado_firma).toLowerCase() === 'firmado') {
            return res.status(400).json({ error: 'Este contrato ya se encuentra firmado.' });
        }

        const nuevoOtp = String(Math.floor(100000 + Math.random() * 900000));
        await db.query('UPDATE Contratos_Adopcion SET codigo_otp_firma = $1 WHERE id = $2', [nuevoOtp, id]);

        const { email, nombre_completo, nombre_animal } = contratoRes.rows[0];
        console.log(`[OTP Contrato #${id}] Código generado para ${email}: ${nuevoOtp}`);

        if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
            await transporter.sendMail({
                from: `"Huellita Segura" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: `Código de verificación para firmar contrato (${nombre_animal})`,
                html: `
                    <div style="font-family: Arial, sans-serif; color: #334155;">
                        <h3>Hola, ${nombre_completo}</h3>
                        <p>Usa el siguiente código de un solo uso (OTP) para validar tu firma electrónica en el contrato de <strong>${nombre_animal}</strong>:</p>
                        <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px; color: #0f172a;">${nuevoOtp}</p>
                    </div>
                `
            });
        }

        res.json({
            mensaje: 'Código OTP enviado a tu correo electrónico registrado.',
            ...(process.env.NODE_ENV !== 'production' ? { otp_prueba: nuevoOtp } : {})
        });
    } catch (error) {
        console.error('Error al solicitar OTP:', error);
        res.status(500).json({ error: 'Error interno al generar el código OTP' });
    }
});


async function procesarFirmaContrato(req, res) {
    try {
        const { id } = req.params;
        if (req.usuario.rol !== 'Adoptante') {
            return res.status(403).json({ error: 'Solo el adoptante titular puede firmar este contrato.' });
        }

        const contratoRes = await db.query(
            `SELECT c.*,
                    ad.rut AS rut_adoptante, ad.nombre_completo AS nombre_adoptante,
                    ad.email AS email_adoptante, ad.telefono AS telefono_adoptante, ad.direccion AS direccion_adoptante,
                    a.nombre AS nombre_animal, a.especie AS especie_animal, a.raza AS raza_animal,
                    a.sexo AS sexo_animal, a.edad AS edad_animal, a.microchip AS microchip_animal,
                    r.nombre_organizacion AS nombre_refugio, r.rut AS rut_refugio,
                    r.direccion AS direccion_refugio, r.color_principal
             FROM Contratos_Adopcion c
             JOIN Adoptantes ad ON c.adoptante_id = ad.id
             JOIN Animales a ON c.animal_id = a.id
             LEFT JOIN Refugios r ON c.refugio_id = r.id
             WHERE c.id = $1 AND c.adoptante_id = $2`,
            [id, req.usuario.id]
        );

        if (contratoRes.rowCount === 0) {
            return res.status(404).json({ error: 'Contrato no encontrado o no te pertenece.' });
        }

        const contrato = contratoRes.rows[0];

        if (String(contrato.estado_firma).toLowerCase() === 'firmado') {
            return res.status(400).json({ error: 'Este contrato ya fue firmado anteriormente.' });
        }

        const otpIngresado = req.body.codigo_otp || req.body.codigo_otp_firma || req.body.otp;
        if (otpIngresado && contrato.codigo_otp_firma && String(otpIngresado).trim() !== String(contrato.codigo_otp_firma).trim()) {
            return res.status(400).json({ error: 'El código de verificación OTP ingresado es incorrecto.' });
        }

        let firmaImagenUrl = null;
        let rutaFirmaFisica = null;

        if (req.files?.['firma_imagen']?.[0]) {
            const archivoFirma = req.files['firma_imagen'][0];
            firmaImagenUrl = `/uploads/${archivoFirma.filename}`;
            rutaFirmaFisica = path.join(uploadsDir, archivoFirma.filename);
        } else {
            const firmaRaw = req.body.firma_base64 || req.body.firma_imagen_url || req.body.firma;
            const guardada = guardarFirmaBase64(firmaRaw, id);
            firmaImagenUrl = guardada.url;
            rutaFirmaFisica = guardada.rutaFisica;
        }

        if (!firmaImagenUrl && !otpIngresado) {
            return res.status(400).json({ error: 'Debes dibujar tu firma o ingresar el código OTP para firmar.' });
        }

        const ipFirma = (req.headers['x-forwarded-for']?.split(',')[0] || req.socket?.remoteAddress || '127.0.0.1').trim();
        const userAgent = req.headers['user-agent'] || 'No especificado';
        const fechaFirma = new Date();
        const otpValidado = String(otpIngresado || contrato.codigo_otp_firma || 'VALIDADO').trim();

        const { pdfUrl, hashDocumento } = await generarContratoPDF({
            contratoId: contrato.id,
            nombreRefugio: contrato.nombre_refugio,
            rutRefugio: contrato.rut_refugio,
            direccionRefugio: contrato.direccion_refugio,
            colorPrincipal: contrato.color_principal,
            nombreAdoptante: contrato.nombre_adoptante,
            rutAdoptante: contrato.rut_adoptante,
            emailAdoptante: contrato.email_adoptante,
            telefonoAdoptante: contrato.telefono_adoptante,
            direccionAdoptante: contrato.direccion_adoptante,
            nombreAnimal: contrato.nombre_animal,
            especieAnimal: contrato.especie_animal,
            razaAnimal: contrato.raza_animal,
            sexoAnimal: contrato.sexo_animal,
            edadAnimal: contrato.edad_animal,
            microchipAnimal: contrato.microchip_animal,
            codigoOtp: otpValidado,
            ipFirma,
            fechaFirma,
            rutaFirmaFisica
        });

        const actualizado = await db.query(
            `UPDATE Contratos_Adopcion
             SET estado_firma = 'firmado',
                 firma_imagen_url = COALESCE($1, firma_imagen_url),
                 pdf_url = $2,
                 ip_firma = $3,
                 hash_documento = $4,
                 user_agent_firma = $5,
                 fecha_firma = $6,
                 estampa_tiempo = $6
             WHERE id = $7
             RETURNING *, pdf_url AS contrato_pdf_url`,
            [firmaImagenUrl, pdfUrl, ipFirma, hashDocumento, userAgent, fechaFirma, id]
        );

        await db.query(`UPDATE Animales SET estado = 'Adoptado' WHERE id = $1`, [contrato.animal_id]);

        if (contrato.postulacion_id) {
            await db.query(
                `UPDATE Postulaciones SET estado_postulacion = 'Adoptado' WHERE id = $1`,
                [contrato.postulacion_id]
            );

            await db.query(
                'INSERT INTO Historial_Postulaciones (postulacion_id, accion, detalle) VALUES ($1, $2, $3)',
                [
                    contrato.postulacion_id,
                    'Contrato firmado digitalmente',
                    `Adopción formalizada para ${contrato.nombre_animal}. Hash SHA-256: ${hashDocumento.slice(0, 16)}...`
                ]
            );
        }

        res.json({
            mensaje: '¡Contrato firmado con éxito! Adopción formalizada y PDF legal generado.',
            contrato_pdf_url: pdfUrl,
            pdf_url: pdfUrl,
            hash_documento: hashDocumento,
            datos: actualizado.rows[0]
        });
    } catch (error) {
        console.error('Error al firmar contrato:', error);
        res.status(500).json({ error: 'Error interno al registrar la firma del contrato' });
    }
}

router.put('/:id/firmar', subirArchivosContrato, procesarFirmaContrato);
router.post('/:id/firmar', subirArchivosContrato, procesarFirmaContrato);


router.put('/:id', subirArchivosContrato, async (req, res) => {
    try {
        const { id } = req.params;
        const { refugio_id } = req.usuario;
        if (!refugio_id) {
            return res.status(403).json({ error: 'Sin permisos de fundación.' });
        }

        const pdfSubido = req.files?.['pdf']?.[0] ? `/uploads/${req.files['pdf'][0].filename}` : null;
        const pdfUrl = pdfSubido || req.body.pdf_url || req.body.contrato_pdf_url || null;
        const { estado_firma } = req.body;

        const resultado = await db.query(
            `UPDATE Contratos_Adopcion
             SET pdf_url = COALESCE($1, pdf_url),
                 estado_firma = COALESCE($2, estado_firma)
             WHERE id = $3 AND refugio_id = $4
             RETURNING *, pdf_url AS contrato_pdf_url`,
            [pdfUrl, estado_firma || null, id, refugio_id]
        );

        if (resultado.rowCount === 0) {
            return res.status(404).json({ error: 'Contrato no encontrado o sin permisos' });
        }

        res.json({ mensaje: 'Contrato actualizado', datos: resultado.rows[0] });
    } catch (error) {
        console.error('Error al actualizar contrato:', error);
        res.status(500).json({ error: 'Error interno al actualizar el contrato' });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { refugio_id } = req.usuario;

        const check = await db.query(
            'SELECT estado_firma FROM Contratos_Adopcion WHERE id = $1 AND refugio_id = $2',
            [id, refugio_id]
        );

        if (check.rowCount === 0) {
            return res.status(404).json({ error: 'Contrato no encontrado o sin permisos' });
        }

        if (String(check.rows[0].estado_firma).toLowerCase() === 'firmado') {
            return res.status(400).json({ error: 'Por resguardo legal (Ley 19.799), un contrato firmado no puede eliminarse.' });
        }

        await db.query('DELETE FROM Contratos_Adopcion WHERE id = $1 AND refugio_id = $2', [id, refugio_id]);
        res.json({ mensaje: 'Borrador de contrato eliminado correctamente' });
    } catch (error) {
        console.error('Error al eliminar contrato:', error);
        res.status(500).json({ error: 'Error interno al eliminar el contrato' });
    }
});

module.exports = router;