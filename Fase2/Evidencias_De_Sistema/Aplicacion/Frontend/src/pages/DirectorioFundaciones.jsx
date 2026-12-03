import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  ArrowRight,
  Search,
  User,
  LogOut,
  Sparkles,
  HeartHandshake,
  Dog,
  Cat,
  Heart
} from 'lucide-react';

export default function DirectorioFundaciones() {
  const navigate = useNavigate();
  const [fundaciones, setFundaciones] = useState([]);
  const [animalesPorRefugio, setAnimalesPorRefugio] = useState({});
  const [postulaciones, setPostulaciones] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);

  // Estados y referencia para el menú desplegable del usuario
  const [menuPerfilAbierto, setMenuPerfilAbierto] = useState(false);
  const [errorFotoUsuario, setErrorFotoUsuario] = useState(false);
  const menuPerfilRef = useRef(null);

  const [usuario, setUsuario] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('usuario') || '{}');
    } catch {
      return {};
    }
  });

  // Preferencia activa del adoptante ('Perros', 'Gatos' o 'Ambos')
  const [preferenciaActiva, setPreferenciaActiva] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem('usuario') || '{}');
      return u.preferencia_mascota || 'Ambos';
    } catch {
      return 'Ambos';
    }
  });

  const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

  const formatearUrlImagen = (ruta) => {
    if (!ruta || typeof ruta !== 'string') return '';
    if (ruta.startsWith('http://') || ruta.startsWith('https://')) return ruta;
    const limpia = ruta.replace(/\\/g, '/').replace(/^\/+/, '');
    return limpia.startsWith('uploads/') ? `${apiBase}/${limpia}` : `${apiBase}/uploads/${limpia}`;
  };

  const rawFotoUsuario =
    usuario.foto_perfil ||
    usuario.foto_adoptante ||
    usuario.foto ||
    usuario.avatar ||
    usuario.imagen ||
    '';

  const fotoUsuarioUrl = !errorFotoUsuario ? formatearUrlImagen(rawFotoUsuario) : '';
  const nombreUsuario = usuario.nombre_completo || usuario.nombre || 'Adoptante';
  const inicialUsuario = nombreUsuario.trim().charAt(0).toUpperCase() || 'A';

  // Cerrar el menú al hacer clic fuera
  useEffect(() => {
    const handleClickFuera = (event) => {
      if (menuPerfilRef.current && !menuPerfilRef.current.contains(event.target)) {
        setMenuPerfilAbierto(false);
      }
    };

    document.addEventListener('mousedown', handleClickFuera);
    return () => document.removeEventListener('mousedown', handleClickFuera);
  }, []);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const token = localStorage.getItem('token');
        const headersAuth = {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        };

        // 1. Cargar todas las fundaciones
        const resFundaciones = await fetch(`${apiBase}/refugios`, { headers: headersAuth });
        let listaFundaciones = [];

        if (resFundaciones.ok) {
          const data = await resFundaciones.json();
          listaFundaciones = Array.isArray(data)
            ? data
            : (data.datos || data.refugios || data.data || []);
          setFundaciones(listaFundaciones);
        }

        // 2. Consultar el catálogo de animales de cada fundación (/animales/catalogo/:refugioId)
        if (listaFundaciones.length > 0) {
          const catalogos = await Promise.all(
            listaFundaciones.map(async (f) => {
              const idRefugio = f.id || f._id;
              try {
                const resCat = await fetch(`${apiBase}/animales/catalogo/${idRefugio}`, {
                  headers: headersAuth
                });
                if (resCat.ok) {
                  const dataCat = await resCat.json();
                  return [String(idRefugio), dataCat.animales || []];
                }
              } catch (err) {
                console.error(`Error cargando catálogo de fundación ${idRefugio}:`, err);
              }
              return [String(idRefugio), []];
            })
          );

          setAnimalesPorRefugio(Object.fromEntries(catalogos));
        }

        // 3. Sincronizar perfil actualizado del adoptante y sus postulaciones
        if (token) {
          const usuarioGuardado = JSON.parse(localStorage.getItem('usuario') || '{}');
          let adoptanteId = usuarioGuardado?.id;

          if (!adoptanteId) {
            try {
              adoptanteId = JSON.parse(atob(token.split('.')[1]))?.id;
            } catch {
              adoptanteId = null;
            }
          }

          const promesasUsuario = [
            fetch(`${apiBase}/postulaciones`, { headers: headersAuth })
          ];

          if (adoptanteId) {
            promesasUsuario.push(
              fetch(`${apiBase}/adoptantes/${adoptanteId}`, { headers: headersAuth })
            );
          }

          const [resPostulaciones, resPerfil] = await Promise.all(promesasUsuario);

          if (resPostulaciones?.ok) {
            const dataPost = await resPostulaciones.json();
            const listaPost = Array.isArray(dataPost) ? dataPost : (dataPost.datos || []);
            setPostulaciones(listaPost);
          }

          if (resPerfil?.ok) {
            const dataPerfil = await resPerfil.json();
            const perfilReal = dataPerfil.datos || dataPerfil;
            const prefReal =
              perfilReal.preferencia_mascota ||
              usuarioGuardado.preferencia_mascota ||
              'Ambos';

            setPreferenciaActiva(prefReal);
            const usuarioActualizado = {
              ...usuarioGuardado,
              ...perfilReal,
              preferencia_mascota: prefReal
            };
            setUsuario(usuarioActualizado);
            localStorage.setItem('usuario', JSON.stringify(usuarioActualizado));
          }
        }
      } catch (error) {
        console.error('Error al cargar datos:', error);
      } finally {
        setCargando(false);
      }
    };

    cargarDatos();
  }, [apiBase]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    localStorage.removeItem('preferencia_mascota');
    window.location.href = '/login';
  };

  // Verifica si una fundación tiene mascotas disponibles según la preferencia ('Perros', 'Gatos' o 'Ambos')
  const fundacionCumplePreferencia = (fundacion) => {
    const pref = String(preferenciaActiva || 'Ambos').toLowerCase().trim();
    if (pref === 'ambos') return true;

    const idRefugio = String(fundacion.id || fundacion._id);
    const mascotasRefugio = animalesPorRefugio[idRefugio] || [];

    return mascotasRefugio.some((animal) => {
      const estado = String(animal.estado || 'Disponible').toLowerCase().trim();
      const estaDisponible = estado !== 'adoptado' && estado !== 'adoptada';
      if (!estaDisponible) return false;

      const especie = String(animal.especie || '').toLowerCase().trim();
      if (pref.startsWith('perr')) {
        return especie === 'perro' || especie.startsWith('perr');
      }
      if (pref.startsWith('gat')) {
        return especie === 'gato' || especie.startsWith('gat');
      }
      return true;
    });
  };

  const fundacionesFiltradas = Array.isArray(fundaciones)
    ? fundaciones.filter((f) => {
        const coincideTexto =
          f.nombre_organizacion?.toLowerCase().includes(busqueda.toLowerCase()) ||
          f.direccion?.toLowerCase().includes(busqueda.toLowerCase());

        return coincideTexto && fundacionCumplePreferencia(f);
      })
    : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-sky-50 to-purple-50 font-sans text-slate-700 relative overflow-hidden">
      
      {/* Elementos decorativos de fondo cute */}
      <div className="absolute top-10 left-10 text-5xl opacity-15 pointer-events-none animate-bounce hidden md:block">🐾</div>
      <div className="absolute top-1/3 right-12 text-6xl opacity-15 pointer-events-none hidden md:block">✨</div>
      <div className="absolute bottom-20 left-20 text-5xl opacity-15 pointer-events-none hidden md:block">🦴</div>

      {/* Barra de Navegación del Adoptante */}
      <header className="bg-white/85 backdrop-blur-md border-b border-pink-100 sticky top-0 z-30 px-4 md:px-6 py-3 md:py-4 shadow-sm">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-2 md:gap-4">
          
          <div 
            className="flex items-center gap-2 md:gap-2.5 cursor-pointer group shrink-0" 
            onClick={() => navigate('/fundaciones')}
          >
            <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl md:rounded-2xl bg-pink-100 flex items-center justify-center text-lg md:text-xl shadow-inner group-hover:scale-110 transition-transform">
              🐾
            </div>
            <h1 className="text-base md:text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-purple-500 truncate hidden sm:block">
              Huellita Segura
            </h1>
          </div>

          <div className="flex items-center gap-2.5 md:gap-3.5">
            {/* Botón Mis Postulaciones */}
            <button
              onClick={() => {
                if (postulaciones.length > 0) {
                  navigate(`/mis-postulaciones/${postulaciones[0].id}`);
                } else {
                  alert("Aún no has enviado ninguna postulación.");
                }
              }}
              className="flex items-center gap-1.5 md:gap-2 p-2 md:px-4 md:py-2.5 rounded-xl md:rounded-2xl bg-purple-100 text-purple-700 font-bold text-xs hover:bg-purple-200 transition shadow-sm active:scale-95 relative cursor-pointer"
              title="Mis Postulaciones"
            >
              <HeartHandshake className="w-4 h-4" />
              <span className="hidden md:inline">Mis Postulaciones</span>
              {postulaciones.length > 0 && (
                <span className="absolute -top-1 -right-1 md:relative md:top-auto md:right-auto bg-purple-600 text-white text-[9px] md:text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                  {postulaciones.length}
                </span>
              )}
            </button>

            {/* Avatar Circular del Usuario + Menú Desplegable */}
            <div className="relative" ref={menuPerfilRef}>
              <button
                type="button"
                onClick={() => setMenuPerfilAbierto((prev) => !prev)}
                className="w-9 h-9 md:w-11 md:h-11 rounded-full overflow-hidden border-2 border-pink-300 bg-gradient-to-br from-pink-400 to-purple-500 text-white font-extrabold text-sm md:text-base flex items-center justify-center shadow-sm hover:scale-105 hover:ring-4 hover:ring-pink-100 transition-all cursor-pointer shrink-0"
                title={nombreUsuario}
                aria-label="Menú de usuario"
              >
                {fotoUsuarioUrl ? (
                  <img
                    src={fotoUsuarioUrl}
                    alt={nombreUsuario}
                    onError={() => setErrorFotoUsuario(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{inicialUsuario}</span>
                )}
              </button>

              {menuPerfilAbierto && (
                <div className="absolute right-0 mt-2.5 w-52 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border-2 border-pink-100 py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-pink-50">
                    <p className="text-xs font-extrabold text-slate-800 truncate">
                      {nombreUsuario}
                    </p>
                    {usuario.email && (
                      <p className="text-[11px] text-slate-400 truncate">
                        {usuario.email}
                      </p>
                    )}
                  </div>

                  <div className="p-1.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuPerfilAbierto(false);
                        navigate('/perfil-adoptante');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-pink-50 hover:text-pink-600 transition cursor-pointer"
                    >
                      <User className="w-4 h-4 text-pink-500 shrink-0" />
                      <span>Mi Perfil</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuPerfilAbierto(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Cerrar Sesión</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="max-w-6xl mx-auto p-4 sm:p-6 md:p-12 relative z-10">

        {/* Hero / Encabezado del Directorio */}
        <div className="text-center mb-8 md:mb-12 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-full bg-pink-100 text-pink-600 font-extrabold text-[10px] md:text-xs mb-3 md:mb-4 shadow-sm">
            <Sparkles className="w-3 h-3 md:w-4 md:h-4" />
            <span>Red de Refugios Aliados</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold text-slate-800 tracking-tight mb-3 md:mb-4">
            Encuentra tu nuevo compañero 💖
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm md:text-base font-medium px-2">
            Explora las fundaciones registradas y descubre patitas esperando un hogar lleno de amor.
          </p>

          {/* Buscador */}
          <div className="relative mt-6 md:mt-8 max-w-lg mx-auto">
            <Search className="w-4 h-4 md:w-5 md:h-5 absolute left-4 md:left-5 top-1/2 transform -translate-y-1/2 text-pink-400" />
            <input
              type="text"
              placeholder="Busca por nombre o ciudad..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-10 md:pl-14 pr-4 md:pr-6 py-3 md:py-4 rounded-2xl md:rounded-3xl border-2 border-pink-100 bg-white shadow-lg shadow-pink-100/50 outline-none focus:border-pink-400 focus:ring-4 focus:ring-pink-100 text-xs md:text-sm font-medium transition-all"
            />
          </div>

          {/* Indicador del filtro activo según el perfil */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-sky-100 border border-sky-200 text-sky-800 text-xs font-extrabold">
              {preferenciaActiva.toLowerCase().startsWith('perr') ? (
                <Dog className="w-3.5 h-3.5 text-sky-600" />
              ) : preferenciaActiva.toLowerCase().startsWith('gat') ? (
                <Cat className="w-3.5 h-3.5 text-pink-500" />
              ) : (
                <Heart className="w-3.5 h-3.5 text-pink-500 fill-pink-500" />
              )}
              <span>Mostrando fundaciones con: {preferenciaActiva}</span>
            </span>

            <button
              type="button"
              onClick={() => navigate('/perfil-adoptante')}
              className="text-xs font-extrabold text-pink-600 hover:text-pink-700 underline underline-offset-2 cursor-pointer"
            >
              Cambiar preferencia
            </button>
          </div>
        </div>

        {/* Tarjetas de Fundaciones */}
        {cargando ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white/60 backdrop-blur-sm rounded-[2rem] md:rounded-[2.5rem] border-2 border-pink-100 p-5 md:p-6 h-72 md:h-80 animate-pulse flex flex-col justify-between">
                <div>
                  <div className="h-20 md:h-24 bg-pink-100 rounded-xl md:rounded-2xl mb-5 md:mb-6"></div>
                  <div className="h-5 md:h-6 bg-slate-200 rounded-xl w-3/4 mb-4"></div>
                  <div className="space-y-2">
                    <div className="h-3 md:h-4 bg-slate-100 rounded-lg w-full"></div>
                    <div className="h-3 md:h-4 bg-slate-100 rounded-lg w-2/3"></div>
                  </div>
                </div>
                <div className="h-10 md:h-12 bg-pink-100 rounded-xl md:rounded-2xl"></div>
              </div>
            ))}
          </div>
        ) : fundacionesFiltradas.length === 0 ? (
          <div className="text-center py-12 md:py-16 bg-white/80 backdrop-blur-sm rounded-[2rem] md:rounded-[2.5rem] border-2 border-pink-100 shadow-xl max-w-md mx-auto p-6 md:p-8">
            <div className="text-4xl md:text-5xl mb-3">😿</div>
            <p className="font-bold text-slate-700 text-base md:text-lg">
              No encontramos fundaciones con {preferenciaActiva.toLowerCase()}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              {busqueda
                ? 'Prueba limpiando tu búsqueda o cambiando tu preferencia en tu perfil.'
                : 'Actualmente no hay fundaciones con esa especie disponible.'}
            </p>
            {preferenciaActiva.toLowerCase() !== 'ambos' && (
              <button
                type="button"
                onClick={() => navigate('/perfil-adoptante')}
                className="mt-4 px-5 py-2.5 rounded-2xl bg-pink-400 hover:bg-pink-500 text-white text-xs font-extrabold transition cursor-pointer"
              >
                Actualizar preferencia en Mi Perfil
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {fundacionesFiltradas.map((fundacion) => {
              const colorBase = fundacion.color_principal || '#F472B6';

              return (
                <div
                  key={fundacion.id || fundacion._id}
                  className="bg-white/95 backdrop-blur-sm rounded-[2rem] md:rounded-[2.5rem] shadow-xl hover:shadow-2xl transition-all duration-300 border-2 overflow-hidden flex flex-col justify-between group hover:-translate-y-1 md:hover:-translate-y-2"
                  style={{ borderColor: `${colorBase}40` }}
                >
                  <div>
                    <div
                      className="h-24 md:h-28 p-4 md:p-5 relative flex items-center justify-between"
                      style={{ backgroundColor: colorBase }}
                    >
                      <div className="absolute inset-0 bg-black/5"></div>
                      <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl md:rounded-3xl bg-white shadow-lg border-2 md:border-4 border-white flex items-center justify-center absolute -bottom-6 md:-bottom-8 left-5 md:left-6 overflow-hidden group-hover:scale-105 transition-transform">
                        {fundacion.logo_url || fundacion.logo ? (
                          <img
                            src={formatearUrlImagen(fundacion.logo_url || fundacion.logo)}
                            alt={fundacion.nombre_organizacion}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Building2 className="w-7 h-7 md:w-9 md:h-9" style={{ color: colorBase }} />
                        )}
                      </div>
                    </div>

                    <div className="pt-8 md:pt-10 px-5 md:px-7 pb-5 md:pb-6">
                      <h3 className="text-lg md:text-xl font-extrabold text-slate-800 mb-2 truncate">
                        {fundacion.nombre_organizacion}
                      </h3>

                      {/* Descripción / Historia de la fundación */}
                      {(fundacion.historia || fundacion.descripcion) && (
                        <p className="text-xs md:text-[13px] text-slate-500 leading-relaxed mb-4 line-clamp-3">
                          {fundacion.historia || fundacion.descripcion}
                        </p>
                      )}

                      <div className="space-y-2 text-[11px] md:text-xs font-medium text-slate-600 mb-4 md:mb-6">
                        {fundacion.direccion && (
                          <div 
                            className="flex items-center gap-2 p-2 md:p-2.5 rounded-xl transition-all"
                            style={{ backgroundColor: `${colorBase}15` }}
                          >
                            <MapPin className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" style={{ color: colorBase }} />
                            <span className="truncate">{fundacion.direccion}</span>
                          </div>
                        )}
                        {fundacion.telefono && (
                          <div 
                            className="flex items-center gap-2 p-2 md:p-2.5 rounded-xl transition-all"
                            style={{ backgroundColor: `${colorBase}15` }}
                          >
                            <Phone className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" style={{ color: colorBase }} />
                            <span>{fundacion.telefono}</span>
                          </div>
                        )}
                        {fundacion.email_contacto && (
                          <div 
                            className="flex items-center gap-2 p-2 md:p-2.5 rounded-xl transition-all"
                            style={{ backgroundColor: `${colorBase}15` }}
                          >
                            <Mail className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0" style={{ color: colorBase }} />
                            <span className="truncate">{fundacion.email_contacto}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-5 md:p-7 pt-0">
                    <button
                      onClick={() => navigate(`/catalogo-adoptante?fundacion=${fundacion.id || fundacion._id}`)}
                      className="w-full py-3 md:py-3.5 px-4 md:px-5 rounded-xl md:rounded-2xl font-extrabold text-white text-[11px] md:text-sm flex items-center justify-center gap-2 shadow-md transition-all hover:opacity-95 active:scale-95 group-hover:shadow-lg cursor-pointer"
                      style={{ backgroundColor: colorBase }}
                    >
                      <span className="truncate">Ver Mascotas Disponibles</span>
                      <ArrowRight className="w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 group-hover:translate-x-1 transition-transform" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}