import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { X, Scale, FileText, Shield, CheckCircle, ChevronDown } from 'lucide-react';

const REGIONES_CHILE = [
  'Arica y Parinacota',
  'Tarapacá',
  'Antofagasta',
  'Atacama',
  'Coquimbo',
  'Valparaíso',
  'Metropolitana de Santiago',
  "Libertador General Bernardo O'Higgins",
  'Maule',
  'Ñuble',
  'Biobío',
  'La Araucanía',
  'Los Ríos',
  'Los Lagos',
  'Aysén del General Carlos Ibáñez del Campo',
  'Magallanes y de la Antártica Chilena'
];

const FOTOS_MEMORIA = [
  { src: '/memoria/gato1.jpg', alt: 'Homenaje 1', position: 'center 35%' },
  { src: '/memoria/gato2.jpg', alt: 'Homenaje 2', position: 'center 30%' },
  { src: '/memoria/gato3.jpg', alt: 'Homenaje 3', position: 'center 45%' },
  { src: '/memoria/gato4.jpg', alt: 'Homenaje 4', position: 'center 35%' },
  { src: '/memoria/gato5.jpg', alt: 'Homenaje 5', position: 'center 40%' },
  { src: '/memoria/gato6.jpg', alt: 'Homenaje 6', position: 'center 45%' },
  { src: '/memoria/gato7.jpg', alt: 'Homenaje 7', position: 'center 50%' },
];

export default function Registro() {
  const navigate = useNavigate();

  // Tipo de cuenta: 'adoptante' o 'fundacion'
  const [tipoCuenta, setTipoCuenta] = useState('adoptante');

  // Carrusel homenaje
  const [fotoActual, setFotoActual] = useState(0);
  const [pausarCarrusel, setPausarCarrusel] = useState(false);

  useEffect(() => {
    if (tipoCuenta !== 'adoptante' || pausarCarrusel) return;

    const intervalo = setInterval(() => {
      setFotoActual((prev) => (prev + 1) % FOTOS_MEMORIA.length);
    }, 4500);

    return () => clearInterval(intervalo);
  }, [tipoCuenta, pausarCarrusel]);

  // Datos Compartidos
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [telefono, setTelefono] = useState('');
  const [region, setRegion] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Estados para los Términos y Leyes
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [aceptaLeyes, setAceptaLeyes] = useState(false);

  // Estado para controlar el Modal Legal
  const [modalLegal, setModalLegal] = useState({ abierto: false, seccion: 'terminos' });

  // Datos Adoptante
  const [nombreAdoptante, setNombreAdoptante] = useState('');
  const [apellidoAdoptante, setApellidoAdoptante] = useState('');
  const [rutAdoptante, setRutAdoptante] = useState('');
  const [rutAdoptanteError, setRutAdoptanteError] = useState('');
  const [direccionAdoptante, setDireccionAdoptante] = useState('');

  // Datos Fundación
  const [nombreOrg, setNombreOrg] = useState('');
  const [rut, setRut] = useState('');
  const [rutError, setRutError] = useState('');
  const [direccion, setDireccion] = useState('');

  // Personalización Fundación
  const [logo, setLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [colorPrincipal, setColorPrincipal] = useState('#F9A8D4');
  const [colorSecundario, setColorSecundario] = useState('#93C5FD');

  const [loading, setLoading] = useState(false);

  // Formateador de RUT automático para Fundaciones
  const handleRutChange = (e) => {
    let value = e.target.value.replace(/[^0-9kK]/g, '').toUpperCase();
    if (value.length === 0) {
      setRut('');
      setRutError('');
      return;
    }
    if (value.length > 9) value = value.slice(0, 9);
    if (value.length > 1) {
      let body = value.slice(0, -1);
      let dv = value.slice(-1);
      body = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      setRut(`${body}-${dv}`);
    } else {
      setRut(value);
    }
    setRutError('');
  };

  // Formateador de RUT automático para Adoptantes
  const handleRutAdoptanteChange = (e) => {
    let value = e.target.value.replace(/[^0-9kK]/g, '').toUpperCase();
    if (value.length === 0) {
      setRutAdoptante('');
      setRutAdoptanteError('');
      return;
    }
    if (value.length > 9) value = value.slice(0, 9);
    if (value.length > 1) {
      let body = value.slice(0, -1);
      let dv = value.slice(-1);
      body = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      setRutAdoptante(`${body}-${dv}`);
    } else {
      setRutAdoptante(value);
    }
    setRutAdoptanteError('');
  };

  // Validación Módulo 11 (RUT chileno real)
  const validateRUT = (rutInput) => {
    if (!rutInput) return false;
    const cleanRUT = rutInput.replace(/[^0-9K]/gi, '').toUpperCase();
    if (cleanRUT.length < 8) return false;
    const body = cleanRUT.slice(0, -1);
    const dv = cleanRUT.slice(-1);
    let sum = 0;
    let multiplier = 2;
    for (let i = body.length - 1; i >= 0; i--) {
      sum += parseInt(body.charAt(i), 10) * multiplier;
      multiplier = multiplier < 7 ? multiplier + 1 : 2;
    }
    const expectedDv = 11 - (sum % 11);
    const calculatedDv = expectedDv === 11 ? '0' : expectedDv === 10 ? 'K' : expectedDv.toString();
    return dv === calculatedDv;
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setLogo(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const abrirModalLegal = (seccion, e) => {
    e.preventDefault();
    setModalLegal({ abierto: true, seccion });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setPasswordError('Las contraseñas no coinciden');
      return;
    }

    if (!region) {
      toast.error('Debes seleccionar una región.');
      return;
    }

    if (!aceptaTerminos || !aceptaLeyes) {
      toast.error('Debes aceptar los Términos y Condiciones y las Leyes Chilenas vigentes para registrarte.');
      return;
    }

    if (tipoCuenta === 'adoptante') {
      if (!validateRUT(rutAdoptante)) {
        setRutAdoptanteError('RUT inválido. Verifica el formato y dígito verificador.');
        return;
      }
    }

    if (tipoCuenta === 'fundacion') {
      if (!validateRUT(rut)) {
        setRutError('RUT inválido. Verifica el formato y dígito verificador.');
        return;
      }
    }

    setLoading(true);
    const toastId = toast.loading('Procesando registro...');

    try {
      if (tipoCuenta === 'fundacion') {
        const formData = new FormData();
        formData.append('nombre_organizacion', nombreOrg);
        formData.append('rut', rut);
        formData.append('email_contacto', correo);
        formData.append('password', password);
        formData.append('telefono', telefono);
        formData.append('region', region);
        formData.append('direccion', direccion);
        formData.append('color_principal', colorPrincipal);
        formData.append('color_secundario', colorSecundario);
        if (logo) formData.append('logo', logo);

        const respuesta = await fetch(`${import.meta.env.VITE_API_URL}/refugios`, {
          method: 'POST',
          body: formData
        });

        const data = await respuesta.json();

        if (!respuesta.ok) throw new Error(data.error || 'Error al registrar fundación');

        localStorage.removeItem('token');
        localStorage.removeItem('usuario');

        const usuarioFallback = {
          nombre_completo: `${nombreAdoptante} ${apellidoAdoptante}`,
          rut: rutAdoptante,
          email: correo,
          telefono,
          region,
          direccion: direccionAdoptante,
          rol: 'adoptante'
        };

        if (data.token) {
          localStorage.setItem('token', data.token);
        }
        localStorage.setItem('usuario', JSON.stringify(data.usuario || usuarioFallback));

        toast.success('¡Cuenta de adoptante creada con éxito! Configurando preferencias...', { id: toastId });
        setTimeout(() => navigate('/preferencias-adoptante', { replace: true }), 1500);
        
      } else {
        const adoptanteData = {
          nombre_completo: `${nombreAdoptante} ${apellidoAdoptante}`,
          rut: rutAdoptante,
          email: correo,
          password: password,
          telefono: telefono,
          region: region,
          direccion: direccionAdoptante
        };

        const respuesta = await fetch(`${import.meta.env.VITE_API_URL}/adoptantes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(adoptanteData)
        });

        const data = await respuesta.json();

        if (!respuesta.ok) throw new Error(data.error || 'Hubo un error al registrar el adoptante');

        localStorage.removeItem('token');
        localStorage.removeItem('usuario');

        if (data.token) {
          localStorage.setItem('token', data.token);
          localStorage.setItem('usuario', JSON.stringify(data.usuario || adoptanteData));
        } else {
          localStorage.setItem('usuario', JSON.stringify(adoptanteData));
        }

        toast.success('¡Cuenta de adoptante creada con éxito! Configurando preferencias...', { id: toastId });
        setTimeout(() => navigate('/preferencias-adoptante'), 1500);
      }
    } catch (error) {
      console.error('Error al registrar:', error);
      toast.error(error.message, { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-3 sm:p-6 font-sans text-slate-700 relative overflow-x-hidden">
      {/* 🏛️ MODAL LEGAL DINÁMICO */}
      {modalLegal.abierto && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl relative">
            <button
              onClick={() => setModalLegal({ abierto: false, seccion: 'terminos' })}
              className="absolute right-5 top-5 p-2 bg-slate-100 text-slate-500 rounded-full hover:bg-slate-200 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-6 md:p-8 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3 mb-2">
                <Scale className="w-8 h-8 text-pink-500" />
                <h2 className="text-xl md:text-2xl font-extrabold text-slate-800">Marco Legal y Términos</h2>
              </div>
              <p className="text-sm text-slate-500">Transparencia y responsabilidades en Huellita Segura.</p>
            </div>

            <div className="p-6 md:p-8 overflow-y-auto space-y-8 custom-scrollbar">
              {/* Sección Términos y Datos */}
              <div className={modalLegal.seccion === 'terminos' ? 'opacity-100' : 'opacity-60'}>
                <div className="flex items-center gap-2 mb-3 text-pink-500">
                  <Shield className="w-5 h-5" />
                  <h3 className="font-bold text-slate-800 text-lg">Términos de Uso y Privacidad</h3>
                </div>
                <ul className="space-y-3 text-sm text-slate-600 bg-slate-50 p-5 rounded-2xl">
                  <li>
                    <strong>Uso de la Plataforma:</strong> Huellita Segura actúa como intermediario tecnológico. Toda información proporcionada debe ser verídica.
                  </li>
                  <li>
                    <strong>Ley 19.628 (Protección de Datos):</strong> Tus datos personales (RUT, dirección, ingresos) son encriptados y compartidos <span className="underline">únicamente</span> con la fundación al momento de postular.
                  </li>
                  <li>
                    <strong>Ley 21.719 (Ciberseguridad):</strong> Implementamos estándares de seguridad para evitar accesos no autorizados a tu información.
                  </li>
                </ul>
              </div>

              {/* Sección Tenencia Responsable y Contratos */}
              <div className={modalLegal.seccion === 'leyes' ? 'opacity-100' : 'opacity-60'}>
                <div className="flex items-center gap-2 mb-3 text-pink-500">
                  <FileText className="w-5 h-5" />
                  <h3 className="font-bold text-slate-800 text-lg">Legislación Vigente</h3>
                </div>
                <ul className="space-y-3 text-sm text-slate-600 bg-slate-50 p-5 rounded-2xl">
                  <li>
                    <strong>Ley 21.020 (Tenencia Responsable):</strong> Conocida como &quot;Ley Cholito&quot;. Obliga a registrar a la mascota, proporcionarle alimento, hogar y buen trato, además de cuidados veterinarios indispensables y no someterla a sufrimientos.
                  </li>
                  <li>
                    <strong>Prohibición de Abandono:</strong> El abandono animal es considerado maltrato y sancionado penalmente bajo el Código Penal.
                  </li>
                  <li>
                    <strong>Ley 19.799 (Documentos Electrónicos):</strong> Al marcar las casillas de aceptación y al firmar un contrato de adopción digital en esta plataforma, reconoces su total validez jurídica y legal como si fuera un documento físico.
                  </li>
                </ul>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 shrink-0 bg-slate-50 rounded-b-3xl">
              <button
                onClick={() => setModalLegal({ abierto: false, seccion: 'terminos' })}
                className="w-full py-3.5 bg-pink-500 hover:bg-pink-600 text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-5 h-5" /> He leído y comprendido
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl w-full bg-white rounded-3xl shadow-xl overflow-hidden flex flex-col lg:flex-row min-h-150">
        <div className="w-full lg:w-3/5 p-5 sm:p-8 lg:p-12 lg:overflow-y-auto lg:max-h-[90vh]">
          <div className="flex justify-between items-center mb-6 sm:mb-8">
            <div className="flex items-center gap-2">
              <span className="text-pink-400 text-2xl">🐾</span>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Huellita Segura</h1>
            </div>
            <Link to="/login" className="text-sm text-pink-400 hover:underline font-medium">
              Ya tengo cuenta
            </Link>
          </div>

          <div className="flex p-1 bg-slate-100 rounded-xl mb-6 sm:mb-8">
            <button
              type="button"
              onClick={() => {
                setTipoCuenta('adoptante');
                setPasswordError('');
                setRutError('');
                setRutAdoptanteError('');
              }}
              className={`flex-1 py-3 text-sm font-bold rounded-lg transition-all ${
                tipoCuenta === 'adoptante'
                  ? 'bg-white shadow-sm text-pink-500'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Quiero Adoptar
            </button>
            <button
              type="button"
              onClick={() => {
                setTipoCuenta('fundacion');
                setPasswordError('');
                setRutError('');
                setRutAdoptanteError('');
              }}
              className={`flex-1 py-3 text-sm font-bold rounded-lg transition-all ${
                tipoCuenta === 'fundacion'
                  ? 'bg-white shadow-sm text-pink-500'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Soy una Fundación
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {tipoCuenta === 'adoptante' && (
              <div className="animate-fadeIn">
                <h2 className="text-lg font-semibold text-slate-700 mb-4 border-b pb-2">Tus Datos Personales</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder="👤 Nombre"
                    value={nombreAdoptante}
                    onChange={(e) => setNombreAdoptante(e.target.value)}
                    className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm"
                    required
                  />
                  <input
                    type="text"
                    placeholder="👤 Apellido"
                    value={apellidoAdoptante}
                    onChange={(e) => setApellidoAdoptante(e.target.value)}
                    className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm"
                    required
                  />

                  <div className="w-full md:col-span-2">
                    <input
                      type="text"
                      placeholder="📄 RUT (Ej. 12.345.678-9)"
                      value={rutAdoptante}
                      onChange={handleRutAdoptanteChange}
                      className={`w-full p-3 border ${
                        rutAdoptanteError
                          ? 'border-red-400 focus:border-red-500'
                          : 'border-slate-200 focus:border-pink-300'
                      } rounded-xl outline-none text-base sm:text-sm transition-colors`}
                      required
                    />
                    {rutAdoptanteError && (
                      <p className="text-red-500 text-xs ml-1 mt-1 font-medium">{rutAdoptanteError}</p>
                    )}
                  </div>

                  <input
                    type="email"
                    placeholder="✉️ Correo Electrónico"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm md:col-span-2"
                    required
                  />

                  <div className="relative w-full">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="🔒 Contraseña"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setPasswordError('');
                      }}
                      className={`w-full p-3 pr-10 border ${
                        passwordError
                          ? 'border-red-400 focus:border-red-500'
                          : 'border-slate-200 focus:border-pink-300'
                      } rounded-xl outline-none text-base sm:text-sm`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-pink-400 focus:outline-none transition-colors"
                    >
                      {showPassword ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" /><line x1="2" x2="22" y1="2" y2="22" /></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                      )}
                    </button>
                  </div>

                  <div className="relative w-full">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="🔒 Confirmar Contraseña"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setPasswordError('');
                      }}
                      className={`w-full p-3 pr-10 border ${
                        passwordError
                          ? 'border-red-400 focus:border-red-500'
                          : 'border-slate-200 focus:border-pink-300'
                      } rounded-xl outline-none text-base sm:text-sm`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-pink-400 focus:outline-none transition-colors"
                    >
                      {showConfirmPassword ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" /><line x1="2" x2="22" y1="2" y2="22" /></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                      )}
                    </button>
                  </div>

                  {passwordError && (
                    <div className="md:col-span-2 -mt-2">
                      <p className="text-red-500 text-xs ml-1 font-medium">{passwordError}</p>
                    </div>
                  )}

                  <input
                    type="tel"
                    placeholder="📱 Teléfono (Opcional)"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm"
                  />

                  <div className="relative w-full min-w-0">
                    <select
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className={`w-full min-w-0 max-w-full p-3 pr-10 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm bg-white appearance-none truncate leading-normal ${
                        region ? 'text-slate-700' : 'text-slate-400'
                      }`}
                      required
                    >
                      <option value="" disabled>🗺️ Selecciona tu Región</option>
                      {REGIONES_CHILE.map((reg) => (
                        <option key={reg} value={reg} className="text-slate-700">
                          {reg}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>

                  <input
                    type="text"
                    placeholder="📍 Dirección (Ej. Av. Libertador 123)"
                    value={direccionAdoptante}
                    onChange={(e) => setDireccionAdoptante(e.target.value)}
                    className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm md:col-span-2"
                  />
                </div>
              </div>
            )}

            {tipoCuenta === 'fundacion' && (
              <div className="animate-fadeIn space-y-8">
                <div>
                  <h2 className="text-lg font-semibold text-slate-700 mb-4 border-b pb-2">Datos de la Organización</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                      type="text"
                      placeholder="🏢 Nombre (Ej. Refugio Esperanza)"
                      value={nombreOrg}
                      onChange={(e) => setNombreOrg(e.target.value)}
                      className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm"
                      required
                    />

                    <div className="w-full">
                      <input
                        type="text"
                        placeholder="📄 RUT Organización"
                        value={rut}
                        onChange={handleRutChange}
                        className={`w-full p-3 border ${
                          rutError
                            ? 'border-red-400 focus:border-red-500'
                            : 'border-slate-200 focus:border-pink-300'
                        } rounded-xl outline-none text-base sm:text-sm transition-colors`}
                        required
                      />
                      {rutError && (
                        <p className="text-red-500 text-xs ml-1 mt-1 font-medium">{rutError}</p>
                      )}
                    </div>

                    <input
                      type="email"
                      placeholder="✉️ Correo del Administrador"
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                      className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm md:col-span-2"
                      required
                    />

                    <div className="relative w-full">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="🔒 Contraseña Segura"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setPasswordError('');
                        }}
                        className={`w-full p-3 pr-10 border ${
                          passwordError
                            ? 'border-red-400 focus:border-red-500'
                            : 'border-slate-200 focus:border-pink-300'
                        } rounded-xl outline-none text-base sm:text-sm`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-pink-400 focus:outline-none transition-colors"
                      >
                        {showPassword ? (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" /><line x1="2" x2="22" y1="2" y2="22" /></svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                        )}
                      </button>
                    </div>

                    <div className="relative w-full">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        placeholder="🔒 Confirmar Contraseña"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setPasswordError('');
                        }}
                        className={`w-full p-3 pr-10 border ${
                          passwordError
                            ? 'border-red-400 focus:border-red-500'
                            : 'border-slate-200 focus:border-pink-300'
                        } rounded-xl outline-none text-base sm:text-sm`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-pink-400 focus:outline-none transition-colors"
                      >
                        {showConfirmPassword ? (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" /><line x1="2" x2="22" y1="2" y2="22" /></svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                        )}
                      </button>
                    </div>

                    {passwordError && (
                      <div className="md:col-span-2 -mt-2">
                        <p className="text-red-500 text-xs ml-1 font-medium">{passwordError}</p>
                      </div>
                    )}

                    <input
                      type="tel"
                      placeholder="📞 Teléfono de Contacto"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm"
                      required
                    />

                    <div className="relative w-full min-w-0">
                      <select
                        value={region}
                        onChange={(e) => setRegion(e.target.value)}
                        className={`w-full min-w-0 max-w-full p-3 pr-10 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm bg-white appearance-none truncate leading-normal ${
                          region ? 'text-slate-700' : 'text-slate-400'
                        }`}
                        required
                      >
                        <option value="" disabled>🗺️ Región de la Fundación</option>
                        {REGIONES_CHILE.map((reg) => (
                          <option key={reg} value={reg} className="text-slate-700">
                            {reg}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                    </div>

                    <input
                      type="text"
                      placeholder="📍 Dirección Física"
                      value={direccion}
                      onChange={(e) => setDireccion(e.target.value)}
                      className="w-full p-3 border border-slate-200 rounded-xl outline-none focus:border-pink-300 text-base sm:text-sm md:col-span-2"
                      required
                    />
                  </div>
                </div>

                <div>
                  <h2 className="text-lg font-semibold text-slate-700 mb-4 border-b pb-2">🎨 2. Personalización de Marca</h2>
                  <div className="mb-4">
                    <label className="block text-sm text-slate-600 mb-2">Logo Corporativo</label>
                    <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center hover:bg-slate-50 transition-colors relative overflow-hidden flex flex-col items-center justify-center min-h-[120px]">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      />
                      {logoPreview ? (
                        <div className="flex flex-col items-center animate-fadeIn">
                          <img src={logoPreview} alt="Preview" className="h-16 object-contain mb-2 rounded-md shadow-sm border border-slate-100" />
                          <p className="text-sm font-bold text-emerald-500">¡Logo cargado con éxito! ✓</p>
                          <p className="text-xs text-slate-400 mt-1">Haz clic o arrastra otra imagen para cambiarlo</p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <div className="text-4xl text-slate-400 mb-2">☁️</div>
                          <p className="text-sm font-medium text-slate-600">Arrastra tu logo aquí o haz clic para subir</p>
                          <p className="text-xs text-slate-400 mt-1">PNG, JPG hasta 2MB</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                    <div>
                      <label className="block text-sm text-slate-600 mb-2">Color Principal</label>
                      <div className="flex items-center gap-3 border border-slate-200 rounded-xl p-2">
                        <input
                          type="color"
                          value={colorPrincipal}
                          onChange={(e) => setColorPrincipal(e.target.value)}
                          className="w-8 h-8 rounded cursor-pointer border-0 p-0"
                        />
                        <span className="text-sm text-slate-500 uppercase">{colorPrincipal}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm text-slate-600 mb-2">Color Secundario</label>
                      <div className="flex items-center gap-3 border border-slate-200 rounded-xl p-2">
                        <input
                          type="color"
                          value={colorSecundario}
                          onChange={(e) => setColorSecundario(e.target.value)}
                          className="w-8 h-8 rounded cursor-pointer border-0 p-0"
                        />
                        <span className="text-sm text-slate-500 uppercase">{colorSecundario}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 📋 TICKETS OBLIGATORIOS INTERACTIVOS */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <label className="flex items-start gap-3 cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={aceptaTerminos} 
                  onChange={(e) => setAceptaTerminos(e.target.checked)}
                  className="mt-1 w-5 h-5 text-pink-500 rounded border-slate-300 focus:ring-pink-300 cursor-pointer shrink-0"
                />
                <span className="text-sm text-slate-600 leading-tight">
                  Acepto los <button onClick={(e) => abrirModalLegal('terminos', e)} className="text-pink-500 font-bold hover:underline">Términos y Condiciones de Uso</button> y el tratamiento confidencial de mis datos personales según la <button onClick={(e) => abrirModalLegal('terminos', e)} className="text-pink-500 font-bold hover:underline">Ley 19.628 / 21.719</button>.
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={aceptaLeyes} 
                  onChange={(e) => setAceptaLeyes(e.target.checked)}
                  className="mt-1 w-5 h-5 text-pink-500 rounded border-slate-300 focus:ring-pink-300 cursor-pointer shrink-0"
                />
                <span className="text-sm text-slate-600 leading-tight">
                  Me comprometo al cumplimiento de la <button onClick={(e) => abrirModalLegal('leyes', e)} className="text-pink-500 font-bold hover:underline">Ley 21.020 (Tenencia Responsable)</button> y acepto la validez jurídica de los contratos bajo la <button onClick={(e) => abrirModalLegal('leyes', e)} className="text-pink-500 font-bold hover:underline">Ley 19.799</button>.
                </span>
              </label>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-pink-400 hover:bg-pink-500 text-white font-bold py-4 rounded-xl transition-colors flex justify-center items-center gap-2 mt-4 shadow-lg shadow-pink-200"
            >
              {loading ? 'Procesando...' : (tipoCuenta === 'adoptante' ? 'Crear Cuenta' : 'Registrar Fundación')}
            </button>
          </form>
        </div>

        <div className="hidden lg:flex w-2/5 bg-slate-100 p-8 flex-col items-center justify-center relative border-l border-slate-200">
          {tipoCuenta === 'adoptante' ? (
            <div className="text-center flex flex-col items-center justify-center space-y-5 animate-fadeIn">
              {/* Círculo conmemorativo con transición suave */}
              <div className="flex flex-col items-center gap-3">
                <div
                  className="relative w-56 h-56 rounded-full overflow-hidden border-4 border-white ring-4 ring-pink-200/70 shadow-xl shadow-pink-200/40 bg-slate-200"
                  onMouseEnter={() => setPausarCarrusel(true)}
                  onMouseLeave={() => setPausarCarrusel(false)}
                >
                  {FOTOS_MEMORIA.map((foto, index) => (
                    <img
                      key={foto.src}
                      src={foto.src}
                      alt={foto.alt}
                      style={{ objectPosition: foto.position }}
                      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ease-in-out ${
                        index === fotoActual ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ))}
                </div>

                {/* Frase homenaje */}
                <span className="inline-flex items-center gap-1.5 bg-white/90 border border-pink-100 text-slate-600 text-xs font-medium px-4 py-1.5 rounded-full shadow-sm">
                  En memoria de mi angelita 🤍
                </span>

                {/* Indicadores discretos para cambiar de foto manualmente */}
                <div className="flex items-center gap-1.5 pt-1">
                  {FOTOS_MEMORIA.map((foto, index) => (
                    <button
                      key={foto.src}
                      type="button"
                      onClick={() => setFotoActual(index)}
                      aria-label={`Ver foto ${index + 1}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        index === fotoActual
                          ? 'w-5 bg-pink-400'
                          : 'w-1.5 bg-slate-300 hover:bg-pink-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <h3 className="text-2xl font-bold text-slate-700">Encuentra a tu mejor amigo</h3>
                <p className="text-slate-500 max-w-xs text-sm mx-auto">
                  Crea tu cuenta para guardar tus mascotas favoritas, agendar visitas y comenzar un proceso de adopción responsable.
                </p>
              </div>
            </div>
          ) : (
            <div className="animate-fadeIn w-full flex flex-col items-center">
              <div className="text-center mb-6">
                <h3 className="font-bold text-slate-600">PREVISUALIZACIÓN EN VIVO</h3>
                <p className="text-xs text-slate-400">Así verán tu plataforma los usuarios</p>
              </div>

              <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg flex overflow-hidden h-96 transform scale-95 border border-slate-100">
                <div className="w-1/3 p-4 flex flex-col gap-4 text-white text-xs font-medium transition-colors" style={{ backgroundColor: colorPrincipal }}>
                  <div className="h-10 bg-white/20 rounded-lg flex items-center justify-center p-1">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-[10px]">Tu Logo</span>
                    )}
                  </div>
                  <div className="bg-white/20 p-2 rounded-md">🏠 Inicio</div>
                  <div className="p-2 opacity-80">🐾 Mascotas</div>
                  <div className="p-2 opacity-80">👥 Adoptantes</div>
                </div>
                
                <div className="w-2/3 p-4 flex flex-col gap-3">
                  <div className="h-4 w-1/3 rounded bg-slate-200"></div>
                  <div className="flex-1 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center text-center p-4">
                    <div className="w-12 h-12 rounded-full mb-2 flex items-center justify-center text-white text-xl transition-colors" style={{ backgroundColor: colorSecundario }}>🐾</div>
                    <p className="text-xs font-bold text-slate-700">Nueva Adopción</p>
                    <p className="text-[10px] text-slate-400 mt-1 mb-3">Gestiona un nuevo proceso para tu organización.</p>
                    <div className="px-4 py-2 rounded-lg text-white text-[10px] transition-colors" style={{ backgroundColor: colorPrincipal }}>
                      Iniciar Proceso
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}