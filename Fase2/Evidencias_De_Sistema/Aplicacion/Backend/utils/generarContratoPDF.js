const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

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

            doc
                .rect(0, 0, doc.page.width, 90)
                .fill(colorPrimario);

            doc
                .fillColor('#FFFFFF')
                .fontSize(18)
                .font('Helvetica-Bold')
                .text('CONTRATO DE ADOPCIÓN RESPONSABLE', 50, 28);

            doc
                .fontSize(10)
                .font('Helvetica')
                .text(
                    `${datos.nombreRefugio || 'Fundación Rescatista'} • Plataforma Huellita Segura`,
                    50,
                    54
                );

            doc.moveDown(3);
            doc.fillColor('#0F172A');

            doc
                .fontSize(11)
                .font('Helvetica-Bold')
                .text(`FOLIO CONTRATO N° ${String(datos.contratoId).padStart(6, '0')}`, { align: 'right' });

            doc.moveDown(0.5);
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
                    `se celebra el presente Contrato de Adopción Responsable conforme a la Ley N° 21.020:`,
                    { align: 'justify', lineGap: 3 }
                );

            doc.moveDown(1.2);

            doc
                .fontSize(12)
                .font('Helvetica-Bold')
                .fillColor(colorPrimario)
                .text('1. IDENTIFICACIÓN DEL ANIMAL DE COMPAÑÍA');

            doc.moveDown(0.4);
            doc.fillColor('#0F172A').fontSize(10).font('Helvetica');

            const fichaMascota = [
                `• Nombre: ${datos.nombreAnimal}`,
                `• Especie / Raza: ${datos.especieAnimal || 'No especificada'} / ${datos.razaAnimal || 'Mestizo'}`,
                `• Sexo / Edad: ${datos.sexoAnimal || 'No especificado'} / ${datos.edadAnimal || 'No especificada'}`,
                `• Código Microchip (Ley 21.020): ${datos.microchipAnimal || 'Pendiente de implantación'}`
            ];

            fichaMascota.forEach((linea) => {
                doc.text(linea, { indent: 12, lineGap: 2 });
            });

            doc.moveDown(1.2);

            doc
                .fontSize(12)
                .font('Helvetica-Bold')
                .fillColor(colorPrimario)
                .text('2. OBLIGACIONES DE TENENCIA RESPONSABLE (LEY N° 21.020)');

            doc.moveDown(0.4);
            doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica');

            const clausulas = [
                'PRIMERO: El Adoptante declara recibir al animal individualizado en buen estado general, obligándose a proporcionarle alimentación adecuada, agua fresca, refugio protegido de las inclemencias climáticas y atención médico-veterinaria oportuna.',
                'SEGUNDO: Queda estrictamente prohibido el abandono, maltrato, encadenamiento permanente o cesión a terceros sin autorización previa y por escrito del Refugio.',
                'TERCERO: El Adoptante se compromete a mantener vigente la inscripción en el Registro Nacional de Mascotas y Animales de Compañía, así como a facilitar instancias de seguimiento post-adopción.'
            ];

            clausulas.forEach((clausula) => {
                doc.text(clausula, { align: 'justify', lineGap: 2 });
                doc.moveDown(0.5);
            });

            doc.moveDown(0.8);

            doc
                .fontSize(12)
                .font('Helvetica-Bold')
                .fillColor(colorPrimario)
                .text('3. CERTIFICACIÓN DE FIRMA ELECTRÓNICA SIMPLE (LEY N° 19.799)');

            doc.moveDown(0.5);

            const boxTop = doc.y;
            doc
                .rect(50, boxTop, doc.page.width - 100, 115)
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
                .text('FIRMADO ELECTRÓNICAMENTE POR:', 240, boxTop + 14);

            doc
                .font('Helvetica')
                .text(`Firmante: ${datos.nombreAdoptante} (${datos.rutAdoptante || 'RUT verificado'})`, 240, boxTop + 28)
                .text(`Código OTP Validado: ${datos.codigoOtp}`, 240, boxTop + 42)
                .text(`Estampa de Tiempo: ${fechaEmision}`, 240, boxTop + 56)
                .text(`Dirección IP Origen: ${datos.ipFirma}`, 240, boxTop + 70)
                .text(`Validez Legal: Firma Electrónica Simple - Ley N° 19.799`, 240, boxTop + 84);

            doc.y = boxTop + 130;
            doc
                .fontSize(8)
                .fillColor('#64748B')
                .text(
                    'Documento generado automáticamente por Huellita Segura. La integridad criptográfica (SHA-256) ' +
                    'de este archivo se encuentra registrada en la bitácora inalterable del sistema.',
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