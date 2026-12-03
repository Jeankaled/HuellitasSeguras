const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
};

// Construye la URL completa del PDF evitando dobles barras (//)
export const obtenerUrlPdfContrato = (rutaPdf) => {
    if (!rutaPdf) return null;
    if (/^https?:\/\//i.test(rutaPdf)) return rutaPdf;
    return `${API_URL}${rutaPdf.startsWith('/') ? '' : '/'}${rutaPdf}`;
};

// 1) Crear (o recuperar si ya existe) un borrador de contrato (Admin / Staff)
export const crearBorradorContrato = async (postulacionId, clausulasPersonalizadas = null) => {
    const res = await fetch(`${API_URL}/contratos`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            postulacion_id: Number(postulacionId),
            ...(clausulasPersonalizadas !== null ? { clausulas_personalizadas: clausulasPersonalizadas } : {}),
            enviar_ahora: false
        })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.mensaje || 'No se pudo crear el borrador');
    return data.datos || data;
};

// 2) Guardar cambios en un borrador antes de enviarlo (Admin / Staff)
export const actualizarBorradorContrato = async (contratoId, { clausulasPersonalizadas, pdfUrl } = {}) => {
    const body = {};
    if (clausulasPersonalizadas !== undefined) body.clausulas_personalizadas = clausulasPersonalizadas;
    if (pdfUrl !== undefined) body.pdf_url = pdfUrl;

    const res = await fetch(`${API_URL}/contratos/${contratoId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.mensaje || 'No se pudieron guardar los cambios del contrato');
    return data.datos || data;
};

// 3) Enviar contrato definitivo al adoptante (cambia a 'enviado', genera OTP y manda correo)
export const enviarContrato = async (contratoId, clausulasPersonalizadas) => {
    const body = clausulasPersonalizadas !== undefined
        ? { clausulas_personalizadas: clausulasPersonalizadas }
        : {};

    const res = await fetch(`${API_URL}/contratos/${contratoId}/enviar`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.mensaje || 'No se pudo enviar el contrato al adoptante');
    return data;
};

// A) Emitir y enviar contrato en un solo paso (compatible con FichaSolicitud.jsx)
export const emitirContrato = async (postulacionId, clausulasPersonalizadas) => {
    // Obtiene el borrador existente o crea uno nuevo
    const borrador = await crearBorradorContrato(postulacionId, clausulasPersonalizadas ?? null);
    // Lo pasa a 'enviado', actualiza la postulación y dispara el correo con OTP
    return await enviarContrato(borrador.id, clausulasPersonalizadas);
};

// B) Consultar contrato por postulación (Admin y Adoptante)
export const obtenerContratoPorPostulacion = async (postulacionId) => {
    const res = await fetch(`${API_URL}/contratos/postulacion/${postulacionId}`, {
        headers: getAuthHeaders()
    });
    if (res.status === 404) return null; // Aún no existe borrador ni contrato
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Error al consultar el contrato');
    return data.datos || data;
};

// C) Solicitar o reenviar OTP (Adoptante)
export const solicitarOtpContrato = async (contratoId) => {
    const res = await fetch(`${API_URL}/contratos/${contratoId}/solicitar-otp`, {
        method: 'POST',
        headers: getAuthHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo enviar el código OTP');
    return data; // En local trae data.otp_prueba
};

// D) Firmar contrato y generar PDF (Adoptante)
export const firmarContrato = async (contratoId, { codigoOtp, firmaBase64 }) => {
    const res = await fetch(`${API_URL}/contratos/${contratoId}/firmar`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            codigo_otp: String(codigoOtp).trim(),
            firma_base64: firmaBase64
        })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Código OTP inválido o error al firmar');
    return data; // Trae contrato_pdf_url, pdf_url, hash_documento y datos
};