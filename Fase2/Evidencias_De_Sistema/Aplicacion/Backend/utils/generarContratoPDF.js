const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function obtenerClausulasFormateadas(clausulasPersonalizadas) {
    const porDefecto = [
        '1. Brindar alimentación adecuada, agua fresca, refugio seguro, higiene y trato digno durante toda la vida del animal.',
        '2. Mantener sus controles veterinarios, vacunas, desparasitaciones y cumplir con la esterilización en caso de encontrarse pendiente.',
        '3. Registrar o actualizar la inscripción del animal en el Registro Nacional de Mascotas y no abandonarlo, cederlo ni regalarlo a terceros sin previa autorización de la fundación.',
        '4. Permitir el seguimiento post-adopción acordado con la fundación para velar por el bienestar de la mascota.',
        '5. Aceptar que la firma electrónica simple estampada en este acto junto con la verificación OTP constituye manifestación válida de voluntad conforme a la Ley N° 19.799.'
    ];

    if (!clausulasPersonalizadas) return porDefecto;

    if (Array.isArray(clausulasPersonalizadas)) {
        const limpias = clausulasPersonalizadas.map(c => String(c).trim()).filter(Boolean);
        return limpias.length > 0 ? limpias : porDefecto;
    }

    const texto = String(clausulasPersonalizadas).trim();
    if (!texto) return porDefecto;

    try {
        const parsed = JSON.parse(texto);
        if (Array.isArray(parsed)) {
            const limpias = parsed.map(c => String(c).trim()).filter(Boolean);
            return limpias.length > 0 ? limpias : porDefecto;
        }
    } catch {
    }

    const lineas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    return lineas.length > 0 ? lineas : porDefecto;
}

const generarContratoPDF = (datos) => {
    return new Promise((resolve, reject) => {
        try {
            const dirContratos = path.join(__dirname, '..', 'uploads', 'contratos');
            if (!fs.existsSync(dirContratos)) {
                fs.mkdirSync(dirContratos, { recursive: true });
            }

            const nombreArchivo = `contrato_${datos.contratoId}_${Date.now()}.pdf`;
            const rutaFisica = path.join(dirContratos, nombreArchivo);
            const pdfUrl = `/uploads/contratos/${nombreArchivo}`;

            const doc = new PDFDocument({ margin: 50, size: 'A4' });
            const stream = fs.createWriteStream(rutaFisica);

            doc.pipe(stream);

            const colorPrimario = datos.colorPrincipal || '#1E293B';
            const fechaEmision = new Date(datos.fechaFirma || Date.now()).toLocaleString('es-CL', {
                timeZone: 'America/Santiago'
            });

            doc.rect(0, 0, doc.page.width, 88).fill(colorPrimario);

            doc
                .fillColor('#FFFFFF')
                .fontSize(18)
                .font('Helvetica-Bold')
                .text('CONTRATO DE ADOPCIÓN RESPONSABLE', 50, 26);

            doc
                .fontSize(10)
                .font('Helvetica')
                .text(
                    `Folio #${datos.contratoId} • Emitido por ${datos.nombreRefugio || 'Fundación Rescatista'} • Ley N° 21.020 y Ley N° 19.799`,
                    50,
                    52
                );

            doc.moveDown(3);
            doc.fillColor('#0F172A');

            doc
                .fontSize(10)
                .font('Helvetica')
                .text(
                    `En Chile, a ${fechaEmision}, entre ${datos.nombreRefugio || 'la Organización'} ` +
                    `(RUT ${datos.rutRefugio || 'N/A'}), domiciliada en ${datos.direccionRefugio || 'Chile'}, ` +
                    `en adelante "EL REFUGIO", y don/doña ${datos.nombreAdoptante}, ` +
                    `RUT ${datos.rutAdoptante || 'No informado'}, correo electrónico ${datos.emailAdoptante}, ` +
                    `teléfono ${datos.telefonoAdoptante || 'No informado'}, con domicilio en ` +
                    `${datos.direccionAdoptante || 'No informado'}, en adelante "EL ADOPTANTE", ` +
                    `se celebra el presente Contrato de Adopción Responsable:`,
                    { align: 'justify', lineGap: 3 }
                );

            doc.moveDown(1);

            doc
                .fontSize(11.5)
                .font('Helvetica-Bold')
                .fillColor(colorPrimario)
                .text('1. IDENTIFICACIÓN Y FICHA CLÍNICA DE LA MASCOTA');

            doc.moveDown(0.4);
            doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica');

            const estadoEsterilizado = datos.esterilizado === true ? 'Sí' : (datos.esterilizado === false ? 'No' : 'No informado');
            const estadoVacunas = datos.vacunasAlDia === true ? 'Sí' : (datos.vacunasAlDia === false ? 'No' : 'No informado');

            const fichaMascota = [
                `• Nombre: ${datos.nombreAnimal}   |   Especie / Raza: ${datos.especieAnimal || 'No especificada'} / ${datos.razaAnimal || 'Mestizo'}`,
                `• Sexo / Edad: ${datos.sexoAnimal || 'No especificado'} / ${datos.edadAnimal || 'No especificada'}   |   Peso: ${datos.pesoKg ? `${datos.pesoKg} kg` : 'No registrado'}`,
                `• Código Microchip (Ley 21.020): ${datos.microchipAnimal || 'Pendiente de implantación'}`,
                `• Estado Sanitario: Esterilizado: ${estadoEsterilizado}   |   Vacunas al día: ${estadoVacunas}`,
                ...(datos.observacionesMedicas ? [`• Observaciones médicas: ${datos.observacionesMedicas}`] : [])
            ];

            fichaMascota.forEach((linea) => {
                doc.text(linea, { indent: 10, lineGap: 2 });
            });

            doc.moveDown(1);

            doc
                .fontSize(11.5)
                .font('Helvetica-Bold')
                .fillColor(colorPrimario)
                .text('2. COMPROMISOS DE TENENCIA RESPONSABLE (LEY N° 21.020)');

            doc.moveDown(0.4);
            doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica');

            const clausulas = obtenerClausulasFormateadas(datos.clausulasPersonalizadas);
            clausulas.forEach((clausula) => {
                doc.text(clausula, { align: 'justify', lineGap: 2 });
                doc.moveDown(0.4);
            });

            doc.moveDown(0.6);

            doc
                .fontSize(11.5)
                .font('Helvetica-Bold')
                .fillColor(colorPrimario)
                .text('3. CERTIFICADO DE FIRMA ELECTRÓNICA SIMPLE (LEY N° 19.799)');

            doc.moveDown(0.4);

            const boxTop = doc.y;
            doc
                .rect(50, boxTop, doc.page.width - 100, 110)
                .fillAndStroke('#F8FAFC', '#CBD5E1');

            if (datos.rutaFirmaFisica && fs.existsSync(datos.rutaFirmaFisica)) {
                try {
                    doc.image(datos.rutaFirmaFisica, 65, boxTop + 12, { fit: [150, 60] });
                } catch (imgErr) {
                    console.error('No se pudo incrustar imagen de firma en PDF:', imgErr.message);
                }
            }

            doc
                .fillColor('#334155')
                .fontSize(8.5)
                .font('Helvetica-Bold')
                .text('FIRMADO ELECTRÓNICAMENTE POR:', 235, boxTop + 14);

            doc
                .font('Helvetica')
                .text(`Firmante: ${datos.nombreAdoptante} (${datos.rutAdoptante || 'RUT verificado'})`, 235, boxTop + 28)
                .text(`Código OTP Validado: ${datos.codigoOtp}`, 235, boxTop + 42)
                .text(`Fecha y hora de firma: ${fechaEmision}`, 235, boxTop + 56)
                .text(`IP de firma: ${datos.ipFirma}`, 235, boxTop + 70)
                .text(`Validez Legal: Firma Electrónica Simple - Ley N° 19.799`, 235, boxTop + 84);

            doc.y = boxTop + 122;
            doc
                .fontSize(8)
                .fillColor('#64748B')
                .text(
                    'Documento inmutable generado por Huellita Segura. Su huella criptográfica SHA-256 se encuentra almacenada en la base de datos de auditoría.',
                    50,
                    doc.y,
                    { align: 'center' }
                );

            doc.end();

            stream.on('finish', () => {
                const bufferPdf = fs.readFileSync(rutaFisica);
                const hashDocumento = crypto
                    .createHash('sha256')
                    .update(bufferPdf)
                    .digest('hex');

                resolve({
                    pdfUrl,
                    rutaFisica,
                    hashDocumento
                });
            });

            stream.on('error', (err) => reject(err));
        } catch (error) {
            reject(error);
        }
    });
};

module.exports = { generarContratoPDF };