import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  CheckCircle, 
  Clock, 
  Video, 
  FileText, 
  Heart, 
  AlertCircle, 
  Calendar,
  Sparkles,
  PawPrint,
  Camera,
  Home,
  ShieldCheck,
  Upload,
  X,
  Loader2,
  Info,
  PenTool,
  KeyRound,
  RotateCcw,
  ExternalLink
} from 'lucide-react';

// Cláusulas base en caso de que el contrato no tenga cláusulas personalizadas
const CLAUSULAS_ESTANDAR = [
  'Brindar alimentación adecuada, agua fresca, refugio seguro, higiene y trato digno durante toda la vida del animal.',
  'Mantener sus controles veterinarios, vacunas, desparasitaciones y cumplir con la esterilización en caso de encontrarse pendiente.',
  'Registrar o actualizar la inscripción del animal en el Registro Nacional de Mascotas y no abandonarlo, cederlo ni regalarlo a terceros sin previa autorización de la fundación.',
  'Permitir el seguimiento post-adopción acordado con la fundación para velar por el bienestar de la mascota.',
  'Aceptar que la firma electrónica simple estampada en este acto junto con la verificación OTP constituye manifestación válida de voluntad conforme a la Ley N° 19.799.'
];

// Convierte un color hex (#F472B6 o #F47) a rgba con transparencia
const hexARgba = (hex, alpha = 1) => {
  if (!hex || typeof hex !== 'string') return `rgba(244, 114, 182, ${alpha})`;
  let limpio = hex.trim().replace('#', '');
  if (limpio.length === 3) {
    limpio = limpio.split('').map((c) => c + c).join('');
  }
  if (limpio.length !== 6) return `rgba(244, 114, 182, ${alpha})`;
  const r = parseInt(limpio.slice(0, 2), 16);
  const g = parseInt(limpio.slice(2, 4), 16);
  const b = parseInt(limpio.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// Helper seguro para leer fotos_hogar venga como array o string JSON desde la BD
const parsearFotosHogar = (valor) => {
  if (!valor) return [];
  if (Array.isArray(valor)) return valor;
  if (typeof valor === 'string') {
    try {
      const parsed = JSON.parse(valor);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [valor];
    }
  }
  return [];
};

const parsearClausulasContrato = (valor) => {
  if (!valor) return CLAUSULAS_ESTANDAR;
  if (Array.isArray(valor)) return valor.filter(Boolean);
  if (typeof valor === 'string') {
    try {
      const parsed = JSON.parse(valor);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed.filter(Boolean) : CLAUSULAS_ESTANDAR;
    } catch {
      const lineas = valor.split('\n').map((l) => l.trim()).filter(Boolean);
      return lineas.length > 0 ? lineas : CLAUSULAS_ESTANDAR;
    }
  }
  return CLAUSULAS_ESTANDAR;
};

export default function SeguimientoPostulacion() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [postulacion, setPostulacion] = useState(null);
  const [misPostulaciones, setMisPostulaciones] = useState([]);
  const [refugios, setRefugios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  // Estados para agendar entrevista con la fundación (Etapa 2)
  const [horariosFundacion, setHorariosFundacion] = useState([]);
  const [cargandoHorarios, setCargandoHorarios] = useState(false);
  const [mostrarSelectorCita, setMostrarSelectorCita] = useState(false);
  const [reservandoId, setReservandoId] = useState(null);
  const [mensajeCita, setMensajeCita] = useState(null);

  // Estados para subida de fotos del hogar (Etapa 2)
  const [archivosHogar, setArchivosHogar] = useState([]);
  const [previewsHogar, setPreviewsHogar] = useState([]);
  const [subiendoFotos, setSubiendoFotos] = useState(false);
  const [mensajeFotos, setMensajeFotos] = useState(null);

  // Estados para subida de documentos KYC (Etapa 3)
  const [archivosDoc, setArchivosDoc] = useState({
    carnet: null,
    sueldo: null,
    domicilio: [],
  });
  const [subiendoDocs, setSubiendoDocs] = useState(false);
  const [mensajeDocs, setMensajeDocs] = useState(null);
  const [aceptaConsentimientoDocs, setAceptaConsentimientoDocs] = useState(false);
  const [modalPrivacidadAbierto, setModalPrivacidadAbierto] = useState(false);
  const [mostrarReemplazoDocs, setMostrarReemplazoDocs] = useState(false);

  // Estados para Contrato y Firma Digital con OTP (Etapa 4)
  const [contratoDigital, setContratoDigital] = useState(null);
  const [modalContratoAbierto, setModalContratoAbierto] = useState(false);
  const [codigoOtp, setCodigoOtp] = useState('');
  const [aceptaContrato, setAceptaContrato] = useState(false);
  const [firmandoContrato, setFirmandoContrato] = useState(false);
  const [mensajeContrato, setMensajeContrato] = useState(null);
  const [tieneTrazoFirma, setTieneTrazoFirma] = useState(false);

  // Referencias para el lienzo (canvas) de firma digital
  const canvasFirmaRef = useRef(null);
  const dibujandoRef = useRef(false);

  const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

  // Busca los colores reales de la fundación por ID o por nombre
  const obtenerColoresRefugio = useCallback((refugioId, nombreRefugio, colorDirecto = null) => {
    const encontrado = refugios.find((r) => {
      const coincideId = refugioId && String(r.id || r._id) === String(refugioId);
      const coincideNombre =
        nombreRefugio &&
        r.nombre_organizacion?.trim().toLowerCase() === nombreRefugio.trim().toLowerCase();
      return coincideId || coincideNombre;
    });

    const principal =
      colorDirecto ||
      encontrado?.color_principal ||
      '#F472B6';

    const secundario =
      encontrado?.color_secundario ||
      hexARgba(principal, 0.82);

    return { principal, secundario };
  }, [refugios]);

  // Colores reales de la fundación de la postulación activa
  const coloresActuales = obtenerColoresRefugio(
    postulacion?.refugio_id || postulacion?.fundacion?.id,
    postulacion?.fundacion?.nombre,
    postulacion?.fundacion?.color_principal
  );
  const colorBase = coloresActuales.principal;
  const colorSecundario = coloresActuales.secundario;

  const estaEnCierre = postulacion?.estado_general === 'Cierre y Contrato';

  // Mapeo de 5 etapas para el Stepper visual (Contrato como paso independiente después de Documentos)
  const etapas = [
    { id: 1, titulo: 'Formulario', descripcion: 'Solicitud enviada', emoji: '📝' },
    { id: 2, titulo: 'Evaluación', descripcion: 'Entrevistas y visitas', emoji: '💬' },
    {
      id: 3,
      titulo: estaEnCierre ? 'En Cierre' : 'Documentos',
      descripcion: estaEnCierre ? 'Revisión final' : 'Verificación y respaldo',
      emoji: estaEnCierre ? '⏳' : '📜',
    },
    { id: 4, titulo: 'Contrato', descripcion: 'Firma digital y OTP', emoji: '✍️' },
    { id: 5, titulo: '¡Adopción!', descripcion: 'Bienvenida a casa', emoji: '🏡' },
  ];

  // Función auxiliar para determinar la etapa numérica basada en el texto del backend
  const obtenerEtapaNumerica = (estadoBackend) => {
    switch (estadoBackend) {
      case 'En Revisión':
        return 1;
      case 'En Evaluación':
        return 2;
      case 'Revisión de Documentos':
      case 'Cierre y Contrato':
        return 3;
      case 'Contrato Enviado':
        return 4;
      case 'Aprobada':
        return 5;
      case 'Rechazada':
        return 1;
      default:
        return 1;
    }
  };

  // Estilos para los badges de estado
  const obtenerEstiloEstado = (estado) => {
    switch (estado) {
      case 'Rechazada':
        return 'bg-rose-100 text-rose-600 border-rose-200';
      case 'En Evaluación':
        return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'Revisión de Documentos':
      case 'Cierre y Contrato':
        return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'Contrato Enviado':
        return 'bg-indigo-100 text-indigo-700 border-indigo-200';
      default:
        return 'bg-sky-100 text-sky-700 border-sky-200';
    }
  };

  // Helper para armar la URL de la foto
  const formatearFoto = useCallback((foto) => {
    if (!foto) return null;
    if (foto.startsWith('http')) return foto;

    const limpia = foto.replace(/\\/g, '/').replace(/^\/+/, '');

    return limpia.startsWith('uploads/')
      ? `${apiBase}/${limpia}`
      : `${apiBase}/uploads/${limpia}`;
  }, [apiBase]);

  // 1️⃣ Cargar TODAS las postulaciones del adoptante y el catálogo de refugios con sus colores reales
  useEffect(() => {
    const cargarInicial = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = token ? { Authorization: `Bearer ${token}` } : {};

        const [resPostulaciones, resRefugios] = await Promise.all([
          fetch(`${apiBase}/postulaciones`, { headers }),
          fetch(`${apiBase}/refugios`, { headers })
        ]);

        if (resPostulaciones.ok) {
          const json = await resPostulaciones.json();
          const lista = Array.isArray(json) ? json : (json.datos || json.postulaciones || []);
          setMisPostulaciones(lista);
        }

        if (resRefugios.ok) {
          const jsonRef = await resRefugios.json();
          const listaRef = Array.isArray(jsonRef)
            ? jsonRef
            : (jsonRef.datos || jsonRef.refugios || jsonRef.data || []);
          setRefugios(listaRef);
        }
      } catch (err) {
        console.error('No se pudo cargar la lista de postulaciones o refugios:', err);
      }
    };

    cargarInicial();
  }, [apiBase]);

  const idInvalido = !id || isNaN(Number(id));

  // 2️⃣ Cargar el detalle de la postulación seleccionada y su contrato si existe
  useEffect(() => {
    if (idInvalido) return;
    let cancelado = false;

    const cargarPostulacionYContrato = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { 'Authorization': `Bearer ${token}` };

        const [respuesta, resContrato] = await Promise.all([
          fetch(`${apiBase}/postulaciones/${id}`, { headers }),
          fetch(`${apiBase}/contratos/postulacion/${id}`, { headers }).catch(() => ({ ok: false }))
        ]);

        if (cancelado) return;

        if (respuesta.ok) {
          const json = await respuesta.json();
          if (cancelado) return;
          const dataBD = json.datos;

          let objContrato = null;
          if (resContrato && resContrato.ok) {
            const dataContrato = await resContrato.json();
            if (dataContrato?.datos?.id) {
              setContratoDigital(dataContrato.datos);
            }
            const candidato = dataContrato.datos || dataContrato.contrato || dataContrato;
            if (candidato && (candidato.id || candidato.estado_firma)) {
              objContrato = candidato;
            }
          }

          const refugioId = dataBD.refugio_id || dataBD.fundacion_id || null;
          const estadoPost = dataBD.estado_postulacion;

          const datosFormateados = {
            id: dataBD.id,
            refugio_id: refugioId,
            fecha_postulacion: dataBD.fecha_postulacion,
            etapa_actual: obtenerEtapaNumerica(estadoPost),
            estado_general: estadoPost,
            entrevista_realizada: Boolean(dataBD.entrevista_realizada),
            visita_realizada: Boolean(dataBD.visita_realizada),
            aprobacion_comite: Boolean(dataBD.aprobacion_comite),
            fotos_hogar: parsearFotosHogar(dataBD.foto_domicilio_url),
            documentos: {
              carnet: dataBD.foto_cedula_url || null,
              sueldo: dataBD.comprobante_ingresos_url || null,
              domicilio: parsearFotosHogar(dataBD.foto_domicilio_url),
            },
            mascota: {
              nombre: dataBD.nombre_animal || 'Mascota',
              especie: dataBD.especie_animal || 'Mascota',
              foto: formatearFoto(dataBD.foto_animal),
            },
            fundacion: {
              id: refugioId,
              nombre: dataBD.nombre_refugio || 'Fundación',
              telefono: dataBD.telefono_refugio || null,
              color_principal: dataBD.color_principal || dataBD.color_refugio || null
            }
          };

          setPostulacion(datosFormateados);
          setContratoDigital(objContrato);
          setError(null);
          setHorariosFundacion([]);
          setMostrarSelectorCita(false);
          setMensajeCita(null);
          setArchivosHogar([]);
          setPreviewsHogar([]);
          setMensajeFotos(null);
          setArchivosDoc({ carnet: null, sueldo: null, domicilio: [] });
          setMensajeDocs(null);
          setMostrarReemplazoDocs(false);
          setCodigoOtp('');
          setAceptaContrato(false);
          setMensajeContrato(null);
          setTieneTrazoFirma(false);
        } else {
          const errData = await respuesta.json().catch(() => ({}));
          if (!cancelado) {
            setError(errData.error || 'No se pudo cargar la postulación');
          }
        }
      } catch (err) {
        console.error('Error de red:', err);
        if (!cancelado) {
          setError('Error de conexión al servidor');
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    };

    cargarPostulacionYContrato();

    return () => {
      cancelado = true;
    };
  }, [id, apiBase, idInvalido, formatearFoto]);

  // 3️⃣ Cargar horarios disponibles de la fundación + cita agendada del adoptante
  const postulacionId = postulacion?.id;
  const refugioId = postulacion?.refugio_id || postulacion?.fundacion?.id;
  const etapaActual = postulacion?.etapa_actual;

  const cargarHorariosFundacion = useCallback(async () => {
    if (!refugioId || !postulacionId) return;

    setCargandoHorarios(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `${apiBase}/horarios/fundacion/${refugioId}?postulacionId=${postulacionId}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (res.ok) {
        const data = await res.json();
        setHorariosFundacion(Array.isArray(data.datos) ? data.datos : []);
      }
    } catch (err) {
      console.error('Error al cargar horarios de la fundación:', err);
    } finally {
      setCargandoHorarios(false);
    }
  }, [apiBase, refugioId, postulacionId]);

  useEffect(() => {
    if (etapaActual !== 2 || !refugioId || !postulacionId) return;
    let cancelado = false;

    const cargarHorariosIniciales = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(
          `${apiBase}/horarios/fundacion/${refugioId}?postulacionId=${postulacionId}`,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        if (!cancelado && res.ok) {
          const data = await res.json();
          setHorariosFundacion(Array.isArray(data.datos) ? data.datos : []);
        }
      } catch (err) {
        console.error('Error al cargar horarios de la fundación:', err);
      }
    };

    cargarHorariosIniciales();

    return () => {
      cancelado = true;
    };
  }, [etapaActual, refugioId, postulacionId, apiBase]);

  // Preparar el lienzo de firma cuando entra en Etapa 4
  useEffect(() => {
    if (etapaActual !== 4) return;
    const canvas = canvasFirmaRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#1e293b';
  }, [etapaActual, contratoDigital]);

  const obtenerCoordsCanvas = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const iniciarTrazoFirma = (e) => {
    const canvas = canvasFirmaRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { x, y } = obtenerCoordsCanvas(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
    dibujandoRef.current = true;
    setTieneTrazoFirma(true);
  };

  const dibujarTrazoFirma = (e) => {
    if (!dibujandoRef.current) return;
    const canvas = canvasFirmaRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { x, y } = obtenerCoordsCanvas(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const terminarTrazoFirma = () => {
    dibujandoRef.current = false;
  };

  const limpiarFirmaCanvas = () => {
    const canvas = canvasFirmaRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setTieneTrazoFirma(false);
  };

  // Enviar firma digital + código OTP al backend
  const handleFirmarContrato = async (e) => {
    e.preventDefault();
    if (!postulacion) return;

    const otpLimpio = codigoOtp.trim();
    if (!tieneTrazoFirma) {
      setMensajeContrato({ tipo: 'error', texto: 'Por favor dibuja tu firma en el recuadro antes de confirmar.' });
      return;
    }
    if (otpLimpio.length < 4) {
      setMensajeContrato({ tipo: 'error', texto: 'Ingresa el código OTP de 6 dígitos enviado a tu correo.' });
      return;
    }
    if (!aceptaContrato) {
      setMensajeContrato({ tipo: 'error', texto: 'Debes aceptar las cláusulas del contrato para firmar.' });
      return;
    }

    setFirmandoContrato(true);
    setMensajeContrato(null);

    try {
      const firmaDataUrl = canvasFirmaRef.current?.toDataURL('image/png') || '';
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
      }

      let contratoId = contratoDigital?.id;

      // Si aún no tenemos el ID del contrato, lo buscamos primero por postulacion_id
      if (!contratoId) {
        const resBuscar = await fetch(`${apiBase}/contratos/postulacion/${postulacion.id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const dataBuscar = await resBuscar.json().catch(() => ({}));
        if (!resBuscar.ok) {
          throw new Error(dataBuscar.error || 'No se encontró un contrato enviado para esta postulación.');
        }
        const encontrado = dataBuscar.datos || dataBuscar;
        contratoId = encontrado?.id;
      }

      if (!contratoId) {
        throw new Error('La fundación aún no ha enviado el contrato para firma.');
      }

      const payload = JSON.stringify({
        codigo_otp: otpLimpio,
        firma_base64: firmaDataUrl
      });

      const respuesta = await fetch(`${apiBase}/contratos/${contratoId}/firmar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: payload
      });

      const data = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        throw new Error(data.error || data.mensaje || 'El código OTP es incorrecto o expiró. Revisa tu correo e intenta nuevamente.');
      }

      const actualizado = data.datos || data.contrato || data;
      setContratoDigital((prev) => ({
        ...(prev || {}),
        ...(actualizado || {}),
        estado_firma: 'firmado',
        fecha_firma: actualizado?.fecha_firma || new Date().toISOString()
      }));

      setMensajeContrato({
        tipo: 'ok',
        texto: '¡Contrato firmado y validado con éxito! La fundación recibió tu firma con respaldo legal.'
      });
    } catch (err) {
      setMensajeContrato({
        tipo: 'error',
        texto: err.message || 'No se pudo validar la firma del contrato.'
      });
    } finally {
      setFirmandoContrato(false);
    }
  };

  const handleReservarHorario = async (horarioId) => {
    if (!postulacion?.id) return;
    setReservandoId(horarioId);
    setMensajeCita(null);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${apiBase}/horarios/reservar/${horarioId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ postulacion_id: postulacion.id })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMensajeCita({ tipo: 'error', texto: data.error || 'No se pudo agendar ese horario.' });
        await cargarHorariosFundacion();
        return;
      }

      setMensajeCita({ tipo: 'ok', texto: '¡Entrevista agendada! La fundación ya puede ver tu reserva.' });
      setMostrarSelectorCita(false);
      await cargarHorariosFundacion();
    } catch {
      setMensajeCita({ tipo: 'error', texto: 'Error de conexión al agendar la entrevista.' });
    } finally {
      setReservandoId(null);
    }
  };

  const handleCambiarPostulacion = (nuevoId) => {
    if (Number(nuevoId) === Number(id)) return;
    setHorariosFundacion([]);
    setMostrarSelectorCita(false);
    setMensajeCita(null);
    setArchivosHogar([]);
    setPreviewsHogar([]);
    setMensajeFotos(null);
    setArchivosDoc({ carnet: null, sueldo: null, domicilio: [] });
    setMensajeDocs(null);
    setMostrarReemplazoDocs(false);
    setContratoDigital(null);
    setCodigoOtp('');
    setAceptaContrato(false);
    setMensajeContrato(null);
    setTieneTrazoFirma(false);
    setError(null);
    setCargando(true);
    navigate(`../${nuevoId}`, { relative: 'path', replace: true });
  };

  const handleAgendar = () => {
    const raw = postulacion?.fundacion?.telefono;
    if (!raw) {
      alert('La fundación aún no ha configurado su número de contacto. Por favor revisa tu correo.');
      return;
    }

    let numero = String(raw).replace(/\D/g, '');
    if (numero.length === 9 && numero.startsWith('9')) {
      numero = `56${numero}`;
    }

    const mensaje = `Hola, mi postulación por ${postulacion.mascota.nombre} está en evaluación y me gustaría coordinar la entrevista.`;
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`, '_blank');
  };

  // Handlers para subir fotos del hogar en Etapa 2
  const handleSeleccionarFotosHogar = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const combinados = [...archivosHogar, ...files].slice(0, 5);
    setArchivosHogar(combinados);
    setPreviewsHogar(combinados.map((file) => URL.createObjectURL(file)));
    setMensajeFotos(null);
    e.target.value = '';
  };

  const handleQuitarPreview = (index) => {
    const nuevosArchivos = archivosHogar.filter((_, i) => i !== index);
    const nuevasPreviews = previewsHogar.filter((_, i) => i !== index);
    setArchivosHogar(nuevosArchivos);
    setPreviewsHogar(nuevasPreviews);
  };

  const handleSubirFotosHogar = async () => {
    if (archivosHogar.length === 0 || !postulacion) return;

    try {
      setSubiendoFotos(true);
      setMensajeFotos(null);

      const formData = new FormData();
      archivosHogar.forEach((archivo) => {
        formData.append('fotos_hogar', archivo);
      });

      const token = localStorage.getItem('token');
      const respuesta = await fetch(`${apiBase}/postulaciones/${postulacion.id}/fotos-hogar`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!respuesta.ok) {
        const errData = await respuesta.json().catch(() => ({}));
        throw new Error(errData.error || 'No se pudieron subir las fotos');
      }

      const json = await respuesta.json();
      const nuevasFotos = parsearFotosHogar(json.fotos_hogar || json.datos?.foto_domicilio_url);

      setPostulacion((prev) => {
        const listaFinal = nuevasFotos.length > 0 ? nuevasFotos : prev.fotos_hogar;
        return {
          ...prev,
          fotos_hogar: listaFinal,
          documentos: {
            ...prev.documentos,
            domicilio: listaFinal,
          },
        };
      });

      setArchivosHogar([]);
      setPreviewsHogar([]);
      setMensajeFotos({
        tipo: 'ok',
        texto: '¡Fotos enviadas! La fundación ya puede revisarlas en tu solicitud.'
      });
    } catch (err) {
      console.error('Error subiendo fotos del hogar:', err);
      setMensajeFotos({
        tipo: 'error',
        texto: err.message || 'Hubo un problema al subir las fotos. Intenta nuevamente.'
      });
    } finally {
      setSubiendoFotos(false);
    }
  };

  // Handler para subir documentos KYC en Etapa 3
  const handleSubirDocumentosKYC = async (e) => {
    e.preventDefault();
    if (!postulacion) return;
    if (!archivosDoc.carnet && !archivosDoc.sueldo && archivosDoc.domicilio.length === 0) {
      setMensajeDocs({ tipo: 'error', texto: 'Selecciona al menos un documento (carnet, sueldo o domicilio).' });
      return;
    }

    try {
      setSubiendoDocs(true);
      setMensajeDocs(null);

      const formData = new FormData();
      if (archivosDoc.carnet) formData.append('carnet', archivosDoc.carnet);
      if (archivosDoc.sueldo) formData.append('sueldo', archivosDoc.sueldo);
      archivosDoc.domicilio.forEach((file) => formData.append('domicilio', file));

      const token = localStorage.getItem('token');
      const respuesta = await fetch(`${apiBase}/postulaciones/${postulacion.id}/documentos`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });

      if (!respuesta.ok) {
        const errData = await respuesta.json().catch(() => ({}));
        throw new Error(errData.error || 'No se pudieron subir los documentos');
      }

      const json = await respuesta.json();
      const actualizado = json.datos || {};
      const domicilioActualizado = parsearFotosHogar(actualizado.foto_domicilio_url);

      setPostulacion((prev) => ({
        ...prev,
        estado_general: actualizado.estado_postulacion || prev.estado_general,
        etapa_actual: obtenerEtapaNumerica(actualizado.estado_postulacion || prev.estado_general),
        fotos_hogar: domicilioActualizado.length > 0 ? domicilioActualizado : prev.fotos_hogar,
        documentos: {
          carnet: actualizado.foto_cedula_url || prev.documentos?.carnet || null,
          sueldo: actualizado.comprobante_ingresos_url || prev.documentos?.sueldo || null,
          domicilio: domicilioActualizado.length > 0 ? domicilioActualizado : (prev.documentos?.domicilio || []),
        },
      }));

      setArchivosDoc({ carnet: null, sueldo: null, domicilio: [] });
      setMensajeDocs({ tipo: 'ok', texto: '¡Documentos guardados! Ya puedes revisarlos aquí abajo.' });
    } catch (err) {
      setMensajeDocs({ tipo: 'error', texto: err.message || 'Error al subir documentos.' });
    } finally {
      setSubiendoDocs(false);
    }
  };

  if (cargando) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 via-sky-50 to-purple-50 flex flex-col items-center justify-center gap-3">
        <div className="w-16 h-16 bg-white rounded-3xl shadow-md border-2 border-pink-100 flex items-center justify-center text-3xl animate-bounce">
          🐾
        </div>
        <p className="text-sm font-bold text-pink-500">Cargando seguimiento...</p>
      </div>
    );
  }

  if (error || !postulacion) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-pink-50 via-sky-50 to-purple-50 p-4">
        <div className="bg-white/90 backdrop-blur-md p-8 rounded-3xl border-2 border-pink-100 shadow-lg text-center max-w-md w-full">
          <div className="text-4xl mb-3">😿</div>
          <p className="text-rose-500 font-extrabold mb-4">{error || 'Postulación no encontrada'}</p>
          <button 
            onClick={() => navigate(-1)} 
            className="px-6 py-2.5 bg-pink-500 hover:bg-pink-600 text-white rounded-2xl font-bold text-sm transition shadow-md shadow-pink-200"
          >
            Volver a mis postulaciones
          </button>
        </div>
      </div>
    );
  }

  const contratoYaFirmado = String(contratoDigital?.estado_firma || '').toLowerCase() === 'firmado';
  const clausulasContrato = parsearClausulasContrato(contratoDigital?.clausulas_personalizadas);

  return (
    <div
      className="min-h-screen font-sans text-slate-700 p-4 sm:p-6 lg:p-8 relative overflow-x-hidden transition-colors duration-500 flex flex-col"
      style={{
        background: `linear-gradient(135deg, ${hexARgba(colorBase, 0.12)}, #f8fafc 50%, ${hexARgba(colorBase, 0.16)})`
      }}
    >
      {/* Decoración de fondo suave con el color de la fundación */}
      <div
        className="fixed top-10 left-10 w-64 h-64 rounded-full blur-3xl pointer-events-none -z-10 transition-colors duration-500"
        style={{ backgroundColor: hexARgba(colorBase, 0.22) }}
      ></div>
      <div
        className="fixed bottom-10 right-10 w-72 h-72 rounded-full blur-3xl pointer-events-none -z-10 transition-colors duration-500"
        style={{ backgroundColor: hexARgba(colorBase, 0.18) }}
      ></div>

      <div className="w-full max-w-7xl mx-auto space-y-6 flex-1 flex flex-col">
        
        {/* BOTÓN VOLVER */}
        <div className="flex items-center justify-between">
          <button 
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white/90 hover:bg-white text-slate-700 font-bold text-sm border shadow-sm transition-all cursor-pointer"
            style={{ borderColor: hexARgba(colorBase, 0.35) }}
          >
            <ArrowLeft className="w-4 h-4" style={{ color: colorBase }} /> Volver
          </button>

          <span
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold border"
            style={{
              backgroundColor: hexARgba(colorBase, 0.14),
              color: colorBase,
              borderColor: hexARgba(colorBase, 0.35)
            }}
          >
            <Sparkles className="w-4 h-4" /> Seguimiento en vivo
          </span>
        </div>

        {/* SELECTOR DE TODAS MIS POSTULACIONES */}
        {misPostulaciones.length > 0 && (
          <div
            className="bg-white/85 backdrop-blur-md rounded-3xl p-5 sm:p-6 border-2 shadow-sm"
            style={{ borderColor: hexARgba(colorBase, 0.28) }}
          >
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-700 flex items-center gap-2">
                <PawPrint className="w-4 h-4" style={{ color: colorBase }} />
                Tus Postulaciones ({misPostulaciones.length})
              </h2>
              <span className="text-[11px] font-semibold text-slate-400">
                Toca una para ver su estado
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {misPostulaciones.map((item) => {
                const esActual = Number(item.id) === Number(id);
                const fotoItem = formatearFoto(item.foto_animal);
                const { principal: colorTarjeta } = obtenerColoresRefugio(
                  item.refugio_id || item.fundacion_id,
                  item.nombre_refugio,
                  item.color_principal || item.color_refugio
                );
                const esAprobada = item.estado_postulacion === 'Aprobada';

                return (
                  <button
                    key={item.id}
                    onClick={() => handleCambiarPostulacion(item.id)}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      esActual ? 'shadow-md scale-[1.01]' : 'hover:shadow-sm'
                    }`}
                    style={{
                      backgroundColor: esActual ? hexARgba(colorTarjeta, 0.14) : '#ffffff',
                      borderColor: esActual ? colorTarjeta : hexARgba(colorTarjeta, 0.32)
                    }}
                  >
                    <div
                      className="w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center text-xl shrink-0 border-2"
                      style={{
                        borderColor: colorTarjeta,
                        backgroundColor: hexARgba(colorTarjeta, 0.14)
                      }}
                    >
                      {fotoItem ? (
                        <img src={fotoItem} alt={item.nombre_animal} className="w-full h-full object-cover" />
                      ) : (
                        '🐶'
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-sm text-slate-800 truncate">
                        {item.nombre_animal || 'Mascota'}
                      </p>
                      <p
                        className="text-[11px] font-bold truncate mb-1"
                        style={{ color: colorTarjeta }}
                      >
                        {item.nombre_refugio || 'Fundación'}
                      </p>
                      <span
                        className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                          esAprobada ? '' : obtenerEstiloEstado(item.estado_postulacion)
                        }`}
                        style={
                          esAprobada
                            ? {
                                backgroundColor: hexARgba(colorTarjeta, 0.15),
                                color: colorTarjeta,
                                borderColor: hexARgba(colorTarjeta, 0.35)
                              }
                            : undefined
                        }
                      >
                        {item.estado_postulacion}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TARJETA PRINCIPAL DE SEGUIMIENTO */}
        <div
          className="bg-white/95 backdrop-blur-md rounded-[2rem] sm:rounded-[2.5rem] border-2 shadow-xl overflow-hidden flex-1 flex flex-col min-h-[72vh]"
          style={{
            borderColor: hexARgba(colorBase, 0.35),
            boxShadow: `0 20px 25px -5px ${hexARgba(colorBase, 0.15)}`
          }}
        >
          {/* HEADER DE LA POSTULACIÓN */}
          <div
            className="p-6 sm:p-8 lg:px-12 lg:py-9 text-white flex flex-col md:flex-row items-center gap-5 sm:gap-6 relative transition-all duration-500"
            style={{
              background: `linear-gradient(135deg, ${colorBase}, ${colorSecundario})`
            }}
          >
            <div className="w-24 h-24 sm:w-28 sm:h-28 bg-white/30 rounded-3xl border-4 border-white/70 flex items-center justify-center text-4xl shadow-lg shrink-0 overflow-hidden">
              {postulacion.mascota.foto ? (
                <img src={postulacion.mascota.foto} alt="Mascota" className="w-full h-full object-cover" />
              ) : (
                '🐶'
              )}
            </div>

            <div className="text-center md:text-left">
              <span className="inline-block px-3 py-1 rounded-full bg-white/25 text-[11px] font-bold tracking-wide uppercase mb-2 backdrop-blur-sm">
                Postulación #{postulacion.id}
              </span>
              <h1 className="text-2xl sm:text-4xl font-black mb-1 drop-shadow-sm">
                {postulacion.mascota.nombre}
              </h1>
              <p className="text-white/95 font-semibold text-sm sm:text-base flex items-center gap-1.5 justify-center md:justify-start">
                <Heart className="w-4 h-4 fill-white/40" /> {postulacion.fundacion.nombre}
              </p>
            </div>

            <div className="md:ml-auto mt-2 md:mt-0 text-center md:text-right">
              <div className="inline-block px-6 py-3 bg-white/25 rounded-2xl backdrop-blur-md border border-white/40 shadow-sm">
                <p className="text-[11px] text-white/90 font-bold uppercase tracking-wider">Estado Actual</p>
                <p className="text-base sm:text-xl font-black text-white">{postulacion.estado_general}</p>
              </div>
            </div>
          </div>

          {/* STEPPER VISUAL DE 5 ETAPAS */}
          <div
            className="p-6 sm:p-8 lg:px-12 border-b bg-white"
            style={{ borderColor: hexARgba(colorBase, 0.22) }}
          >
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 relative">
              {/* Línea conectora de fondo (solo visible en desktop) */}
              <div
                className="hidden sm:block absolute top-6 left-12 right-12 h-1.5 rounded-full -z-0"
                style={{ backgroundColor: hexARgba(colorBase, 0.16) }}
              >
                <div 
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${((postulacion.etapa_actual - 1) / (etapas.length - 1)) * 100}%`,
                    backgroundColor: colorBase
                  }}
                ></div>
              </div>
              
              {etapas.map((etapa) => {
                const activo = postulacion.etapa_actual === etapa.id;
                const completado = postulacion.etapa_actual > etapa.id;

                return (
                  <div key={etapa.id} className="flex flex-col items-center text-center relative z-10">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-lg mb-2.5 shadow-sm transition-all duration-300 ${
                        completado
                          ? 'text-white'
                          : activo
                            ? 'text-white scale-110'
                            : 'bg-slate-100 text-slate-400'
                      }`}
                      style={
                        completado
                          ? { backgroundColor: colorBase }
                          : activo
                            ? {
                                backgroundColor: colorBase,
                                boxShadow: `0 0 0 4px ${hexARgba(colorBase, 0.22)}`
                              }
                            : undefined
                      }
                    >
                      {completado ? <CheckCircle className="w-6 h-6" /> : <span>{etapa.emoji}</span>}
                    </div>
                    <h3
                      className={`font-extrabold text-xs sm:text-sm ${
                        completado ? 'text-slate-700' : !activo ? 'text-slate-400' : ''
                      }`}
                      style={activo ? { color: colorBase } : undefined}
                    >
                      {etapa.titulo}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-tight">
                      {etapa.descripcion}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* CONTENIDO DINÁMICO SEGÚN LA ETAPA */}
          <div
            className="flex-1 p-6 sm:p-8 lg:p-12 flex flex-col"
            style={{
              background: `linear-gradient(to bottom, ${hexARgba(colorBase, 0.06)}, rgba(255,255,255,0.4))`
            }}
          >
            {/* VISTA ETAPA 1: Formulario */}
            {postulacion.etapa_actual === 1 && (
              <div className="text-center my-auto py-8">
                {postulacion.estado_general === 'Rechazada' ? (
                  <div className="bg-white p-8 sm:p-10 rounded-3xl border border-rose-100 shadow-sm max-w-2xl mx-auto">
                    <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <AlertCircle className="w-9 h-9" />
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-2">Postulación Rechazada</h3>
                    <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
                      Lamentablemente, la fundación ha decidido no avanzar con tu solicitud en esta ocasión. Revisa tu correo electrónico, donde te enviaron el motivo de la decisión.
                    </p>
                  </div>
                ) : (
                  <div
                    className="bg-white p-8 sm:p-10 rounded-3xl border shadow-sm max-w-2xl mx-auto"
                    style={{ borderColor: hexARgba(colorBase, 0.25) }}
                  >
                    <div
                      className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                      style={{
                        backgroundColor: hexARgba(colorBase, 0.14),
                        color: colorBase
                      }}
                    >
                      <Clock className="w-9 h-9" />
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-2">Formulario en Revisión 💌</h3>
                    <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
                      La fundación está leyendo tus respuestas con mucho cariño. Si cumples con el perfil inicial, avanzaremos a la etapa de evaluación. ¡Atento a tu correo!
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* VISTA ETAPA 2: Evaluación */}
            {postulacion.etapa_actual === 2 && (() => {
              const entrevistaOk = Boolean(postulacion.entrevista_realizada);
              const visitaOk = Boolean(postulacion.visita_realizada);
              const comiteOk = Boolean(postulacion.aprobacion_comite);
              const fotosGuardadas = Array.isArray(postulacion.fotos_hogar) ? postulacion.fotos_hogar : [];

              const citaAgendada = horariosFundacion.find(
                (h) => String(h.postulacion_id) === String(postulacion.id)
              );
              const horariosLibres = horariosFundacion.filter((h) => h.disponible);

              const formatearBloqueCita = (h) => {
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
                return { fechaTexto, horaTexto };
              };

              return (
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <div
                      className="p-3.5 rounded-2xl"
                      style={{
                        backgroundColor: hexARgba(colorBase, 0.15),
                        color: colorBase
                      }}
                    >
                      <Video className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-2xl font-black text-slate-800">Evaluación y Entrevistas</h3>
                      <p className="text-xs sm:text-sm text-slate-500 font-medium">Etapa 2: Conociéndonos mejor</p>
                    </div>
                  </div>

                  {/* Checklist en vivo */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div
                      className="p-5 rounded-2xl border bg-white flex items-center gap-3.5"
                      style={
                        entrevistaOk
                          ? { borderColor: hexARgba(colorBase, 0.45), backgroundColor: hexARgba(colorBase, 0.08) }
                          : { borderColor: hexARgba(colorBase, 0.25) }
                      }
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          !entrevistaOk ? 'bg-slate-100 text-slate-400' : ''
                        }`}
                        style={
                          entrevistaOk
                            ? { backgroundColor: hexARgba(colorBase, 0.16), color: colorBase }
                            : undefined
                        }
                      >
                        {entrevistaOk ? <CheckCircle className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-800">1. Entrevista</p>
                        <p
                          className={`text-xs font-bold ${
                            !entrevistaOk ? (citaAgendada ? 'text-sky-600' : 'text-amber-600') : ''
                          }`}
                          style={entrevistaOk ? { color: colorBase } : undefined}
                        >
                          {entrevistaOk ? 'Completada' : citaAgendada ? 'Agendada' : 'Por coordinar'}
                        </p>
                      </div>
                    </div>

                    <div
                      className="p-5 rounded-2xl border bg-white flex items-center gap-3.5"
                      style={
                        visitaOk
                          ? { borderColor: hexARgba(colorBase, 0.45), backgroundColor: hexARgba(colorBase, 0.08) }
                          : { borderColor: hexARgba(colorBase, 0.25) }
                      }
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          !visitaOk ? 'bg-slate-100 text-slate-400' : ''
                        }`}
                        style={
                          visitaOk
                            ? { backgroundColor: hexARgba(colorBase, 0.16), color: colorBase }
                            : undefined
                        }
                      >
                        {visitaOk ? <CheckCircle className="w-5 h-5" /> : <Home className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-800">2. Hogar / Fotos</p>
                        <p
                          className={`text-xs font-bold ${
                            !visitaOk ? (fotosGuardadas.length > 0 ? 'text-sky-600' : 'text-amber-600') : ''
                          }`}
                          style={visitaOk ? { color: colorBase } : undefined}
                        >
                          {visitaOk ? 'Verificado' : fotosGuardadas.length > 0 ? 'En revisión' : 'Pendiente'}
                        </p>
                      </div>
                    </div>

                    <div
                      className="p-5 rounded-2xl border bg-white flex items-center gap-3.5"
                      style={
                        comiteOk
                          ? { borderColor: hexARgba(colorBase, 0.45), backgroundColor: hexARgba(colorBase, 0.08) }
                          : { borderColor: hexARgba(colorBase, 0.25) }
                      }
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          !comiteOk ? 'bg-slate-100 text-slate-400' : ''
                        }`}
                        style={
                          comiteOk
                            ? { backgroundColor: hexARgba(colorBase, 0.16), color: colorBase }
                            : undefined
                        }
                      >
                        {comiteOk ? <CheckCircle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-800">3. Comité</p>
                        <p
                          className={`text-xs font-bold ${!comiteOk ? 'text-slate-400' : ''}`}
                          style={comiteOk ? { color: colorBase } : undefined}
                        >
                          {comiteOk ? 'Aprobado' : 'En espera'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Paso 1: Entrevista y disponibilidad compartida */}
                  <div
                    className="bg-white p-6 sm:p-7 rounded-3xl border shadow-sm space-y-4"
                    style={{ borderColor: hexARgba(colorBase, 0.25) }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-extrabold text-base sm:text-lg text-slate-800 flex items-center gap-2">
                        <Calendar className="w-5 h-5" style={{ color: colorBase }} />
                        Paso 1: Coordinar entrevista
                      </h4>
                      {entrevistaOk ? (
                        <span
                          className="text-xs font-extrabold px-3 py-1 rounded-full"
                          style={{ backgroundColor: hexARgba(colorBase, 0.16), color: colorBase }}
                        >
                          Listo ✓
                        </span>
                      ) : citaAgendada ? (
                        <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-sky-100 text-sky-700">
                          Hora reservada
                        </span>
                      ) : null}
                    </div>

                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      ¡Felicidades! Tu formulario inicial fue aprobado. Revisa los horarios disponibles publicados por la fundación y elige el que mejor se adapte a tu agenda para conversar sobre los cuidados de{' '}
                      <strong style={{ color: colorBase }}>{postulacion.mascota.nombre}</strong>.
                    </p>

                    {citaAgendada && (() => {
                      const { fechaTexto, horaTexto } = formatearBloqueCita(citaAgendada);
                      return (
                        <div
                          className="p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          style={{
                            backgroundColor: hexARgba(colorBase, 0.1),
                            borderColor: hexARgba(colorBase, 0.35)
                          }}
                        >
                          <div className="flex items-center gap-3.5">
                            <div
                              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: hexARgba(colorBase, 0.18),
                                color: colorBase
                              }}
                            >
                              <CheckCircle className="w-5 h-5" />
                            </div>
                            <div>
                              <p
                                className="text-[11px] font-extrabold uppercase tracking-wide"
                                style={{ color: colorBase }}
                              >
                                Entrevista confirmada con {postulacion.fundacion.nombre}
                              </p>
                              <p className="text-sm sm:text-base font-black text-slate-800 capitalize">
                                {fechaTexto} · {horaTexto} hrs
                              </p>
                              {citaAgendada.link_videollamada && (
                                <a
                                  href={citaAgendada.link_videollamada}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs font-bold underline mt-0.5 inline-block"
                                  style={{ color: colorBase }}
                                >
                                  Unirse a la videollamada ↗
                                </a>
                              )}
                            </div>
                          </div>

                          {!entrevistaOk && (
                            <button
                              type="button"
                              onClick={() => {
                                setMostrarSelectorCita((prev) => !prev);
                                cargarHorariosFundacion();
                              }}
                              className="px-4 py-2.5 rounded-xl bg-white border font-extrabold text-xs transition hover:opacity-90 cursor-pointer shrink-0"
                              style={{
                                borderColor: hexARgba(colorBase, 0.4),
                                color: colorBase
                              }}
                            >
                              {mostrarSelectorCita ? 'Cerrar horarios' : 'Reagendar hora'}
                            </button>
                          )}
                        </div>
                      );
                    })()}

                    {!entrevistaOk && !citaAgendada && (
                      <div className="flex flex-col sm:flex-row gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setMostrarSelectorCita((prev) => !prev);
                            cargarHorariosFundacion();
                          }}
                          className="flex-1 text-white py-3.5 px-6 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-md hover:opacity-95 cursor-pointer"
                          style={{ backgroundColor: colorBase }}
                        >
                          <Calendar className="w-4 h-4" />
                          {mostrarSelectorCita
                            ? 'Ocultar horarios'
                            : `Agendar Videollamada${horariosLibres.length > 0 ? ` (${horariosLibres.length})` : ''}`}
                        </button>
                        <button
                          type="button"
                          onClick={handleAgendar}
                          className="flex-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border-2 border-sky-200 py-3.5 px-6 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          Contactar por WhatsApp
                        </button>
                      </div>
                    )}

                    {!entrevistaOk && mostrarSelectorCita && (
                      <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
                              Horarios disponibles de la fundación ({horariosLibres.length})
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Selecciona un bloque libre; la fundación verá tu reserva al instante
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMostrarSelectorCita(false)}
                            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {cargandoHorarios ? (
                          <div className="flex items-center justify-center gap-2 py-5 text-xs font-bold text-slate-500">
                            <Loader2 className="w-4 h-4 animate-spin" /> Cargando disponibilidad...
                          </div>
                        ) : horariosLibres.length === 0 ? (
                          <div className="bg-white p-4 rounded-xl border border-dashed border-slate-200 text-center space-y-2">
                            <p className="text-xs text-slate-500 font-medium">
                              La fundación aún no ha publicado bloques disponibles o ya fueron tomados.
                            </p>
                            <button
                              type="button"
                              onClick={handleAgendar}
                              className="text-xs font-extrabold hover:underline cursor-pointer"
                              style={{ color: colorBase }}
                            >
                              Proponer un horario por WhatsApp ↗
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                              {horariosLibres.map((h) => {
                                const { fechaTexto, horaTexto } = formatearBloqueCita(h);
                                const estaReservando = reservandoId === h.id;
                                return (
                                  <button
                                    key={h.id}
                                    type="button"
                                    disabled={estaReservando}
                                    onClick={() => handleReservarHorario(h.id)}
                                    className="p-3 rounded-xl bg-white border hover:shadow-md transition text-left flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50"
                                    style={{ borderColor: hexARgba(colorBase, 0.3) }}
                                  >
                                    <div className="min-w-0">
                                      <p className="text-xs font-extrabold text-slate-800 capitalize truncate">
                                        {fechaTexto}
                                      </p>
                                      <p className="text-xs font-bold" style={{ color: colorBase }}>
                                        {horaTexto} hrs
                                      </p>
                                    </div>
                                    <span
                                      className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg text-white shrink-0"
                                      style={{ backgroundColor: colorBase }}
                                    >
                                      {estaReservando ? '...' : 'Elegir'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            <div className="pt-1 flex justify-end">
                              <button
                                type="button"
                                onClick={handleAgendar}
                                className="text-[11px] font-bold text-slate-500 hover:underline transition cursor-pointer"
                              >
                                ¿Ningún horario te acomoda? Coordina por WhatsApp ↗
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {mensajeCita && (
                      <div
                        className={`text-xs sm:text-sm font-bold p-3 rounded-xl border ${
                          mensajeCita.tipo !== 'ok' ? 'bg-rose-50 text-rose-600 border-rose-200' : ''
                        }`}
                        style={
                          mensajeCita.tipo === 'ok'
                            ? {
                                backgroundColor: hexARgba(colorBase, 0.12),
                                color: colorBase,
                                borderColor: hexARgba(colorBase, 0.35)
                              }
                            : undefined
                        }
                      >
                        {mensajeCita.texto}
                      </div>
                    )}
                  </div>

                  {/* Paso 2: Fotos del hogar */}
                  <div
                    className="bg-white p-6 sm:p-7 rounded-3xl border shadow-sm space-y-4"
                    style={{ borderColor: hexARgba(colorBase, 0.25) }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-extrabold text-base sm:text-lg text-slate-800 flex items-center gap-2">
                        <Camera className="w-5 h-5" style={{ color: colorBase }} />
                        Paso 2: Fotos de tu hogar
                      </h4>
                      {visitaOk && (
                        <span
                          className="text-xs font-extrabold px-3 py-1 rounded-full"
                          style={{ backgroundColor: hexARgba(colorBase, 0.16), color: colorBase }}
                        >
                          Aprobado ✓
                        </span>
                      )}
                    </div>

                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      Si la fundación no realiza visita presencial, puedes subir hasta <strong>5 fotos</strong> de tu casa o departamento (cierres perimetrales, patio, mallas en ventanas o espacio donde dormirá) para validar que sea un entorno seguro.
                    </p>

                    {fotosGuardadas.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wide">
                          Fotos enviadas ({fotosGuardadas.length})
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                          {fotosGuardadas.map((url, idx) => (
                            <a
                              key={idx}
                              href={formatearFoto(url)}
                              target="_blank"
                              rel="noreferrer"
                              className="aspect-square rounded-2xl overflow-hidden border-2 shadow-sm hover:opacity-90 transition"
                              style={{ borderColor: hexARgba(colorBase, 0.3) }}
                            >
                              <img
                                src={formatearFoto(url)}
                                alt={`Hogar ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {!visitaOk && (
                      <div className="space-y-3">
                        <label
                          className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed bg-slate-50/70 hover:bg-slate-50 cursor-pointer transition text-center"
                          style={{ borderColor: hexARgba(colorBase, 0.35) }}
                        >
                          <Upload className="w-6 h-6" style={{ color: colorBase }} />
                          <span className="text-xs sm:text-sm font-extrabold text-slate-700">
                            Seleccionar fotos del hogar
                          </span>
                          <span className="text-[11px] text-slate-400">
                            JPG, PNG o WEBP · Máximo 5 imágenes
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleSeleccionarFotosHogar}
                            className="hidden"
                          />
                        </label>

                        {previewsHogar.length > 0 && (
                          <div className="space-y-3">
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                              {previewsHogar.map((src, idx) => (
                                <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden border border-slate-200">
                                  <img src={src} alt="Previsualización" className="w-full h-full object-cover" />
                                  <button
                                    type="button"
                                    onClick={() => handleQuitarPreview(idx)}
                                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/70 hover:bg-rose-500 text-white flex items-center justify-center transition cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={handleSubirFotosHogar}
                              disabled={subiendoFotos}
                              className="w-full text-white py-3.5 px-6 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-all hover:opacity-95 cursor-pointer disabled:opacity-60"
                              style={{ backgroundColor: colorBase }}
                            >
                              {subiendoFotos ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" /> Subiendo fotos...
                                </>
                              ) : (
                                <>
                                  <Upload className="w-4 h-4" /> Enviar {archivosHogar.length} {archivosHogar.length === 1 ? 'foto' : 'fotos'} a la fundación
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {mensajeFotos && (
                      <div
                        className={`text-xs sm:text-sm font-bold p-3 rounded-xl border ${
                          mensajeFotos.tipo !== 'ok' ? 'bg-rose-50 text-rose-600 border-rose-200' : ''
                        }`}
                        style={
                          mensajeFotos.tipo === 'ok'
                            ? {
                                backgroundColor: hexARgba(colorBase, 0.12),
                                color: colorBase,
                                borderColor: hexARgba(colorBase, 0.35)
                              }
                            : undefined
                        }
                      >
                        {mensajeFotos.texto}
                      </div>
                    )}
                  </div>

                  <div className="flex gap-3 text-xs sm:text-sm text-amber-700 bg-amber-50/90 p-4 rounded-2xl border border-amber-200">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Una vez realizadas la entrevista y la revisión de tu hogar, el comité de la fundación evaluará tu caso para pasar a la etapa de documentos y contrato.
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* VISTA ETAPA 3: Documentos o Espera de Cierre */}
            {postulacion.etapa_actual === 3 && (() => {
              const docs = postulacion.documentos || {};
              const listaDomicilio = Array.isArray(docs.domicilio) ? docs.domicilio : [];
              const mostrarFormularioDocs = !estaEnCierre || mostrarReemplazoDocs;

              return (
                <div className="space-y-6 w-full max-w-4xl mx-auto">

                  {/* PANTALLA DE ESPERA EMOTIVA CUANDO ESTÁ EN "CIERRE Y CONTRATO" */}
                  {estaEnCierre && (
                    <div
                      className="bg-white p-7 sm:p-10 rounded-3xl border shadow-sm text-center space-y-6 relative overflow-hidden"
                      style={{ borderColor: hexARgba(colorBase, 0.3) }}
                    >
                      <div
                        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-extrabold border"
                        style={{
                          backgroundColor: hexARgba(colorBase, 0.12),
                          color: colorBase,
                          borderColor: hexARgba(colorBase, 0.3),
                        }}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        Postulación en revisión final
                      </div>

                      <div className="flex flex-col items-center">
                        <div
                          className="w-16 h-16 rounded-3xl flex items-center justify-center mb-4 shadow-sm"
                          style={{
                            backgroundColor: hexARgba(colorBase, 0.14),
                            color: colorBase,
                          }}
                        >
                          <Heart className="w-8 h-8 fill-current" />
                        </div>

                        <h3 className="text-2xl sm:text-3xl font-black text-slate-800 mb-3">
                          ¡Ya estamos en la recta final! 🐾
                        </h3>

                        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                          Nos alegra muchísimo que quieras apoyar a animalitos que han pasado por historias difíciles a encontrar un hogar lleno de amor.{' '}
                          <strong className="text-slate-800">{postulacion.fundacion.nombre}</strong> ya recibió tus antecedentes y está preparando el contrato de adopción para{' '}
                          <strong style={{ color: colorBase }}>{postulacion.mascota.nombre}</strong>.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left pt-2">
                        <div
                          className="p-4 rounded-2xl border flex items-center gap-3"
                          style={{
                            backgroundColor: hexARgba(colorBase, 0.08),
                            borderColor: hexARgba(colorBase, 0.3),
                          }}
                        >
                          <CheckCircle className="w-5 h-5 shrink-0" style={{ color: colorBase }} />
                          <div>
                            <p className="text-xs font-extrabold text-slate-800">Documentos recibidos</p>
                            <p className="text-[11px] font-bold" style={{ color: colorBase }}>Listo por tu parte</p>
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/70 flex items-center gap-3">
                          <Clock className="w-5 h-5 shrink-0 text-amber-600" />
                          <div>
                            <p className="text-xs font-extrabold text-slate-800">Revisión de la fundación</p>
                            <p className="text-[11px] font-bold text-amber-600">En curso</p>
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center gap-3">
                          <Sparkles className="w-5 h-5 shrink-0 text-slate-400" />
                          <div>
                            <p className="text-xs font-extrabold text-slate-700">Contrato y bienvenida</p>
                            <p className="text-[11px] font-semibold text-slate-400">Próximo paso</p>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs sm:text-sm text-slate-600 flex items-center justify-center gap-2.5">
                        <PawPrint className="w-4 h-4 shrink-0" style={{ color: colorBase }} />
                        <span>
                          No necesitas hacer nada más por ahora. Te avisaremos por correo apenas esté listo el contrato con tu código OTP.
                        </span>
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setMostrarReemplazoDocs((prev) => !prev)}
                          className="text-xs font-bold text-slate-400 hover:text-slate-600 underline transition cursor-pointer"
                        >
                          {mostrarReemplazoDocs
                            ? 'Ocultar formulario de documentos'
                            : '¿La fundación te pidió actualizar algún documento? Súbelo aquí'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* FORMULARIO KYC */}
                  {mostrarFormularioDocs && (
                    <div
                      className="bg-white p-6 sm:p-8 rounded-3xl border shadow-sm"
                      style={{ borderColor: hexARgba(colorBase, 0.25) }}
                    >
                      <div className="flex flex-col items-center text-center mb-6">
                        <div
                          className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
                          style={{
                            backgroundColor: hexARgba(colorBase, 0.14),
                            color: colorBase
                          }}
                        >
                          <FileText className="w-8 h-8" />
                        </div>
                        <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-1">
                          {estaEnCierre ? 'Actualizar Documentos ✍️' : 'Documentos y Verificación ✍️'}
                        </h3>
                        <p className="text-sm text-slate-500 leading-relaxed max-w-xl">
                          Sube tu cédula de identidad, respaldo de solvencia económica y comprobante de domicilio. Aquí podrás ver tu expediente completo.
                        </p>
                      </div>

                      <div className="mb-6 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
                        <div className="flex items-start gap-3">
                          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                          <div className="text-xs text-slate-600 leading-relaxed">
                            <p className="font-extrabold text-slate-800 mb-0.5">
                              Tus documentos están protegidos (Ley N° 19.628)
                            </p>
                            <p>
                              Solicitamos archivos <strong className="text-slate-700">completos y legibles</strong> únicamente para verificar autenticidad y tenencia responsable. Nunca se comparten con terceros.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setModalPrivacidadAbierto(true)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border bg-white hover:bg-slate-100 transition shrink-0 cursor-pointer"
                          style={{ color: colorBase, borderColor: hexARgba(colorBase, 0.35) }}
                        >
                          <Info className="w-4 h-4" />
                          ¿Por qué pedimos esto?
                        </button>
                      </div>

                      <form onSubmit={handleSubirDocumentosKYC} className="space-y-5 text-left">
                        <div>
                          <label className="block text-xs font-extrabold text-slate-700 mb-1">
                            Carnet de identidad (JPG, PNG, WEBP o PDF)
                          </label>
                          <p className="text-[11px] text-slate-500 mb-2">
                            Debe ser una imagen o PDF completo, vigente y legible para validar tu identidad y mayoría de edad.
                          </p>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={(e) => setArchivosDoc((p) => ({ ...p, carnet: e.target.files?.[0] || null }))}
                            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-extrabold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
                          />
                        </div>

                        <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 space-y-2">
                          <label className="block text-xs font-extrabold text-slate-700">
                            Comprobante de ingresos / respaldo económico (JPG, PNG, WEBP o PDF)
                          </label>
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            Debe subirse completo y legible para validar su autenticidad. Aceptamos cualquiera de estos respaldos:
                          </p>
                          <ul className="text-[11px] text-slate-600 list-disc pl-4 space-y-0.5 pb-1">
                            <li>Última <strong>liquidación de sueldo</strong>.</li>
                            <li><strong>Boletas de honorarios</strong> o resumen de ingresos recientes.</li>
                            <li>Comprobantes de <strong>pago al día de cuentas básicas</strong> (luz, agua, arriendo o gastos comunes) a tu nombre.</li>
                            <li>Respaldo económico y carta firmada de un <strong>aval / codeudor</strong> (ej. familiar) que cubra gastos veterinarios.</li>
                          </ul>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={(e) => setArchivosDoc((p) => ({ ...p, sueldo: e.target.files?.[0] || null }))}
                            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-extrabold file:bg-white file:text-slate-700 hover:file:bg-slate-100 cursor-pointer"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-extrabold text-slate-700 mb-1">
                            Comprobante de domicilio (luz/agua) o fotos adicionales del hogar (hasta 5)
                          </label>
                          <p className="text-[11px] text-slate-500 mb-2">
                            Sube un comprobante completo donde se vea claramente la dirección exacta donde vivirá la mascota, junto a fotos del hogar si corresponde.
                          </p>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            multiple
                            onChange={(e) => setArchivosDoc((p) => ({ ...p, domicilio: Array.from(e.target.files || []).slice(0, 5) }))}
                            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-extrabold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
                          />
                        </div>

                        <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 cursor-pointer hover:bg-slate-50 transition">
                          <input
                            type="checkbox"
                            required
                            checked={aceptaConsentimientoDocs}
                            onChange={(e) => setAceptaConsentimientoDocs(e.target.checked)}
                            className="mt-0.5 w-4 h-4 rounded cursor-pointer shrink-0"
                            style={{ accentColor: colorBase }}
                          />
                          <span className="text-xs text-slate-600 leading-relaxed">
                            Acepto entregar estos documentos de forma <strong>voluntaria</strong> únicamente para verificar mi identidad y evaluar mi postulación de adopción. Entiendo que la fundación los resguardará de forma confidencial y no los compartirá con terceros, conforme a la <strong>Ley N° 19.628</strong>.
                          </span>
                        </label>

                        {mensajeDocs && (
                          <div
                            className={`text-xs sm:text-sm font-bold p-3 rounded-xl border ${
                              mensajeDocs.tipo !== 'ok' ? 'bg-rose-50 text-rose-600 border-rose-200' : ''
                            }`}
                            style={
                              mensajeDocs.tipo === 'ok'
                                ? {
                                    backgroundColor: hexARgba(colorBase, 0.12),
                                    color: colorBase,
                                    borderColor: hexARgba(colorBase, 0.35)
                                  }
                                : undefined
                            }
                          >
                            {mensajeDocs.texto}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={subiendoDocs || !aceptaConsentimientoDocs}
                          className="w-full text-white py-3.5 px-8 rounded-2xl font-extrabold text-sm shadow-md transition-all hover:opacity-95 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                          style={{ backgroundColor: colorBase }}
                        >
                          {subiendoDocs ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" /> Subiendo documentos...
                            </>
                          ) : (
                            'Subir Documentos'
                          )}
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Expediente completo */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
                    <h4 className="font-extrabold text-sm sm:text-base text-slate-800">
                      Expediente de documentos cargados
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50/70">
                        <p className="text-xs font-extrabold text-slate-700 mb-1">Carnet de identidad</p>
                        {docs.carnet ? (
                          <a
                            href={formatearFoto(docs.carnet)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold underline break-all"
                            style={{ color: colorBase }}
                          >
                            Ver carnet subido ↗
                          </a>
                        ) : (
                          <p className="text-xs text-slate-400">Aún no cargado</p>
                        )}
                      </div>

                      <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50/70">
                        <p className="text-xs font-extrabold text-slate-700 mb-1">Comprobante de ingresos / respaldo</p>
                        {docs.sueldo ? (
                          <a
                            href={formatearFoto(docs.sueldo)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold underline break-all"
                            style={{ color: colorBase }}
                          >
                            Ver comprobante subido ↗
                          </a>
                        ) : (
                          <p className="text-xs text-slate-400">Aún no cargado</p>
                        )}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50/70 space-y-2.5">
                      <p className="text-xs font-extrabold text-slate-700">
                        Domicilio y fotos del hogar ({listaDomicilio.length})
                      </p>
                      {listaDomicilio.length > 0 ? (
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                          {listaDomicilio.map((itemUrl, idx) => {
                            const urlFinal = formatearFoto(itemUrl);
                            const esPdf = String(itemUrl).toLowerCase().endsWith('.pdf');
                            return (
                              <a
                                key={idx}
                                href={urlFinal}
                                target="_blank"
                                rel="noreferrer"
                                className="aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-white flex items-center justify-center p-2 hover:opacity-90 transition text-center"
                              >
                                {esPdf ? (
                                  <span className="text-[11px] font-extrabold" style={{ color: colorBase }}>
                                    PDF #{idx + 1} ↗
                                  </span>
                                ) : (
                                  <img src={urlFinal} alt={`Domicilio ${idx + 1}`} className="w-full h-full object-cover rounded-xl" />
                                )}
                              </a>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">Aún no hay fotos ni comprobante de domicilio.</p>
                      )}
                    </div>
                  </div>

                  {/* Modal Marco Legal y Protección de Datos */}
                  {modalPrivacidadAbierto && (
                    <div
                      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
                      onClick={() => setModalPrivacidadAbierto(false)}
                    >
                      <div
                        className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-100 max-h-[88vh] flex flex-col text-left"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-start justify-between gap-3 mb-4 shrink-0">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: hexARgba(colorBase, 0.14), color: colorBase }}
                            >
                              <ShieldCheck className="w-5 h-5" />
                            </div>
                            <div>
                              <h4 className="text-base sm:text-lg font-extrabold text-slate-800">
                                ¿Por qué pedimos estos documentos?
                              </h4>
                              <p className="text-xs text-slate-500">
                                Marco legal chileno y resguardo de tu privacidad
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setModalPrivacidadAbierto(false)}
                            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>

                        <div className="overflow-y-auto space-y-4 pr-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                            <p className="font-extrabold text-slate-800 mb-1">
                              1. Tenencia Responsable (Ley N° 21.020 — "Ley Cholito")
                            </p>
                            <p>
                              La ley establece el deber de asegurar alimentación, salud veterinaria, esterilización y espacio adecuado. Las fundaciones privadas pueden definir filtros de verificación y solvencia para garantizar el bienestar del animal.
                            </p>
                          </div>

                          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                            <p className="font-extrabold text-slate-800 mb-1">
                              2. Protección de Datos Personales (Ley N° 19.628)
                            </p>
                            <ul className="list-disc pl-4 space-y-1 mt-1">
                              <li><strong>Consentimiento informado:</strong> la entrega es voluntaria y exclusiva para tu postulación.</li>
                              <li><strong>Finalidad única:</strong> los documentos completos permiten validar tu identidad, domicilio y capacidad de cuidado; jamás se publican ni comparten con terceros.</li>
                              <li><strong>Confidencialidad:</strong> tus archivos se resguardan de forma privada y segura dentro de la fundación.</li>
                            </ul>
                          </div>

                          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                            <p className="font-extrabold text-slate-800 mb-1">
                              3. Criterio razonable y proporcional (Ley N° 20.609)
                            </p>
                            <p>
                              Solicitar respaldo económico y verificación de identidad para cubrir gastos veterinarios y asegurar un hogar responsable responde a criterios de bienestar animal, no a una exclusión arbitraria.
                            </p>
                          </div>

                          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 text-emerald-900">
                            <p className="font-extrabold mb-1">
                              Alternativas válidas de respaldo económico
                            </p>
                            <p>
                              Todos los archivos deben ser <strong>completos, legibles y sin alteraciones</strong> para verificar su autenticidad. Si no cuentas con liquidación de sueldo, puedes presentar <strong>boletas de honorarios</strong>, <strong>comprobantes de pago al día de cuentas básicas o arriendo</strong> a tu nombre, o el respaldo de un <strong>aval / codeudor</strong> (por ejemplo, un familiar) ante emergencias veterinarias.
                            </p>
                          </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-slate-100 shrink-0">
                          <button
                            type="button"
                            onClick={() => setModalPrivacidadAbierto(false)}
                            className="w-full py-3 rounded-xl text-white font-extrabold text-sm transition hover:opacity-95 cursor-pointer"
                            style={{ backgroundColor: colorBase }}
                          >
                            Entendido
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* VISTA ETAPA 4: NUEVA VENTANILLA DE CONTRATO DIGITAL Y FIRMA CON OTP */}
            {postulacion.etapa_actual === 4 && (() => {
              const docs = postulacion.documentos || {};

              return (
                <div className="space-y-6 w-full max-w-4xl mx-auto">
                  {contratoYaFirmado ? (
                    <div
                      className="bg-white p-8 sm:p-10 rounded-3xl border shadow-sm text-center space-y-5"
                      style={{ borderColor: hexARgba(colorBase, 0.35) }}
                    >
                      <div
                        className="w-16 h-16 rounded-3xl flex items-center justify-center mx-auto"
                        style={{ backgroundColor: hexARgba(colorBase, 0.14), color: colorBase }}
                      >
                        <CheckCircle className="w-9 h-9" />
                      </div>

                      <div className="space-y-2">
                        <span
                          className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold border"
                          style={{
                            backgroundColor: hexARgba(colorBase, 0.12),
                            color: colorBase,
                            borderColor: hexARgba(colorBase, 0.3)
                          }}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" /> Firma Electrónica Simple Validada
                        </span>
                        <h3 className="text-2xl sm:text-3xl font-black text-slate-800">
                          ¡Contrato firmado con éxito! ✍️
                        </h3>
                        <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
                          Tu firma digital y código OTP quedaron registrados con sello criptográfico.{' '}
                          <strong className="text-slate-800">{postulacion.fundacion.nombre}</strong> ya puede dar el paso final para aprobar oficialmente la adopción de{' '}
                          <strong style={{ color: colorBase }}>{postulacion.mascota.nombre}</strong>.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setModalContratoAbierto(true)}
                          className="px-5 py-3 rounded-2xl border font-extrabold text-xs sm:text-sm bg-white hover:bg-slate-50 transition cursor-pointer flex items-center gap-2"
                          style={{ borderColor: hexARgba(colorBase, 0.4), color: colorBase }}
                        >
                          <FileText className="w-4 h-4" /> Leer contrato firmado
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/solicitudes/${postulacion.id}/contrato`)}
                          className="px-5 py-3 rounded-2xl text-white font-extrabold text-xs sm:text-sm shadow-sm hover:opacity-95 transition cursor-pointer flex items-center gap-2"
                          style={{ backgroundColor: colorBase }}
                        >
                          <ExternalLink className="w-4 h-4" /> Descargar PDF Oficial
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="bg-white p-6 sm:p-9 rounded-3xl border shadow-sm space-y-6"
                      style={{ borderColor: hexARgba(colorBase, 0.32) }}
                    >
                      {/* Cabecera */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                        <div className="flex items-start gap-3.5">
                          <div
                            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: hexARgba(colorBase, 0.15), color: colorBase }}
                          >
                            <PenTool className="w-6 h-6" />
                          </div>
                          <div>
                            <span
                              className="inline-block text-[11px] font-extrabold uppercase tracking-wider mb-0.5"
                              style={{ color: colorBase }}
                            >
                              Paso previo a la aprobación final
                            </span>
                            <h3 className="text-xl sm:text-2xl font-black text-slate-800">
                              Contrato de Adopción Responsable
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                              Revisa los compromisos de tenencia responsable y firma con el código OTP enviado a tu Gmail.
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setModalContratoAbierto(true)}
                          className="px-4 py-2.5 rounded-2xl border font-extrabold text-xs sm:text-sm bg-white hover:bg-slate-50 transition cursor-pointer flex items-center justify-center gap-2 shrink-0"
                          style={{ borderColor: hexARgba(colorBase, 0.45), color: colorBase }}
                        >
                          <FileText className="w-4 h-4" /> Leer contrato completo
                        </button>
                      </div>

                      {/* Vista previa resumida de cláusulas */}
                      <div
                        className="p-4 sm:p-5 rounded-2xl border space-y-2.5"
                        style={{
                          backgroundColor: hexARgba(colorBase, 0.05),
                          borderColor: hexARgba(colorBase, 0.25)
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                            Resumen de compromisos · Ley N° 21.020 y Ley N° 19.799
                          </p>
                          <span className="text-[11px] font-bold text-slate-400">
                            Folio #{contratoDigital?.id || postulacion.id}
                          </span>
                        </div>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                          {clausulasContrato.slice(0, 3).map((cl, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="font-extrabold" style={{ color: colorBase }}>•</span>
                              <span>{cl}</span>
                            </li>
                          ))}
                        </ul>
                        {contratoDigital?.observaciones_contrato && (
                          <div className="mt-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                            <strong>Acuerdo especial:</strong> {contratoDigital.observaciones_contrato}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setModalContratoAbierto(true)}
                          className="text-xs font-extrabold underline pt-1 inline-block cursor-pointer"
                          style={{ color: colorBase }}
                        >
                          Ver todas las cláusulas ({clausulasContrato.length}) y ficha clínica →
                        </button>
                      </div>

                      {/* Formulario de Firma Digital + Código OTP */}
                      <form onSubmit={handleFirmarContrato} className="space-y-5">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                          {/* Recuadro de firma en pantalla */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                                <PenTool className="w-3.5 h-3.5" style={{ color: colorBase }} />
                                1. Dibuja tu firma aquí
                              </label>
                              <button
                                type="button"
                                onClick={limpiarFirmaCanvas}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-600 transition cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" /> Limpiar
                              </button>
                            </div>

                            <div
                              className="rounded-2xl border-2 border-dashed bg-slate-50/70 overflow-hidden relative"
                              style={{ borderColor: hexARgba(colorBase, 0.4) }}
                            >
                              <canvas
                                ref={canvasFirmaRef}
                                width={500}
                                height={170}
                                onMouseDown={iniciarTrazoFirma}
                                onMouseMove={dibujarTrazoFirma}
                                onMouseUp={terminarTrazoFirma}
                                onMouseLeave={terminarTrazoFirma}
                                onTouchStart={iniciarTrazoFirma}
                                onTouchMove={dibujarTrazoFirma}
                                onTouchEnd={terminarTrazoFirma}
                                className="w-full h-36 sm:h-40 block cursor-crosshair touch-none bg-white"
                              />
                              {!tieneTrazoFirma && (
                                <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-semibold text-slate-300">
                                  Firma con el mouse o con tu dedo
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Ingreso del código OTP */}
                          <div className="space-y-3 flex flex-col justify-between">
                            <div className="space-y-2">
                              <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5" style={{ color: colorBase }} />
                                2. Código de verificación (OTP)
                              </label>
                              <p className="text-[11px] text-slate-500 leading-relaxed">
                                Ingresa el código de 6 dígitos que te enviamos por correo electrónico para validar tu identidad (Ley N° 19.799).
                              </p>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={8}
                                value={codigoOtp}
                                onChange={(e) => setCodigoOtp(e.target.value.replace(/\s+/g, ''))}
                                placeholder="Ej: 785593"
                                className="w-full px-4 py-3.5 rounded-2xl border-2 text-center text-xl font-black tracking-[0.35em] text-slate-800 outline-none bg-slate-50/50 focus:bg-white transition"
                                style={{ borderColor: hexARgba(colorBase, 0.4) }}
                              />
                            </div>

                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 flex items-center gap-2">
                              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>
                                Al firmar se registrará la fecha, hora, dirección IP y huella digital SHA-256 del documento.
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Checkbox de aceptación */}
                        <label className="flex items-start gap-3 p-4 rounded-2xl border border-slate-200 bg-slate-50/60 cursor-pointer hover:bg-slate-50 transition">
                          <input
                            type="checkbox"
                            checked={aceptaContrato}
                            onChange={(e) => setAceptaContrato(e.target.checked)}
                            className="mt-0.5 w-4 h-4 rounded cursor-pointer shrink-0"
                            style={{ accentColor: colorBase }}
                          />
                          <span className="text-xs text-slate-600 leading-relaxed">
                            Declaro haber leído íntegramente el <strong>Contrato de Adopción Responsable</strong> de{' '}
                            <strong>{postulacion.mascota.nombre}</strong> y acepto cumplir todos los compromisos establecidos conforme a la <strong>Ley N° 21.020</strong> y la <strong>Ley N° 19.799</strong>.
                          </span>
                        </label>

                        {mensajeContrato && (
                          <div
                            className={`text-xs sm:text-sm font-bold p-3.5 rounded-2xl border ${
                              mensajeContrato.tipo !== 'ok' ? 'bg-rose-50 text-rose-600 border-rose-200' : ''
                            }`}
                            style={
                              mensajeContrato.tipo === 'ok'
                                ? {
                                    backgroundColor: hexARgba(colorBase, 0.12),
                                    color: colorBase,
                                    borderColor: hexARgba(colorBase, 0.35)
                                  }
                                : undefined
                            }
                          >
                            {mensajeContrato.texto}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={firmandoContrato || !aceptaContrato || !tieneTrazoFirma || !codigoOtp.trim()}
                          className="w-full text-white py-4 px-8 rounded-2xl font-extrabold text-sm sm:text-base shadow-md transition-all hover:opacity-95 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                          style={{ backgroundColor: colorBase }}
                        >
                          {firmandoContrato ? (
                            <>
                              <Loader2 className="w-5 h-5 animate-spin" /> Validando código OTP y firmando...
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-5 h-5" /> Firmar Contrato Digitalmente
                            </>
                          )}
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Respaldo visible del expediente ya subido */}
                  <div className="bg-white/90 p-5 rounded-3xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-600">
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>
                        <strong>Expediente verificado:</strong> Carnet {docs.carnet ? '✓' : '—'} · Ingresos {docs.sueldo ? '✓' : '—'} · Hogar ({Array.isArray(docs.domicilio) ? docs.domicilio.length : 0} archivos)
                      </span>
                    </div>
                    <span className="text-slate-400 font-semibold">Documentación aprobada en Etapa 3</span>
                  </div>

                  {/* MODAL PARA LEER EL CONTRATO COMPLETO */}
                  {modalContratoAbierto && (
                    <div
                      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
                      onClick={() => setModalContratoAbierto(false)}
                    >
                      <div
                        className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-100 max-h-[88vh] flex flex-col text-left"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div
                          className="flex items-start justify-between gap-3 pb-4 mb-4 border-b-2 shrink-0"
                          style={{ borderColor: colorBase }}
                        >
                          <div>
                            <p
                              className="text-[11px] font-extrabold uppercase tracking-wider"
                              style={{ color: colorBase }}
                            >
                              Folio #{contratoDigital?.id || postulacion.id} · Ley N° 21.020
                            </p>
                            <h4 className="text-lg sm:text-2xl font-black text-slate-900">
                              Contrato de Adopción Responsable
                            </h4>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Fundación: <strong>{postulacion.fundacion.nombre}</strong> · Mascota: <strong>{postulacion.mascota.nombre}</strong>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setModalContratoAbierto(false)}
                            className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>

                        <div className="overflow-y-auto space-y-4 pr-1 text-xs sm:text-sm text-slate-700 leading-relaxed">
                          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                            <p className="text-xs font-extrabold uppercase text-slate-500">Partes del Acuerdo</p>
                            <p><strong>Fundación / Refugio:</strong> {contratoDigital?.nombre_refugio || postulacion.fundacion.nombre}</p>
                            {contratoDigital?.nombre_adoptante && (
                              <p><strong>Adoptante:</strong> {contratoDigital.nombre_adoptante} ({contratoDigital.rut_adoptante || 'RUT registrado'})</p>
                            )}
                            <p><strong>Mascota adoptada:</strong> {postulacion.mascota.nombre} ({postulacion.mascota.especie})</p>
                          </div>

                          <div className="space-y-2.5">
                            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                              Cláusulas y Compromisos
                            </p>
                            <ol className="space-y-2.5">
                              {clausulasContrato.map((clausula, idx) => (
                                <li key={idx} className="flex items-start gap-2.5">
                                  <span className="font-extrabold shrink-0" style={{ color: colorBase }}>
                                    {idx + 1}.
                                  </span>
                                  <span>{clausula}</span>
                                </li>
                              ))}
                            </ol>
                          </div>

                          {contratoDigital?.observaciones_contrato && (
                            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
                              <p className="font-extrabold mb-1">Acuerdos Especiales:</p>
                              <p>{contratoDigital.observaciones_contrato}</p>
                            </div>
                          )}

                          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                            Este instrumento se suscribe mediante Firma Electrónica Simple conforme a la <strong>Ley N° 19.799</strong> sobre documentos electrónicos y firma electrónica en Chile.
                          </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-slate-100 shrink-0">
                          <button
                            type="button"
                            onClick={() => setModalContratoAbierto(false)}
                            className="w-full py-3 rounded-2xl text-white font-extrabold text-sm transition hover:opacity-95 cursor-pointer"
                            style={{ backgroundColor: colorBase }}
                          >
                            Volver para firmar
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* VISTA ETAPA 5: Finalizada */}
            {postulacion.etapa_actual === 5 && (
              <div
                className="bg-white p-8 sm:p-10 rounded-3xl border shadow-sm text-center max-w-2xl mx-auto my-auto space-y-5"
                style={{ borderColor: hexARgba(colorBase, 0.3) }}
              >
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center mx-auto"
                  style={{
                    backgroundColor: hexARgba(colorBase, 0.15),
                    color: colorBase
                  }}
                >
                  <Heart className="w-9 h-9 fill-current animate-bounce" />
                </div>
                <div>
                  <h3 className="text-2xl sm:text-3xl font-black mb-2" style={{ color: colorBase }}>
                    ¡Adopción Aprobada! 🎉
                  </h3>
                  <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
                    ¡Felicidades! Has completado todo el proceso. Ponte en contacto con la fundación para coordinar la entrega de tu nuevo mejor amigo.
                  </p>
                </div>

                {contratoDigital && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/solicitudes/${postulacion.id}/contrato`)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-white font-extrabold text-xs sm:text-sm shadow-sm hover:opacity-95 transition cursor-pointer"
                      style={{ backgroundColor: colorBase }}
                    >
                      <FileText className="w-4 h-4" /> Ver / Descargar Contrato Firmado (PDF)
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}