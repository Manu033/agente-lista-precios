const ExcelJS = require('exceljs');
const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic();

async function parseExcel(filePath) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  let rawData = null;
  let sheetName = null;

  workbook.eachSheet((sheet) => {
    if (rawData) return;
    const rows = [];
    sheet.eachRow((row) => {
      const values = row.values.slice(1);
      const rowData = values.map((v) => {
        if (v === null || v === undefined) return '';
        if (typeof v === 'object' && v.result !== undefined) return v.result;
        if (typeof v === 'object' && v.text !== undefined) return v.text;
        return v;
      });
      if (rowData.some((c) => c !== '')) rows.push(rowData);
    });
    if (rows.length > 0) { rawData = rows; sheetName = sheet.name; }
  });

  if (!rawData || rawData.length === 0) {
    return { error: 'El archivo Excel no contiene datos' };
  }

  const tableText = rawData.map((row) => row.join('\t')).join('\n');

  const prompt = `El siguiente contenido es una tabla extraída de un Excel (hoja: "${sheetName}").
Cada fila está separada por salto de línea y las columnas por tabulaciones.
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
- Ignorar filas de encabezado, totales o filas vacías
- Si no podés determinar un campo, usá null
- No incluyas texto adicional fuera del JSON

Tabla:
${tableText}`;

  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }],
  });

  const text = response.content[0].text.trim();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Claude no devolvió un JSON válido');

  return JSON.parse(jsonMatch[0]);
}

module.exports = { parseExcel };