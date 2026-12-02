import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, FileCheck, Edit3, Save, Send, Download,
  CheckCircle, Clock, ShieldCheck, Plus, Trash2,
  RotateCcw, RefreshCw, AlertCircle
} from 'lucide-react';
import { enviarContrato } from '../services/contratosApi';

const CLAUSULAS_BASE = [
  'Brindar alimentación adecuada, agua fresca, refugio seguro, higiene y trato digno durante toda la vida del animal.',
  'Mantener sus controles veterinarios, vacunas, desparasitaciones y cumplir con la esterilización en caso de encontrarse pendiente.',
  'Registrar o actualizar la inscripción del animal en el Registro Nacional de Mascotas y no abandonarlo, cederlo ni regalarlo a terceros sin previa autorización de la fundación.',
  'Permitir el seguimiento post-adopción acordado con la fundación para velar por el bienestar de la mascota.',
  'Aceptar que la firma electrónica simple estampada en este acto junto con la verificación OTP constituye manifestación válida de voluntad conforme a la Ley N° 19.799.'
];

const hexARgba = (hex, alpha = 1) => {
  if (!hex || typeof hex !== 'string') return `rgba(249, 168, 212, ${alpha})`;
  let limpio = hex.replace('#', '').trim();
  if (limpio.length === 3) {
    limpio = limpio.split('').map((c) => c + c).join('');
  }
  if (limpio.length !== 6) return `rgba(249, 168, 212, ${alpha})`;
  const num = parseInt(limpio, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const parsearClausulas = (valor) => {
  if (!valor) return null;
  if (Array.isArray(valor)) return valor.filter(Boolean);
  if (typeof valor === 'string') {
    try {
      const parsed = JSON.parse(valor);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : null;
    } catch {
      return valor.split('\n').map((l) => l.trim()).filter(Boolean);
    }
  }
  return null;
};

export default function ContratoAdopcionCard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const hojaRef = useRef(null);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [postulacion, setPostulacion] = useState(null);
  const [contrato, setContrato] = useState(null);

  // Estados de edición del documento
  const [modoEdicion, setModoEdicion] = useState(true);
  const [clausulas, setClausulas] = useState(CLAUSULAS_BASE);
  const [direccionAdoptante, setDireccionAdoptante] = useState('');
  const [observacionesContrato, setObservacionesContrato] = useState('');

  // Estados de acción
  const [guardando, setGuardando] = useState(false);
  const [emitiendo, setEmitiendo] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const [generandoPdf, setGenerandoPdf] = useState(false);
  const [toast, setToast] = useState({ visible: false, mensaje: '', tipo: 'success' });

  const [usuario] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('usuario') || '{}');
    } catch {
      return {};
    }
  });

  // Color principal y secundario de la fundación (prioriza tema del usuario o colores de la postulación)
  const tema = {
    principal:
      usuario?.tema?.principal ||
      postulacion?.color_principal ||
      postulacion?.color_refugio ||
      contrato?.color_principal ||
      '#F9A8D4',
    secundario:
      usuario?.tema?.secundario ||
      postulacion?.color_secundario ||
      contrato?.color_secundario ||
      '#93C5FD'
  };

  const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

  const formatearUrl = useCallback((ruta) => {
    if (!ruta || typeof ruta !== 'string') return '';
    if (ruta.startsWith('http://') || ruta.startsWith('https://')) return ruta;
    const limpia = ruta.replace(/\\/g, '/').replace(/^\/+/, '');
    return limpia.startsWith('uploads/') ? `${apiBase}/${limpia}` : `${apiBase}/uploads/${limpia}`;
  }, [apiBase]);

  const mostrarToast = useCallback((mensaje, tipo = 'success') => {
    setToast({ visible: true, mensaje, tipo });
    setTimeout(() => setToast({ visible: false, mensaje: '', tipo: 'success' }), 4000);
  }, []);

  const aplicarDatosCargados = useCallback((post, objContrato) => {
    setPostulacion(post);
    setContrato(objContrato);

    const borradorLocal = (() => {
      try {
        return JSON.parse(localStorage.getItem(`contrato_custom_${id}`) || 'null');
      } catch {
        return null;
      }
    })();

    const estado = String(objContrato?.estado_firma || '').toLowerCase();
if (estado && estado !== 'borrador') {
  setModoEdicion(false);
}

    const clausulasGuardadas =
      parsearClausulas(objContrato?.clausulas_personalizadas) ||
      borradorLocal?.clausulas ||
      CLAUSULAS_BASE;

    setClausulas(clausulasGuardadas);
    setDireccionAdoptante(
      objContrato?.direccion_adoptante ||
      borradorLocal?.direccionAdoptante ||
      post.direccion_adoptante ||
      ''
    );
    setObservacionesContrato(
      objContrato?.observaciones_contrato ||
      borradorLocal?.observacionesContrato ||
      ''
    );

    const firmado = String(objContrato?.estado_firma || '').toLowerCase() === 'firmado';
    if (firmado || objContrato) {
      setModoEdicion(false);
    }
  }, [id]);

  // Carga inicial sin disparar warnings de ESLint
  useEffect(() => {
    let cancelado = false;

    const inicializar = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const [resPost, resContrato] = await Promise.all([
          fetch(`${apiBase}/postulaciones/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
          }),
          fetch(`${apiBase}/contratos/postulacion/${id}`, {
            headers: { Authorization: `Bearer ${token}` }
          }).catch(() => ({ ok: false }))
        ]);

        if (cancelado) return;

        if (!resPost.ok) {
          throw new Error('No se pudo cargar la información de la solicitud.');
        }

        const dataPost = await resPost.json();
        const post = dataPost.datos || dataPost;

        let objContrato = null;
        if (resContrato && resContrato.ok) {
          const dataContrato = await resContrato.json();
          const candidato = dataContrato.datos || dataContrato.contrato || dataContrato;
          if (candidato && (candidato.id || candidato.estado_firma)) {
            objContrato = candidato;
          }
        }

        if (!cancelado) {
          aplicarDatosCargados(post, objContrato);
        }
      } catch (err) {
        if (!cancelado) {
          setError(err.message || 'Error al cargar el contrato.');
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    };

    inicializar();
    return () => {
      cancelado = true;
    };
  }, [id, apiBase, navigate, aplicarDatosCargados]);

  // Refresco manual (botón Actualizar o tras emitir)
  const handleRefrescar = async (mostrarAviso = true) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    setRefrescando(true);
    try {
      const [resPost, resContrato] = await Promise.all([
        fetch(`${apiBase}/postulaciones/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`${apiBase}/contratos/postulacion/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        }).catch(() => ({ ok: false }))
      ]);

      if (!resPost.ok) {
        throw new Error('No se pudo actualizar la información.');
      }

      const dataPost = await resPost.json();
      const post = dataPost.datos || dataPost;

      let objContrato = null;
      if (resContrato && resContrato.ok) {
        const dataContrato = await resContrato.json();
        const candidato = dataContrato.datos || dataContrato.contrato || dataContrato;
        if (candidato && (candidato.id || candidato.estado_firma)) {
          objContrato = candidato;
        }
      }

      aplicarDatosCargados(post, objContrato);
      if (mostrarAviso) {
        mostrarToast('Estado del contrato actualizado.');
      }
    } catch (err) {
      mostrarToast(err.message || 'Error al actualizar.', 'error');
    } finally {
      setRefrescando(false);
    }
  };

  const estadoFirma = String(contrato?.estado_firma || '').toLowerCase();
  const estaFirmado = estadoFirma === 'firmado';
  const esBorrador = !contrato || estadoFirma === 'borrador';
  const estaEnviado = Boolean(contrato) && !estaFirmado && !esBorrador;
  const esFundacion = usuario?.rol !== 'Adoptante';

  // Edición de cláusulas
  const handleCambiarClausula = (idx, texto) => {
    setClausulas((prev) => prev.map((c, i) => (i === idx ? texto : c)));
  };

  const handleAgregarClausula = () => {
    setClausulas((prev) => [
      ...prev,
      'Compromiso especial: El adoptante se compromete a...'
    ]);
  };

  const handleEliminarClausula = (idx) => {
    if (clausulas.length <= 1) {
      mostrarToast('El contrato debe tener al menos una cláusula.', 'error');
      return;
    }
    setClausulas((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRestaurarBase = () => {
    setClausulas(CLAUSULAS_BASE);
    setObservacionesContrato('');
    mostrarToast('Se restauraron las cláusulas estándar.');
  };

  // Guardar ajustes (en backend si existe PUT /contratos/:id y en respaldo local)
  const handleGuardarAjustes = async () => {
    const clausulasLimpias = clausulas.map((c) => c.trim()).filter(Boolean);
    if (clausulasLimpias.length === 0) {
      mostrarToast('Agrega al menos una cláusula válida.', 'error');
      return;
    }

    setGuardando(true);
    try {
      localStorage.setItem(
        `contrato_custom_${id}`,
        JSON.stringify({
          clausulas: clausulasLimpias,
          direccionAdoptante: direccionAdoptante.trim(),
          observacionesContrato: observacionesContrato.trim()
        })
      );

      if (contrato?.id) {
        const token = localStorage.getItem('token');
        await fetch(`${apiBase}/contratos/${contrato.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            clausulas_personalizadas: JSON.stringify(clausulasLimpias),
            direccion_adoptante: direccionAdoptante.trim(),
            observaciones_contrato: observacionesContrato.trim()
          })
        }).catch(() => null);
      }

      setClausulas(clausulasLimpias);
      setModoEdicion(false);
      mostrarToast('Ajustes del contrato guardados correctamente.');
    } finally {
      setGuardando(false);
    }
  };

  // Emitir y enviar al adoptante con los ajustes aplicados
  // Guardar últimos cambios y enviar recién ahora al adoptante con OTP
const handleEmitirYEnviar = async () => {
  const clausulasLimpias = clausulas.map((c) => c.trim()).filter(Boolean);
  if (clausulasLimpias.length === 0) {
    mostrarToast('El contrato debe incluir al menos una cláusula.', 'error');
    return;
  }

  const confirmar = window.confirm(
    '¿Confirmas que deseas enviar este contrato al adoptante? Se le enviará el documento y el código OTP para firmar.'
  );
  if (!confirmar) return;

  setEmitiendo(true);
  try {
    const payloadAjustes = {
      clausulas_personalizadas: JSON.stringify(clausulasLimpias),
      direccion_adoptante: direccionAdoptante.trim(),
      observaciones_contrato: observacionesContrato.trim()
    };

    localStorage.setItem(
      `contrato_custom_${id}`,
      JSON.stringify({
        clausulas: clausulasLimpias,
        direccionAdoptante: direccionAdoptante.trim(),
        observacionesContrato: observacionesContrato.trim()
      })
    );

    const token = localStorage.getItem('token');
    let contratoIdParaEnviar = contrato?.id || null;

    if (contratoIdParaEnviar) {
      // 1. Guarda los últimos cambios sobre el borrador existente
      const resPut = await fetch(`${apiBase}/contratos/${contratoIdParaEnviar}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payloadAjustes)
      });

      if (!resPut.ok) {
        const errPut = await resPut.json().catch(() => ({}));
        throw new Error(errPut.error || errPut.mensaje || 'No se pudieron guardar los cambios antes de enviar.');
      }

      // 2. Envía el borrador al adoptante (dispara correo + OTP)
      await enviarContrato(contratoIdParaEnviar);
    } else {
      // Si aún no existe registro en BD, lo crea primero
      const resPost = await fetch(`${apiBase}/contratos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          postulacion_id: Number(id),
          ...payloadAjustes
        })
      });

      const dataPost = await resPost.json().catch(() => ({}));
      if (!resPost.ok) {
        throw new Error(dataPost.error || dataPost.mensaje || 'No se pudo crear el contrato.');
      }

      const creado = dataPost.datos || dataPost.contrato || dataPost;
      const estadoCreado = String(creado?.estado_firma || '').toLowerCase();

      // Si POST /contratos creó un borrador, lo envía inmediatamente al adoptante
      if (creado?.id && estadoCreado === 'borrador') {
        await enviarContrato(creado.id);
      }
    }

    await handleRefrescar(false);
    setModoEdicion(false);
    mostrarToast('¡Contrato enviado! Se despachó el documento y código OTP al adoptante.');
  } catch (err) {
    mostrarToast(err.message || 'Error de conexión al enviar el contrato.', 'error');
  } finally {
    setEmitiendo(false);
  }
};

  // Descarga PDF directa sin ventana de about:blank
  const handleDescargarPDF = async () => {
    const elemento = hojaRef.current;
    if (!elemento) return;
    setGenerandoPdf(true);

    try {
      if (!window.html2pdf) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
          script.onload = resolve;
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }

      const mascota = (contrato?.nombre_animal || postulacion?.nombre_animal || 'Mascota').replace(/\s+/g, '_');
      const folio = contrato?.id || id;

      await window.html2pdf()
        .set({
          margin: [10, 10, 10, 10],
          filename: `Contrato_Adopcion_${mascota}_Folio_${folio}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, logging: false },
          jsPDF: { unit: 'mm', format: 'letter', orientation: 'portrait' }
        })
        .from(elemento)
        .save();

      mostrarToast('PDF descargado correctamente.');
    } catch {
      window.print();
    } finally {
      setGenerandoPdf(false);
    }
  };

  if (cargando) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-3 font-bold text-slate-600"
        style={{
          background: `linear-gradient(135deg, ${hexARgba(tema.principal, 0.16)}, #f8fafc 50%, ${hexARgba(tema.secundario, 0.2)})`
        }}
      >
        <div
          className="w-14 h-14 bg-white rounded-2xl shadow-md border-2 flex items-center justify-center text-2xl animate-bounce"
          style={{ borderColor: hexARgba(tema.principal, 0.4) }}
        >
          🐾
        </div>
        <p className="text-sm font-extrabold" style={{ color: tema.principal }}>
          Preparando documento de adopción...
        </p>
      </div>
    );
  }

  if (error || !postulacion) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4 p-4"
        style={{
          background: `linear-gradient(135deg, ${hexARgba(tema.principal, 0.16)}, #f8fafc 50%, ${hexARgba(tema.secundario, 0.2)})`
        }}
      >
        <div className="bg-white/95 p-8 rounded-3xl shadow-lg border border-slate-200 text-center max-w-md w-full space-y-4">
          <p className="text-red-500 font-extrabold text-base">{error || 'No se encontró la solicitud.'}</p>
          <button
            onClick={() => navigate(-1)}
            className="px-6 py-2.5 rounded-xl text-white font-bold text-sm shadow-sm hover:opacity-90 transition cursor-pointer"
            style={{ backgroundColor: tema.principal }}
          >
            Volver atrás
          </button>
        </div>
      </div>
    );
  }

  const nombreRefugio = contrato?.nombre_refugio || postulacion.nombre_refugio || usuario?.nombre_organizacion || 'Fundación / Refugio';
  const rutRefugio = contrato?.rut_refugio || usuario?.rut || '—';
  const direccionRefugio = contrato?.direccion_refugio || usuario?.direccion || '—';
  const telefonoRefugio = contrato?.telefono_refugio || postulacion.telefono_refugio || usuario?.telefono || '—';

  const nombreAdoptante = contrato?.nombre_adoptante || postulacion.nombre_adoptante || '—';
  const rutAdoptante = contrato?.rut_adoptante || postulacion.rut_adoptante || '—';
  const correoAdoptante = contrato?.correo_adoptante || postulacion.correo_adoptante || '—';
  const telefonoAdoptante = contrato?.telefono_adoptante || postulacion.telefono_adoptante || '—';

  const nombreAnimal = contrato?.nombre_animal || postulacion.nombre_animal || '—';
  const especieAnimal = contrato?.especie_animal || postulacion.especie_animal || '—';
  const firmaSrc = contrato?.firma_imagen_url ? formatearUrl(contrato.firma_imagen_url) : '';
  const fechaFirmaFmt = contrato?.fecha_firma
    ? new Date(contrato.fecha_firma).toLocaleString('es-CL')
    : 'Pendiente de firma';

  return (
    <div
      className="min-h-screen text-slate-800 pb-16 relative overflow-x-hidden transition-colors duration-500"
      style={{
        background: `linear-gradient(135deg, ${hexARgba(tema.principal, 0.16)}, #f8fafc 48%, ${hexARgba(tema.secundario, 0.22)})`
      }}
    >
      {/* Destellos decorativos de fondo con los colores de la fundación */}
      <div
        className="no-print fixed top-16 left-8 w-72 h-72 rounded-full blur-3xl pointer-events-none -z-10"
        style={{ backgroundColor: hexARgba(tema.principal, 0.22) }}
      />
      <div
        className="no-print fixed bottom-12 right-8 w-80 h-80 rounded-full blur-3xl pointer-events-none -z-10"
        style={{ backgroundColor: hexARgba(tema.secundario, 0.24) }}
      />

      {/* Toast flotante */}
      {toast.visible && (
        <div
          className={`no-print fixed top-5 right-5 z-50 flex items-center gap-2.5 px-5 py-3.5 rounded-xl shadow-lg border text-sm font-bold ${
            toast.tipo === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          {toast.tipo === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
          <span>{toast.mensaje}</span>
        </div>
      )}

      {/* BARRA SUPERIOR DE HERRAMIENTAS */}
      <div
        className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b px-4 md:px-8 py-3.5 shadow-xs"
        style={{ borderColor: hexARgba(tema.principal, 0.3) }}
      >
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs md:text-sm border transition cursor-pointer"
              style={{ borderColor: hexARgba(tema.principal, 0.35) }}
            >
              <ArrowLeft className="w-4 h-4" style={{ color: tema.principal }} /> Volver a la ficha
            </button>

            {/* Badge de estado */}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                estaFirmado
                  ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                  :   estaEnviado
                    ? ''
                    : 'bg-amber-100 text-amber-700 border-amber-200'
              }`}
              style={
                estaEnviado
                  ? {
                      backgroundColor: hexARgba(tema.principal, 0.16),
                      color: tema.principal,
                      borderColor: hexARgba(tema.principal, 0.35)
                    }
                  : undefined
              }
            >
              {estaFirmado ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5" /> Firmado
                </>
              ) : estaEnviado ? (
                <>
                  <Clock className="w-3.5 h-3.5" /> Enviado · Pendiente de firma
                </>
              ) : (
                <>
                  <Edit3 className="w-3.5 h-3.5" /> Borrador editable
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
          {/* Alternar modo edición solo mientras sea borrador */}
          {esFundacion && esBorrador && (
            <button
              type="button"
              onClick={() => setModoEdicion((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl border bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
              style={{ borderColor: hexARgba(tema.principal, 0.35) }}
            >
              <Edit3 className="w-3.5 h-3.5" style={{ color: tema.principal }} />
              {modoEdicion ? 'Vista previa' : 'Editar documento'}
            </button>
          )}

          {/* Guardar ajustes del borrador sin enviar todavía */}
          {esFundacion && esBorrador && modoEdicion && (
            <button
              type="button"
              onClick={handleGuardarAjustes}
              disabled={guardando || emitiendo}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {guardando ? 'Guardando...' : 'Guardar borrador'}
            </button>
          )}

          {/* Refrescar solo cuando ya fue enviado y está pendiente de firma */}
          {estaEnviado && (
            <button
              type="button"
              onClick={() => handleRefrescar(true)}
              disabled={refrescando}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs border flex items-center gap-1.5 transition cursor-pointer"
              style={{ borderColor: hexARgba(tema.principal, 0.3) }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refrescando ? 'animate-spin' : ''}`} style={{ color: tema.principal }} />
              Actualizar
            </button>
          )}

          {/* Descargar PDF limpio */}
          <button
            type="button"
            onClick={handleDescargarPDF}
            disabled={generandoPdf}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {generandoPdf ? 'Generando PDF...' : 'Descargar PDF'}
          </button>

          {/* Enviar al adoptante (visible mientras sea borrador) */}
          {esFundacion && esBorrador && (
            <button
              type="button"
              onClick={handleEmitirYEnviar}
              disabled={emitiendo || guardando}
              className="px-4 py-2 rounded-xl text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm hover:opacity-90 transition cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: tema.principal }}
            >
              <Send className="w-3.5 h-3.5" />
              {emitiendo ? 'Enviando...' : 'Enviar al adoptante'}
            </button>
          )}
        </div>
        </div>
      </div>

      {/* BANNER INFORMATIVO DE EDICIÓN */}
      {esFundacion && !estaFirmado && modoEdicion && (
        <div className="no-print max-w-4xl mx-auto mt-6 px-4">
          <div
            className="bg-white/90 backdrop-blur-xs border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs md:text-sm text-slate-700 shadow-xs"
            style={{ borderColor: hexARgba(tema.principal, 0.4) }}
          >
            <div className="flex items-start gap-2.5">
              <FileCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: tema.principal }} />
              <p>
                <strong className="text-slate-900">Modo edición activo:</strong> Puedes modificar las cláusulas, completar la dirección del adoptante o agregar acuerdos especiales antes de enviarlo.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRestaurarBase}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border font-bold text-xs hover:opacity-85 transition shrink-0 cursor-pointer"
              style={{
                borderColor: hexARgba(tema.principal, 0.45),
                color: tema.principal
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restaurar plantilla
            </button>
          </div>
        </div>
      )}

      {/* HOJA DEL DOCUMENTO LEGAL (ESTILO CARTA / A4) */}
      <div className="max-w-4xl mx-auto mt-6 px-4">
        <div
          ref={hojaRef}
          id="hoja-contrato"
          className="bg-white rounded-2xl shadow-xl border p-8 sm:p-12 md:p-14 space-y-7"
          style={{
            borderColor: hexARgba(tema.principal, 0.3),
            boxShadow: `0 20px 25px -5px ${hexARgba(tema.principal, 0.14)}`
          }}
        >
          {/* Encabezado oficial */}
          <div
            className="border-b-2 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{ borderColor: tema.principal }}
          >
            <div>
              <p
                className="text-[11px] font-extrabold uppercase tracking-widest"
                style={{ color: tema.principal }}
              >
                Documento Oficial de Tenencia Responsable
              </p>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                Contrato de Adopción Responsable
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Folio #{contrato?.id || id} · Emitido por <strong>{nombreRefugio}</strong>
              </p>
            </div>

            <div className="sm:text-right text-xs text-slate-500 space-y-0.5">
              <p className="font-bold text-slate-700">
                Fecha: {new Date().toLocaleDateString('es-CL', { day: '2-digit', month: 'long', year: 'numeric' })}
              </p>
              <p>Ley N° 21.020 · Ley N° 19.799</p>
            </div>
          </div>

          {/* Partes: Fundación y Adoptante */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div
              className="rounded-xl border p-4 text-xs sm:text-sm space-y-1.5"
              style={{
                backgroundColor: hexARgba(tema.principal, 0.05),
                borderColor: hexARgba(tema.principal, 0.22)
              }}
            >
              <h3
                className="text-xs font-extrabold uppercase tracking-wider mb-2"
                style={{ color: tema.principal }}
              >
                1. Fundación / Refugio
              </h3>
              <p><strong>Nombre:</strong> {nombreRefugio}</p>
              <p><strong>RUT:</strong> {rutRefugio}</p>
              <p><strong>Dirección:</strong> {direccionRefugio}</p>
              <p><strong>Teléfono:</strong> {telefonoRefugio}</p>
            </div>

            <div
              className="rounded-xl border p-4 text-xs sm:text-sm space-y-1.5"
              style={{
                backgroundColor: hexARgba(tema.secundario, 0.07),
                borderColor: hexARgba(tema.secundario, 0.28)
              }}
            >
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                2. Adoptante Responsable
              </h3>
              <p><strong>Nombre:</strong> {nombreAdoptante}</p>
              <p><strong>RUT:</strong> {rutAdoptante}</p>
              {modoEdicion && !estaFirmado ? (
                <div className="pt-0.5">
                  <label
                    className="text-[11px] font-bold block mb-0.5"
                    style={{ color: tema.principal }}
                  >
                    Dirección (editable):
                  </label>
                  <input
                    type="text"
                    value={direccionAdoptante}
                    onChange={(e) => setDireccionAdoptante(e.target.value)}
                    placeholder="Ingresa calle, número y comuna..."
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-white text-xs text-slate-800 outline-none"
                    style={{ borderColor: hexARgba(tema.principal, 0.45) }}
                  />
                </div>
              ) : (
                <p><strong>Dirección:</strong> {direccionAdoptante || 'No especificada'}</p>
              )}
              <p><strong>Contacto:</strong> {correoAdoptante} · {telefonoAdoptante}</p>
            </div>
          </div>

          {/* Ficha clínica de la mascota */}
          <div className="rounded-xl border border-slate-200 p-4 text-xs sm:text-sm space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              3. Identificación y Ficha Clínica de la Mascota
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <p><strong>Nombre:</strong> {nombreAnimal}</p>
              <p><strong>Especie:</strong> {especieAnimal}</p>
              <p><strong>Raza:</strong> {contrato?.raza_animal || 'Mestizo'}</p>
              <p><strong>Sexo:</strong> {contrato?.sexo_animal || '—'}</p>
              <p><strong>Microchip:</strong> {contrato?.microchip_animal || 'No registrado'}</p>
              <p><strong>Peso:</strong> {contrato?.peso_kg ? `${contrato.peso_kg} kg` : '—'}</p>
              <p><strong>Esterilizado:</strong> {contrato?.esterilizado ? 'Sí' : 'No / Por coordinar'}</p>
              <p><strong>Vacunas al día:</strong> {contrato?.vacunas_al_dia ? 'Sí' : 'En proceso'}</p>
            </div>
            {contrato?.observaciones_medicas && (
              <p className="pt-1 text-slate-600">
                <strong>Observaciones médicas:</strong> {contrato.observaciones_medicas}
              </p>
            )}
          </div>

          {/* Cláusulas editables */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-700">
                4. Compromisos de Tenencia Responsable (Ley N° 21.020)
              </h3>
              {modoEdicion && !estaFirmado && (
                <button
                  type="button"
                  onClick={handleAgregarClausula}
                  className="no-print inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: hexARgba(tema.principal, 0.14),
                    color: tema.principal
                  }}
                >
                  <Plus className="w-3.5 h-3.5" /> Agregar cláusula
                </button>
              )}
            </div>

            <ol className="space-y-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {clausulas.map((texto, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span
                    className="font-extrabold mt-1 shrink-0"
                    style={{ color: tema.principal }}
                  >
                    {idx + 1}.
                  </span>
                  {modoEdicion && !estaFirmado ? (
                    <div className="flex-1 flex items-start gap-2">
                      <textarea
                        rows={2}
                        value={texto}
                        onChange={(e) => handleCambiarClausula(idx, e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white outline-none text-xs sm:text-sm resize-y"
                      />
                      <button
                        type="button"
                        onClick={() => handleEliminarClausula(idx)}
                        className="no-print p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition shrink-0 cursor-pointer"
                        title="Eliminar cláusula"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <p className="flex-1">{texto}</p>
                  )}
                </li>
              ))}
            </ol>
          </div>

          {/* Acuerdos u observaciones especiales de la adopción */}
          {(modoEdicion && !estaFirmado) || observacionesContrato.trim() ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-1.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                5. Acuerdos Especiales y Seguimiento
              </h3>
              {modoEdicion && !estaFirmado ? (
                <textarea
                  rows={2}
                  value={observacionesContrato}
                  onChange={(e) => setObservacionesContrato(e.target.value)}
                  placeholder="Ej: El adoptante enviará fotos de las mallas instaladas en el balcón dentro de los primeros 10 días..."
                  className="w-full p-2.5 rounded-xl border border-amber-200 bg-white text-xs sm:text-sm text-slate-700 outline-none focus:ring-2 focus:ring-amber-400 resize-y"
                />
              ) : (
                <p className="text-xs sm:text-sm text-slate-700">{observacionesContrato}</p>
              )}
            </div>
          ) : null}

          {/* Certificado de Firma Electrónica Simple */}
          <div className="rounded-xl border border-slate-300 bg-slate-50 p-5 text-xs space-y-2">
            <div className="flex items-center gap-2 font-extrabold text-slate-800 text-sm">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Certificado de Firma Electrónica Simple (Ley N° 19.799)</span>
            </div>

            {firmaSrc && (
              <div className="py-2">
                <img
                  src={firmaSrc}
                  alt="Firma del adoptante"
                  className="max-h-24 border-b border-slate-400 pb-1.5"
                />
                <p className="text-[11px] text-slate-500 mt-1">Firma digital registrada de {nombreAdoptante}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-slate-600">
              <p><strong>Estado:</strong> {String(contrato?.estado_firma || 'BORRADOR').toUpperCase()}</p>
              <p><strong>Fecha y hora de firma:</strong> {fechaFirmaFmt}</p>
              <p><strong>IP de firma:</strong> {contrato?.ip_firma || '—'}</p>
              <p className="sm:col-span-2 font-mono text-[11px] break-all">
                <strong>Hash SHA-256:</strong> {contrato?.hash_documento || 'Se generará al emitir/firmar el documento'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Estilos limpios para impresión de respaldo */}
      <style dangerouslySetInnerHTML={{
        __html: `
          @media print {
            .no-print { display: none !important; }
            body { background: #ffffff !important; }
            #hoja-contrato { box-shadow: none !important; border: none !important; padding: 0 !important; }
          }
        `
      }} />
    </div>
  );
}