const fs = require('fs');
const pdfParse = require('pdf-parse');
const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic();

const EXTRACTION_PROMPT = `El siguiente texto fue extraído de un PDF con una lista de precios.
Extraé todos los artículos/productos y devolvé ÚNICAMENTE un JSON válido con este formato:

{
  "proveedor": "nombre del proveedor si está visible, sino null",
  "fecha": "fecha de la lista si está visible en formato YYYY-MM-DD, sino null",
  "moneda": "ARS o USD u otra si se puede determinar, sino null",
  "productos": [
    {
      "codigo": "código o SKU del producto si existe, sino null",
      "descripcion": "descripción completa del producto",
      "precio": número o null,
      "unidad": "unidad de medida si existe (ej: kg, unidad, caja, etc), sino null",
      "observaciones": "cualquier dato adicional relevante como marca, presentación, etc, sino null"
    }
  ]
}

Reglas:
- El campo precio debe ser un número (no string), sin símbolos de moneda ni puntos de miles
- Si hay múltiples precios (mayorista/minorista), incluí el más relevante o el primero disponible
- Si no podés determinar un campo, usá null
- No incluyas texto adicional fuera del JSON
- Si el texto no contiene una lista de precios, devolvé: {"error": "No se detectó una lista de precios"}

Texto del PDF:
`;

async function parsePdf(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const pdfData = await pdfParse(dataBuffer);
  const extractedText = pdfData.text;

  if (!extractedText || extractedText.trim().length < 10) {
    return parsePdfAsImage(filePath);
  }

  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 4096,
    messages: [{ role: 'user', content: EXTRACTION_PROMPT + extractedText }],
  });

  const text = response.content[0].text.trim();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Claude no devolvió un JSON válido');

  return JSON.parse(jsonMatch[0]);
}

async function parsePdfAsImage(filePath) {
  const pdfData = fs.readFileSync(filePath);
  const base64Pdf = pdfData.toString('base64');

  const VISION_PROMPT = `Analizá este PDF que contiene una lista de precios.
Extraé todos los artículos/productos y devolvé ÚNICAMENTE un JSON válido con este formato:

{
  "proveedor": "nombre del proveedor si está visible, sino null",
  "fecha": "fecha de la lista si está visible en formato YYYY-MM-DD, sino null",
  "moneda": "ARS o USD u otra si se puede determinar, sino null",
  "productos": [
    {
      "codigo": "código o SKU del producto si existe, sino null",
      "descripcion": "descripción completa del producto",
      "precio": número o null,
      "unidad": "unidad de medida si existe, sino null",
      "observaciones": "cualquier dato adicional relevante, sino null"
    }
  ]
}

Reglas:
- precio debe ser número sin símbolos ni separadores de miles
- Si no podés determinar un campo, usá null
- No incluyas texto adicional fuera del JSON`;

  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64Pdf } },
          { type: 'text', text: VISION_PROMPT },
        ],
      },
    ],
  });

  const text = response.content[0].text.trim();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Claude no devolvió un JSON válido');

  return JSON.parse(jsonMatch[0]);
}

module.exports = { parsePdf };