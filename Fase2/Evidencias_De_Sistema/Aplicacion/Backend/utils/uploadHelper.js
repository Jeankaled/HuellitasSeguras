const multer = require('multer');
const path = require('path');
const fs = require('fs');

function crearUploader(subcarpetaPorDefecto, regexTipos = /jpeg|jpg|png|webp|pdf/) {
    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            const carpetaDestino = typeof subcarpetaPorDefecto === 'function'
                ? subcarpetaPorDefecto(file)
                : subcarpetaPorDefecto;

            const rutaCompleta = path.join(__dirname, '..', 'uploads', carpetaDestino);
            if (!fs.existsSync(rutaCompleta)) {
                fs.mkdirSync(rutaCompleta, { recursive: true });
            }
            cb(null, rutaCompleta);
        },
        filename: (req, file, cb) => {
            const nombreLimpio = `${Date.now()}-${file.fieldname}${path.extname(file.originalname).toLowerCase()}`;
            cb(null, nombreLimpio);
        }
    });

    const fileFilter = (req, file, cb) => {
        const extValida = regexTipos.test(path.extname(file.originalname).toLowerCase());
        const mimeValido = regexTipos.test(file.mimetype);
        if (extValida && mimeValido) return cb(null, true);
        cb(new Error('Formato de archivo no válido.'));
    };

    return multer({
        storage,
        limits: { fileSize: 5 * 1024 * 1024 },
        fileFilter
    });
}

function construirUrlPublica(subcarpeta, filename) {
    return `/uploads/${subcarpeta}/${filename}`;
}

module.exports = { crearUploader, construirUrlPublica };