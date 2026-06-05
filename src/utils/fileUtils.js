const path = require('path');

const SUPPORTED_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.xlsx': 'excel',
  '.xls': 'excel',
};

function getFileType(filename) {
  const ext = path.extname(filename).toLowerCase();
  return SUPPORTED_TYPES[ext] || null;
}

function isSupported(filename) {
  return getFileType(filename) !== null;
}

function isImage(mimeType) {
  return mimeType && mimeType.startsWith('image/');
}

function isPdf(mimeType) {
  return mimeType === 'application/pdf';
}

function isExcel(mimeType) {
  return mimeType === 'excel';
}

module.exports = { getFileType, isSupported, isImage, isPdf, isExcel };