import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, CheckCircle, XCircle, FileText, Home, 
  ClipboardList, Clock, Download, Phone, Mail, 
  User, MessageCircle, ShieldCheck, ArrowRight, AlertCircle,
  ShieldAlert, Calendar, X, Plus, Trash2,
  CreditCard, Wallet, MapPin, ExternalLink,
  ChevronLeft, ChevronRight, RefreshCw, FileCheck, Image
} from 'lucide-react';
import MarcoLegal from './MarcoLegal';
import {
  emitirContrato,
  obtenerContratoPorPostulacion,
  enviarContrato
} from '../services/contratosApi';

// Convierte un color hex (#F9A8D4 o #F9A) a rgba con transparencia
const hexARgba = (hex, alpha = 1) => {
  if (!hex || typeof hex !== 'string') return `rgba(249, 168, 212, ${alpha})`;
  let limpio = hex.trim().replace('#', '');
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

// Limpia y extrae rutas desde arrays JS, JSON ("[...]"), arrays PostgreSQL ("{...}") o texto con comas
const extraerListaRutas = (origen) => {
  const limpiar = (valor) =>
    String(valor || '')
      .trim()
      .replace(/^["'{}]+|["'{}]+$/g, '')
      .trim();

  if (!origen) return [];
  if (Array.isArray(origen)) return origen.map(limpiar).filter(Boolean);

  if (typeof origen === 'string') {
    const texto = origen.trim();
    if (!texto || texto === '[]' || texto === '{}') return [];

    if (texto.startsWith('[')) {
      try {
        const parsed = JSON.parse(texto);
        if (Array.isArray(parsed)) return parsed.map(limpiar).filter(Boolean);
      } catch {
        // continúa al parseo manual
      }
    }

    const sinLlaves =
      texto.startsWith('{') && texto.endsWith('}')
        ? texto.slice(1, -1)
        : texto;

    return sinLlaves.split(',').map(limpiar).filter(Boolean);
  }

  return [];
};

export default function FichaSolicitud() {
  const { id } = useParams();
  const navigate = useNavigate();

  // Estados principales
  const [tabActiva, setTabActiva] = useState('formulario');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [solicitud, setSolicitud] = useState(null);
  const [enviandoAccion, setEnviandoAccion] = useState(false);
  const [emitiendo, setEmitiendo] = useState(false);

  // Estados de revisión previa del contrato
  const [modalRevisionContrato, setModalRevisionContrato] = useState(false);
  const [revisadosPorId, setRevisadosPorId] = useState({});

  const contratoRevisado = solicitud?.id
    ? (revisadosPorId[solicitud.id] ??
        sessionStorage.getItem(`contrato_revisado_${solicitud.id}`) === 'true')
    : false;

  const marcarContratoRevisado = (valor) => {
    if (!solicitud?.id) return;
    sessionStorage.setItem(`contrato_revisado_${solicitud.id}`, String(valor));
    setRevisadosPorId((prev) => ({ ...prev, [solicitud.id]: valor }));
  };

  // Estados de Etapa 2: Checklist de Evaluación y Notas Internas
  const [checklist, setChecklist] = useState({
    entrevista: false,
    visita: false,
    comite: false
  });
  const [notasInternas, setNotasInternas] = useState('');

  // Estados de Etapa 4: Checklist de confirmación previa al cierre y Contrato
  const [checkDocumentos, setCheckDocumentos] = useState(false);
  const [checkContrato, setCheckContrato] = useState(false);
  const [contrato, setContrato] = useState(null);
  const [refrescandoContrato, setRefrescandoContrato] = useState(false);

  // Visor carrusel para las fotos del hogar (hasta 5) y documentos
  const [visorImagenes, setVisorImagenes] = useState(null);

  // Estados para el calendario de horarios disponibles de la fundación
  const [fechaNueva, setFechaNueva] = useState('');
  const [horaNueva, setHoraNueva] = useState('10:00');
  const [horariosDisponibles, setHorariosDisponibles] = useState([]);
  const [guardandoHorario, setGuardandoHorario] = useState(false);

  // Estados para reportes comunitarios del postulante
  const [reportesPostulante, setReportesPostulante] = useState([]);
  const [modalHistorialAbierto, setModalHistorialAbierto] = useState(false);

  // Estados para UI dinámica (Toasts y Modales)
  const [notificacion, setNotificacion] = useState({ mostrar: false, mensaje: '', tipo: 'success' });
  const [modalRechazo, setModalRechazo] = useState(false);
  const [motivoRechazo, setMotivoRechazo] = useState('');
  const [modalConfirmacionEtapa, setModalConfirmacionEtapa] = useState({
    abierto: false,
    nuevaEtapa: '',
    nombreEtapaTexto: ''
  });

  // Tema de la fundación (inicializado desde localStorage)
  const [tema] = useState(() => {
    try {
      const usuarioGuardado = JSON.parse(localStorage.getItem('usuario') || '{}');
      return {
        principal: usuarioGuardado.tema?.principal || '#F9A8D4',
        secundario: usuarioGuardado.tema?.secundario || '#93C5FD'
      };
    } catch {
      return { principal: '#F9A8D4', secundario: '#93C5FD' };
    }
  });

  // Orden numérico para las etapas (incluye 'Contrato Enviado' y 'Adoptado')
  const ordenEstados = [
    'En Revisión',
    'En Evaluación',
    'Revisión de Documentos',
    'Cierre y Contrato',
    'Contrato Enviado',
    'Aprobada',
    'Adoptado',
    'Rechazada'
  ];

  // Motivos rápidos opcionales para facilitar la redacción al evaluador
  const sugerenciasRechazo = [
    'La vivienda no cuenta con las condiciones de seguridad requeridas.',
    'Documentación incompleta o no verificable.',
    'No cumple con el tiempo disponible o requisitos mínimos de tenencia responsable.'
  ];

  // Fecha local en formato YYYY-MM-DD (evita desfase UTC en Chile después de las 21:00)
  const hoyLocal = (() => {
    const ahora = new Date();
    const anio = ahora.getFullYear();
    const mes = String(ahora.getMonth() + 1).padStart(2, '0');
    const dia = String(ahora.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  })();

  // Validación del checklist de Evaluación
  const checksMarcados = Object.values(checklist).filter(Boolean).length;
  const checklistCompleto = checksMarcados === 3;

  const toggleCheck = (campo) => {
    setChecklist(prev => ({ ...prev, [campo]: !prev[campo] }));
  };

  const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

  const formatearUrlImagen = useCallback((ruta) => {
    if (!ruta || typeof ruta !== 'string') return '';
    // Limpia http://localhost:3000 si quedó guardado así en la BD
    const sinLocalhost = ruta.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, '');
    if (sinLocalhost.startsWith('http://') || sinLocalhost.startsWith('https://')) return sinLocalhost;
    const limpia = sinLocalhost.replace(/\\/g, '/').replace(/^\/+/, '');
    return limpia.startsWith('uploads/') ? `${apiBase}/${limpia}` : `${apiBase}/uploads/${limpia}`;
  }, [apiBase]);

  const esImagenUrl = (url) =>
    /\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(String(url || ''));

  const abrirVisor = (imagenes, indice = 0, titulo = 'Vista ampliada') => {
    const lista = (Array.isArray(imagenes) ? imagenes : [imagenes]).filter(Boolean);
    if (lista.length === 0) return;
    setVisorImagenes({
      imagenes: lista,
      indice: Math.min(Math.max(indice, 0), lista.length - 1),
      titulo
    });
  };

  // Navegación con teclado dentro del visor carrusel
  useEffect(() => {
    if (!visorImagenes) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setVisorImagenes(null);
      } else if (e.key === 'ArrowRight' && visorImagenes.imagenes.length > 1) {
        setVisorImagenes((prev) =>
          prev ? { ...prev, indice: (prev.indice + 1) % prev.imagenes.length } : null
        );
      } else if (e.key === 'ArrowLeft' && visorImagenes.imagenes.length > 1) {
        setVisorImagenes((prev) =>
          prev
            ? { ...prev, indice: (prev.indice - 1 + prev.imagenes.length) % prev.imagenes.length }
            : null
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [visorImagenes]);

  // Función auxiliar para mostrar el toast
  const mostrarToast = useCallback((mensaje, tipo = 'success') => {
    setNotificacion({ mostrar: true, mensaje, tipo });
    setTimeout(() => setNotificacion({ mostrar: false, mensaje: '', tipo: 'success' }), 4000);
  }, []);

  // Consultar contrato de la postulación usando contratosApi
  const consultarContrato = useCallback(async (postulacionId, mostrarFeedback = false) => {
    if (!postulacionId) return null;

    if (mostrarFeedback) setRefrescandoContrato(true);
    try {
      const obj = await obtenerContratoPorPostulacion(postulacionId);

      if (obj && (obj.id || obj.estado_firma || obj.estado)) {
        setContrato(obj);
        const estadoActual = String(obj.estado_firma || obj.estado || '').toLowerCase();
        if (estadoActual === 'firmado') {
          setCheckContrato(true);
        }
        if (mostrarFeedback) {
          mostrarToast('Estado del contrato actualizado.', 'success');
        }
        return obj;
      }
      setContrato(null);
      return null;
    } catch (err) {
      console.error('Error al consultar contrato:', err);
      setContrato(null);
      if (mostrarFeedback) {
        mostrarToast('No se pudo actualizar el estado del contrato.', 'error');
      }
      return null;
    } finally {
      if (mostrarFeedback) setRefrescandoContrato(false);
    }
  }, [mostrarToast]);

  // Emitir contrato digital y enviar OTP al correo del adoptante
  const handleEmitirContrato = async () => {
    try {
      setEmitiendo(true);
      if (contratoBorrador && contrato?.id) {
        await enviarContrato(contrato.id);
      } else {
        await emitirContrato(solicitud.id);
      }
      await consultarContrato(solicitud.id, true);
    } catch (error) {
      console.error('Error al enviar contrato:', error);
      alert(error.message || 'No se pudo enviar el contrato al adoptante');
    } finally {
      setEmitiendo(false);
    }
  };

  useEffect(() => {
    const cargarFicha = async () => {
      try {
        const token = localStorage.getItem('token');

        if (!token) {
          navigate('/login');
          return;
        }

        const [res, resReportes] = await Promise.all([
          fetch(`${apiBase}/postulaciones/${id}`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            }
          }),
          fetch(`${apiBase}/reportes-adoptantes`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            }
          }).catch(() => ({ ok: false }))
        ]);

        if (!res.ok) {
          throw new Error('No se pudo cargar la información de esta solicitud.');
        }

        const data = await res.json();
        const post = data.datos || data;

        const rutAdoptante = post.rut_adoptante || '';
        const estadoCargado = post.estado_postulacion || 'En Revisión';

        // Si la postulación está en una etapa activa, abre directo esa pestaña
        const etapasNoFinalizadas = {
          'En Revisión': 'formulario',
          'En Evaluación': 'evaluacion',
          'Revisión de Documentos': 'documentos',
          'Cierre y Contrato': 'historial',
          'Contrato Enviado': 'historial',
        };

        if (etapasNoFinalizadas[estadoCargado]) {
          setTabActiva(etapasNoFinalizadas[estadoCargado]);
        } else {
          setTabActiva('formulario');
        }

        // Sincronizar checklist de Etapa 2
        if (['Revisión de Documentos', 'Cierre y Contrato', 'Contrato Enviado', 'Aprobada', 'Adoptado'].includes(estadoCargado)) {
          setChecklist({ entrevista: true, visita: true, comite: true });
        } else {
          setChecklist({
            entrevista: Boolean(post.entrevista_realizada),
            visita: Boolean(post.visita_realizada),
            comite: Boolean(post.aprobacion_comite)
          });
        }

        if (estadoCargado === 'Aprobada' || estadoCargado === 'Adoptado') {
          setCheckDocumentos(true);
          setCheckContrato(true);
        } else {
          setCheckDocumentos(false);
          setCheckContrato(false);
        }

        // Filtrar reportes que coincidan con el RUT del postulante
        if (resReportes && resReportes.ok && rutAdoptante) {
          const listaReportes = await resReportes.json();
          const coincidencias = Array.isArray(listaReportes)
            ? listaReportes.filter(r => r.adoptante_rut === rutAdoptante)
            : [];
          setReportesPostulante(coincidencias);
        }

        let rawFotoAnimal =
          post.foto_animal ||
          post.foto_mascota ||
          post.imagen_animal ||
          post.foto_url ||
          '';

        if (Array.isArray(rawFotoAnimal)) {
          rawFotoAnimal = rawFotoAnimal[0] || '';
        } else if (typeof rawFotoAnimal === 'string' && rawFotoAnimal.trim().startsWith('[')) {
          try {
            const parsed = JSON.parse(rawFotoAnimal);
            rawFotoAnimal = Array.isArray(parsed) ? (parsed[0] || '') : rawFotoAnimal;
          } catch {
            // se mantiene como string
          }
        }

        // 1) Fotos del hogar (Etapa 2, hasta 5 fotos) -> foto_domicilio_url
        const rawFotosHogar = post.foto_domicilio_url || post.fotos_hogar || null;
        const urlsFotosHogarFormateadas = extraerListaRutas(rawFotosHogar)
          .map(formatearUrlImagen)
          .filter(Boolean);

        // 2) Documentos legales (Etapa 3, archivos únicos separados)
        const urlCedula = post.foto_cedula_url ? formatearUrlImagen(post.foto_cedula_url) : null;
        const urlIngresos = post.comprobante_ingresos_url ? formatearUrlImagen(post.comprobante_ingresos_url) : null;
        const urlComprobanteDomicilio = post.comprobante_domicilio_url
          ? formatearUrlImagen(post.comprobante_domicilio_url)
          : null;

        const documentosArmados = [
          ...(urlCedula ? [{ nombre: 'Cédula de Identidad', url: urlCedula, fecha: 'Reciente' }] : []),
          ...(urlIngresos ? [{ nombre: 'Comprobante de Ingresos', url: urlIngresos, fecha: 'Reciente' }] : []),
          ...(urlComprobanteDomicilio ? [{ nombre: 'Comprobante de Domicilio (Luz / Agua)', url: urlComprobanteDomicilio, fecha: 'Reciente' }] : [])
        ];

        setSolicitud({
          id: post.id,
          estado: estadoCargado,
          motivo_rechazo: post.motivo_rechazo || post.motivo || '',
          fotos_hogar: post.fotos_hogar || null,
          foto_domicilio_url: urlsFotosHogarFormateadas,
          comprobante_domicilio_url: urlComprobanteDomicilio,
          foto_cedula_url: urlCedula,
          comprobante_ingresos_url: urlIngresos,
          postulante: {
            nombre: post.nombre_adoptante || 'Sin Nombre',
            rut: rutAdoptante,
            telefono: post.telefono_adoptante || '',
            correo: post.correo_adoptante || '',
            ciudad: post.direccion_adoptante || 'No especificada',
            foto: formatearUrlImagen(post.foto_adoptante),
            avatar: (post.nombre_adoptante || 'A').charAt(0).toUpperCase()
          },
          mascota: {
            nombre: post.nombre_animal || 'No especificada',
            especie: post.especie_animal || 'No especificada',
            foto: formatearUrlImagen(rawFotoAnimal)
          },
          respuestas: {
            tipo_vivienda: post.tipo_vivienda || 'No especificado',
            composicion_hogar: post.composicion_hogar || 'No especificado',
            otras_mascotas: post.otras_mascotas || 'No especificado',
            tiempo_solas: post.tiempo_solas || 'No especificado',
            motivacion: post.motivacion || 'No especificada'
          },
          documentos: documentosArmados,
          historial: []
        });

        // Cargar contrato existente (si ya se emitió)
        await consultarContrato(post.id);

        // Cargar horarios disponibles de la fundación
        const usuarioLocal = JSON.parse(localStorage.getItem('usuario') || '{}');
        const refugioId = post.refugio_id || usuarioLocal.refugio_id;

        if (refugioId) {
          const resHorarios = await fetch(`${apiBase}/horarios/fundacion/${refugioId}`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            }
          });

          if (resHorarios.ok) {
            const dataHorarios = await resHorarios.json();
            setHorariosDisponibles(Array.isArray(dataHorarios.datos) ? dataHorarios.datos : []);
          }
        }

      } catch (err) {
        console.error("Error al cargar ficha:", err);
        setError(err.message);
      } finally {
        setCargando(false);
      }
    };

    cargarFicha();
  }, [id, navigate, apiBase, formatearUrlImagen, consultarContrato]);

  // Extrae hasta 5 fotos del hogar desde solicitud.foto_domicilio_url
  const fotosHogar = extraerListaRutas(
    solicitud?.foto_domicilio_url || solicitud?.fotos_hogar
  )
    .map(formatearUrlImagen)
    .filter(Boolean);

  // Agregar horario disponible en backend
  const handleAgregarHorario = async () => {
    if (!fechaNueva || !horaNueva) {
      mostrarToast('Selecciona una fecha y una hora', 'error');
      return;
    }

    const existe = horariosDisponibles.some(
      (h) =>
        String(h.fecha).split('T')[0] === fechaNueva &&
        String(h.hora).slice(0, 5) === horaNueva
    );
    if (existe) {
      mostrarToast('Ese horario ya está agregado', 'error');
      return;
    }

    setGuardandoHorario(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${apiBase}/horarios`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ fecha: fechaNueva, hora: horaNueva }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        mostrarToast(data.error || 'No se pudo guardar el horario', 'error');
        return;
      }

      const creado = Array.isArray(data.datos) ? data.datos[0] : data.datos;
      if (creado) {
        setHorariosDisponibles((prev) =>
          [...prev, creado].sort((a, b) =>
            `${String(a.fecha).split('T')[0]} ${a.hora}`.localeCompare(
              `${String(b.fecha).split('T')[0]} ${b.hora}`
            )
          )
        );
      }
      setFechaNueva('');
      mostrarToast('Horario disponible agregado', 'success');
    } catch (err) {
      console.error('Error al crear horario:', err);
      mostrarToast('Error de conexión al guardar el horario', 'error');
    } finally {
      setGuardandoHorario(false);
    }
  };

  // Eliminar horario disponible en backend
  const handleEliminarHorario = async (horarioId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${apiBase}/horarios/${horarioId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        mostrarToast(data.error || 'No se pudo eliminar el horario', 'error');
        return;
      }

      setHorariosDisponibles((prev) => prev.filter((h) => h.id !== horarioId));
      mostrarToast('Horario eliminado', 'success');
    } catch (err) {
      console.error('Error al eliminar horario:', err);
      mostrarToast('Error de conexión al eliminar el horario', 'error');
    }
  };

  // Abre confirmación solo si es una etapa nueva (si ya pasaste por ella, solo cambia de pestaña)
  const avanzarEtapaInteligente = (nuevaEtapa, nombreEtapaTexto) => {
    const indexEstadoActual = ordenEstados.indexOf(solicitud.estado);
    const indexEstadoDestino = ordenEstados.indexOf(nombreEtapaTexto);

    if (indexEstadoActual >= indexEstadoDestino) {
      setTabActiva(nuevaEtapa);
      return;
    }

    // Bloquea el avance a Documentos o etapas posteriores si faltan checks de Evaluación
    if (
      indexEstadoDestino >= ordenEstados.indexOf('Revisión de Documentos') &&
      !checklistCompleto
    ) {
      mostrarToast('Debes marcar los 3 requisitos del checklist de evaluación antes de avanzar.', 'error');
      return;
    }

    setModalConfirmacionEtapa({
      abierto: true,
      nuevaEtapa,
      nombreEtapaTexto
    });
  };

  // Ejecuta el PUT solo si el usuario confirma en el modal
  const confirmarAvanceEtapa = async () => {
    const { nuevaEtapa, nombreEtapaTexto } = modalConfirmacionEtapa;
    setModalConfirmacionEtapa({ abierto: false, nuevaEtapa: '', nombreEtapaTexto: '' });
    setEnviandoAccion(true);

    try {
      const token = localStorage.getItem('token');

      const res = await fetch(`${apiBase}/postulaciones/${solicitud.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          estado_postulacion: nombreEtapaTexto,
          entrevista_realizada: checklist.entrevista,
          visita_realizada: checklist.visita,
          aprobacion_comite: checklist.comite
        })
      });

      if (res.ok) {
        setTabActiva(nuevaEtapa);
        setSolicitud(prev => ({ ...prev, estado: nombreEtapaTexto }));
        mostrarToast(`¡Proceso actualizado! Se notificó a ${solicitud.postulante.nombre}.`);
      } else {
        const errorData = await res.json().catch(() => ({}));
        mostrarToast(errorData.error || 'Error al actualizar la etapa en el servidor.', 'error');
      }
    } catch (err) {
      console.error("Error al avanzar etapa:", err);
      mostrarToast('Error de conexión. No se pudo actualizar la etapa.', 'error');
    } finally {
      setEnviandoAccion(false);
    }
  };

  // Función para procesar el rechazo con nota obligatoria
  const procesarRechazo = async () => {
    const notaLimpia = motivoRechazo.trim();
    if (!notaLimpia) {
      mostrarToast('Debes escribir el motivo del rechazo antes de confirmar.', 'error');
      return;
    }

    setModalRechazo(false);
    setEnviandoAccion(true);
    try {
      const token = localStorage.getItem('token');

      const res = await fetch(`${apiBase}/postulaciones/${solicitud.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          estado_postulacion: 'Rechazada',
          motivo: notaLimpia,
          motivo_rechazo: notaLimpia
        })
      });

      if (res.ok) {
        setSolicitud(prev => ({ ...prev, estado: 'Rechazada', motivo_rechazo: notaLimpia }));
        mostrarToast(`Solicitud rechazada. Correo enviado a ${solicitud.postulante.nombre}.`);
      } else {
        const errorData = await res.json().catch(() => ({}));
        mostrarToast(errorData.error || 'Error al procesar el rechazo.', 'error');
      }
    } catch (err) {
      console.error("Error al rechazar:", err);
      mostrarToast('Error de conexión al procesar el rechazo.', 'error');
    } finally {
      setEnviandoAccion(false);
    }
  };

  const obtenerEnlaceWhatsApp = () => {
    if (!solicitud?.postulante?.telefono) return '#';
    const telefonoLimpio = solicitud.postulante.telefono.replace(/\D/g, '');
    const mensaje = encodeURIComponent(
      `Hola ${solicitud.postulante.nombre}, te contactamos desde la fundación de rescate animal por tu postulación para adoptar a ${solicitud.mascota.nombre}. ¿Cómo estás?`
    );
    return `https://wa.me/${telefonoLimpio}?text=${mensaje}`;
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
          className="w-16 h-16 bg-white rounded-3xl shadow-md border-2 flex items-center justify-center text-3xl animate-bounce"
          style={{ borderColor: hexARgba(tema.principal, 0.4) }}
        >
          🐾
        </div>
        <p className="text-sm font-extrabold" style={{ color: tema.principal }}>
          Cargando ficha de la solicitud...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center font-bold text-slate-600 gap-4 p-4"
        style={{
          background: `linear-gradient(135deg, ${hexARgba(tema.principal, 0.16)}, #f8fafc 50%, ${hexARgba(tema.secundario, 0.2)})`
        }}
      >
        <div className="bg-white/95 p-8 rounded-3xl shadow-lg border border-slate-200 text-center max-w-md w-full space-y-4">
          <p className="text-red-500 text-lg font-extrabold">{error}</p>
          <button
            onClick={() => navigate(-1)}
            className="px-6 py-2.5 text-white rounded-xl hover:opacity-90 transition text-sm font-bold cursor-pointer"
            style={{ backgroundColor: tema.principal }}
          >
            Volver atrás
          </button>
        </div>
      </div>
    );
  }

  const yaSuperoEvaluacion = ordenEstados.indexOf(solicitud.estado) >= ordenEstados.indexOf('Revisión de Documentos');
  const bloqueoEvaluacion = !checklistCompleto && !yaSuperoEvaluacion;
  const esAprobacionFinal = modalConfirmacionEtapa.nombreEtapaTexto === 'Aprobada';
  
  const estadoContrato = String(contrato?.estado_firma || '').toLowerCase();  
  const contratoFirmado = estadoContrato === 'firmado';
  const contratoEnviado = estadoContrato === 'enviado';
  const contratoBorrador = Boolean(contrato) && !contratoFirmado && !contratoEnviado;
  const puedeEnviarContrato = contratoBorrador || contratoRevisado;

  const firmaImagenUrl = contrato?.firma_imagen_url ? formatearUrlImagen(contrato.firma_imagen_url) : '';

  return (
    <div
      className="min-h-screen font-sans text-slate-700 flex flex-col relative overflow-x-hidden transition-colors duration-500"
      style={{
        background: `linear-gradient(135deg, ${hexARgba(tema.principal, 0.15)}, #f8fafc 48%, ${hexARgba(tema.secundario, 0.2)})`
      }}
    >
      {/* Destellos decorativos de fondo con los colores de la fundación */}
      <div
        className="fixed top-20 left-8 w-72 h-72 rounded-full blur-3xl pointer-events-none -z-10"
        style={{ backgroundColor: hexARgba(tema.principal, 0.22) }}
      />
      <div
        className="fixed bottom-16 right-8 w-80 h-80 rounded-full blur-3xl pointer-events-none -z-10"
        style={{ backgroundColor: hexARgba(tema.secundario, 0.24) }}
      />
      
      {/* NOTIFICACIÓN DINÁMICA (TOAST) */}
      {notificacion.mostrar && (
        <div className={`fixed top-6 right-4 left-4 md:left-auto md:right-6 z-50 flex items-center gap-3 px-6 py-4 rounded-xl shadow-xl border animate-in slide-in-from-top-5 fade-in duration-300 ${
          notificacion.tipo === 'error' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
        }`}>
          {notificacion.tipo === 'error' ? <AlertCircle className="w-5 h-5 shrink-0"/> : <CheckCircle className="w-5 h-5 shrink-0"/>}
          <p className="font-bold text-sm">{notificacion.mensaje}</p>
        </div>
      )}

      {/* MODAL DINÁMICO DE RECHAZO CON NOTA DEL EVALUADOR */}
      {modalRechazo && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-red-600 mb-3">
              <XCircle className="w-8 h-8 shrink-0" />
              <h3 className="text-lg md:text-xl font-extrabold">Rechazar Solicitud</h3>
            </div>
            <p className="text-slate-600 text-sm mb-3">
              Escribe una nota explicando el motivo del rechazo. Esta razón quedará registrada y se enviará al correo del postulante.
            </p>

            {/* Sugerencias rápidas */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {sugerenciasRechazo.map((sugerencia, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setMotivoRechazo(sugerencia)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-100 hover:bg-red-100 transition text-left"
                >
                  + {sugerencia.slice(0, 36)}...
                </button>
              ))}
            </div>

            <textarea
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm focus:ring-2 focus:ring-red-400 outline-none resize-none mb-2 custom-scrollbar"
              rows="4"
              placeholder="Ej: Luego de revisar las fotos del hogar, el patio no cuenta con cierre perimetral seguro para la mascota..."
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
            ></textarea>
            <p className="text-[11px] text-slate-400 mb-5">
              Obligatorio: indica el motivo para poder confirmar el rechazo.
            </p>

            <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
              <button 
                onClick={() => setModalRechazo(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition"
              >
                Cancelar
              </button>
              <button 
                onClick={procesarRechazo}
                disabled={!motivoRechazo.trim() || enviandoAccion}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold bg-red-500 text-white hover:bg-red-600 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Confirmar Rechazo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN PARA AVANZAR DE ETAPA O APROBAR */}
      {modalConfirmacionEtapa.abierto && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border-2 animate-in zoom-in-95 duration-200"
            style={{ borderColor: hexARgba(tema.principal, 0.35) }}
          >
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 ${
                  esAprobacionFinal ? 'bg-emerald-500' : ''
                }`}
                style={!esAprobacionFinal ? { backgroundColor: tema.principal } : undefined}
              >
                {esAprobacionFinal ? <CheckCircle className="w-5 h-5" /> : <ArrowRight className="w-5 h-5" />}
              </div>
              <h3 className="text-lg md:text-xl font-extrabold text-slate-800">
                {esAprobacionFinal ? 'Confirmar aprobación' : 'Confirmar avance'}
              </h3>
            </div>
            <p className="text-slate-600 text-sm mb-6 leading-relaxed">
              {esAprobacionFinal ? (
                <>
                  ¿Confirmas aprobar definitivamente la adopción de{' '}
                  <span className="font-bold text-slate-800">{solicitud.mascota.nombre}</span> para{' '}
                  <span className="font-bold text-slate-800">{solicitud.postulante.nombre}</span>?
                  {' '}Se enviará el correo de aprobación al adoptante.
                </>
              ) : (
                <>
                  ¿Confirmas avanzar esta solicitud a la etapa{' '}
                  <span className="font-bold text-slate-800">{modalConfirmacionEtapa.nombreEtapaTexto}</span>?
                  {' '}Se enviará un correo de notificación al adoptante.
                </>
              )}
            </p>
            <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
              <button
                onClick={() => setModalConfirmacionEtapa({ abierto: false, nuevaEtapa: '', nombreEtapaTexto: '' })}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarAvanceEtapa}
                disabled={enviandoAccion}
                className={`w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-white transition shadow-sm disabled:opacity-50 ${
                  esAprobacionFinal ? 'bg-emerald-500 hover:bg-emerald-600' : 'hover:opacity-90'
                }`}
                style={!esAprobacionFinal ? { backgroundColor: tema.principal } : undefined}
              >
                {esAprobacionFinal ? 'Aprobar y Notificar' : 'Confirmar y Notificar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA VER HISTORIAL DE REPORTES DEL POSTULANTE */}
      {modalHistorialAbierto && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative max-h-[90vh] flex flex-col">
            <button 
              onClick={() => setModalHistorialAbierto(false)}
              className="absolute right-4 top-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-6 shrink-0">
              <div className="w-12 h-12 rounded-2xl bg-red-100 flex items-center justify-center text-red-500 shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">Alertas en la Red</h3>
                <p className="text-xs text-slate-500">
                  {solicitud.postulante.nombre} ({solicitud.postulante.rut})
                </p>
              </div>
            </div>

            <div className="overflow-y-auto flex-1 space-y-4 pr-2 custom-scrollbar">
              {reportesPostulante.map((reporte) => (
                <div key={reporte.id} className="p-4 rounded-2xl border-l-4 border-red-400 bg-red-50/50 shadow-sm relative">
                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(reporte.fecha_reporte).toLocaleDateString('es-CL', {
                      day: '2-digit', month: 'long', year: 'numeric'
                    })}
                  </div>
                  <h4 className="text-sm font-bold text-slate-800 mb-1">{reporte.tipo_falta}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-xl border border-red-100 mt-2">
                    {reporte.descripcion}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 shrink-0">
              <button
                onClick={() => setModalHistorialAbierto(false)}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm transition"
              >
                Cerrar Historial
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HEADER PRINCIPAL RESPONSIVO CON COLORES DE LA FUNDACIÓN */}
      <header
        className="bg-white/90 backdrop-blur-md border-b px-4 md:px-8 py-4 md:py-6 shadow-sm z-10 relative"
        style={{ borderColor: hexARgba(tema.principal, 0.3) }}
      >
        {/* Franja decorativa superior con degradado de la fundación */}
        <div
          className="absolute top-0 left-0 right-0 h-1.5"
          style={{
            background: `linear-gradient(90deg, ${tema.principal}, ${tema.secundario})`
          }}
        />

        <div className="max-w-6xl mx-auto">
          <button 
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 mb-4 md:mb-6 transition font-bold text-xs md:text-sm border shadow-2xs cursor-pointer"
            style={{ borderColor: hexARgba(tema.principal, 0.35) }}
          >
            <ArrowLeft className="w-4 h-4" style={{ color: tema.principal }} /> Volver al panel principal
          </button>

          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            
            {/* Info del Adoptante */}
            <div className="flex items-start sm:items-center gap-4 md:gap-5 w-full lg:w-auto">
              {solicitud.postulante.foto ? (
                <img
                  src={solicitud.postulante.foto}
                  alt={solicitud.postulante.nombre}
                  className="w-14 h-14 md:w-20 md:h-20 rounded-full object-cover shadow-md shrink-0 mt-1 sm:mt-0 border-4"
                  style={{ borderColor: hexARgba(tema.principal, 0.45) }}
                />
              ) : (
                <div 
                  className="w-14 h-14 md:w-20 md:h-20 rounded-full flex items-center justify-center text-2xl md:text-3xl font-extrabold text-white shadow-md shrink-0 mt-1 sm:mt-0 border-4 border-white"
                  style={{
                    background: `linear-gradient(135deg, ${tema.principal}, ${tema.secundario})`
                  }}
                >
                  {solicitud.postulante.avatar}
                </div>
              )}
              
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 md:gap-3">
                  <h1 className="text-xl md:text-3xl font-extrabold text-slate-800 break-words">{solicitud.postulante.nombre}</h1>
                  <span
                    className={`px-3 py-1 font-extrabold text-[10px] md:text-xs rounded-full uppercase tracking-wider whitespace-nowrap border ${
                      solicitud.estado === 'Rechazada' ? 'bg-red-100 text-red-700 border-red-200' :
                      (solicitud.estado === 'Aprobada' || solicitud.estado === 'Adoptado') ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                      ''
                    }`}
                    style={
                      solicitud.estado !== 'Rechazada' && solicitud.estado !== 'Aprobada' && solicitud.estado !== 'Adoptado'
                        ? {
                            backgroundColor: hexARgba(tema.principal, 0.16),
                            color: tema.principal,
                            borderColor: hexARgba(tema.principal, 0.38)
                          }
                        : undefined
                    }
                  >
                    {solicitud.estado}
                  </span>
                </div>
                <div className="text-slate-500 font-medium mt-2 flex flex-col sm:flex-row gap-2 sm:gap-4 text-xs md:text-sm">
                  {solicitud.postulante.rut && (
                    <span className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" style={{ color: tema.principal }} /> {solicitud.postulante.rut}
                    </span>
                  )}
                  {solicitud.postulante.telefono && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" style={{ color: tema.principal }} /> {solicitud.postulante.telefono}
                      </span>
                      <a 
                        href={obtenerEnlaceWhatsApp()} target="_blank" rel="noopener noreferrer"
                        className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] md:text-xs font-bold rounded-lg shadow-sm transition flex items-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3"/> WhatsApp
                      </a>
                    </div>
                  )}
                  {solicitud.postulante.correo && (
                    <span className="flex items-center gap-1.5 truncate max-w-[200px] sm:max-w-none">
                      <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: tema.principal }} /> <span className="truncate">{solicitud.postulante.correo}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Info de Mascota */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full lg:w-auto border-t lg:border-t-0 lg:border-l border-slate-100 lg:border-slate-200 pt-4 lg:pt-0 lg:pl-6">
              <div
                className="flex items-center gap-3 px-4 py-2.5 md:py-2.5 rounded-2xl border flex-1 sm:flex-none shadow-2xs"
                style={{
                  backgroundColor: hexARgba(tema.secundario, 0.14),
                  borderColor: hexARgba(tema.secundario, 0.35)
                }}
              >
                {solicitud.mascota.foto ? (
                  <img
                    src={solicitud.mascota.foto}
                    alt={solicitud.mascota.nombre || 'Mascota'}
                    onError={() =>
                      setSolicitud((prev) => ({
                        ...prev,
                        mascota: { ...prev.mascota, foto: '' }
                      }))
                    }
                    className="w-11 h-11 md:w-12 md:h-12 rounded-xl object-cover shrink-0 border-2 border-white shadow-2xs"
                  />
                ) : (
                  <div className="w-11 h-11 md:w-12 md:h-12 rounded-xl bg-white flex items-center justify-center text-[10px] md:text-xs font-bold text-slate-500 text-center leading-tight shrink-0">Sin foto</div>
                )}
                <div className="min-w-0">
                  <p
                    className="text-[10px] md:text-xs font-extrabold uppercase truncate"
                    style={{ color: tema.principal }}
                  >
                    Postula por
                  </p>
                  <p className="font-extrabold text-slate-800 text-sm md:text-base truncate">{solicitud.mascota.nombre || 'No especificada'}</p>
                </div>
              </div>
            </div>

          </div>

          {/* BANNER CON MOTIVO DE RECHAZO SI FUE RECHAZADA */}
          {solicitud.estado === 'Rechazada' && solicitud.motivo_rechazo && (
            <div className="mt-5 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3">
              <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div className="text-xs md:text-sm">
                <p className="font-extrabold text-red-800">Motivo del rechazo registrado:</p>
                <p className="text-red-700 mt-0.5">{solicitud.motivo_rechazo}</p>
              </div>
            </div>
          )}

          {/* BANNER DE ALERTA SI EL POSTULANTE TIENE REPORTES EN LA RED */}
          {reportesPostulante.length > 0 && (
            <div className="mt-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-red-800">
                    ¡Atención! Este postulante tiene {reportesPostulante.length} reporte{reportesPostulante.length > 1 ? 's' : ''} en la red de fundaciones.
                  </p>
                  <p className="text-xs text-red-600 font-medium">
                    Revisa los antecedentes antes de continuar con el proceso de adopción.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalHistorialAbierto(true)}
                className="w-full sm:w-auto px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition shadow-sm shrink-0 text-center"
              >
                Ver detalles ({reportesPostulante.length})
              </button>
            </div>
          )}

        </div>
      </header>

      {/* CONTENIDO Y PESTAÑAS */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 md:px-8 py-6 md:py-8">
        
        {/* Pestañas con el tema de la fundación */}
        <div
          className="flex gap-2 mb-6 md:mb-8 bg-white/90 backdrop-blur-xs p-2 rounded-2xl shadow-sm border overflow-x-auto hide-scrollbar"
          style={{ borderColor: hexARgba(tema.principal, 0.3) }}
        >
          {[
            { id: 'formulario', icon: Home, label: '1. Formulario' },
            { id: 'evaluacion', icon: ClipboardList, label: '2. Evaluación' },
            { id: 'documentos', icon: FileText, label: '3. Documentos' },
            { id: 'historial', icon: Clock, label: '4. Cierre/Contrato' },
          ].map((tab) => {
            const activa = tabActiva === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setTabActiva(tab.id)}
                className={`flex-1 min-w-[150px] sm:min-w-0 flex items-center justify-center gap-2 py-2.5 md:py-3 rounded-xl font-extrabold transition text-xs md:text-sm whitespace-nowrap cursor-pointer ${
                  activa
                    ? 'text-white shadow-md'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                }`}
                style={
                  activa
                    ? {
                        background: `linear-gradient(135deg, ${tema.principal}, ${tema.secundario})`,
                        boxShadow: `0 6px 14px -3px ${hexARgba(tema.principal, 0.45)}`
                      }
                    : undefined
                }
              >
                <tab.icon className="w-4 h-4 md:w-5 md:h-5 shrink-0" style={!activa ? { color: tema.principal } : undefined} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TARJETA CONTENEDORA PRINCIPAL */}
        <div
          className="bg-white/95 backdrop-blur-xs rounded-3xl p-5 md:p-8 border"
          style={{
            borderColor: hexARgba(tema.principal, 0.32),
            boxShadow: `0 20px 25px -5px ${hexARgba(tema.principal, 0.14)}`
          }}
        >
          
          {/* ETAPA 1 */}
          {tabActiva === 'formulario' && (
            <div className="space-y-6 md:space-y-8 animate-fadeIn">
              <div
                className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-4 gap-3"
                style={{ borderColor: hexARgba(tema.principal, 0.22) }}
              >
                <div>
                  <h2 className="text-lg md:text-xl font-extrabold text-slate-800">Detalles del Hogar y Estilo de Vida</h2>
                  <p className="text-xs md:text-sm text-slate-400 mt-0.5">Etapa 1: Verificación de información básica</p>
                </div>
                <div
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[10px] md:text-xs font-extrabold border whitespace-nowrap"
                  style={{
                    backgroundColor: hexARgba(tema.principal, 0.12),
                    color: tema.principal,
                    borderColor: hexARgba(tema.principal, 0.32)
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0"/> Datos protegidos (Ley 19.799)
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                {[
                  { label: 'Tipo de Vivienda', value: solicitud.respuestas.tipo_vivienda, span: false },
                  { label: 'Composición del Hogar', value: solicitud.respuestas.composicion_hogar, span: false },
                  { label: 'Otras Mascotas', value: solicitud.respuestas.otras_mascotas, span: false },
                  { label: 'Tiempo a solas estimado', value: solicitud.respuestas.tiempo_solas, span: false },
                  { label: 'Motivación para adoptar', value: solicitud.respuestas.motivacion, span: true },
                ].map((campo) => (
                  <div
                    key={campo.label}
                    className={`p-4 md:p-5 rounded-2xl border transition ${campo.span ? 'md:col-span-2' : ''}`}
                    style={{
                      backgroundColor: hexARgba(tema.principal, 0.05),
                      borderColor: hexARgba(tema.principal, 0.22)
                    }}
                  >
                    <p
                      className="text-[10px] md:text-xs font-extrabold uppercase tracking-wider mb-1.5"
                      style={{ color: tema.principal }}
                    >
                      {campo.label}
                    </p>
                    <p className="font-medium text-slate-700 text-sm md:text-base leading-relaxed">
                      {campo.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <MarcoLegal />
              </div>

              <div
                className="flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center pt-6 border-t gap-3"
                style={{ borderColor: hexARgba(tema.principal, 0.2) }}
              >
                <button
                  onClick={() => setModalRechazo(true)}
                  disabled={enviandoAccion || solicitud.estado === 'Rechazada' || solicitud.estado === 'Adoptado'}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl text-red-600 bg-red-50 border border-red-200 font-bold hover:bg-red-100 transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  <XCircle className="w-5 h-5 shrink-0"/> Rechazar
                </button>
                <button
                  onClick={() => avanzarEtapaInteligente('evaluacion', 'En Evaluación')}
                  disabled={enviandoAccion}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl text-white font-extrabold flex items-center justify-center gap-2 shadow-sm transition hover:opacity-90 disabled:opacity-50 text-sm cursor-pointer"
                  style={{ backgroundColor: tema.principal }}
                >
                  Evaluación y Notas <ArrowRight className="w-5 h-5 shrink-0"/>
                </button>
              </div>
            </div>
          )}

          {/* ETAPA 2 */}
          {tabActiva === 'evaluacion' && (
            <div className="animate-fadeIn space-y-6 md:space-y-8">
              <div
                className="border-b pb-4"
                style={{ borderColor: hexARgba(tema.principal, 0.22) }}
              >
                <h2 className="text-lg md:text-xl font-extrabold text-slate-800">Evaluación y Pauta de Seguridad</h2>
                <p className="text-xs md:text-sm text-slate-400 mt-0.5">Etapa 2: Validación de filtros de la fundación</p>
              </div>

              {/* Checklist y Notas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-slate-700 text-sm md:text-base">Checklist de Verificación</h3>
                    <span
                      className={`text-xs font-extrabold px-2.5 py-1 rounded-full border ${
                        checklistCompleto ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : ''
                      }`}
                      style={
                        !checklistCompleto
                          ? {
                              backgroundColor: hexARgba(tema.principal, 0.14),
                              color: tema.principal,
                              borderColor: hexARgba(tema.principal, 0.35)
                            }
                          : undefined
                      }
                    >
                      {checksMarcados}/3 completados
                    </span>
                  </div>
                  <div className="space-y-3">
                    {[
                      { campo: 'entrevista', texto: 'Entrevista realizada' },
                      { campo: 'visita', texto: 'Visita domiciliaria/fotos' },
                      { campo: 'comite', texto: 'Aprobación comité' },
                    ].map((item) => {
                      const marcado = checklist[item.campo];
                      return (
                        <label
                          key={item.campo}
                          className="flex items-center gap-3 p-3.5 md:p-4 rounded-xl cursor-pointer transition border"
                          style={
                            marcado
                              ? {
                                  backgroundColor: hexARgba(tema.principal, 0.12),
                                  borderColor: hexARgba(tema.principal, 0.45)
                                }
                              : {
                                  backgroundColor: '#f8fafc',
                                  borderColor: '#e2e8f0'
                                }
                          }
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() => toggleCheck(item.campo)}
                            className="w-4 h-4 md:w-5 md:h-5 rounded cursor-pointer"
                            style={{ accentColor: tema.principal }}
                          />
                          <span className="font-semibold text-sm md:text-base text-slate-700">{item.texto}</span>
                        </label>
                      );
                    })}
                  </div>

                  {bloqueoEvaluacion && (
                    <p
                      className="mt-3 text-xs font-semibold rounded-xl px-3.5 py-2.5 flex items-center gap-2 border"
                      style={{
                        backgroundColor: hexARgba(tema.principal, 0.1),
                        borderColor: hexARgba(tema.principal, 0.35),
                        color: tema.principal
                      }}
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      Marca los 3 requisitos obligatorios para habilitar el avance a Documentos.
                    </p>
                  )}
                </div>

                <div>
                  <h3 className="font-bold text-slate-700 mb-3 text-sm md:text-base">Notas Internas</h3>
                  <textarea
                    rows={5}
                    value={notasInternas}
                    onChange={(e) => setNotasInternas(e.target.value)}
                    style={{
                      backgroundColor: hexARgba(tema.secundario, 0.1),
                      borderColor: hexARgba(tema.secundario, 0.4)
                    }}
                    className="w-full border p-3.5 md:p-4 rounded-2xl text-slate-700 outline-none resize-none text-sm md:text-base custom-scrollbar"
                    placeholder="Escribe notas internas de la evaluación aquí..."
                  ></textarea>
                  <div className="flex justify-end mt-3 md:mt-4">
                    <button
                      onClick={() => mostrarToast('Notas guardadas', 'success')}
                      className="w-full sm:w-auto px-6 py-2.5 text-white font-extrabold rounded-xl hover:opacity-90 text-sm transition shadow-2xs cursor-pointer"
                      style={{ backgroundColor: tema.secundario }}
                    >
                      Guardar Notas
                    </button>
                  </div>
                </div>
              </div>

              {/* GALERÍA DE FOTOS DEL HOGAR (hasta 5) */}
              <div
                className="border rounded-2xl p-4 md:p-6"
                style={{
                  backgroundColor: hexARgba(tema.secundario, 0.08),
                  borderColor: hexARgba(tema.secundario, 0.32)
                }}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{
                        backgroundColor: hexARgba(tema.secundario, 0.22),
                        color: tema.principal
                      }}
                    >
                      <Home className="w-5 h-5" />
                    </div>
                    <h3 className="font-extrabold text-slate-800 text-sm md:text-base">Fotos del Hogar del Postulante</h3>
                  </div>
                  <span
                    className="text-xs font-extrabold px-3 py-1 rounded-full bg-white border"
                    style={{
                      color: tema.principal,
                      borderColor: hexARgba(tema.principal, 0.4)
                    }}
                  >
                    {fotosHogar.length}/5 fotos
                  </span>
                </div>

                {fotosHogar.length === 0 ? (
                  <p
                    className="text-slate-400 text-sm italic py-6 text-center bg-white rounded-xl border border-dashed"
                    style={{ borderColor: hexARgba(tema.secundario, 0.45) }}
                  >
                    El postulante aún no ha subido fotos de su hogar.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {Array.from({ length: 5 }).map((_, idx) => {
                      const url = fotosHogar[idx];
                      return url ? (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => abrirVisor(fotosHogar, idx, 'Fotos del Hogar')}
                          className="group relative aspect-square rounded-xl overflow-hidden border-2 bg-white shadow-sm hover:opacity-95 transition cursor-pointer"
                          style={{ borderColor: hexARgba(tema.principal, 0.4) }}
                        >
                          <img
                            src={url}
                            alt={`Foto del hogar ${idx + 1}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                          />
                          <span
                            className="absolute bottom-1.5 right-1.5 text-[10px] font-extrabold text-white px-2 py-0.5 rounded-full shadow-xs"
                            style={{ backgroundColor: tema.principal }}
                          >
                            {idx + 1}/{fotosHogar.length}
                          </span>
                        </button>
                      ) : (
                        <div
                          key={idx}
                          className="aspect-square rounded-xl border border-dashed bg-white/70 flex items-center justify-center text-xs text-slate-300 font-medium"
                          style={{ borderColor: hexARgba(tema.secundario, 0.4) }}
                        >
                          Sin foto {idx + 1}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* CALENDARIO Y HORARIOS DISPONIBLES DE LA FUNDACIÓN */}
              <div
                className="rounded-2xl p-4 md:p-6 space-y-4 border transition-colors"
                style={{
                  backgroundColor: `${tema.principal}0D`,
                  borderColor: `${tema.principal}35`,
                }}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${tema.principal}22`,
                        color: tema.principal,
                      }}
                    >
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-sm md:text-base">
                        Disponibilidad para Entrevistas
                      </h3>
                      <p className="text-xs text-slate-500">
                        Agrega los días y horas disponibles para que el adoptante agende su videollamada
                      </p>
                    </div>
                  </div>

                  <span
                    className="text-xs font-extrabold px-3 py-1 rounded-full bg-white border"
                    style={{
                      color: tema.principal,
                      borderColor: `${tema.principal}45`,
                    }}
                  >
                    {horariosDisponibles.filter((h) => h.disponible).length} disponibles
                  </span>
                </div>

                {/* Selector de fecha y hora */}
                <div
                  className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end bg-white p-4 rounded-xl border shadow-xs"
                  style={{ borderColor: `${tema.principal}30` }}
                >
                  <div className="flex-1">
                    <label
                      className="block text-xs font-extrabold mb-1"
                      style={{ color: tema.principal }}
                    >
                      Día disponible
                    </label>
                    <input
                      type="date"
                      value={fechaNueva}
                      min={hoyLocal}
                      onChange={(e) => setFechaNueva(e.target.value)}
                      style={{
                        accentColor: tema.principal,
                        borderColor: fechaNueva ? tema.principal : `${tema.principal}40`,
                      }}
                      className="w-full px-3 py-2 rounded-xl border text-sm text-slate-700 bg-white outline-none transition"
                    />
                  </div>
                  <div className="w-full sm:w-40">
                    <label
                      className="block text-xs font-extrabold mb-1"
                      style={{ color: tema.principal }}
                    >
                      Hora
                    </label>
                    <input
                      type="time"
                      value={horaNueva}
                      onChange={(e) => setHoraNueva(e.target.value)}
                      style={{
                        accentColor: tema.principal,
                        borderColor: `${tema.principal}40`,
                      }}
                      className="w-full px-3 py-2 rounded-xl border text-sm text-slate-700 bg-white outline-none transition"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAgregarHorario}
                    disabled={guardandoHorario}
                    className="px-5 py-2.5 rounded-xl text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-90 transition disabled:opacity-50 cursor-pointer"
                    style={{ backgroundColor: tema.principal }}
                  >
                    <Plus className="w-4 h-4" />
                    {guardandoHorario ? 'Guardando...' : 'Agregar horario'}
                  </button>
                </div>

                {/* Lista de horarios cargados */}
                {horariosDisponibles.length === 0 ? (
                  <div
                    className="text-center py-5 bg-white/80 rounded-xl border border-dashed"
                    style={{ borderColor: `${tema.principal}45` }}
                  >
                    <p className="text-xs font-semibold text-slate-500">
                      Aún no has cargado horarios disponibles.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {horariosDisponibles.map((h) => {
                      const soloFecha = String(h.fecha || '').split('T')[0];
                      const [anio, mes, dia] = soloFecha.split('-');
                      const fechaTexto =
                        anio && mes && dia
                          ? new Date(Number(anio), Number(mes) - 1, Number(dia)).toLocaleDateString('es-CL', {
                              weekday: 'short',
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : soloFecha;
                      const horaTexto = String(h.hora || '').slice(0, 5);
                      return (
                        <div
                          key={h.id}
                          className="flex items-center justify-between bg-white rounded-xl px-3.5 py-3 shadow-xs border transition"
                          style={{
                            borderColor: h.disponible ? `${tema.principal}45` : '#FDE68A',
                            backgroundColor: h.disponible ? '#FFFFFF' : '#FFFBEB',
                          }}
                        >
                          <div className="flex items-center gap-2.5 text-sm min-w-0">
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: h.disponible ? `${tema.principal}18` : '#FEF3C7',
                                color: h.disponible ? tema.principal : '#D97706',
                              }}
                            >
                              <Clock className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-extrabold text-slate-700 leading-tight capitalize truncate">
                                {fechaTexto}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {horaTexto} hrs ·{' '}
                                {h.disponible ? (
                                  <span
                                    className="font-bold"
                                    style={{ color: tema.principal }}
                                  >
                                    Disponible
                                  </span>
                                ) : (
                                  <span className="text-amber-600 font-bold">
                                    Reservado{h.nombre_adoptante ? ` (${h.nombre_adoptante})` : ''}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                          {h.disponible && (
                            <button
                              type="button"
                              onClick={() => handleEliminarHorario(h.id)}
                              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition shrink-0 cursor-pointer"
                              title="Eliminar horario"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Botones inferiores */}
              <div
                className="flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center pt-6 border-t gap-3"
                style={{ borderColor: hexARgba(tema.principal, 0.2) }}
              >
                <button
                  onClick={() => setTabActiva('formulario')}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl text-slate-600 bg-slate-100 font-bold hover:bg-slate-200 text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4"/> Volver
                </button>
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    onClick={() => setModalRechazo(true)}
                    disabled={enviandoAccion || solicitud.estado === 'Rechazada' || solicitud.estado === 'Adoptado'}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl text-red-600 bg-red-50 border border-red-200 font-bold hover:bg-red-100 transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                  >
                    <XCircle className="w-5 h-5 shrink-0"/> Rechazar
                  </button>
                  <button
                    onClick={() => avanzarEtapaInteligente('documentos', 'Revisión de Documentos')}
                    disabled={enviandoAccion || bloqueoEvaluacion}
                    title={bloqueoEvaluacion ? 'Completa los 3 puntos del checklist para avanzar' : ''}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl text-white font-extrabold flex items-center justify-center gap-2 shadow-sm transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-sm cursor-pointer"
                    style={{ backgroundColor: tema.principal }}
                  >
                    Siguiente: Documentos <ArrowRight className="w-5 h-5 shrink-0"/>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ETAPA 3: VERIFICACIÓN LEGAL Y DOCUMENTACIÓN */}
          {tabActiva === 'documentos' && (() => {
            const docCarnet = solicitud.foto_cedula_url
              ? { nombre: 'Cédula de Identidad', url: solicitud.foto_cedula_url }
              : null;

            const docIngresos = solicitud.comprobante_ingresos_url
              ? { nombre: 'Comprobante de Ingresos', url: solicitud.comprobante_ingresos_url }
              : null;

            const docDomicilio = solicitud.comprobante_domicilio_url
              ? { nombre: 'Comprobante de Domicilio (Luz / Agua)', url: solicitud.comprobante_domicilio_url }
              : null;

            const totalCumplidos = [
              Boolean(docCarnet?.url),
              Boolean(docIngresos?.url),
              Boolean(docDomicilio?.url),
            ].filter(Boolean).length;

            const rutDeclarado = solicitud.postulante?.rut;
            const direccionDeclarada =
              solicitud.postulante?.ciudad && solicitud.postulante.ciudad !== 'No especificada'
                ? solicitud.postulante.ciudad
                : '';

            const tarjetasDocumentos = [
              {
                titulo: '1. Cédula de Identidad',
                subtitulo: 'Carnet vigente por ambos lados',
                icono: CreditCard,
                doc: docCarnet,
                vacio: 'El postulante aún no ha subido su cédula de identidad.',
                textoPdf: 'Documento PDF adjunto'
              },
              {
                titulo: '2. Comprobante de Ingresos',
                subtitulo: 'Liquidación de sueldo o respaldo económico',
                icono: Wallet,
                doc: docIngresos,
                vacio: 'El postulante aún no ha subido comprobante de ingresos.',
                textoPdf: 'Liquidación / PDF adjunto'
              },
              {
                titulo: '3. Domicilio (Luz / Agua)',
                subtitulo: 'Boleta de servicios o contrato de arriendo',
                icono: MapPin,
                doc: docDomicilio,
                vacio: 'Aún no se ha cargado boleta de luz, agua o arriendo.',
                textoPdf: 'Boleta / PDF adjunto'
              }
            ];

            return (
              <div className="animate-fadeIn space-y-6 md:space-y-8">
                {/* Encabezado con estado de cumplimiento legal */}
                <div
                  className="border-b pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ borderColor: hexARgba(tema.principal, 0.22) }}
                >
                  <div>
                    <h2 className="text-lg md:text-xl font-extrabold text-slate-800">
                      Verificación Legal y Documentación
                    </h2>
                    <p className="text-xs md:text-sm text-slate-400 mt-0.5">
                      Etapa 3: Revisión de cédula de identidad, respaldo de ingresos y cuenta de luz/agua
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border self-start sm:self-auto ${
                      totalCumplidos === 3
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : ''
                    }`}
                    style={
                      totalCumplidos < 3
                        ? {
                            backgroundColor: hexARgba(tema.principal, 0.14),
                            color: tema.principal,
                            borderColor: hexARgba(tema.principal, 0.35)
                          }
                        : undefined
                    }
                  >
                    {totalCumplidos === 3 ? (
                      <CheckCircle className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <AlertCircle className="w-4 h-4" />
                    )}
                    {totalCumplidos}/3 Respaldos legales cargados
                  </span>
                </div>

                {/* Ficha rápida de datos legales declarados para contrastar documentos */}
                {(rutDeclarado || direccionDeclarada) && (
                  <div
                    className="border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{
                      backgroundColor: hexARgba(tema.secundario, 0.1),
                      borderColor: hexARgba(tema.secundario, 0.35)
                    }}
                  >
                    {rutDeclarado && (
                      <div>
                        <p
                          className="text-[11px] font-extrabold uppercase tracking-wider"
                          style={{ color: tema.principal }}
                        >
                          RUT / Identificación declarada
                        </p>
                        <p className="text-sm font-extrabold text-slate-800">{rutDeclarado}</p>
                      </div>
                    )}
                    {direccionDeclarada && (
                      <div className="sm:text-right">
                        <p
                          className="text-[11px] font-extrabold uppercase tracking-wider"
                          style={{ color: tema.principal }}
                        >
                          Dirección declarada (contrastar con luz/agua)
                        </p>
                        <p className="text-sm font-extrabold text-slate-800">{direccionDeclarada}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Tarjetas de los 3 requisitos legales */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {tarjetasDocumentos.map((card) => {
                    const Icono = card.icono;
                    const tieneArchivo = Boolean(card.doc?.url);
                    return (
                      <div
                        key={card.titulo}
                        className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition ${
                          tieneArchivo
                            ? 'bg-white shadow-sm'
                            : 'bg-slate-50/70 border-dashed'
                        }`}
                        style={{
                          borderColor: tieneArchivo
                            ? hexARgba(tema.principal, 0.38)
                            : hexARgba(tema.principal, 0.25)
                        }}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <div
                                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: `${tema.principal}18`,
                                  color: tema.principal,
                                }}
                              >
                                <Icono className="w-5 h-5" />
                              </div>
                              <div>
                                <h3 className="font-extrabold text-slate-800 text-sm">
                                  {card.titulo}
                                </h3>
                                <p className="text-[11px] text-slate-400">
                                  {card.subtitulo}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0 ${
                                tieneArchivo
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-amber-100 text-amber-700'
                              }`}
                            >
                              {tieneArchivo ? 'Adjuntado' : 'Pendiente'}
                            </span>
                          </div>

                          {tieneArchivo ? (
                            <div
                              className="rounded-xl overflow-hidden border bg-slate-50 h-40 flex items-center justify-center"
                              style={{ borderColor: hexARgba(tema.principal, 0.25) }}
                            >
                              {esImagenUrl(card.doc.url) ? (
                                <img
                                  src={card.doc.url}
                                  alt={card.titulo}
                                  onClick={() => abrirVisor([card.doc.url], 0, card.doc.nombre)}
                                  className="w-full h-full object-cover cursor-pointer hover:scale-105 transition"
                                />
                              ) : (
                                <div className="flex flex-col items-center gap-1.5 text-slate-500 p-4 text-center">
                                  <FileText className="w-8 h-8" style={{ color: tema.principal }} />
                                  <span className="text-xs font-bold">{card.textoPdf}</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div
                              className="rounded-xl border border-dashed bg-white h-40 flex items-center justify-center p-4 text-center"
                              style={{ borderColor: hexARgba(tema.secundario, 0.45) }}
                            >
                              <p className="text-xs text-slate-400 italic">{card.vacio}</p>
                            </div>
                          )}
                        </div>

                        {tieneArchivo && (
                          <div className="flex items-center gap-2 pt-1">
                            <a
                              href={card.doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 py-2.5 px-3 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                              style={{ backgroundColor: tema.principal }}
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Revisar
                            </a>
                            <a
                              href={card.doc.url}
                              download
                              target="_blank"
                              rel="noopener noreferrer"
                              className="py-2.5 px-3 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                              style={{ backgroundColor: tema.secundario }}
                              title={`Descargar ${card.doc.nombre}`}
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Aviso si faltan documentos antes de pasar a Cierre y Contrato */}
                {totalCumplidos < 3 && (
                  <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs md:text-sm">
                    <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    <p>
                      Faltan <strong>{3 - totalCumplidos}</strong> respaldo(s) legal(es) por cargar. Verifica que el postulante haya subido su cédula, comprobante de ingresos y boleta de luz/agua antes de avanzar a <strong>Cierre y Contrato</strong>.
                    </p>
                  </div>
                )}

                {/* Botones de navegación y decisión */}
                <div
                  className="flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center pt-6 border-t gap-3"
                  style={{ borderColor: hexARgba(tema.principal, 0.2) }}
                >
                  <button
                    onClick={() => setTabActiva('evaluacion')}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl text-slate-600 bg-slate-100 font-bold hover:bg-slate-200 text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Volver
                  </button>
                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      onClick={() => setModalRechazo(true)}
                      disabled={enviandoAccion || solicitud.estado === 'Rechazada' || solicitud.estado === 'Adoptado'}
                      className="w-full sm:w-auto px-6 py-3 rounded-xl text-red-600 bg-red-50 border border-red-200 font-bold hover:bg-red-100 transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                    >
                      <XCircle className="w-5 h-5 shrink-0" /> Rechazar
                    </button>
                    <button
                      onClick={() => avanzarEtapaInteligente('historial', 'Cierre y Contrato')}
                      disabled={enviandoAccion}
                      className="w-full sm:w-auto px-6 py-3 rounded-xl text-white font-extrabold flex items-center justify-center gap-2 shadow-sm transition hover:opacity-90 disabled:opacity-50 text-sm cursor-pointer"
                      style={{ backgroundColor: tema.principal }}
                    >
                      Cierre y Contrato <ArrowRight className="w-5 h-5 shrink-0" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ETAPA 4: CIERRE Y CONTRATO */}
          {tabActiva === 'historial' && (() => {
            const tieneCedula = Boolean(solicitud.foto_cedula_url);
            const tieneIngresos = Boolean(solicitud.comprobante_ingresos_url);
            const tieneComprobanteDomicilio = Boolean(solicitud.comprobante_domicilio_url);
            const totalDocsCierre = [tieneCedula, tieneIngresos, tieneComprobanteDomicilio].filter(Boolean).length;
            const esAdoptado = solicitud.estado === 'Adoptado' || solicitud.estado === 'Aprobada';

            const serverBase = apiBase.replace(/\/api$/, '');
            const rutaPdf = contrato?.pdf_url || contrato?.pdfUrl;
            const urlContratoPdf = rutaPdf
              ? `${serverBase}${rutaPdf.startsWith('/') ? '' : '/'}${rutaPdf}`
              : null;

            return (
              <div className="animate-fadeIn space-y-6 md:space-y-8">
                <div
                  className="border-b pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  style={{ borderColor: hexARgba(tema.principal, 0.22) }}
                >
                  <div>
                    <h2 className="text-lg md:text-xl font-extrabold text-slate-800">Cierre y Contrato</h2>
                    <p className="text-xs md:text-sm text-slate-400 mt-0.5">
                      Etapa 4: Revisión, edición y emisión de contrato digital y aprobación final
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border self-start sm:self-auto ${
                      totalDocsCierre === 3
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : ''
                    }`}
                    style={
                      totalDocsCierre < 3
                        ? {
                            backgroundColor: hexARgba(tema.principal, 0.14),
                            color: tema.principal,
                            borderColor: hexARgba(tema.principal, 0.35)
                          }
                        : undefined
                    }
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Expediente: {totalDocsCierre}/3 documentos
                  </span>
                </div>

                {esAdoptado ? (
                  <div
                    className="flex flex-col items-center justify-center py-10 px-4 border rounded-2xl text-center"
                    style={{
                      background: `linear-gradient(135deg, ${hexARgba(tema.principal, 0.12)}, ${hexARgba(tema.secundario, 0.14)})`,
                      borderColor: hexARgba(tema.principal, 0.35)
                    }}
                  >
                    <div
                      className="w-16 h-16 rounded-full bg-white flex items-center justify-center mb-4 shadow-sm"
                      style={{ color: tema.principal }}
                    >
                      <CheckCircle className="w-10 h-10" />
                    </div>
                    <h3 className="font-black text-xl mb-2" style={{ color: tema.principal }}>
                      ¡Adopción aprobada!
                    </h3>
                    <p className="text-slate-700 text-sm max-w-md">
                      La adopción de <strong>{solicitud.mascota.nombre}</strong> por{' '}
                      <strong>{solicitud.postulante.nombre}</strong> fue cerrada como <strong>Adoptado</strong> y el postulante ya fue notificado.
                    </p>

                    <div className="flex flex-wrap justify-center gap-3 mt-5">
                      {urlContratoPdf ? (
                      <a
                        href={urlContratoPdf}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2.5 rounded-xl text-white font-extrabold text-xs hover:opacity-90 transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                        style={{ backgroundColor: tema.principal }}
                      >
                        <Download className="w-3.5 h-3.5" /> Ver / Descargar Contrato PDF
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate(`/solicitudes/${solicitud.id}/contrato`)}
                        className="px-5 py-2.5 rounded-xl text-white font-extrabold text-xs hover:opacity-90 transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                        style={{ backgroundColor: tema.principal }}
                      >
                        <Download className="w-3.5 h-3.5" /> Ver / Descargar Contrato PDF
                      </button>
                    )}
                      <button
                        type="button"
                        onClick={() => setTabActiva('documentos')}
                        className="px-5 py-2.5 rounded-xl bg-white border font-extrabold text-xs hover:bg-slate-50 transition cursor-pointer"
                        style={{
                          borderColor: hexARgba(tema.principal, 0.4),
                          color: tema.principal
                        }}
                      >
                        Ver expediente documental archivado →
                      </button>
                    </div>
                  </div>
                ) : solicitud.estado === 'Rechazada' ? (
                  <div className="flex flex-col items-center justify-center py-10 px-4 bg-red-50 border border-red-100 rounded-2xl text-center">
                    <XCircle className="w-12 h-12 text-red-400 mb-4" />
                    <h3 className="font-bold text-red-800 text-lg mb-2">Solicitud rechazada</h3>
                    <p className="text-red-700 text-sm max-w-md">
                      Esta postulación fue cerrada como rechazada y no puede aprobarse.
                    </p>
                    {solicitud.motivo_rechazo && (
                      <div className="mt-4 max-w-md w-full bg-white border border-red-200 rounded-xl p-3 text-left text-xs text-red-800">
                        <p className="font-extrabold mb-1">Nota del evaluador:</p>
                        <p>{solicitud.motivo_rechazo}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Resumen consolidado del expediente con colores de la fundación */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Tarjeta 1: Datos de las partes y evaluación */}
                      <div
                        className="p-5 border rounded-2xl space-y-3"
                        style={{
                          backgroundColor: hexARgba(tema.principal, 0.06),
                          borderColor: hexARgba(tema.principal, 0.28)
                        }}
                      >
                        <h3
                          className="text-xs font-extrabold uppercase tracking-wider"
                          style={{ color: tema.principal }}
                        >
                          Resumen de la Adopción
                        </h3>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Adoptante</span>
                            <span className="font-bold text-slate-800 text-right">{solicitud.postulante.nombre}</span>
                          </div>
                          {solicitud.postulante.rut && (
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500">RUT</span>
                              <span className="font-bold text-slate-800">{solicitud.postulante.rut}</span>
                            </div>
                          )}
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Mascota</span>
                            <span className="font-bold text-slate-800">{solicitud.mascota.nombre}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Dirección</span>
                            <span className="font-medium text-slate-700 text-right">{solicitud.postulante.ciudad}</span>
                          </div>
                          <div
                            className="flex justify-between gap-2 pt-2 border-t"
                            style={{ borderColor: hexARgba(tema.principal, 0.2) }}
                          >
                            <span className="text-slate-500">Evaluación (Etapa 2)</span>
                            <span className={`font-bold ${checklistCompleto ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {checksMarcados}/3 checks completados
                            </span>
                          </div>
                        </div>

                        {notasInternas.trim() && (
                          <div
                            className="mt-2 p-3 rounded-xl bg-white border text-xs text-slate-700"
                            style={{ borderColor: hexARgba(tema.principal, 0.3) }}
                          >
                            <p className="font-extrabold mb-0.5" style={{ color: tema.principal }}>Notas internas:</p>
                            <p className="line-clamp-3">{notasInternas}</p>
                          </div>
                        )}
                      </div>

                      {/* Tarjeta 2: Semáforo de documentos + Galería de las 5 fotos del hogar */}
                      <div
                        className="p-5 border rounded-2xl flex flex-col justify-between gap-4"
                        style={{
                          backgroundColor: hexARgba(tema.secundario, 0.08),
                          borderColor: hexARgba(tema.secundario, 0.32)
                        }}
                      >
                        <div className="space-y-3">
                          <h3
                            className="text-xs font-extrabold uppercase tracking-wider"
                            style={{ color: tema.principal }}
                          >
                            Respaldos Legales y Fotos del Hogar
                          </h3>

                          <div className="space-y-2.5 text-sm">
                            {/* Cédula */}
                            <div
                              className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border"
                              style={{ borderColor: hexARgba(tema.secundario, 0.3) }}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <CreditCard className="w-4 h-4 shrink-0" style={{ color: tema.principal }} />
                                <span className="text-xs font-bold text-slate-700 truncate">Cédula de Identidad</span>
                              </div>
                              {tieneCedula ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    esImagenUrl(solicitud.foto_cedula_url)
                                      ? abrirVisor([solicitud.foto_cedula_url], 0, 'Cédula de Identidad')
                                      : window.open(solicitud.foto_cedula_url, '_blank', 'noopener,noreferrer')
                                  }
                                  className="text-xs font-extrabold hover:underline shrink-0 cursor-pointer"
                                  style={{ color: tema.principal }}
                                >
                                  Ver archivo ↗
                                </button>
                              ) : (
                                <span className="text-xs font-bold text-amber-600 shrink-0">Pendiente</span>
                              )}
                            </div>

                            {/* Ingresos */}
                            <div
                              className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border"
                              style={{ borderColor: hexARgba(tema.secundario, 0.3) }}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Wallet className="w-4 h-4 shrink-0" style={{ color: tema.principal }} />
                                <span className="text-xs font-bold text-slate-700 truncate">Comprobante de Ingresos</span>
                              </div>
                              {tieneIngresos ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    esImagenUrl(solicitud.comprobante_ingresos_url)
                                      ? abrirVisor([solicitud.comprobante_ingresos_url], 0, 'Comprobante de Ingresos')
                                      : window.open(solicitud.comprobante_ingresos_url, '_blank', 'noopener,noreferrer')
                                  }
                                  className="text-xs font-extrabold hover:underline shrink-0 cursor-pointer"
                                  style={{ color: tema.principal }}
                                >
                                  Ver archivo ↗
                                </button>
                              ) : (
                                <span className="text-xs font-bold text-amber-600 shrink-0">Pendiente</span>
                              )}
                            </div>

                            {/* Comprobante de Domicilio (archivo único) */}
                            <div
                              className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border"
                              style={{ borderColor: hexARgba(tema.secundario, 0.3) }}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <MapPin className="w-4 h-4 shrink-0" style={{ color: tema.principal }} />
                                <span className="text-xs font-bold text-slate-700 truncate">
                                  Comprobante Domicilio (Luz / Agua)
                                </span>
                              </div>
                              {tieneComprobanteDomicilio ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    esImagenUrl(solicitud.comprobante_domicilio_url)
                                      ? abrirVisor([solicitud.comprobante_domicilio_url], 0, 'Comprobante de Domicilio')
                                      : window.open(solicitud.comprobante_domicilio_url, '_blank', 'noopener,noreferrer')
                                  }
                                  className="text-xs font-extrabold hover:underline shrink-0 cursor-pointer"
                                  style={{ color: tema.principal }}
                                >
                                  Ver archivo ↗
                                </button>
                              ) : (
                                <span className="text-xs font-bold text-amber-600 shrink-0">Pendiente</span>
                              )}
                            </div>

                            {/* Fotos del Hogar (hasta 5 navegables) */}
                            <div
                              className="bg-white p-3 rounded-xl border space-y-2.5"
                              style={{ borderColor: hexARgba(tema.secundario, 0.3) }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Image className="w-4 h-4 shrink-0" style={{ color: tema.principal }} />
                                  <span className="text-xs font-bold text-slate-700 truncate">
                                    Fotos del Hogar ({fotosHogar.length}/5)
                                  </span>
                                </div>
                                {fotosHogar.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => abrirVisor(fotosHogar, 0, 'Fotos del Hogar')}
                                    className="text-xs font-extrabold hover:underline shrink-0 cursor-pointer"
                                    style={{ color: tema.principal }}
                                  >
                                    Ver todas ({fotosHogar.length}) ↗
                                  </button>
                                ) : (
                                  <span className="text-xs font-bold text-amber-600 shrink-0">Sin fotos</span>
                                )}
                              </div>

                              {fotosHogar.length > 0 && (
                                <div className="grid grid-cols-5 gap-1.5">
                                  {fotosHogar.slice(0, 5).map((url, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => abrirVisor(fotosHogar, idx, 'Fotos del Hogar')}
                                      className="relative aspect-square rounded-lg overflow-hidden border hover:opacity-90 transition cursor-pointer"
                                      style={{ borderColor: hexARgba(tema.principal, 0.4) }}
                                      title={`Ver foto ${idx + 1} de ${fotosHogar.length}`}
                                    >
                                      <img
                                        src={url}
                                        alt={`Hogar ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                      />
                                      <span
                                        className="absolute bottom-0.5 right-0.5 text-white text-[9px] font-extrabold px-1 rounded"
                                        style={{ backgroundColor: tema.principal }}
                                      >
                                        {idx + 1}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setTabActiva('documentos')}
                          className="text-xs font-extrabold hover:underline text-left cursor-pointer"
                          style={{ color: tema.principal }}
                        >
                          Revisar todos los documentos en Etapa 3 →
                        </button>
                      </div>
                    </div>

                    {/* MÓDULO DE CONTRATO DIGITAL DE ADOPCIÓN CON LOS COLORES DE LA FUNDACIÓN */}
                    <div
                      className="p-5 md:p-6 rounded-2xl border-2 space-y-4"
                      style={{
                        borderColor: hexARgba(tema.principal, 0.38),
                        background: `linear-gradient(135deg, ${hexARgba(tema.principal, 0.08)}, ${hexARgba(tema.secundario, 0.1)})`
                      }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: hexARgba(tema.principal, 0.2),
                              color: tema.principal
                            }}
                          >
                            <FileCheck className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-slate-800 text-sm md:text-base">
                              Contrato Digital de Adopción (Trazabilidad Legal)
                            </h3>
                            <p className="text-xs text-slate-500">
                              Revisa y personaliza las cláusulas del contrato o emítelo directamente con verificación OTP y sello SHA-256
                            </p>
                          </div>
                        </div>

                        {contrato && (
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold self-start sm:self-auto border ${
                              contratoFirmado
                                ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                                : contratoBorrador
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : ''
                            }`}
                            style={
                              contratoEnviado
                                ? {
                                    backgroundColor: '#ffffff',
                                    color: tema.principal,
                                    borderColor: hexARgba(tema.principal, 0.4)
                                  }
                                : undefined
                            }
                          >
                            {contratoFirmado ? (
                              <>
                                <CheckCircle className="w-3.5 h-3.5" /> Firmado por el adoptante
                              </>
                            ) : contratoBorrador ? (
                              <>
                                <FileText className="w-3.5 h-3.5" /> Borrador editado · Sin enviar
                              </>
                            ) : (
                              <>
                                <Clock className="w-3.5 h-3.5" /> Enviado · Pendiente de firma
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      {/* CASO 1: AÚN NO EXISTE CONTRATO O ESTÁ EN BORRADOR (EDITABLE Y LISTO PARA ENVIAR) */}
                      {!contrato || contratoBorrador ? (
                        <div
                          className="bg-white rounded-xl border p-4 space-y-4"
                          style={{ borderColor: hexARgba(tema.principal, 0.28) }}
                        >
                          {/* Indicador de pasos */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div
                              className={`flex items-center gap-2 p-2.5 rounded-xl border font-bold ${
                                puedeEnviarContrato
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                            >
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                                  puedeEnviarContrato ? 'bg-emerald-500 text-white' : 'bg-slate-300 text-white'
                                }`}
                              >
                                {puedeEnviarContrato ? '✓' : '1'}
                              </span>
                              <span>
                                {contratoBorrador
                                  ? 'Paso 1: Borrador guardado y editado'
                                  : 'Paso 1: Ver, editar y aprobar información'}
                              </span>
                            </div>

                            <div
                              className={`flex items-center gap-2 p-2.5 rounded-xl border font-bold ${
                                puedeEnviarContrato
                                  ? 'bg-white text-slate-800'
                                  : 'bg-slate-50 border-slate-200 text-slate-400'
                              }`}
                              style={
                                puedeEnviarContrato
                                  ? { borderColor: hexARgba(tema.principal, 0.45) }
                                  : undefined
                              }
                            >
                              <span
                                className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 text-white"
                                style={{
                                  backgroundColor: puedeEnviarContrato ? tema.principal : '#cbd5e1'
                                }}
                              >
                                2
                              </span>
                              <span>Paso 2: Enviar al adoptante (con OTP)</span>
                            </div>
                          </div>

                          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                            <p className="text-xs md:text-sm text-slate-600 leading-relaxed">
                              {contratoBorrador ? (
                                <>
                                  Tienes un borrador guardado para <strong>{solicitud.mascota.nombre}</strong>. Puedes seguir editándolo o enviarlo ahora mismo a{' '}
                                  <strong>{solicitud.postulante.nombre}</strong> para su firma con código OTP.
                                </>
                              ) : contratoRevisado ? (
                                <>
                                  Borrador revisado y aprobado. Ya puedes enviar el contrato de{' '}
                                  <strong>{solicitud.mascota.nombre}</strong> a{' '}
                                  <strong>{solicitud.postulante.nombre}</strong> para su firma con código OTP.
                                </>
                              ) : (
                                <>
                                  Primero revisa o edita las cláusulas del contrato de{' '}
                                  <strong>{solicitud.mascota.nombre}</strong>. Una vez listo el borrador, se habilitará el envío al adoptante.
                                </>
                              )}
                            </p>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0">
                              <button
                                type="button"
                                onClick={() => navigate(`/solicitudes/${solicitud.id}/contrato`)}
                                disabled={enviandoAccion}
                                className="px-4 py-2.5 rounded-xl bg-white border hover:bg-slate-50 font-extrabold text-xs md:text-sm flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                                style={{
                                  borderColor: hexARgba(tema.principal, 0.45),
                                  color: tema.principal
                                }}
                              >
                                <FileText className="w-4 h-4" />
                                {contratoBorrador ? 'Editar contrato' : 'Ver / Editar contrato'}
                              </button>

                              <button
                              type="button"
                              onClick={handleEmitirContrato}
                              disabled={enviandoAccion || !puedeEnviarContrato}
                              title={
                                !puedeEnviarContrato
                                  ? 'Primero debes revisar o editar el borrador del contrato'
                                  : 'Enviar contrato y código OTP al adoptante'
                              }
                              className="px-5 py-2.5 rounded-xl text-white font-extrabold text-xs md:text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-90 transition disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                              style={{ backgroundColor: tema.principal }}
                            >
                              <FileCheck className="w-4 h-4" />
                              {enviandoAccion ? 'Enviando...' : 'Enviar al adoptante'}
                            </button>
                            </div>
                          </div>
                        </div>
                      ) : contratoFirmado ? (
                        /* CASO 2: CONTRATO FIRMADO */
                        <div className="bg-white rounded-xl border border-emerald-200 p-4 space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                            <div
                              className="p-3 rounded-xl border"
                              style={{
                                backgroundColor: hexARgba(tema.principal, 0.05),
                                borderColor: hexARgba(tema.principal, 0.2)
                              }}
                            >
                              <p className="font-extrabold uppercase text-[10px]" style={{ color: tema.principal }}>Fecha de firma</p>
                              <p className="font-extrabold text-slate-700 mt-0.5">
                                {contrato.fecha_firma
                                  ? new Date(contrato.fecha_firma).toLocaleString('es-CL')
                                  : 'Registrada'}
                              </p>
                            </div>
                            <div
                              className="p-3 rounded-xl border"
                              style={{
                                backgroundColor: hexARgba(tema.principal, 0.05),
                                borderColor: hexARgba(tema.principal, 0.2)
                              }}
                            >
                              <p className="font-extrabold uppercase text-[10px]" style={{ color: tema.principal }}>IP de firma</p>
                              <p className="font-extrabold text-slate-700 mt-0.5">
                                {contrato.ip_firma || 'No registrada'}
                              </p>
                            </div>
                            <div
                              className="p-3 rounded-xl border"
                              style={{
                                backgroundColor: hexARgba(tema.principal, 0.05),
                                borderColor: hexARgba(tema.principal, 0.2)
                              }}
                            >
                              <p className="font-extrabold uppercase text-[10px]" style={{ color: tema.principal }}>Hash SHA-256</p>
                              <p
                                className="font-mono font-bold text-slate-700 mt-0.5 truncate"
                                title={contrato.hash_documento || ''}
                              >
                                {contrato.hash_documento || 'Verificado'}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
                            {firmaImagenUrl ? (
                              <div className="flex items-center gap-3">
                                <img
                                  src={firmaImagenUrl}
                                  alt="Firma del adoptante"
                                  onClick={() => abrirVisor([firmaImagenUrl], 0, 'Firma del Adoptante')}
                                  className="h-14 w-32 object-contain bg-slate-50 border rounded-lg p-1 cursor-pointer hover:opacity-85 transition"
                                  style={{ borderColor: hexARgba(tema.principal, 0.4) }}
                                />
                                <span className="text-xs text-slate-500 font-medium">
                                  Firma digital registrada (clic para ampliar)
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs font-bold text-emerald-700">
                                Firma verificada en el sistema.
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => navigate(`/solicitudes/${solicitud.id}/contrato`)}
                              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition shrink-0 cursor-pointer hover:opacity-90"
                              style={{ backgroundColor: tema.principal }}
                            >
                              <Download className="w-3.5 h-3.5" /> Ver / Descargar Contrato PDF
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* CASO 3: YA ENVIADO Y PENDIENTE DE FIRMA */
                        <div
                          className="bg-white rounded-xl border p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                          style={{ borderColor: hexARgba(tema.principal, 0.28) }}
                        >
                          <div className="text-xs md:text-sm text-slate-600">
                            El contrato ya fue enviado a <strong>{solicitud.postulante.nombre}</strong>. Puedes verlo aquí y actualizar cuando lo firme.
                          </div>
                          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                            <button
                              type="button"
                              onClick={() => navigate(`/solicitudes/${solicitud.id}/contrato`)}
                              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-white border hover:bg-slate-50 font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                              style={{
                                borderColor: hexARgba(tema.principal, 0.4),
                                color: tema.principal
                              }}
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Ver Contrato
                            </button>
                            <button
                              type="button"
                              onClick={() => consultarContrato(solicitud.id, true)}
                              disabled={refrescandoContrato}
                              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer hover:opacity-90"
                              style={{ backgroundColor: tema.principal }}
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${refrescandoContrato ? 'animate-spin' : ''}`} />
                              {refrescandoContrato ? 'Consultando...' : 'Actualizar estado'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Advertencia si faltan respaldos antes de aprobar */}
                    {totalDocsCierre < 3 && (
                      <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs md:text-sm">
                        <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                        <p>
                          Aún hay <strong>{3 - totalDocsCierre}</strong> respaldo(s) legal(es) sin cargar en el expediente. Confirma que recibiste la documentación completa antes de aprobar definitivamente.
                        </p>
                      </div>
                    )}

                    {/* Checklist de seguridad previo a habilitar el botón de Aprobar */}
                    <div
                      className="p-5 bg-white border-2 rounded-2xl space-y-3.5"
                      style={{ borderColor: hexARgba(tema.principal, 0.35) }}
                    >
                      <div className="flex items-center gap-2 text-slate-800 font-extrabold text-sm">
                        <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: tema.principal }} />
                        <span>Confirmación obligatoria para aprobar la adopción</span>
                      </div>

                      <label
                        className="flex items-start gap-3 p-3.5 rounded-xl border transition cursor-pointer text-xs md:text-sm text-slate-700"
                        style={{
                          backgroundColor: checkDocumentos ? hexARgba(tema.principal, 0.1) : '#f8fafc',
                          borderColor: checkDocumentos ? hexARgba(tema.principal, 0.4) : '#e2e8f0'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checkDocumentos}
                          onChange={(e) => setCheckDocumentos(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded cursor-pointer shrink-0"
                          style={{ accentColor: tema.principal }}
                        />
                        <span>
                          Verifiqué la identidad, respaldo económico, comprobante de domicilio y evaluación del hogar de{' '}
                          <strong>{solicitud.postulante.nombre}</strong>.
                        </span>
                      </label>

                      <label
                        className="flex items-start gap-3 p-3.5 rounded-xl border transition cursor-pointer text-xs md:text-sm text-slate-700"
                        style={{
                          backgroundColor: checkContrato ? hexARgba(tema.principal, 0.1) : '#f8fafc',
                          borderColor: checkContrato ? hexARgba(tema.principal, 0.4) : '#e2e8f0'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checkContrato}
                          onChange={(e) => setCheckContrato(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded cursor-pointer shrink-0"
                          style={{ accentColor: tema.principal }}
                        />
                        <span>
                          El postulante firmó/aceptó el contrato y compromiso de tenencia responsable (Ley N° 21.020) para adoptar a{' '}
                          <strong>{solicitud.mascota.nombre}</strong>.
                        </span>
                      </label>
                    </div>
                  </div>
                )}

                <div
                  className="flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center pt-6 border-t gap-3"
                  style={{ borderColor: hexARgba(tema.principal, 0.2) }}
                >
                  <button
                    onClick={() => setTabActiva('documentos')}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl text-slate-600 bg-slate-100 font-bold hover:bg-slate-200 text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4"/> Volver
                  </button>
                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      onClick={() => setModalRechazo(true)}
                      disabled={enviandoAccion || solicitud.estado === 'Rechazada' || esAdoptado}
                      className="w-full sm:w-auto px-6 py-3 rounded-xl text-red-600 bg-red-50 border border-red-200 font-bold hover:bg-red-100 transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                    >
                      <XCircle className="w-5 h-5 shrink-0"/> Rechazar
                    </button>
                    <button
                      onClick={() => avanzarEtapaInteligente('historial', 'Adoptado')}
                      disabled={
                        enviandoAccion ||
                        esAdoptado ||
                        solicitud.estado === 'Rechazada' ||
                        !checkDocumentos ||
                        !checkContrato
                      }
                      title={!checkDocumentos || !checkContrato ? 'Marca las 2 confirmaciones obligatorias para habilitar la aprobación' : ''}
                      className="w-full sm:w-auto px-6 py-3 rounded-xl text-white font-extrabold flex items-center justify-center gap-2 text-sm bg-emerald-500 hover:bg-emerald-600 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <CheckCircle className="w-5 h-5 shrink-0"/> {esAdoptado ? 'Adoptado' : 'Aprobar Adopción'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

        </div>
      </main>
      {/* MODAL DE REVISIÓN PREVIA DEL CONTRATO ANTES DE ENVIAR AL ADOPTANTE */}
      {modalRevisionContrato && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalRevisionContrato(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full shadow-xl border overflow-hidden flex flex-col max-h-[90vh]"
            style={{ borderColor: hexARgba(tema.principal, 0.3) }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera */}
            <div
              className="px-5 py-4 border-b flex items-center justify-between gap-3"
              style={{
                backgroundColor: hexARgba(tema.principal, 0.08),
                borderColor: hexARgba(tema.principal, 0.2)
              }}
            >
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 shrink-0" style={{ color: tema.principal }} />
                <div>
                  <h3 className="font-extrabold text-slate-800 text-sm md:text-base">
                    Revisión previa del Contrato de Adopción
                  </h3>
                  <p className="text-xs text-slate-500">
                    Verifica la información antes de habilitar el envío al adoptante
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalRevisionContrato(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo scrollable */}
            <div className="p-5 overflow-y-auto space-y-4 text-sm">
              {/* Resumen de datos que irán al contrato */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <p
                  className="text-[11px] font-extrabold uppercase tracking-wider"
                  style={{ color: tema.principal }}
                >
                  Datos incluidos en el contrato
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs md:text-sm">
                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-slate-400 text-[11px] block">Adoptante</span>
                    <span className="font-bold text-slate-800">
                      {solicitud.postulante?.nombre || 'Sin registrar'}
                    </span>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-slate-400 text-[11px] block">RUT / Identificación</span>
                    <span
                      className={`font-bold ${
                        solicitud.postulante?.rut ? 'text-slate-800' : 'text-amber-600'
                      }`}
                    >
                      {solicitud.postulante?.rut || 'Falta registrar RUT'}
                    </span>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-slate-400 text-[11px] block">Dirección / Ciudad</span>
                    <span
                      className={`font-bold ${
                        solicitud.postulante?.ciudad && solicitud.postulante.ciudad !== 'No especificada'
                          ? 'text-slate-800'
                          : 'text-amber-600'
                      }`}
                    >
                      {solicitud.postulante?.ciudad || 'No especificada'}
                    </span>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-slate-400 text-[11px] block">Mascota</span>
                    <span className="font-bold text-slate-800">
                      {solicitud.mascota?.nombre || 'Sin registrar'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Acceso al editor completo de cláusulas */}
              <div
                className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: hexARgba(tema.secundario, 0.08),
                  borderColor: hexARgba(tema.secundario, 0.3)
                }}
              >
                <div className="text-xs text-slate-700">
                  <p className="font-extrabold text-slate-800 mb-0.5">
                    ¿Necesitas leer el documento completo o editar cláusulas?
                  </p>
                  <p>
                    Abre el editor del contrato para ajustar textos, fechas o condiciones particulares antes de enviarlo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModalRevisionContrato(false);
                    navigate(`/solicitudes/${solicitud.id}/contrato`);
                  }}
                  className="px-4 py-2 rounded-xl bg-white border font-extrabold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 transition shrink-0 cursor-pointer"
                  style={{
                    borderColor: hexARgba(tema.principal, 0.45),
                    color: tema.principal
                  }}
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Abrir editor de contrato
                </button>
              </div>

              {/* Check de aprobación del evaluador */}
              <label
                className="flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition text-xs md:text-sm text-slate-700"
                style={{
                  backgroundColor: contratoRevisado ? hexARgba(tema.principal, 0.1) : '#f8fafc',
                  borderColor: contratoRevisado ? hexARgba(tema.principal, 0.45) : '#e2e8f0'
                }}
              >
                <input
                  type="checkbox"
                  checked={contratoRevisado}
                  onChange={(e) => marcarContratoRevisado(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded cursor-pointer shrink-0"
                  style={{ accentColor: tema.principal }}
                />
                <span>
                  Confirmo que revisé los datos y cláusulas del contrato y lo <strong>apruebo</strong> para ser enviado a{' '}
                  <strong>{solicitud.postulante?.nombre}</strong>.
                </span>
              </label>
            </div>

            {/* Pie del modal */}
            <div className="px-5 py-4 border-t border-slate-100 bg-slate-50 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModalRevisionContrato(false)}
                className="px-4 py-2.5 rounded-xl text-slate-600 bg-white border border-slate-200 font-bold text-xs md:text-sm hover:bg-slate-100 transition cursor-pointer"
              >
                Cerrar
              </button>

              <button
                type="button"
                disabled={!contratoRevisado || enviandoAccion || emitiendo}
                onClick={async () => {
                  setModalRevisionContrato(false);
                  await handleEmitirContrato();
                }}
                className="px-5 py-2.5 rounded-xl text-white font-extrabold text-xs md:text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-90 transition disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                style={{ backgroundColor: tema.principal }}
              >
                <FileCheck className="w-4 h-4" />
                {emitiendo ? 'Enviando...' : 'Enviar al adoptante'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CARRUSEL GLOBAL (Permite navegar las 5 fotos del hogar o ampliar documentos) */}
      {visorImagenes && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setVisorImagenes(null)}
        >
          <div className="relative max-w-4xl w-full flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
            {/* Cabecera del visor */}
            <div className="flex items-center justify-between text-white px-1">
              <div className="flex items-center gap-2.5">
                <span className="font-bold text-sm md:text-base">{visorImagenes.titulo}</span>
                {visorImagenes.imagenes.length > 1 && (
                  <span
                    className="text-xs font-extrabold px-2.5 py-0.5 rounded-full text-white"
                    style={{ backgroundColor: tema.principal }}
                  >
                    {visorImagenes.indice + 1} / {visorImagenes.imagenes.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setVisorImagenes(null)}
                className="text-white hover:text-slate-300 flex items-center gap-1 text-sm font-bold cursor-pointer"
              >
                <X className="w-5 h-5" /> Cerrar
              </button>
            </div>

            {/* Imagen principal + flechas */}
            <div className="relative flex items-center justify-center bg-black rounded-2xl overflow-hidden">
              {visorImagenes.imagenes.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setVisorImagenes((prev) => ({
                      ...prev,
                      indice: (prev.indice - 1 + prev.imagenes.length) % prev.imagenes.length
                    }))
                  }
                  className="absolute left-3 z-10 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition cursor-pointer"
                  title="Foto anterior"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}

              <img
                src={visorImagenes.imagenes[visorImagenes.indice]}
                alt={`${visorImagenes.titulo} ${visorImagenes.indice + 1}`}
                className="w-full max-h-[72vh] object-contain"
              />

              {visorImagenes.imagenes.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setVisorImagenes((prev) => ({
                      ...prev,
                      indice: (prev.indice + 1) % prev.imagenes.length
                    }))
                  }
                  className="absolute right-3 z-10 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition cursor-pointer"
                  title="Foto siguiente"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </div>

            {/* Tira de miniaturas si hay más de una foto */}
            {visorImagenes.imagenes.length > 1 && (
              <div className="flex items-center justify-center gap-2 overflow-x-auto py-1">
                {visorImagenes.imagenes.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setVisorImagenes((prev) => ({ ...prev, indice: idx }))}
                    className={`w-14 h-14 md:w-16 md:h-16 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                      idx === visorImagenes.indice
                        ? 'scale-105 opacity-100'
                        : 'border-transparent opacity-50 hover:opacity-80'
                    }`}
                    style={idx === visorImagenes.indice ? { borderColor: tema.principal } : undefined}
                  >
                    <img
                      src={url}
                      alt={`Miniatura ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Estilos para ocultar la barra de scroll en las pestañas móviles */}
      <style dangerouslySetInnerHTML={{__html: `
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </div>
  );
}