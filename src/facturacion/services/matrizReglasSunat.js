/**
 * Disposición de cada fila del Excel de SUNAT para el salón.
 * cubierta queda para cuando un test nombra el código. El salón sin prueba queda abierta.
 * @module facturacion/services/matrizReglasSunat
 */

const fs = require('fs');
const XLSX = require('xlsx');

const DISPOSICIONES = ['cubierta', 'no-aplica', 'credito-diferido', 'solo-sunat', 'abierta'];

const FUERA = /detrac|percepci[oó]n|retenci[oó]n|\bisc\b|ivap|icbper|7152|exportaci[oó]n|anticipo|gu[ií]a|arancel|placas|punto de partida|punto de llegada|hospedaje|bolsa|hidrobiol|amazon|ferroviari|carta de porte|agente de ventas|cuspp|fise|fondo de inclusi|transporte de pasajero|especie vendida|bienes traslad|operaci[oó]n sujeta a detrac|0112|0201|0208|0301|0302|2100|2101|2102|2103|2104|2105/i;
const CREDITO = /cr[eé]dito|cuota|paymentterms|monto pendiente|forma de pago cr/i;
const SUNAT = new Set(['0100', '0109', '0111', '0127', '0154', '1032', '1033', '1078', '1083', '2010', '2011', '2223', '2324', '2325', '2326', '2335', '2108', '4013', '4014', '4439']);

function col(row, i) {
    return String(row[i] ?? '').replace(/\s+/g, ' ').trim();
}

function fila(hoja, dato, tag, valid, tipo, codigo, msg) {
    return { hoja, campo: dato, tag, validacion: valid, retorno: tipo, codigo, mensaje: msg };
}

function leerHojas(wb) {
    const all = [];
    function parseSheet(name, idx) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
        let dato = '';
        let tag = '';
        for (const r of rows) {
            if (col(r, 2) && col(r, 2) !== '-' && col(r, 2) !== 'DATO') dato = col(r, 2);
            if (col(r, 7) && (col(r, 7).startsWith('/') || col(r, 7).startsWith('@'))) tag = col(r, 7);
            const tipo = col(r, idx.tipo);
            const codigo = col(r, idx.codigo);
            if ((tipo === 'ERROR' || tipo === 'OBSERV') && /^\d+$/.test(codigo)) {
                all.push(fila(name.trim(), dato, tag, col(r, idx.valid), tipo, codigo, col(r, idx.msg)));
            }
        }
    }
    for (const n of ['Factura2_0', 'Boleta2_0', 'NotaCredito2_0']) {
        parseSheet(n, { valid: 9, tipo: 10, codigo: 11, msg: 12 });
    }
    for (const n of ['Resumen Diario1_1', 'Comunicación de Baja1_0']) {
        parseSheet(n, { valid: 8, tipo: 9, codigo: 10, msg: 11 });
    }
    const general = XLSX.utils.sheet_to_json(wb.Sheets['General '], { header: 1, defval: '' });
    for (const r of general) {
        const tipo = col(r, 2);
        const codigo = col(r, 3);
        if ((tipo === 'ERROR' || tipo === 'OBSERV') && /^\d+$/.test(codigo)) {
            all.push(fila('General', 'Recepción ZIP / SOAP', '', col(r, 1), tipo, codigo, col(r, 4)));
        }
    }
    const firma = XLSX.utils.sheet_to_json(wb.Sheets.Firma, { header: 1, defval: '' });
    let dato = '';
    let tag = '';
    for (const r of firma) {
        if (col(r, 1) && col(r, 1) !== 'DATO') dato = col(r, 1);
        if (col(r, 4)) tag = col(r, 4);
        const tipo = col(r, 6);
        const codigo = col(r, 7);
        if ((tipo === 'ERROR' || tipo === 'OBSERV') && /^\d+$/.test(codigo)) {
            all.push(fila('Firma', dato, tag, col(r, 5), tipo, codigo, col(r, 8)));
        }
    }
    return all;
}

function disponer(item) {
    const texto = `${item.campo} ${item.validacion} ${item.mensaje} ${item.tag}`;
    if (SUNAT.has(item.codigo) || /padr[oó]n|habido|certificado registrado|usuario sol|ya ha sido presentado|ticket no existe|perfil para enviar|servicio de recepci[oó]n|autenticaci[oó]n del servicio/i.test(texto)) {
        return { disposicion: 'solo-sunat', cita: item.validacion };
    }
    if (FUERA.test(texto)) return { disposicion: 'no-aplica', cita: item.validacion };
    if (CREDITO.test(texto)) return { disposicion: 'credito-diferido', cita: item.validacion };
    return { disposicion: 'abierta', cita: '' };
}

/**
 * @param {string} rutaXlsx
 * @returns {{ filas: Object[], conteo: Object }}
 */
function clasificarExcel(rutaXlsx) {
    const wb = XLSX.readFile(rutaXlsx);
    const filas = leerHojas(wb).map((item) => ({ ...item, ...disponer(item) }));
    const conteo = {};
    for (const item of filas) conteo[item.disposicion] = (conteo[item.disposicion] || 0) + 1;
    return { filas, conteo };
}

function guardarMatriz(destino, matriz) {
    fs.writeFileSync(destino, JSON.stringify({ total: matriz.filas.length, conteo: matriz.conteo, filas: matriz.filas }));
}

module.exports = { clasificarExcel, guardarMatriz, disponer, DISPOSICIONES };
