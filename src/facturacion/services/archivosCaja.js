const fs = require('fs');
const path = require('path');
const os = require('os');
const ExcelJS = require('exceljs');

const MAX_IMAGEN = 1.5 * 1024 * 1024;
const MAX_EXCEL = 2 * 1024 * 1024;

function dirCaja() {
    const dir = process.env.FACTURACION_CAJA_DIR || path.join(__dirname, '../../../uploads/caja');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
}

function errorArchivo(mensaje, codigo) {
    const err = new Error(mensaje);
    err.statusCode = 422;
    err.codigo = codigo;
    return err;
}

function tipoImagen(buf) {
    if (!buf || buf.length < 12) return null;
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
    if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
    return null;
}

function guardarImagen(file, prefijo) {
    if (!file || !file.buffer) throw errorArchivo('Falta el archivo', 'ARCHIVO_REQUERIDO');
    if (file.size > MAX_IMAGEN || file.buffer.length > MAX_IMAGEN) throw errorArchivo('La imagen supera 1.5 MB', 'ARCHIVO_GRANDE');
    const tipo = tipoImagen(file.buffer);
    if (!tipo) throw errorArchivo('Solo se aceptan PNG, JPG o WEBP', 'ARCHIVO_TIPO');
    const nombre = `${prefijo}-${Date.now()}.${tipo}`;
    fs.writeFileSync(path.join(dirCaja(), nombre), file.buffer);
    return { nombre, url: `/uploads/caja/${nombre}` };
}

function validarExcel(file) {
    if (!file || !file.buffer) throw errorArchivo('Falta el archivo Excel', 'ARCHIVO_REQUERIDO');
    if (file.size > MAX_EXCEL || file.buffer.length > MAX_EXCEL) throw errorArchivo('El Excel supera 2 MB', 'ARCHIVO_GRANDE');
    if (file.buffer[0] !== 0x50 || file.buffer[1] !== 0x4b) throw errorArchivo('El archivo no es un Excel', 'ARCHIVO_TIPO');
}

async function leerFilasExcel(buffer, tope) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const ws = wb.worksheets[0];
    if (!ws) throw errorArchivo('El Excel no tiene hojas', 'EXCEL_VACIO');
    const filas = [];
    ws.eachRow((row, n) => {
        if (n === 1) return;
        const vals = row.values.slice(1).map((v) => (v == null ? '' : String(v).trim()));
        if (vals.every((v) => !v)) return;
        filas.push(vals);
    });
    if (filas.length > tope) {
        const err = errorArchivo(`Máximo ${tope} filas`, 'TOPE_FILAS');
        throw err;
    }
    const cab = (ws.getRow(1).values || []).slice(1).map((v) => String(v || '').trim());
    return { cab, filas };
}

function celdaExcel(valor) {
    if (typeof valor !== 'string') return valor;
    if (/^[=+\-@]/.test(valor)) return `'${valor}`;
    return valor;
}

async function libroExcel(nombreHoja, columnas, filas) {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(nombreHoja);
    ws.addRow(columnas.map(celdaExcel));
    for (const fila of filas) ws.addRow((fila || []).map(celdaExcel));
    return Buffer.from(await wb.xlsx.writeBuffer());
}

function tmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'caja-'));
}

module.exports = {
    dirCaja,
    guardarImagen,
    validarExcel,
    leerFilasExcel,
    libroExcel,
    tmpDir,
    MAX_IMAGEN,
    MAX_EXCEL,
};
