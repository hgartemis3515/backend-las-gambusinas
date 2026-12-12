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
const NO_EMITE = /c[oó]digo del concepto|placa del veh|asiento|manifiesto|pasajero|gtin|contrato|banco de la naci|carga [uú]til|punto de origen|punto de destino|lugar en el que se entrega|expediente|sujeto no domiciliado|especie vendida|agente de ventas|n[uú]mero de cuenta|tipo de operaci[oó]n es ['"](?!0101)|empieza con n[uú]mero|inicia con n[uú]mero|empieza con ['"]S['"]|2106|igual a ['"]1004|47' y '48|supervisadas|12', '16'|codigo de producto sunat|c[oó]digo de producto sunat/i;
const CUBIERTAS = new Set(['2075', '2074', '2073', '2072', '1001', '1003', '1004', '1007', '1008', '1034', '1035', '1036', '1037', '2014', '2015', '2017', '2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028', '2068', '2062', '2070', '2071', '2076', '2085', '2087', '2089', '2091', '2097', '2099', '2101', '2218', '2219', '2220', '2228', '2229', '2236', '2238', '2239', '2241', '2242', '2251', '2254', '2255', '2256', '2257', '2268', '2269', '2276', '2287', '2305', '2306', '2307', '2308', '2309', '2310', '2311', '2312', '2313', '2315', '2357', '2369', '2409', '2410', '2512', '2513', '2514', '2752', '2801', '2883', '2896', '2954', '2956', '2961', '2964', '3006', '3007', '3014', '3024', '3030', '3068', '3088', '3089', '3090', '3094', '3195', '3205', '3206', '3288', '3504', '4203', '4251', '4252', '4253', '4254', '4255', '4256', '4257', '0151', '0155', '0156', '0157', '0158', '0159', '0160', '0161', '0306', '2016', '2048', '2052', '2054', '2064', '2065', '2077', '2078', '2079', '2080', '2081', '2082', '2083', '2084', '2086', '2088', '2090', '2092', '2093', '2094', '2095', '2098', '2100', '2137', '2261', '2263', '2266', '2271', '2288', '2344', '2355', '2367', '2370', '2411', '2416', '2511', '2524', '2583', '2638', '2640', '2641', '2671', '2679', '2800', '2802', '2884', '2920', '2955', '2968', '2992', '2999', '3016', '3026', '3027', '3029', '3051', '3059', '3071', '3072', '3073', '3114', '3224', '3234', '3270', '3271', '3276', '3278', '3288', '3300', '3301', '3302', '3305', '4019', '4092', '4094', '4198', '4207', '4208', '4212', '4287', '4288', '4291', '4298', '4307', '4308', '4309', '4311', '4317', '4338']);
const SUNAT = new Set(['0100', '0109', '0111', '0127', '0154', '1032', '1033', '1078', '1079', '1083', '1084', '2010', '2011', '2108', '2223', '2282', '2323', '2324', '2325', '2326', '2329', '2335', '2348', '2398', '2663', '2957', '2987', '2988', '2989', '2990', '3207', '3239', '4013', '4014', '4204', '4439']);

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
    if (FUERA.test(texto) || NO_EMITE.test(texto)) return { disposicion: 'no-aplica', cita: item.validacion };
    if (CREDITO.test(texto)) return { disposicion: 'credito-diferido', cita: item.validacion };
    if (['4095', '4096', '4097', '4098', '4259', '4269', '4009', '4010', '2365', '2426', '4281'].includes(item.codigo)) {
        return { disposicion: 'no-aplica', cita: item.validacion };
    }
    if (['4443', '2346', '2301', '3095', '3096', '2375', '2105'].includes(item.codigo)) {
        return { disposicion: 'solo-sunat', cita: item.validacion };
    }
    if (/si existe el (tag|atributo)|si el tag ubl existe|de existir/i.test(item.validacion)
        && !/PE:SUNAT|United Nations Economic Commission for Europe|Tipo de Documento|Currency|ISO 4217 Alpha|Codigo de tributos|catalogo0[15]/.test(item.validacion)) {
        return { disposicion: 'no-aplica', cita: item.validacion };
    }
    if (CUBIERTAS.has(item.codigo) && !/si existe el tag|de existir|c[oó]digo del concepto/i.test(item.validacion)) {
        return { disposicion: 'cubierta', cita: 'validarXmlSalon' };
    }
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
