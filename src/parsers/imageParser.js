const fs = require('fs');
const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic();

const EXTRACTION_PROMPT = `Analizá esta imagen que contiene una lista de precios.
Extraé todos los artículos/productos que encuentres y devolvé ÚNICAMENTE un JSON válido con este formato:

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
- Si la imagen no contiene una lista de precios, devolvé: {"error": "No se detectó una lista de precios"}`;

async function parseImage(filePath, mimeType) {
  const imageData = fs.readFileSync(filePath);
  const base64Image = imageData.toString('base64');

  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mimeType,
              data: base64Image,
            },
          },
          {
            type: 'text',
            text: EXTRACTION_PROMPT,
          },
        ],
      },
    ],
  });

  const text = response.content[0].text.trim();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Claude no devolvió un JSON válido');

  return JSON.parse(jsonMatch[0]);
}

module.exports = { parseImage };