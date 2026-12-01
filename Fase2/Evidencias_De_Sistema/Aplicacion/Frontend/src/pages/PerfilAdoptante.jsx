import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  Heart,
  Dog,
  Cat,
  Save,
  Edit3,
  Camera,
  Phone,
  Mail,
  CheckCircle2,
  PawPrint,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';

// Construye la URL completa si el backend devuelve una ruta relativa
const resolverUrlFoto = (ruta, apiBase) => {
  if (!ruta || typeof ruta !== 'string') return '';
  if (ruta.startsWith('http://') || ruta.startsWith('https://') || ruta.startsWith('blob:')) {
    return ruta;
  }
  const baseLimpia = apiBase.replace(/\/+$/, '');
  const limpia = ruta.replace(/\\/g, '/').replace(/^\/+/, '');
  return limpia.startsWith('uploads/')
    ? `${baseLimpia}/${limpia}`
    : `${baseLimpia}/uploads/${limpia}`;
};

// Extrae el ID del adoptante desde localStorage o directamente desde el payload del JWT
const obtenerIdAdoptante = (token, usuarioGuardado) => {
  if (usuarioGuardado?.id) return usuarioGuardado.id;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.id;
  } catch {
    return null;
  }
};

// Normaliza 'perro'/'Perros' -> 'Perros', 'gato'/'Gatos' -> 'Gatos', resto -> 'Ambos'
const normalizarPreferencia = (valor) => {
  const limpio = String(valor || '').trim().toLowerCase();
  if (limpio.startsWith('perro')) return 'Perros';
  if (limpio.startsWith('gato')) return 'Gatos';
  return 'Ambos';
};

// Ajusta esta ruta si tu inicio del adoptante en App.jsx usa otro path (ej: '/adoptante')
const RUTA_INICIO_ADOPTANTE = '/inicio-adoptante';

export default function PerfilAdoptante() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [errorImagen, setErrorImagen] = useState(false);

  // Datos confirmados (vista normal)
  const [perfilConfirmado, setPerfilConfirmado] = useState({
    nombre_completo: '',
    email: '',
    telefono: '',
    preferencia_mascota: 'Ambos',
    foto_perfil: ''
  });

  // Estados del formulario (solo se usan al activar "Editar perfil")
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [telefono, setTelefono] = useState('');
  const [preferencia, setPreferencia] = useState('Ambos');
  const [archivoFoto, setArchivoFoto] = useState(null);
  const [vistaPreviaFoto, setVistaPreviaFoto] = useState('');

  useEffect(() => {
    const cargarPerfil = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const usuarioGuardado = JSON.parse(localStorage.getItem('usuario') || '{}');
      const adoptanteId = obtenerIdAdoptante(token, usuarioGuardado);

      const prefInicial = normalizarPreferencia(
        localStorage.getItem('preferencia_mascota') || usuarioGuardado.preferencia_mascota
      );

      const inicial = {
        nombre_completo: usuarioGuardado.nombre_completo || usuarioGuardado.nombre || '',
        email: usuarioGuardado.email || '',
        telefono: usuarioGuardado.telefono || '',
        preferencia_mascota: prefInicial,
        foto_perfil: usuarioGuardado.foto_perfil || ''
      };

      setPerfilConfirmado(inicial);
      setNombreCompleto(inicial.nombre_completo);
      setTelefono(inicial.telefono);
      setPreferencia(prefInicial);
      setVistaPreviaFoto(resolverUrlFoto(inicial.foto_perfil, apiBase));
      setErrorImagen(false);

      if (!adoptanteId) {
        setCargando(false);
        return;
      }

      try {
        const res = await fetch(`${apiBase}/adoptantes/${adoptanteId}`, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          }
        });

        if (res.status === 401) {
          localStorage.removeItem('token');
          navigate('/login');
          return;
        }

        if (res.ok) {
          const data = await res.json();
          const perfil = data.datos || data;

          const prefReal = normalizarPreferencia(
            localStorage.getItem('preferencia_mascota') || perfil.preferencia_mascota
          );

          const datosReales = {
            nombre_completo: perfil.nombre_completo || perfil.nombre || '',
            email: perfil.email || usuarioGuardado.email || '',
            telefono: perfil.telefono || '',
            preferencia_mascota: prefReal,
            foto_perfil: perfil.foto_perfil || ''
          };

          setPerfilConfirmado(datosReales);
          setNombreCompleto(datosReales.nombre_completo);
          setTelefono(datosReales.telefono);
          setPreferencia(prefReal);
          setVistaPreviaFoto(resolverUrlFoto(datosReales.foto_perfil, apiBase));
          setErrorImagen(false);

          localStorage.setItem('usuario', JSON.stringify({
            ...usuarioGuardado,
            id: perfil.id,
            nombre: perfil.nombre_completo,
            nombre_completo: perfil.nombre_completo,
            email: datosReales.email,
            telefono: perfil.telefono,
            direccion: perfil.direccion,
            foto_perfil: perfil.foto_perfil,
            preferencia_mascota: prefReal
          }));
        }
      } catch (err) {
        console.error('Error al cargar perfil del adoptante:', err);
      } finally {
        setCargando(false);
      }
    };

    cargarPerfil();
  }, [apiBase, navigate]);

  const activarEdicion = () => {
    setNombreCompleto(perfilConfirmado.nombre_completo);
    setTelefono(perfilConfirmado.telefono);
    setPreferencia(normalizarPreferencia(perfilConfirmado.preferencia_mascota));
    setVistaPreviaFoto(resolverUrlFoto(perfilConfirmado.foto_perfil, apiBase));
    setArchivoFoto(null);
    setErrorImagen(false);
    setModoEdicion(true);
  };

  const cancelarEdicion = () => {
    setNombreCompleto(perfilConfirmado.nombre_completo);
    setTelefono(perfilConfirmado.telefono);
    setPreferencia(normalizarPreferencia(perfilConfirmado.preferencia_mascota));
    setVistaPreviaFoto(resolverUrlFoto(perfilConfirmado.foto_perfil, apiBase));
    setArchivoFoto(null);
    setErrorImagen(false);
    setModoEdicion(false);
  };

  const handleSeleccionarFoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArchivoFoto(file);
    setVistaPreviaFoto(URL.createObjectURL(file));
    setErrorImagen(false);
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    const usuarioGuardado = JSON.parse(localStorage.getItem('usuario') || '{}');
    const adoptanteId = obtenerIdAdoptante(token, usuarioGuardado);

    if (!adoptanteId) {
      toast.error('No se pudo identificar tu sesión. Inicia sesión nuevamente.');
      return;
    }

    setGuardando(true);
    const toastId = toast.loading('Guardando cambios...');

    try {
      const formData = new FormData();
      if (nombreCompleto.trim()) {
        formData.append('nombre_completo', nombreCompleto.trim());
      }
      if (telefono.trim()) {
        formData.append('telefono', telefono.trim());
      }
      if (preferencia) {
        formData.append('preferencia_mascota', preferencia);
      }
      if (archivoFoto) {
        formData.append('foto_perfil', archivoFoto);
      }

      const res = await fetch(`${apiBase}/adoptantes/${adoptanteId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'No se pudieron guardar los cambios.');
      }

      const actualizado = data.datos || data;
      const preferenciaFinal = normalizarPreferencia(preferencia || actualizado.preferencia_mascota);
      const fotoFinal =
        actualizado.foto_perfil ||
        (archivoFoto ? vistaPreviaFoto : perfilConfirmado.foto_perfil) ||
        '';

      const nuevosDatos = {
        nombre_completo: actualizado.nombre_completo || nombreCompleto.trim(),
        email: actualizado.email || perfilConfirmado.email || '',
        telefono: actualizado.telefono !== undefined ? actualizado.telefono : telefono.trim(),
        preferencia_mascota: preferenciaFinal,
        foto_perfil: fotoFinal
      };

      localStorage.setItem('preferencia_mascota', preferenciaFinal);
      setPerfilConfirmado(nuevosDatos);
      setNombreCompleto(nuevosDatos.nombre_completo);
      setTelefono(nuevosDatos.telefono);
      setPreferencia(preferenciaFinal);
      setVistaPreviaFoto(resolverUrlFoto(fotoFinal, apiBase));
      setArchivoFoto(null);
      setErrorImagen(false);
      setModoEdicion(false);

      localStorage.setItem('usuario', JSON.stringify({
        ...usuarioGuardado,
        id: actualizado.id || usuarioGuardado.id,
        nombre: nuevosDatos.nombre_completo,
        nombre_completo: nuevosDatos.nombre_completo,
        email: nuevosDatos.email,
        telefono: nuevosDatos.telefono,
        direccion: actualizado.direccion || usuarioGuardado.direccion,
        foto_perfil: actualizado.foto_perfil || usuarioGuardado.foto_perfil,
        preferencia_mascota: preferenciaFinal
      }));

      toast.success('¡Perfil actualizado!', { id: toastId });
    } catch (err) {
      console.error('Error al actualizar perfil:', err);
      toast.error(err.message || 'Error al guardar los cambios.', { id: toastId });
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-sky-100 font-extrabold text-pink-500">
        <div className="w-20 h-20 rounded-3xl bg-white border-2 border-pink-200 shadow-md flex items-center justify-center text-4xl animate-bounce">
          🐾
        </div>
        <p className="text-base">Cargando tu perfil...</p>
      </div>
    );
  }

  const fotoConfirmadaUrl = !errorImagen
    ? resolverUrlFoto(perfilConfirmado.foto_perfil, apiBase)
    : '';
  const nombreMostrar = perfilConfirmado.nombre_completo || 'Adoptante Huellita';
  const inicialNombre = nombreMostrar.trim().charAt(0).toUpperCase() || 'A';
  const preferenciaNormalizada = normalizarPreferencia(perfilConfirmado.preferencia_mascota);

  return (
    <div className="min-h-screen bg-sky-100 py-6 px-4 sm:px-8 lg:px-12 flex items-center justify-center font-sans text-slate-700">
      {/* Cuadrado principal grande */}
      <div className="w-full max-w-7xl min-h-[85vh] bg-white rounded-[2.5rem] border-2 border-pink-200 shadow-xl overflow-hidden flex flex-col">
        
        {/* ================= SECCIÓN SUPERIOR ROSADO PASTEL ================= */}
        <div className="bg-pink-200 border-b-2 border-pink-300 px-6 sm:px-12 lg:px-16 py-8 sm:py-10">
          {/* Barra superior dentro del rosado */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                if (modoEdicion) {
                  cancelarEdicion();
                } else {
                  navigate(RUTA_INICIO_ADOPTANTE, { replace: true });
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white hover:bg-sky-50 text-slate-700 hover:text-sky-600 border-2 border-sky-200 text-sm font-extrabold shadow-sm transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Volver
            </button>

            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sky-100 text-sky-800 border-2 border-sky-200 text-xs sm:text-sm font-extrabold shadow-sm">
              <PawPrint className="w-4 h-4 text-pink-500" />
              {modoEdicion ? 'Modo Edición' : 'Perfil Confirmado'}
            </span>
          </div>

          {/* Foto + Datos del usuario 100% dentro de la parte rosada */}
          {!modoEdicion ? (
            <div className="mt-8 sm:mt-10 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex flex-col md:flex-row items-center gap-6 sm:gap-8 text-center md:text-left">
                {/* Avatar grande con marco sólido celeste pastel */}
                <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-sky-200 p-2 border-4 border-white shadow-md shrink-0">
                  <div className="w-full h-full rounded-full bg-white overflow-hidden flex items-center justify-center">
                    {fotoConfirmadaUrl ? (
                      <img
                        src={fotoConfirmadaUrl}
                        alt={nombreMostrar}
                        onError={() => setErrorImagen(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-pink-100 flex items-center justify-center text-5xl font-black text-pink-500">
                        {inicialNombre}
                      </div>
                    )}
                  </div>
                </div>

                {/* Nombre, correo y etiquetas dentro del rosado */}
                <div>
                  <div className="flex items-center justify-center md:justify-start gap-2.5">
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-800 tracking-tight">
                      {nombreMostrar}
                    </h1>
                    <CheckCircle2 className="w-7 h-7 text-sky-500 fill-white shrink-0" />
                  </div>

                  {perfilConfirmado.email && (
                    <p className="text-sm sm:text-base lg:text-lg font-bold text-slate-700 mt-1.5 flex items-center justify-center md:justify-start gap-2">
                      <Mail className="w-4 h-4 sm:w-5 sm:h-5 text-pink-600 shrink-0" />
                      {perfilConfirmado.email}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                    <span className="px-4 py-1.5 rounded-full bg-white text-pink-600 border-2 border-pink-300 text-xs sm:text-sm font-extrabold">
                      Adoptante Verificado
                    </span>
                    <span className="px-4 py-1.5 rounded-full bg-sky-100 text-sky-800 border-2 border-sky-200 text-xs sm:text-sm font-extrabold capitalize">
                      Preferencia: {preferenciaNormalizada}
                    </span>
                  </div>
                </div>
              </div>

              {/* Botón Editar Perfil dentro del rosado */}
              <button
                type="button"
                onClick={activarEdicion}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-sky-400 hover:bg-sky-500 text-white font-extrabold text-sm sm:text-base shadow-md transition active:scale-95 cursor-pointer shrink-0"
              >
                <Edit3 className="w-5 h-5" />
                Editar perfil
              </button>
            </div>
          ) : (
            /* Cabecera de edición también 100% dentro de la parte rosada */
            <div className="mt-8 sm:mt-10 flex flex-col md:flex-row items-center gap-6 sm:gap-8 text-center md:text-left">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="relative group cursor-pointer shrink-0"
              >
                <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-sky-200 p-2 border-4 border-white shadow-md">
                  <div className="w-full h-full rounded-full bg-white overflow-hidden flex items-center justify-center">
                    {vistaPreviaFoto && !errorImagen ? (
                      <img
                        src={vistaPreviaFoto}
                        alt="Vista previa"
                        onError={() => setErrorImagen(true)}
                        className="w-full h-full object-cover group-hover:opacity-85 transition"
                      />
                    ) : (
                      <div className="w-full h-full bg-pink-100 flex items-center justify-center">
                        <User className="w-16 h-16 text-pink-400" />
                      </div>
                    )}
                  </div>
                </div>
                <span className="absolute bottom-2 right-2 w-11 h-11 rounded-full bg-sky-400 group-hover:bg-sky-500 text-white border-4 border-white flex items-center justify-center shadow-md transition">
                  <Camera className="w-5 h-5" />
                </span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleSeleccionarFoto}
                className="hidden"
              />

              <div>
                <h2 className="text-3xl sm:text-4xl font-black text-slate-800">
                  Editar mi información
                </h2>
                <p className="text-sm sm:text-base font-bold text-slate-700 mt-1">
                  Actualiza tu foto, teléfono o preferencia de mascota
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-white hover:bg-sky-50 text-sky-700 border-2 border-sky-200 text-xs sm:text-sm font-extrabold transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-pink-500" />
                  Cambiar foto de perfil
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ================= SECCIÓN INFERIOR BLANCA (DETALLES / FORMULARIO) ================= */}
        <div className="flex-1 bg-white px-6 sm:px-12 lg:px-16 py-8 sm:py-12 flex flex-col justify-between">
          {!modoEdicion ? (
            <>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-slate-400 mb-6">
                  Información confirmada de tu cuenta
                </h2>

                {/* Tarjetas grandes de información confirmada */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                  {/* Tarjeta 1: Teléfono (Celeste pastel sólido) */}
                  <div className="p-7 rounded-3xl bg-sky-100 border-2 border-sky-200 flex items-center gap-5">
                    <div className="w-16 h-16 rounded-2xl bg-white text-sky-500 border-2 border-sky-200 flex items-center justify-center shrink-0">
                      <Phone className="w-7 h-7" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
                        Teléfono de contacto
                      </p>
                      <p className="text-lg sm:text-xl font-black text-slate-800 truncate mt-1">
                        {perfilConfirmado.telefono || 'Sin teléfono'}
                      </p>
                    </div>
                  </div>

                  {/* Tarjeta 2: Correo (Rosado pastel sólido) */}
                  <div className="p-7 rounded-3xl bg-pink-100 border-2 border-pink-200 flex items-center gap-5">
                    <div className="w-16 h-16 rounded-2xl bg-white text-pink-500 border-2 border-pink-200 flex items-center justify-center shrink-0">
                      <Mail className="w-7 h-7" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-pink-700">
                        Correo registrado
                      </p>
                      <p className="text-lg sm:text-xl font-black text-slate-800 truncate mt-1">
                        {perfilConfirmado.email || 'Sin correo'}
                      </p>
                    </div>
                  </div>

                  {/* Tarjeta 3: Preferencia de mascota (Celeste pastel sólido) */}
                  <div className="p-7 rounded-3xl bg-sky-100 border-2 border-sky-200 flex items-center gap-5">
                    <div className="w-16 h-16 rounded-2xl bg-white text-pink-500 border-2 border-sky-200 flex items-center justify-center shrink-0">
                      {preferenciaNormalizada === 'Perros' ? (
                        <Dog className="w-8 h-8 text-sky-500" />
                      ) : preferenciaNormalizada === 'Gatos' ? (
                        <Cat className="w-8 h-8 text-pink-500" />
                      ) : (
                        <Heart className="w-8 h-8 text-pink-500 fill-pink-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
                        Buscando adoptar
                      </p>
                      <p className="text-lg sm:text-xl font-black text-slate-800 truncate mt-1 capitalize">
                        {preferenciaNormalizada}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Banner inferior sólido en rosado pastel */}
              <div className="mt-10 p-6 rounded-3xl bg-pink-100 border-2 border-pink-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
                <p className="text-sm sm:text-base font-bold text-pink-900">
                  Tus datos están confirmados y se compartirán automáticamente con las fundaciones al postular 🐾
                </p>
                <span className="px-5 py-2 rounded-xl bg-white text-pink-600 border-2 border-pink-200 text-xs sm:text-sm font-extrabold shrink-0">
                  Todo al día ✓
                </span>
              </div>
            </>
          ) : (
            /* ================= FORMULARIO DE EDICIÓN ================= */
            <form onSubmit={handleGuardar} className="space-y-8 flex-1 flex flex-col justify-between">
              <div className="space-y-8">
                {/* Inputs amplios */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-extrabold text-sky-700 uppercase tracking-wider mb-2">
                      Nombre Completo
                    </label>
                    <input
                      type="text"
                      value={nombreCompleto}
                      onChange={(e) => setNombreCompleto(e.target.value)}
                      placeholder="Tu nombre completo"
                      className="w-full px-5 py-4 rounded-2xl border-2 border-sky-200 bg-sky-50 text-base font-bold text-slate-800 focus:outline-none focus:border-pink-400 focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-pink-700 uppercase tracking-wider mb-2">
                      Teléfono de Contacto
                    </label>
                    <input
                      type="text"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="+56 9 1234 5678"
                      className="w-full px-5 py-4 rounded-2xl border-2 border-pink-200 bg-pink-50 text-base font-bold text-slate-800 focus:outline-none focus:border-sky-400 focus:bg-white transition"
                    />
                  </div>
                </div>

                {/* Preferencias de adopción en bloque sólido */}
                <div className="bg-sky-100 border-2 border-sky-200 rounded-3xl p-6 sm:p-8">
                  <div className="flex items-center gap-2 font-extrabold text-slate-800 text-base sm:text-lg">
                    <Heart className="w-5 h-5 text-pink-500 fill-pink-500" />
                    ¿Qué tipo de mascota te interesa adoptar?
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 mb-5">
                    Selecciona una opción para personalizar tu perfil.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      {
                        id: 'Perros',
                        label: 'Perros',
                        icono: <Dog className="w-7 h-7 text-sky-500" />,
                        estiloActivo: 'bg-sky-200 border-sky-400 text-sky-900'
                      },
                      {
                        id: 'Gatos',
                        label: 'Gatos',
                        icono: <Cat className="w-7 h-7 text-pink-500" />,
                        estiloActivo: 'bg-pink-200 border-pink-400 text-pink-900'
                      },
                      {
                        id: 'Ambos',
                        label: 'Ambos',
                        icono: (
                          <div className="flex items-center gap-1">
                            <Dog className="w-6 h-6 text-sky-500" />
                            <Cat className="w-6 h-6 text-pink-500" />
                          </div>
                        ),
                        estiloActivo: 'bg-pink-200 border-pink-400 text-pink-900'
                      }
                    ].map((opcion) => {
                      const activo = preferencia.toLowerCase() === opcion.id.toLowerCase();
                      return (
                        <button
                          key={opcion.id}
                          type="button"
                          onClick={() => setPreferencia(opcion.id)}
                          className={`py-5 px-4 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 transition cursor-pointer ${
                            activo
                              ? `${opcion.estiloActivo} shadow-md`
                              : 'bg-white border-sky-200 text-slate-600 hover:border-pink-300'
                          }`}
                        >
                          {opcion.icono}
                          <span className="text-sm font-extrabold">{opcion.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Botones Cancelar y Confirmar */}
              <div className="flex flex-col-reverse sm:flex-row gap-4 pt-4">
                <button
                  type="button"
                  onClick={cancelarEdicion}
                  disabled={guardando}
                  className="flex-1 py-4 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-800 border-2 border-sky-200 font-extrabold text-base transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <X className="w-5 h-5" />
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 py-4 rounded-2xl bg-pink-400 hover:bg-pink-500 text-white font-extrabold text-base shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-5 h-5" />
                  {guardando ? 'Guardando...' : 'Confirmar cambios'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}