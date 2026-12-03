
const express = require('express');
const cors = require('cors');
require('dotenv').config();
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
app.set('trust proxy', 1);


const limitadorGeneral = rateLimit({
    windowMs: 15 * 60 * 1000, 
    max: 1000, 
    message: { error: "Demasiadas peticiones. Por favor intenta de nuevo en 15 minutos." }
});

const limitadorEstricto = rateLimit({
    windowMs: 5 * 60 * 1000, 
    max: 50,
    skipSuccessfulRequests: true,
    message: { error: "Demasiados intentos. Por seguridad, espera 15 minutos." }
});


app.use(cors()); 
app.use(express.json()); 
app.use('/uploads', express.static('uploads')); 
app.use(limitadorGeneral);

// 1. IMPORTAR MIDDLEWARE DE SEGURIDAD
const verificarToken = require('./middlewares/verificarToken');


// 2. IMPORTAR RUTAS MODULARIZADAS
const rutaAuth = require('./routes/auth');
const rutasAdoptantes = require('./routes/adoptantes');
const rutasFichas = require('./routes/fichas');
const rutasContratos = require('./routes/contratos');
const rutasAnimales = require('./routes/animales');
const rutasRefugios = require('./routes/refugios');
const rutasUsuarios = require('./routes/usuarios');
const rutasPostulaciones = require('./routes/postulaciones');
const rutasReportes = require('./routes/reportes');
const rutasHorarios = require('./routes/horarios');

// 3. CONECTAR ENDPOINTS (RUTAS)

app.get('/', (req, res) => {
    res.json({ 
        mensaje: "¡Servidor Backend de Huellita Segura corriendo exitosamente!",
        estado: "Activo"
    });
});

// Rutas Públicas
app.use('/',limitadorEstricto, rutaAuth); 
app.use('/refugios',  rutasRefugios);
app.use('/adoptantes', rutasAdoptantes);

// Rutas Privadas (Protegidas por el Middleware)
app.use('/fichas-clinicas', verificarToken, rutasFichas);
app.use('/contratos', verificarToken, rutasContratos);
app.use('/animales', verificarToken, rutasAnimales);

app.use('/usuarios', verificarToken, rutasUsuarios);
app.use('/postulaciones', verificarToken, rutasPostulaciones);
app.use('/reportes-adoptantes',   verificarToken, rutasReportes);
app.use('/horarios', verificarToken, rutasHorarios);

// Manejo global de errores (incluye MulterError)
app.use((err, req, res, next) => {
    if (err && err.name === 'MulterError') {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                error: 'Uno de los archivos supera el peso máximo permitido (15 MB). Comprímelo o elige otro archivo.'
            });
        }
        return res.status(400).json({ error: `Error al subir archivo: ${err.message}` });
    }

    if (err) {
        console.error(err);
        return res.status(500).json({ error: err.message || 'Error interno del servidor' });
    }

    next();
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(` Servidor ejecutándose en http://localhost:${PORT}`);
    });
}

module.exports = app;