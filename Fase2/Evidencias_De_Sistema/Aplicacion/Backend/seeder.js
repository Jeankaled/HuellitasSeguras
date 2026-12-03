const bcrypt = require('bcrypt');
const crypto = require('crypto');
const db = require('./db');
require('dotenv').config();

const inyectarDatosMasivos = async () => {
    try {
        console.log("⏳ Iniciando inyección MASIVA, ESTÁTICA y MULTI-TENANT...");

        // 0. LIMPIAR TABLAS Y REINICIAR IDs (Permite re-ejecutar seeder.js sin borrar Docker)
        await db.query('TRUNCATE TABLE Refugios, Adoptantes RESTART IDENTITY CASCADE;');
        console.log("🧹 Tablas limpiadas e IDs reiniciados a 1");

        // 1. CREAR REFUGIOS CON IDENTIDAD VISUAL ÚNICA
        const refugio1 = await db.query(
            `INSERT INTO Refugios (rut, nombre_organizacion, region, direccion, email_contacto, telefono, historia, color_principal, color_secundario, estado_verificacion)
             VALUES ('11.111.111-1', 'Patitas Felices', 'Santiago', 'Calle Falsa 123, Santiago', 'contacto@patitas.cl', '+56912345678',
                     'Rescatamos, rehabilitamos y buscamos hogares responsables para perros en situación de abandono desde 2018.',
                     '#F9A8D4', '#93C5FD', 'aprobado') RETURNING id;`
        );
        const ref1_id = refugio1.rows[0].id;

        const refugio2 = await db.query(
            `INSERT INTO Refugios (rut, nombre_organizacion, region, direccion, email_contacto, telefono, historia, color_principal, color_secundario, estado_verificacion)
             VALUES ('77.777.777-7', 'Fundación Esperanza', 'Valparaíso', 'Av. Los Pinos 456, Providencia', 'contacto@esperanza.cl', '+56998877665',
                     'Organización dedicada al rescate felino, esterilización comunitaria y tenencia responsable bajo Ley 21.020.',
                     '#34D399', '#FDE047', 'aprobado') RETURNING id;`
        );
        const ref2_id = refugio2.rows[0].id;
        console.log("✅ 2 Refugios creados (Identidad visual diferenciada)");

        // 2. CREAR ADMINISTRADORES
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash('admin123', salt);

        await db.query(
            `INSERT INTO Usuarios (refugio_id, rut, nombre_completo, email, password_hash, rol)
             VALUES ($1, '22.222.222-2', 'Admin Patitas', 'admin@patitas.cl', $2, 'Administrador');`,
            [ref1_id, hash]
        );
        await db.query(
            `INSERT INTO Usuarios (refugio_id, rut, nombre_completo, email, password_hash, rol)
             VALUES ($1, '88.888.888-8', 'Admin Esperanza', 'admin@esperanza.cl', $2, 'Administrador');`,
            [ref2_id, hash]
        );
        console.log("✅ 2 Usuarios administradores listos (Pass: admin123)");

        // 3. CREAR ADOPTANTES GLOBALES (Ciudadanos)
        const nombresAdoptantes = [
            'María González', 'Juan Pérez', 'Camila Rojas', 'Pedro Silva',
            'Ana Soto', 'Luis Torres', 'Carlos Díaz', 'Marta Gómez'
        ];
        const adoptantesIds = [];

        for (let i = 0; i < nombresAdoptantes.length; i++) {
            const adop = await db.query(
                `INSERT INTO Adoptantes (rut, nombre_completo, email, password_hash, telefono, direccion, estado_verificacion_contacto)
                 VALUES ($1, $2, $3, $4, $5, $6, true) RETURNING id;`,
                [
                    `1${i}.000.000-${i}`,
                    nombresAdoptantes[i],
                    `adoptante${i}@gmail.com`,
                    hash,
                    `+5690000000${i}`,
                    `Avenida Siempreviva ${100 + i}`
                ]
            );
            adoptantesIds.push(adop.rows[0].id);
        }
        console.log("✅ 8 Adoptantes globales creados (adoptante0@gmail.com .. adoptante7@gmail.com | Pass: admin123)");

        // 4. CREAR ANIMALES Y SUS FICHAS CLÍNICAS
        const animalesIds = [];

        // --- 10 Animales para Patitas Felices (Firulais [0] y Manchas [2] ya adoptados) ---
        const nombresPatitas = ['Firulais', 'Pelusa', 'Manchas', 'Duque', 'Princesa', 'Boby', 'Simba', 'Nala', 'Rocky', 'Mia'];
        for (let i = 0; i < nombresPatitas.length; i++) {
            const estadoAnimal = (i === 0 || i === 2) ? 'Adoptado' : 'En adopción';
            const sexoAnimal = i % 2 === 0 ? 'Macho' : 'Hembra';
            const anim = await db.query(
                `INSERT INTO Animales (refugio_id, nombre, especie, raza, sexo, edad, estado, microchip, historia)
                 VALUES ($1, $2, 'Perro', 'Mestizo', $3, '2 años', $4, $5, $6) RETURNING id;`,
                [
                    ref1_id,
                    nombresPatitas[i],
                    sexoAnimal,
                    estadoAnimal,
                    `9810200001234${i.toString().padStart(2, '0')}`,
                    `${nombresPatitas[i]} es muy sociable, cariñoso y busca una familia comprometida.`
                ]
            );
            const animalId = anim.rows[0].id;
            animalesIds.push(animalId);

            await db.query(
                `INSERT INTO Fichas_Clinicas (animal_id, refugio_id, esterilizado, vacunas_al_dia, peso_kg, diagnostico_ingreso, observaciones_medicas)
                 VALUES ($1, $2, true, true, $3, 'Ingreso sano tras rescate preventivo', 'Esterilizado, con vacuna óctuple y antirrábica al día.');`,
                [animalId, ref1_id, (12.5 + i).toFixed(1)]
            );
        }

        // --- 5 Animales para Fundación Esperanza (Copito [0] ya adoptado) ---
        const nombresEsperanza = ['Copito', 'Garfield', 'Rex', 'Laika', 'Snoopy'];
        for (let i = 0; i < nombresEsperanza.length; i++) {
            const estadoAnimal = i === 0 ? 'Adoptado' : 'En adopción';
            const sexoAnimal = i % 2 === 0 ? 'Hembra' : 'Macho';
            const anim = await db.query(
                `INSERT INTO Animales (refugio_id, nombre, especie, raza, sexo, edad, estado, microchip, historia)
                 VALUES ($1, $2, 'Gato', 'Mestizo', $3, '8 meses', $4, $5, $6) RETURNING id;`,
                [
                    ref2_id,
                    nombresEsperanza[i],
                    sexoAnimal,
                    estadoAnimal,
                    `9810200009999${i.toString().padStart(2, '0')}`,
                    `${nombresEsperanza[i]} es tranquilo, curioso y acostumbrado a vivir en interior.`
                ]
            );
            const animalId = anim.rows[0].id;
            animalesIds.push(animalId);

            await db.query(
                `INSERT INTO Fichas_Clinicas (animal_id, refugio_id, esterilizado, vacunas_al_dia, peso_kg, diagnostico_ingreso, observaciones_medicas)
                 VALUES ($1, $2, true, true, $3, 'Control inicial favorable', 'Triple felina, antirrábica y desparasitación al día.');`,
                [animalId, ref2_id, (3.8 + i * 0.4).toFixed(1)]
            );
        }
        console.log("✅ 15 Animales y Fichas Clínicas creados (10 en Patitas, 5 en Esperanza)");

        // 5. INYECTAR POSTULACIONES AISLADAS Y CAPTURAR SUS IDs
        const postulacionesPatitasIds = [];
        const estadosPatitas = ['Adoptado', 'En Revisión', 'Adoptado'];

        for (let i = 0; i < 3; i++) {
            const yaAprobada = estadosPatitas[i] === 'Adoptado';
            const post = await db.query(
                `INSERT INTO Postulaciones (
                    adoptante_id, animal_id, refugio_id, estado_postulacion, acepta_tratamiento_datos,
                    foto_cedula_url, tipo_vivienda, composicion_hogar, otras_mascotas, tiempo_solas, motivacion,
                    entrevista_realizada, visita_realizada, aprobacion_comite
                 )
                 VALUES ($1, $2, $3, $4, true, 'https://ejemplo.com/docs/cedula_mock.jpg',
                         'Casa con patio cerrado', '2 adultos', 'No tiene otras mascotas', 'Menos de 4 horas',
                         'Queremos brindar un hogar responsable y definitivo.', $5, $5, $5)
                 RETURNING id;`,
                [adoptantesIds[i], animalesIds[i], ref1_id, estadosPatitas[i], yaAprobada]
            );
            const postId = post.rows[0].id;
            postulacionesPatitasIds.push(postId);

            await db.query(
                'INSERT INTO Historial_Postulaciones (postulacion_id, accion, detalle) VALUES ($1, $2, $3);',
                [postId, 'Postulación recibida', 'El adoptante completó el formulario inicial de evaluación.']
            );
        }

        const postulacionesEsperanzaIds = [];
        const estadosEsperanza = ['Adoptado', 'Aprobada'];

        for (let i = 3; i < 5; i++) {
            const idx = i - 3;
            const yaAprobada = estadosEsperanza[idx] === 'Adoptado';
            const post = await db.query(
                `INSERT INTO Postulaciones (
                    adoptante_id, animal_id, refugio_id, estado_postulacion, acepta_tratamiento_datos,
                    foto_cedula_url, tipo_vivienda, composicion_hogar, otras_mascotas, tiempo_solas, motivacion,
                    entrevista_realizada, visita_realizada, aprobacion_comite
                 )
                 VALUES ($1, $2, $3, $4, true, 'https://ejemplo.com/docs/cedula_mock.jpg',
                         'Departamento con malla de seguridad', '1 adulto', '1 gato esterilizado', '4 a 6 horas',
                         'Buscamos compañía responsable para nuestro hogar.', true, $5, true)
                 RETURNING id;`,
                [adoptantesIds[i], animalesIds[10 + idx], ref2_id, estadosEsperanza[idx], yaAprobada]
            );
            const postId = post.rows[0].id;
            postulacionesEsperanzaIds.push(postId);

            await db.query(
                'INSERT INTO Historial_Postulaciones (postulacion_id, accion, detalle) VALUES ($1, $2, $3);',
                [postId, 'Postulación recibida', 'El adoptante completó el formulario inicial de evaluación.']
            );
        }
        console.log("✅ 5 Postulaciones e Historial creados de forma aislada");

        // 6. INYECTAR HORARIOS DE ENTREVISTA DISPONIBLES PARA PRUEBAS DE AGENDAMIENTO
        await db.query(
            `INSERT INTO Horarios_Entrevista (refugio_id, fecha, hora, disponible, postulacion_id, link_videollamada) VALUES
             ($1, '2026-12-03', '10:00', TRUE, NULL, 'https://meet.google.com/patitas-entrevista-1'),
             ($1, '2026-12-03', '15:30', TRUE, NULL, 'https://meet.google.com/patitas-entrevista-2'),
             ($1, '2026-12-04', '11:00', FALSE, $3, 'https://meet.google.com/patitas-entrevista-3'),
             ($2, '2026-12-03', '12:00', TRUE, NULL, 'https://meet.google.com/esperanza-entrevista-1'),
             ($2, '2026-12-04', '16:00', TRUE, NULL, 'https://meet.google.com/esperanza-entrevista-2');`,
            [ref1_id, ref2_id, postulacionesPatitasIds[1]]
        );
        console.log("✅ Horarios de entrevista cargados (disponibles y 1 reservado)");

        // 7. INYECTAR CONTRATOS DE ADOPCIÓN VINCULADOS A SU POSTULACIÓN
        const hashDemo1 = crypto.createHash('sha256').update('contrato-1-maria-firulais').digest('hex');
        const hashDemo2 = crypto.createHash('sha256').update('contrato-3-camila-manchas').digest('hex');
        const hashDemo3 = crypto.createHash('sha256').update('contrato-4-pedro-copito').digest('hex');

        // --- Contratos para PATITAS FELICES ---
        await db.query(
            `INSERT INTO Contratos_Adopcion (refugio_id, animal_id, adoptante_id, postulacion_id, estado_firma, pdf_url, codigo_otp_firma, ip_firma, hash_documento, estampa_tiempo)
             VALUES ($1, $2, $3, $4, 'firmado', '/uploads/contrato-base-adopcion.pdf', '482910', '190.160.12.45', $5, CURRENT_TIMESTAMP);`,
            [ref1_id, animalesIds[0], adoptantesIds[0], postulacionesPatitasIds[0], hashDemo1]
        );
        await db.query(
            `INSERT INTO Contratos_Adopcion (refugio_id, animal_id, adoptante_id, postulacion_id, estado_firma, pdf_url, codigo_otp_firma)
             VALUES ($1, $2, $3, $4, 'enviado', '/uploads/contrato-base-adopcion.pdf', '739104');`,
            [ref1_id, animalesIds[1], adoptantesIds[1], postulacionesPatitasIds[1]]
        );
        await db.query(
            `INSERT INTO Contratos_Adopcion (refugio_id, animal_id, adoptante_id, postulacion_id, estado_firma, pdf_url, codigo_otp_firma, ip_firma, hash_documento, estampa_tiempo)
             VALUES ($1, $2, $3, $4, 'firmado', '/uploads/contrato-base-adopcion.pdf', '915203', '190.160.18.92', $5, CURRENT_TIMESTAMP);`,
            [ref1_id, animalesIds[2], adoptantesIds[2], postulacionesPatitasIds[2], hashDemo2]
        );

        // --- Contratos para FUNDACIÓN ESPERANZA ---
        await db.query(
            `INSERT INTO Contratos_Adopcion (refugio_id, animal_id, adoptante_id, postulacion_id, estado_firma, pdf_url, codigo_otp_firma, ip_firma, hash_documento, estampa_tiempo)
             VALUES ($1, $2, $3, $4, 'firmado', '/uploads/contrato-base-adopcion.pdf', '604821', '200.83.41.10', $5, CURRENT_TIMESTAMP);`,
            [ref2_id, animalesIds[10], adoptantesIds[3], postulacionesEsperanzaIds[0], hashDemo3]
        );
        await db.query(
            `INSERT INTO Contratos_Adopcion (refugio_id, animal_id, adoptante_id, postulacion_id, estado_firma, pdf_url, codigo_otp_firma)
             VALUES ($1, $2, $3, $4, 'enviado', '/uploads/contrato-base-adopcion.pdf', '551928');`,
            [ref2_id, animalesIds[11], adoptantesIds[4], postulacionesEsperanzaIds[1]]
        );
        console.log("✅ 5 Contratos de adopción vinculados a sus postulaciones");

        // 8. INYECTAR 1 REPORTE COMUNITARIO (BOTÓN ROJO) DE PRUEBA
        await db.query(
            `INSERT INTO Reportes_Adoptantes (refugio_id, adoptante_rut, tipo_falta, descripcion)
             VALUES ($1, '17.000.000-7', 'Incumplimiento de contrato / seguimiento', 'No respondió los seguimientos post-adopción acordados.');`,
            [ref1_id]
        );
        console.log("✅ 1 Alerta comunitaria (Botón Rojo) cargada para pruebas");

        console.log(" ¡PROCESO FINALIZADO! La base de datos está poblada y lista.");
        process.exit(0);
    } catch (error) {
        console.error("❌ Error al inyectar datos:", error);
        process.exit(1);
    }
};

inyectarDatosMasivos();