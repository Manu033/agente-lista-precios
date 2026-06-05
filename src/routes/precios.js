const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getFileType, isSupported, isImage, isPdf, isExcel } = require('../utils/fileUtils');
const { parseImage } = require('../parsers/imageParser');
const { parsePdf } = require('../parsers/pdfParser');
const { parseExcel } = require('../parsers/excelParser');

const router = express.Router();

const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, unique + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (isSupported(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de archivo no soportado. Use imágenes (JPG, PNG, WEBP), PDF o Excel (XLSX, XLS).'));
    }
  },
});

router.post('/extraer', upload.single('archivo'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No se recibió ningún archivo. Use el campo "archivo".' });
  }

  const filePath = req.file.path;

  try {
    const mimeType = getFileType(req.file.originalname);
    let resultado;

    if (isImage(mimeType)) {
      resultado = await parseImage(filePath, mimeType);
    } else if (isPdf(mimeType)) {
      resultado = await parsePdf(filePath);
    } else if (isExcel(mimeType)) {
      resultado = await parseExcel(filePath);
    }

    if (resultado.error) {
      return res.status(422).json({ error: resultado.error });
    }

    return res.json({
      ok: true,
      archivoOriginal: req.file.originalname,
      ...resultado,
    });
  } catch (err) {
    console.error('Error procesando archivo:', err);
    return res.status(500).json({ error: 'Error al procesar el archivo.', detalle: err.message });
  } finally {
    fs.unlink(filePath, () => {});
  }
});

module.exports = router;