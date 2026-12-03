CREATE TABLE Refugios (
  id SERIAL PRIMARY KEY,
  rut VARCHAR(20) UNIQUE NOT NULL,
  nombre_organizacion VARCHAR(150) NOT NULL,
  direccion VARCHAR(255),
  region varchar(100),
  email_contacto VARCHAR(150),
  telefono VARCHAR(20),
  historia TEXT,
  fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  logo_url VARCHAR(255),
  color_principal VARCHAR(7),
  color_secundario VARCHAR(7),
  estado_verificacion VARCHAR(20) DEFAULT 'pendiente' CHECK (estado_verificacion IN ('pendiente', 'aprobado', 'rechazado'))
);

CREATE TABLE Usuarios (
  id SERIAL PRIMARY KEY,
  refugio_id INTEGER REFERENCES Refugios(id) ON DELETE CASCADE,
  rut VARCHAR(20) UNIQUE NOT NULL,
  nombre_completo VARCHAR(150) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol VARCHAR(50) DEFAULT 'Voluntario'
);

CREATE TABLE Animales (
  id SERIAL PRIMARY KEY,
  refugio_id INTEGER REFERENCES Refugios(id) ON DELETE CASCADE,
  nombre VARCHAR(100) NOT NULL,
  especie VARCHAR(50),
  raza VARCHAR(100),
  sexo VARCHAR(20),
  edad varchar(50),
  fecha_ingreso TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  estado VARCHAR(50) DEFAULT 'En adopción', 
  microchip VARCHAR(50) UNIQUE,
  foto varchar(255),
  historia text
);

CREATE TABLE Adoptantes (
  id SERIAL PRIMARY KEY,
  rut VARCHAR(20) UNIQUE,
  nombre_completo VARCHAR(150) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL, 
  telefono VARCHAR(20),
  direccion VARCHAR(255),
  region VARCHAR(100),S
  estado_verificacion_contacto BOOLEAN DEFAULT FALSE,
  preferencia_mascota VARCHAR(50),
  foto_perfil VARCHAR(255)
);

CREATE TABLE Postulaciones (
  id SERIAL PRIMARY KEY,
  adoptante_id INTEGER REFERENCES Adoptantes(id) ON DELETE CASCADE,
  animal_id INTEGER REFERENCES Animales(id) ON DELETE CASCADE,
  refugio_id INTEGER REFERENCES Refugios(id) ON DELETE CASCADE,
  fecha_postulacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  estado_postulacion VARCHAR(50) DEFAULT 'En Revisión',
  foto_cedula_url VARCHAR(255),
  foto_domicilio_url text,
  comprobante_ingresos_url VARCHAR(255),
  comprobante_domicilio_url TEXT,
  entrevista_realizada BOOLEAN DEFAULT FALSE,
  visita_realizada BOOLEAN DEFAULT FALSE,
  aprobacion_comite BOOLEAN DEFAULT FALSE,
  acepta_tratamiento_datos BOOLEAN NOT NULL DEFAULT FALSE,
  tipo_vivienda VARCHAR(100),
  composicion_hogar VARCHAR(255),
  otras_mascotas VARCHAR(255),
  tiempo_solas VARCHAR(100),
  motivacion TEXT,
  motivo_rechazo varchar(255)
);


CREATE TABLE Fichas_Clinicas (
  id SERIAL PRIMARY KEY,
  animal_id INTEGER UNIQUE REFERENCES Animales(id) ON DELETE CASCADE,
  refugio_id INTEGER REFERENCES Refugios(id) ON DELETE CASCADE,
  esterilizado BOOLEAN DEFAULT FALSE,
  vacunas_al_dia BOOLEAN DEFAULT FALSE,
  vacunas JSONB DEFAULT '[]'::jsonb,
  peso_kg DECIMAL(5,2),
  diagnostico_ingreso TEXT,
  observaciones_medicas TEXT,
  pdf_url VARCHAR(255),
  fecha_ultima_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Contratos_Adopcion (
  id SERIAL PRIMARY KEY,
  refugio_id INTEGER REFERENCES Refugios(id) ON DELETE CASCADE,
  animal_id INTEGER REFERENCES Animales(id) ON DELETE CASCADE,
  adoptante_id INTEGER REFERENCES Adoptantes(id) ON DELETE CASCADE,
  postulacion_id INTEGER REFERENCES Postulaciones(id) ON DELETE SET NULL,
  fecha_firma TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  pdf_url VARCHAR(255),
  firma_imagen_url TEXT,
  codigo_otp_firma VARCHAR(10),
  ip_firma VARCHAR(50),
  hash_documento VARCHAR(255),
  estampa_tiempo TIMESTAMP,
  estado_firma VARCHAR(50) DEFAULT 'borrador',
  user_agent_firma TEXT,
  clausulas_personalizadas TEXT
);



CREATE TABLE Reportes_Adoptantes (
  id SERIAL PRIMARY KEY,
  refugio_id INTEGER REFERENCES Refugios(id) ON DELETE CASCADE,
  adoptante_rut VARCHAR(20) NOT NULL,
  tipo_falta VARCHAR(100) NOT NULL,
  descripcion TEXT,
  fecha_reporte TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Historial_Postulaciones (
  id SERIAL PRIMARY KEY,
  postulacion_id INTEGER REFERENCES Postulaciones(id) ON DELETE CASCADE,
  accion VARCHAR(255) NOT NULL,
  detalle TEXT,
  fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Horarios_Entrevista (
  id SERIAL PRIMARY KEY,
  refugio_id INTEGER NOT NULL REFERENCES Refugios(id) ON DELETE CASCADE,
  fecha VARCHAR(10) NOT NULL, -- Formato YYYY-MM-DD (evita desfases de zona horaria UTC)
  hora VARCHAR(10) NOT NULL,  -- Formato HH:MM (ej. 15:00)
  disponible BOOLEAN DEFAULT TRUE,
  postulacion_id INTEGER UNIQUE REFERENCES Postulaciones(id) ON DELETE SET NULL,
  link_videollamada VARCHAR(255)
);