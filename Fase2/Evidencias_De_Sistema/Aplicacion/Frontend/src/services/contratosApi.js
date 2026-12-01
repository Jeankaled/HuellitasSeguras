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

// A) Emitir contrato (Admin / Staff)
export const emitirContrato = async (postulacionId) => {
    const res = await fetch(`${API_URL}/contratos`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ postulacion_id: Number(postulacionId) })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.mensaje || 'No se pudo emitir el contrato');
    return data;
};

// B) Consultar contrato por postulación (Admin y Adoptante)
export const obtenerContratoPorPostulacion = async (postulacionId) => {
    const res = await fetch(`${API_URL}/contratos/postulacion/${postulacionId}`, {
        headers: getAuthHeaders()
    });
    if (res.status === 404) return null; // Aún no se emite contrato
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