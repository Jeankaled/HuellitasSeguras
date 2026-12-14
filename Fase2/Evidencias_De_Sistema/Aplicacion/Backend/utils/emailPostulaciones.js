// Archivo: utils/emailPostulaciones.js

const escaparHtml = (texto = '') =>
    String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const normalizarTexto = (texto = '') =>
    String(texto)
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

const generarCorreoPostulacion = ({
    estado,
    nombreAdoptante,
    nombreMascota,
    nombreRefugio,
    colorPrincipal,
    frontendUrl,
    motivoRechazo,
    motivo
}) => {
    const colorBoton = colorPrincipal || '#F9A8D4';
    const estadoNormalizado = normalizarTexto(estado);
    const notaRechazo = String(motivoRechazo || motivo || '').trim();

    const botonHtml = `
        <div style="margin: 24px 0;">
            <a href="${frontendUrl}" target="_blank" rel="noopener noreferrer" style="padding: 12px 24px; background-color: ${colorBoton}; color: #ffffff; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
                Ver estado de mi postulación
            </a>
        </div>
    `;

    const envolverHtml = (contenido) => `
        <div style="font-family: Arial, sans-serif; color: #334155; max-width: 600px; line-height: 1.6;">
            ${contenido}
        </div>
    `;

    // 1. En Evaluación
    if (estadoNormalizado === 'en evaluacion') {
        return {
            subject: `Tu postulación por ${nombreMascota} está En Evaluación — ${nombreRefugio}`,
            html: envolverHtml(`
                <p>¡Hola, <strong>${nombreAdoptante}</strong>!</p>
                <p>En <strong>${nombreRefugio}</strong> nos llena de orgullo acompañar a personas que, como tú, eligen transformar una vida a través de la adopción responsable. Queremos contarte que tu postulación para darle un hogar a <strong>${nombreMascota}</strong> acaba de avanzar a la etapa: <strong>En Evaluación</strong>.</p>
                <p>Nuestro equipo está revisando con mucho cariño cada detalle de tu solicitud para asegurarnos de que <strong>${nombreMascota}</strong> y tú sean el equipo perfecto para toda la vida. Sabemos la emoción que se siente al dar este paso y agradecemos enormemente tu paciencia mientras cuidamos cada detalle de su futuro.</p>
                ${botonHtml}
                <p>Si tienes dudas o quieres comentarnos algo adicional, responde directamente a este correo y con gusto conversamos.</p>
                <p>Con cariño,<br><strong>El equipo de ${nombreRefugio}</strong></p>
            `)
        };
    }

    // 2. Revisión de Documentos
    if (estadoNormalizado.includes('documento')) {
        return {
            subject: `Estamos revisando tus documentos por ${nombreMascota} — ${nombreRefugio}`,
            html: envolverHtml(`
                <p>¡Hola, <strong>${nombreAdoptante}</strong>!</p>
                <p>¡Tu proceso sigue avanzando súper bien! Queremos contarte que tu postulación para adoptar a <strong>${nombreMascota}</strong> pasó a la etapa de <strong>Revisión de Documentos</strong>.</p>
                <p>En este momento nuestro equipo está verificando con mucha dedicación los antecedentes y respaldos de tu solicitud. Este paso es fundamental para garantizar un proceso transparente, seguro y alineado con la tenencia responsable, pensando siempre en el bienestar de <strong>${nombreMascota}</strong>.</p>
                <p>Agradecemos muchísimo tu disposición y compromiso en cada etapa. En cuanto finalicemos esta validación, te avisaremos de inmediato para dar el siguiente paso.</p>
                ${botonHtml}
                <p>Si necesitas complementar algún documento o tienes cualquier consulta, puedes responder directamente a este correo y te ayudaremos felices.</p>
                <p>Con cariño,<br><strong>El equipo de ${nombreRefugio}</strong></p>
            `)
        };
    }

    // 3. Entrevista / Visita
    if (estadoNormalizado.includes('entrevista') || estadoNormalizado.includes('visita')) {
        return {
            subject: `¡Estás a un paso de conocer a ${nombreMascota}! — ${nombreRefugio}`,
            html: envolverHtml(`
                <p>¡Hola, <strong>${nombreAdoptante}</strong>!</p>
                <p>¡Tenemos excelentes noticias! Tu postulación para adoptar a <strong>${nombreMascota}</strong> avanzó a la etapa de <strong>Entrevista</strong>. Nos alegra muchísimo ver el compromiso con el que te estás preparando para recibir a un nuevo integrante en tu familia.</p>
                <p>Muy pronto nos pondremos en contacto contigo para coordinar una breve conversación donde podremos conocernos mejor, resolver todas tus preguntas y contarte más sobre la personalidad y los cuidados de <strong>${nombreMascota}</strong>.</p>
                ${botonHtml}
                <p>Si prefieres proponernos un horario que te acomode, puedes responder directamente a este correo.</p>
                <p>¡Cada vez falta menos!<br><strong>El equipo de ${nombreRefugio}</strong></p>
            `)
        };
    }

    // 4. Cierre y Contrato
    if (estadoNormalizado.includes('cierre') || estadoNormalizado.includes('contrato')) {
        return {
            subject: `¡Recta final por ${nombreMascota}! Etapa de Cierre y Contrato — ${nombreRefugio}`,
            html: envolverHtml(`
                <p>¡Hola, <strong>${nombreAdoptante}</strong>!</p>
                <p>¡Qué emoción contarte esto! Tu postulación para darle un hogar a <strong>${nombreMascota}</strong> ha llegado a la etapa de <strong>Cierre y Contrato</strong>. Estás a solo un paso de hacer oficial esta nueva historia juntos.</p>
                <p>En esta fase finalizaremos la firma del compromiso y contrato de adopción responsable, y coordinaremos contigo todos los detalles prácticos para el gran día en que <strong>${nombreMascota}</strong> llegue a su nuevo hogar. Gracias por la paciencia, el cariño y la seriedad con la que has vivido todo este proceso.</p>
                ${botonHtml}
                <p>Si tienes dudas sobre el contrato, los cuidados iniciales o la coordinación de entrega, responde directamente a este correo y estaremos felices de acompañarte.</p>
                <p>¡Ya casi se conocen para siempre!<br><strong>El equipo de ${nombreRefugio}</strong></p>
            `)
        };
    }

    // 5. Aprobada
    if (estadoNormalizado === 'aprobada') {
        return {
            subject: `¡Felicidades! Tu adopción de ${nombreMascota} fue APROBADA`,
            html: envolverHtml(`
                <p>¡Hola, <strong>${nombreAdoptante}</strong>!</p>
                <p>¡Hoy es un día para celebrar! Con inmensa alegría y orgullo te contamos que tu postulación para adoptar a <strong>${nombreMascota}</strong> ha sido <strong>Aprobada</strong>.</p>
                <p>Gracias por abrirle las puertas de tu hogar y de tu corazón. Darle una segunda oportunidad a <strong>${nombreMascota}</strong> es un acto de amor enorme, y estamos felices de saber que comenzará esta nueva etapa junto a ti. En breve coordinaremos contigo los detalles finales para el encuentro y la entrega.</p>
                ${botonHtml}
                <p>Si tienes cualquier duda mientras preparas su llegada, responde directamente a este correo: estaremos encantados de acompañarte en este momento tan especial.</p>
                <p><strong>¡Bienvenido/a a la familia de adoptantes de ${nombreRefugio}!</strong></p>
            `)
        };
    }

    // 6. Rechazada / No seleccionada
    if (estadoNormalizado.includes('rechazada') || estadoNormalizado.includes('no seleccionada')) {
        const bloqueMotivoHtml = notaRechazo
            ? `
                <div style="margin: 18px 0; padding: 14px 16px; background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 8px;">
                    <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.04em; color: #b91c1c;">
                        Motivo indicado por el equipo evaluador:
                    </p>
                    <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #334155;">
                        ${escaparHtml(notaRechazo)}
                    </p>
                </div>
            `
            : '';

        return {
            subject: `Actualización sobre tu postulación por ${nombreMascota} — ${nombreRefugio}`,
            html: envolverHtml(`
                <p>¡Hola, <strong>${nombreAdoptante}</strong>!</p>
                <p>Primero que todo, queremos agradecerte de corazón por elegir la adopción responsable y por el interés que demostraste en <strong>${nombreMascota}</strong>. Para nosotros siempre es un orgullo encontrarnos con personas dispuestas a cambiar la historia de un animal rescatado.</p>
                <p>Después de revisar cuidadosamente todas las solicitudes y evaluar las necesidades específicas de <strong>${nombreMascota}</strong>, en esta ocasión decidimos continuar el proceso con otro perfil.</p>
                ${bloqueMotivoHtml}
                <p>Sabemos que no es la noticia que esperabas, pero te animamos a no bajar los brazos: en <strong>${nombreRefugio}</strong> hay muchos otros compañeros esperando una oportunidad y un hogar lleno de cariño como el tuyo.</p>
                ${botonHtml}
                <p>Si deseas recibir orientación sobre otros peluditos compatibles con tu estilo de vida, responde a este correo y te ayudaremos con mucho gusto.</p>
                <p>Con gratitud,<br><strong>El equipo de ${nombreRefugio}</strong></p>
            `)
        };
    }

    // Fallback por si a futuro agregan otra etapa
    return {
        subject: `Actualización de tu postulación por ${nombreMascota} — ${nombreRefugio}`,
        html: envolverHtml(`
            <p>¡Hola, <strong>${nombreAdoptante}</strong>!</p>
            <p>Queremos contarte que en <strong>${nombreRefugio}</strong> hemos actualizado el estado de tu postulación por <strong>${nombreMascota}</strong> a la etapa: <strong>${escaparHtml(estado)}</strong>.</p>
            <p>Puedes ingresar a la plataforma en cualquier momento para revisar los detalles y seguir de cerca el avance de tu proceso de adopción.</p>
            ${botonHtml}
            <p>Si tienes dudas, puedes responder directamente a este correo para contactar al refugio.</p>
            <p>Con cariño,<br><strong>El equipo de ${nombreRefugio}</strong></p>
        `)
    };
};

module.exports = { generarCorreoPostulacion };