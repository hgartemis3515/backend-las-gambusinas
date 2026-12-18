/**
 * Rechaza en local el XML del salón que SUNAT devolvería como ERROR,
 * antes de armar el ZIP. No cubre padrón, certificado ni duplicados.
 * @module facturacion/services/validarXmlSalon
 */

class ErrorValidacionSunat extends Error {
    constructor(errores) {
        super(errores.map((e) => `${e.codigo} ${e.mensaje}`).join('; '));
        this.name = 'ErrorValidacionSunat';
        this.codigo = errores[0]?.codigo || '0306';
        this.errores = errores;
        this.statusCode = 422;
    }
}

function primero(xml, local) {
    return todos(xml, local)[0] || '';
}

function todos(xml, local) {
    const re = new RegExp(`<(?:\\w+:)?${local}(?:\\s[^>]*)?>([^<]*)</(?:\\w+:)?${local}>`, 'g');
    return [...xml.matchAll(re)].map((encontrado) => encontrado[1].trim());
}

function atributos(xml, nombre) {
    const re = new RegExp(`${nombre}="([^"]*)"`, 'g');
    return [...xml.matchAll(re)].map((encontrado) => encontrado[1]);
}

function raiz(xml) {
    const encontrado = xml.match(/<(?:[\w-]+:)?(Invoice|CreditNote|SummaryDocuments|VoidedDocuments)\b/);
    return encontrado ? encontrado[1] : '';
}

/**
 * @param {string} xml
 * @param {{ nombre?: string, produccion?: boolean }} [meta]
 */
function validarAntesDeEnviar(xml, meta = {}) {
    const errores = [];
    const documento = raiz(xml);
    if (!documento) {
        errores.push({ codigo: '0306', mensaje: 'El XML no es factura, boleta, nota, resumen ni baja' });
        throw new ErrorValidacionSunat(errores);
    }
    const version = primero(xml, 'UBLVersionID');
    const custom = primero(xml, 'CustomizationID');
    const id = primero(xml, 'ID');
    if (documento === 'Invoice' || documento === 'CreditNote') {
        if (version !== '2.1') errores.push({ codigo: version ? '2074' : '2075', mensaje: 'UBLVersionID debe ser 2.1' });
        if (custom !== '2.0') errores.push({ codigo: custom ? '2072' : '2073', mensaje: 'CustomizationID debe ser 2.0' });
        if (!/^[FB][A-Z0-9]{3}-\d{1,8}$/.test(id)) errores.push({ codigo: '1001', mensaje: 'El ID no tiene serie y correlativo' });
        if (documento === 'Invoice' && !primero(xml, 'InvoiceTypeCode')) errores.push({ codigo: '1004', mensaje: 'Falta el tipo de documento' });
        if (documento === 'Invoice' && !/listID="0101"/.test(xml) && !/listID='0101'/.test(xml)) {
            errores.push({ codigo: '3205', mensaje: 'Falta el tipo de operación 0101' });
        }
        if (!primero(xml, 'DocumentCurrencyCode')) errores.push({ codigo: '2070', mensaje: 'Falta la moneda' });
        if (!primero(xml, 'PayableAmount') && documento === 'Invoice') errores.push({ codigo: '2062', mensaje: 'Falta el importe a pagar' });
        if (documento === 'CreditNote' && !xml.includes('BillingReference')) errores.push({ codigo: '2513', mensaje: 'La nota no referencia el comprobante' });
        validarComprobante(xml, documento, meta, errores);
    } else if (documento === 'SummaryDocuments') {
        if (version !== '2.0') errores.push({ codigo: version ? '2074' : '2075', mensaje: 'El resumen debe ser UBL 2.0' });
        if (custom !== '1.1') errores.push({ codigo: custom ? '2072' : '2073', mensaje: 'El resumen debe ser CustomizationID 1.1' });
        if (!/^RC-\d{8}-\d+$/.test(id)) errores.push({ codigo: '2220', mensaje: 'El ID del resumen no coincide con RC-fecha-correlativo' });
        validarResumen(xml, errores);
    } else if (documento === 'VoidedDocuments') {
        if (version !== '2.0') errores.push({ codigo: version ? '2074' : '2075', mensaje: 'La baja debe ser UBL 2.0' });
        if (custom !== '1.0') errores.push({ codigo: custom ? '2072' : '2073', mensaje: 'La baja debe ser CustomizationID 1.0' });
        if (!/^RA-\d{8}-\d+$/.test(id)) errores.push({ codigo: '2220', mensaje: 'El ID de la baja no coincide con RA-fecha-correlativo' });
        if (!primero(xml, 'VoidReasonDescription')) errores.push({ codigo: '2315', mensaje: 'La baja no tiene motivo' });
        validarBaja(xml, errores);
    }
    if (/<(?:\w+:)?DigestValue>/.test(xml)) validarFirma(xml, errores);
    if (!xml.includes('AccountingSupplierParty')) errores.push({ codigo: '2219', mensaje: 'Falta el emisor' });
    if (meta.nombre) validarNombre(meta.nombre, id, documento, xml, errores);
    if (meta.produccion && !/<(?:\w+:)?DigestValue>/.test(xml)) {
        errores.push({ codigo: '2335', mensaje: 'El XML de producción no tiene firma' });
    }
    if (errores.length) throw new ErrorValidacionSunat(errores);
    return { documento, id };
}

const UNIDADES = new Set(['NIU', 'ZZ', 'KGM', 'LTR']);
const AGENCIAS = new Set(['PE:SUNAT', 'United Nations Economic Commission for Europe']);
const LISTAS = new Set(['Tipo de Documento', 'Currency', 'Tipo de Precio', 'Afectacion del IGV']);

const DINERO = /^\d{1,12}\.\d{1,10}$/;
const TRIBUTOS = { 1000: ['IGV', 'VAT'], 9996: ['GRA', 'FRE'], 9997: ['EXO', 'VAT'], 9998: ['INA', 'FRE'] };
const TASAS = new Set([0, 10, 10.5, 18]);

function validarComprobante(xml, documento, meta, errores) {
    const tipoArchivo = (meta.nombre || '').match(/^\d{11}-(01|03|07)-/);
    const tipoXml = primero(xml, 'InvoiceTypeCode');
    if (tipoArchivo && tipoXml && tipoXml !== tipoArchivo[1]) {
        errores.push({ codigo: '1003', mensaje: 'El tipo del XML no coincide con el nombre del archivo' });
    }
    const moneda = primero(xml, 'DocumentCurrencyCode');
    if (moneda && !/^[A-Z]{3}$/.test(moneda)) errores.push({ codigo: '3088', mensaje: 'La moneda no está en el catálogo 02' });
    const operacion = (xml.match(/InvoiceTypeCode[^>]*listID="([^"]+)"/) || [])[1];
    if (documento === 'Invoice' && operacion && operacion !== '0101') {
        errores.push({ codigo: '3206', mensaje: 'El tipo de operación no es venta interna 0101' });
    }
    const nombres = todos(xml, 'RegistrationName');
    if (!nombres[0] || nombres[0].length < 3 || nombres[0].length > 1500) {
        errores.push({ codigo: '1037', mensaje: 'La razón social del emisor no tiene entre 3 y 1500 caracteres' });
    }
    if (!nombres[1]) errores.push({ codigo: '2021', mensaje: 'Falta el nombre del receptor' });
    else {
        const maximo = documento === 'CreditNote' ? 1000 : 1500;
        if (nombres[1].length < 3 || nombres[1].length > maximo) {
            errores.push({ codigo: '2022', mensaje: `El nombre del receptor debe tener entre 3 y ${maximo} caracteres` });
        }
    }
    if (!/AccountingSupplierParty[\s\S]*?schemeID="6"/.test(xml)) {
        errores.push({ codigo: '1008', mensaje: 'El emisor no declara RUC (schemeID 6)' });
    }
    if (!/AccountingCustomerParty[\s\S]*?schemeID="/.test(xml)) {
        errores.push({ codigo: '2014', mensaje: 'Falta el documento del receptor' });
    }
    if (!/AddressTypeCode>\d{4}</.test(xml)) {
        errores.push({ codigo: '3030', mensaje: 'Falta el código de establecimiento de 4 dígitos' });
    }
    for (const agencia of atributos(xml, 'listAgencyName')) {
        if (!AGENCIAS.has(agencia)) errores.push({ codigo: '4251', mensaje: `Agencia de catálogo no reconocida: ${agencia}` });
    }
    for (const agencia of atributos(xml, 'schemeAgencyName')) {
        if (agencia !== 'PE:SUNAT') errores.push({ codigo: '4256', mensaje: 'schemeAgencyName del tributo no es PE:SUNAT' });
    }
    for (const lista of atributos(xml, 'listName')) {
        if (!LISTAS.has(lista)) errores.push({ codigo: '4252', mensaje: `listName no reconocido: ${lista}` });
    }
    for (const nombre of atributos(xml, 'schemeName')) {
        if (nombre !== 'Codigo de tributos') errores.push({ codigo: '4255', mensaje: 'schemeName del tributo no es Codigo de tributos' });
    }
    for (const listaId of atributos(xml, 'listID')) {
        if (listaId !== '0101' && listaId !== 'ISO 4217 Alpha') errores.push({ codigo: '4254', mensaje: `listID no reconocido: ${listaId}` });
    }
    for (const uri of atributos(xml, 'listURI')) {
        if (!uri.startsWith('urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo')) {
            errores.push({ codigo: '4253', mensaje: 'El URI de catálogo no es el de SUNAT' });
        }
    }
    for (const uri of atributos(xml, 'schemeURI')) {
        if (uri !== 'urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo05') {
            errores.push({ codigo: '4257', mensaje: 'El URI del tributo no es el catálogo 05' });
        }
    }
    for (const monedaImporte of atributos(xml, 'currencyID')) {
        if (moneda && monedaImporte !== moneda) errores.push({ codigo: '2071', mensaje: 'Hay un importe en una moneda distinta a la del comprobante' });
    }
    const etiqueta = documento === 'CreditNote' ? 'CreditNoteLine' : 'InvoiceLine';
    const cantidadTag = documento === 'CreditNote' ? 'CreditedQuantity' : 'InvoicedQuantity';
    const ids = [];
    for (const linea of xml.split(new RegExp(`(?=<(?:\\w+:)?${etiqueta}\\b)`)).slice(1)) {
        const idLinea = primero(linea, 'ID');
        ids.push(idLinea);
        if (!/^[1-9]\d{0,2}$/.test(idLinea)) errores.push({ codigo: '2137', mensaje: 'El número de orden de la línea no es válido' });
        const gratuita = />9996</.test(linea);
        const tiposPrecio = todos(linea, 'PriceTypeCode');
        const cantidad = linea.match(new RegExp(`<(?:\\w+:)?${cantidadTag}([^>]*)>([^<]+)`));
        const unidad = cantidad ? (cantidad[1].match(/unitCode="([^"]+)"/) || [])[1] : '';
        if (!cantidad || !(Number(cantidad[2]) > 0)) errores.push({ codigo: '2024', mensaje: 'Una línea no tiene cantidad mayor que cero' });
        if (!unidad || !UNIDADES.has(unidad)) errores.push({ codigo: '2883', mensaje: 'La unidad de la línea no está en el catálogo 03 del salón' });
        const descripcion = primero(linea, 'Description');
        if (!descripcion) errores.push({ codigo: '2026', mensaje: 'Una línea no tiene descripción' });
        else if (descripcion.length > 500) errores.push({ codigo: '2027', mensaje: 'La descripción de la línea supera 500 caracteres' });
        if (cantidad && !DINERO.test(cantidad[2]) && !/^\d{1,12}(\.\d{1,10})?$/.test(cantidad[2])) {
            errores.push({ codigo: '2025', mensaje: 'La cantidad no tiene el formato decimal de SUNAT' });
        }
        const precios = todos(linea, 'PriceAmount');
        if (!precios.length) errores.push({ codigo: '2068', mensaje: 'Una línea no tiene valor unitario' });
        if (precios.some((precio) => !DINERO.test(precio))) errores.push({ codigo: '2369', mensaje: 'El valor unitario no es un decimal de hasta 10 posiciones' });
        if (!linea.includes('AlternativeConditionPrice')) errores.push({ codigo: '2028', mensaje: 'Una línea no tiene precio de venta' });
        if (tiposPrecio.some((tipo) => tipo !== '01' && tipo !== '02')) errores.push({ codigo: '2410', mensaje: 'El código de precio no es 01 ni 02' });
        if (new Set(tiposPrecio).size !== tiposPrecio.length) errores.push({ codigo: '2409', mensaje: 'La línea repite el código de precio' });
        if (gratuita && !tiposPrecio.includes('02')) errores.push({ codigo: '3234', mensaje: 'La operación gratuita no tiene precio referencial' });
        if (!gratuita && tiposPrecio.includes('02')) errores.push({ codigo: '3224', mensaje: 'Hay precio referencial sin operación gratuita' });
        const sinReferencia = linea.replace(/<(?:\w+:)?AlternativeConditionPrice>[\s\S]*?<\/(?:\w+:)?AlternativeConditionPrice>/, '');
        const unitario = primero(sinReferencia, 'PriceAmount');
        const referencial = primero(linea, 'PriceAmount');
        if (gratuita && Number(unitario) !== 0) errores.push({ codigo: '2640', mensaje: 'La operación gratuita debe tener valor unitario 0' });
        if (gratuita && !(Number(referencial) > 0)) errores.push({ codigo: '2367', mensaje: 'La operación gratuita no tiene valor referencial' });
        const ventaLinea = primero(linea, 'LineExtensionAmount');
        if (ventaLinea && !/^\d{1,12}\.\d{2}$/.test(ventaLinea)) errores.push({ codigo: '2370', mensaje: 'El valor de venta de la línea no tiene dos decimales' });
        const tributosLinea = (linea.match(/<(?:\w+:)?TaxTotal\b/g) || []).length;
        if (tributosLinea !== 1) errores.push({ codigo: tributosLinea ? '3026' : '3195', mensaje: 'La línea debe tener un solo total de tributo' });
        validarTributos(linea, errores);
        validarCargos(linea, errores, false);
    }
    if (!ids.length) errores.push({ codigo: '2023', mensaje: 'El comprobante no tiene líneas' });
    if (new Set(ids).size !== ids.length) errores.push({ codigo: '2752', mensaje: 'Hay dos líneas con el mismo número de orden' });
    if (!xml.includes('TaxTotal')) errores.push({ codigo: '2956', mensaje: 'Falta el total de tributos' });
    const taxTotals = (xml.match(/<(?:\w+:)?TaxTotal\b/g) || []).length;
    if (ids.length && taxTotals !== ids.length + 1) errores.push({ codigo: '3024', mensaje: 'El número de totales de tributo no cuadra con las líneas' });
    const cabecera = xml.split(/<(?:\w+:)?(?:Invoice|CreditNote)Line\b/)[0];
    validarTributos(cabecera, errores);
    const leyendas = [...xml.matchAll(/<(?:\w+:)?Note\b([^>]*)>([^<]*)</g)];
    const codigosLeyenda = [];
    for (const leyenda of leyendas) {
        const codigo = (leyenda[1].match(/languageLocaleID="([^"]+)"/) || [])[1];
        if (codigo) codigosLeyenda.push(codigo);
        if (leyenda[2].trim().length > 200) errores.push({ codigo: '3006', mensaje: 'Una leyenda supera 200 caracteres' });
    }
    if (new Set(codigosLeyenda).size !== codigosLeyenda.length) errores.push({ codigo: '3014', mensaje: 'Hay dos leyendas con el mismo código' });
    for (const motivo of todos(xml, 'AllowanceChargeReasonCode')) {
        if (!['00', '01', '02', '03', '04', '05', '06'].includes(motivo)) {
            errores.push({ codigo: '2954', mensaje: 'El motivo de descuento no está en el catálogo 53 del salón' });
        }
    }
    const cliente = (xml.match(/<(?:\w+:)?AccountingCustomerParty>([\s\S]*?)<\/(?:\w+:)?AccountingCustomerParty>/) || [])[1] || '';
    const scheme = (cliente.match(/schemeID="([^"]+)"/) || [])[1];
    const numDoc = (cliente.match(/<(?:\w+:)?ID\b[^>]*>([^<]+)/) || [])[1];
    if (!scheme) errores.push({ codigo: '2015', mensaje: 'Falta el tipo de documento del receptor' });
    if (scheme === '6' && !/^\d{11}$/.test(numDoc || '')) errores.push({ codigo: '2017', mensaje: 'El RUC del receptor no tiene 11 dígitos' });
    if (scheme === '1' && !/^\d{8}$/.test(numDoc || '')) errores.push({ codigo: '2801', mensaje: 'El DNI del receptor no tiene 8 dígitos' });
    if (scheme && !['0', '1', '4', '6', '7', '-'].includes(scheme)) errores.push({ codigo: '2016', mensaje: 'El tipo de documento del receptor no está en el catálogo 06 del salón' });
    if (['4', '7', '0'].includes(scheme) && numDoc && numDoc !== '-' && !/^[A-Z0-9-]{1,15}$/i.test(numDoc)) {
        errores.push({ codigo: '2802', mensaje: 'El documento del receptor no tiene un formato válido' });
    }
    const proveedor = (xml.match(/<(?:\w+:)?AccountingSupplierParty>([\s\S]*?)<\/(?:\w+:)?AccountingSupplierParty>/) || [])[1] || '';
    const calle = primero(proveedor, 'StreetName');
    if (calle && calle !== '-' && (calle.length < 3 || calle.length > 200)) {
        errores.push({ codigo: '4094', mensaje: 'La dirección del emisor debe tener de 3 a 200 caracteres' });
    }
    if ((proveedor.match(/<(?:\w+:)?PartyIdentification\b/g) || []).length > 1) {
        errores.push({ codigo: '3089', mensaje: 'El emisor tiene más de un documento' });
    }
    if ((cliente.match(/<(?:\w+:)?PartyIdentification\b/g) || []).length > 1) {
        errores.push({ codigo: '3090', mensaje: 'El receptor tiene más de un documento' });
    }
    if (!primero(xml, 'LineExtensionAmount')) errores.push({ codigo: '3288', mensaje: 'Falta el total valor de venta' });
    if (!primero(xml, 'PayableAmount')) errores.push({ codigo: '3305', mensaje: 'Falta el importe total a pagar' });
    validarCargos(cabecera, errores, true);
    const sumaLineas = xml.split(new RegExp(`(?=<(?:\\w+:)?${etiqueta}\\b)`)).slice(1)
        .filter((linea) => !/>9996</.test(linea))
        .reduce((suma, linea) => suma + (Number(primero(linea, 'LineExtensionAmount')) || 0), 0);
    const totalVenta = Number(primero(xml, 'LineExtensionAmount'));
    const ajusteGlobal = primero(cabecera, 'ChargeIndicator') === 'true'
        ? -(Number(primero(cabecera, 'Amount')) || 0)
        : (Number(primero(cabecera, 'Amount')) || 0);
    if (Number.isFinite(totalVenta) && Math.abs(sumaLineas - ajusteGlobal - totalVenta) > 0.02) {
        errores.push({ codigo: '3278', mensaje: 'El total valor de venta no cuadra con las líneas' });
    }
}

function validarCargos(fragmento, errores, global) {
    const bloques = fragmento.split(/<(?:\w+:)?AllowanceCharge\b/).slice(1);
    for (const bloque of bloques) {
        const motivo = primero(bloque, 'AllowanceChargeReasonCode');
        const indicador = primero(bloque, 'ChargeIndicator');
        const monto = primero(bloque, 'Amount');
        if (!motivo) errores.push({ codigo: '3073', mensaje: 'El descuento no tiene motivo' });
        if (!indicador) errores.push({ codigo: '3072', mensaje: 'El descuento no indica si es cargo' });
        if (['00', '01'].includes(motivo) && indicador && indicador !== 'false') {
            errores.push({ codigo: '3114', mensaje: 'El descuento de ítem debe ir como cargo falso' });
        }
        if (global && ['00', '01', '47', '48'].includes(motivo)) {
            errores.push({ codigo: '4291', mensaje: 'Ese motivo no corresponde a un cargo global' });
        }
        if (monto && !/^\d{1,12}\.\d{2}$/.test(monto)) errores.push({ codigo: '2955', mensaje: 'El monto del descuento no tiene dos decimales' });
    }
}

function validarTributos(xml, errores) {
    const esquemas = [...xml.matchAll(/<(?:\w+:)?TaxScheme>([\s\S]*?)<\/(?:\w+:)?TaxScheme>/g)];
    const ids = [];
    for (const esquema of esquemas) {
        const cuerpo = esquema[1];
        const codigo = (cuerpo.match(/<(?:\w+:)?ID\b[^>]*>([^<]+)/) || [])[1];
        const nombre = (cuerpo.match(/<(?:\w+:)?Name>([^<]+)/) || [])[1];
        const tipo = (cuerpo.match(/<(?:\w+:)?TaxTypeCode>([^<]+)/) || [])[1];
        if (!codigo || !TRIBUTOS[codigo]) {
            errores.push({ codigo: '3007', mensaje: 'El código de tributo no es IGV, exonerado, inafecto ni gratuito' });
            continue;
        }
        ids.push(codigo);
        if (nombre !== TRIBUTOS[codigo][0]) errores.push({ codigo: '2964', mensaje: 'El nombre del tributo no corresponde al código' });
        if (tipo !== TRIBUTOS[codigo][1]) errores.push({ codigo: '2961', mensaje: 'El código internacional del tributo no corresponde' });
    }
    if (new Set(ids).size !== ids.length && ids.length) errores.push({ codigo: '3068', mensaje: 'Hay dos subtotales con el mismo tributo' });
}

function validarResumen(xml, errores) {
    const nombre = primero(xml, 'RegistrationName');
    if (!nombre) errores.push({ codigo: '2229', mensaje: 'Falta la razón social del emisor del resumen' });
    else if (nombre.length < 3 || nombre.length > 100) errores.push({ codigo: '2228', mensaje: 'La razón social del resumen debe tener de 3 a 100 caracteres' });
    if (!/>6</.test(xml)) errores.push({ codigo: '2218', mensaje: 'El emisor del resumen no declara tipo de documento 6' });
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const emision = primero(xml, 'IssueDate');
    if (emision && emision > hoy) errores.push({ codigo: '2236', mensaje: 'La fecha del resumen es futura' });
    const referencia = primero(xml, 'ReferenceDate');
    if (referencia && emision && referencia > emision) errores.push({ codigo: '2671', mensaje: 'La fecha de los comprobantes es posterior a la del resumen' });
    const ids = [];
    const lineas = xml.split(/(?=<(?:\w+:)?SummaryDocumentsLine\b)/).slice(1);
    if (!lineas.length) errores.push({ codigo: '2255', mensaje: 'El resumen no tiene líneas' });
    lineas.forEach((linea, indice) => {
        const n = Number(primero(linea, 'LineID'));
        if (!primero(linea, 'LineID')) errores.push({ codigo: '2239', mensaje: 'Falta el número de fila' });
        else if (!(n >= 1) || String(n).length > 5) errores.push({ codigo: '2238', mensaje: 'El número de fila del resumen no es válido' });
        const tipo = primero(linea, 'DocumentTypeCode');
        if (!tipo) errores.push({ codigo: '2242', mensaje: 'Falta el tipo de comprobante de la línea' });
        else if (!['03', '07', '08'].includes(tipo)) errores.push({ codigo: '2241', mensaje: 'El resumen solo admite boleta, nota de crédito o nota de débito' });
        const idDoc = primero(linea, 'ID');
        if (!idDoc) errores.push({ codigo: '2512', mensaje: 'Falta la serie y el número del comprobante' });
        ids.push(`${tipo}-${idDoc}`);
        const total = primero(linea, 'TotalAmount');
        if (!DINERO.test(total || '')) errores.push({ codigo: '2251', mensaje: 'El importe de la línea del resumen no tiene dos decimales' });
        else if (Number(total) > 700 && !linea.includes('AccountingCustomerParty')) {
            errores.push({ codigo: '2514', mensaje: 'Una venta mayor a S/ 700 no lleva receptor' });
        }
        const pagos = todos(linea, 'InstructionID');
        if (!pagos.length) errores.push({ codigo: '2257', mensaje: 'Falta el tipo de valor de venta' });
        if (pagos.some((pago) => !['01', '02', '03'].includes(pago))) errores.push({ codigo: '2256', mensaje: 'El tipo de valor de venta no está en el listado' });
        if (new Set(pagos).size !== pagos.length) errores.push({ codigo: '2357', mensaje: 'La línea repite el tipo de valor de venta' });
        const tributo = primero(linea, 'ID') && linea.includes('TaxScheme') ? (linea.match(/<(?:\w+:)?TaxScheme>[\s\S]*?<(?:\w+:)?ID\b[^>]*>([^<]+)/) || [])[1] : '';
        if (!tributo) errores.push({ codigo: '2269', mensaje: 'Falta el código de tributo de la línea' });
        else if (!TRIBUTOS[tributo]) errores.push({ codigo: '2268', mensaje: 'El tributo de la línea no está en el listado' });
        const nombreTributo = (linea.match(/<(?:\w+:)?TaxScheme>[\s\S]*?<(?:\w+:)?Name>([^<]+)/) || [])[1];
        if (tributo && !nombreTributo) errores.push({ codigo: '2271', mensaje: 'Falta el nombre del tributo del resumen' });
        if (tributo && nombreTributo && nombreTributo !== TRIBUTOS[tributo][0]) errores.push({ codigo: tributo === '9996' ? '3051' : '2276', mensaje: 'El nombre del tributo del resumen no corresponde' });
        const idsTributo = [...linea.matchAll(/<(?:\w+:)?TaxScheme>[\s\S]*?<(?:\w+:)?ID\b[^>]*>([^<]+)/g)].map((m) => m[1]);
        if (new Set(idsTributo).size !== idsTributo.length) errores.push({ codigo: '2355', mensaje: 'La línea del resumen repite un tributo' });
        for (const [, sub] of linea.matchAll(/<(?:\w+:)?TaxSubtotal\b[^>]*>([\s\S]*?)<\/(?:\w+:)?TaxSubtotal>/g)) {
            const base = Number(primero(sub, 'TaxableAmount'));
            const impuesto = Number(primero(sub, 'TaxAmount'));
            const porcentaje = primero(sub, 'Percent');
            const [, esquema = ''] = sub.match(/<(?:\w+:)?TaxScheme\b[^>]*>([\s\S]*?)<\/(?:\w+:)?TaxScheme>/) || [];
            if (!porcentaje && primero(esquema, 'ID') === '9996') {
                errores.push({ codigo: '2992', mensaje: 'Falta el porcentaje de IGV del tributo gratuito del resumen' });
            }
            if (porcentaje && Math.abs(impuesto - (base * Number(porcentaje)) / 100) > 0.1) {
                errores.push({ codigo: '2344', mensaje: 'El impuesto del resumen no cuadra con la base y la tasa' });
            }
        }
        const tasa = primero(linea, 'Percent');
        if (['1000', '9996'].includes(tributo) && tasa && !TASAS.has(Number(tasa))) {
            errores.push({ codigo: '3504', mensaje: 'La tasa del resumen no es 10, 10.5 ni 18' });
        }
        if (primero(linea, 'ConditionCode') && !['1', '2', '3'].includes(primero(linea, 'ConditionCode'))) {
            errores.push({ codigo: '2896', mensaje: 'El código de operación del resumen no está en el listado' });
        }
        if (indice === 0 && n !== 1) errores.push({ codigo: '2239', mensaje: 'La primera fila del resumen no empieza en 1' });
    });
    if (new Set(ids).size !== ids.length) errores.push({ codigo: '3094', mensaje: 'El resumen repite un comprobante' });
}

function validarBaja(xml, errores) {
    const nombre = primero(xml, 'RegistrationName');
    if (!nombre) errores.push({ codigo: '2229', mensaje: 'Falta la razón social de la baja' });
    else if (nombre.length < 3 || nombre.length > 100) errores.push({ codigo: '2228', mensaje: 'La razón social de la baja debe tener de 3 a 100 caracteres' });
    if (primero(xml, 'AdditionalAccountID') !== '6') errores.push({ codigo: '2287', mensaje: 'La baja no declara al emisor como RUC' });
    const linea = primero(xml, 'LineID');
    if (!linea) errores.push({ codigo: '2307', mensaje: 'Falta el número de ítem de la baja' });
    else if (!(Number(linea) >= 1)) errores.push({ codigo: '2306', mensaje: 'El número de ítem de la baja es menor que 1' });
    const tipo = primero(xml, 'DocumentTypeCode');
    if (!tipo) errores.push({ codigo: '2309', mensaje: 'Falta el tipo de documento dado de baja' });
    else if (!['01', '07'].includes(tipo)) errores.push({ codigo: '2308', mensaje: 'La baja del salón solo anula factura o nota de crédito' });
    const serie = primero(xml, 'DocumentSerialID');
    if (!serie) errores.push({ codigo: '2311', mensaje: 'Falta la serie del documento dado de baja' });
    else if (!/^[FB][A-Z0-9]{3}$/.test(serie)) errores.push({ codigo: '2310', mensaje: 'La serie dada de baja no tiene el formato del salón' });
    const numero = primero(xml, 'DocumentNumberID');
    if (!numero) errores.push({ codigo: '2313', mensaje: 'Falta el número dado de baja' });
    else if (!/^\d{1,8}$/.test(numero)) errores.push({ codigo: '2312', mensaje: 'El número dado de baja no es de hasta 8 dígitos' });
    const motivo = primero(xml, 'VoidReasonDescription');
    if (motivo && motivo.length < 3) errores.push({ codigo: '4203', mensaje: 'El motivo de baja tiene menos de 3 caracteres' });
}

function validarFirma(xml, errores) {
    if (!/<(?:\w+:)?Signature\b[^>]*\bId=/.test(xml)) errores.push({ codigo: '2085', mensaje: 'La firma no tiene Id' });
    if (!xml.includes('CanonicalizationMethod')) errores.push({ codigo: '2087', mensaje: 'Falta CanonicalizationMethod' });
    if (!xml.includes('SignatureMethod')) errores.push({ codigo: '2089', mensaje: 'Falta SignatureMethod' });
    if (!/URI=""/.test(xml)) errores.push({ codigo: '2091', mensaje: 'La referencia de la firma no tiene URI vacía' });
    const digest = primero(xml, 'DigestValue');
    const firmaValor = primero(xml, 'SignatureValue');
    if (!digest) errores.push({ codigo: '2097', mensaje: 'Falta DigestValue' });
    else if (!/^[A-Za-z0-9+/=]+$/.test(digest)) errores.push({ codigo: '2098', mensaje: 'DigestValue no es base64' });
    if (!firmaValor) errores.push({ codigo: '2099', mensaje: 'Falta SignatureValue' });
    else if (!/^[A-Za-z0-9+/=]+$/.test(firmaValor)) errores.push({ codigo: '2100', mensaje: 'SignatureValue no es base64' });
    if (!xml.includes('X509Certificate')) errores.push({ codigo: '2101', mensaje: 'Falta el certificado en la firma' });
    if (!xml.includes('>SIGN<')) errores.push({ codigo: '2076', mensaje: 'Falta el identificador de la firma declarada' });
    if (!xml.includes('DigestMethod')) errores.push({ codigo: '2095', mensaje: 'Falta DigestMethod' });
    if (!xml.includes('Transform')) errores.push({ codigo: '2093', mensaje: 'Falta Transform' });
    const firmante = (xml.match(/<(?:\w+:)?SignatoryParty>([\s\S]*?)<\/(?:\w+:)?SignatoryParty>/) || [])[1] || '';
    const rucFirma = (firmante.match(/<(?:\w+:)?ID\b[^>]*>(\d{11})</) || [])[1];
    const rucEmisor = (xml.match(/AccountingSupplierParty[\s\S]*?<(?:\w+:)?ID\b[^>]*>(\d{11})</) || [])[1];
    if (!rucFirma) errores.push({ codigo: '2079', mensaje: 'La firma no identifica al emisor' });
    else if (rucEmisor && rucFirma !== rucEmisor) errores.push({ codigo: '2078', mensaje: 'El RUC de la firma no es el del emisor' });
    if ([...xml.matchAll(/Algorithm="([^"]*)"/g)].some((m) => !m[1] || m[1].length > 3000)) {
        errores.push({ codigo: '2086', mensaje: 'El algoritmo de la firma no tiene un formato válido' });
    }
}

function validarNombre(nombre, id, documento, xml, errores) {
    if (documento === 'Invoice' || documento === 'CreditNote') {
        const partes = nombre.match(/^(\d{11})-(01|03|07)-([FB][A-Z0-9]{3})-(\d{8})$/);
        if (!partes) {
            errores.push({ codigo: '0159', mensaje: 'El nombre del XML no es RUC-tipo-serie-número' });
            return;
        }
        if (id !== `${partes[3]}-${partes[4]}`) {
            const serieXml = id.split('-')[0];
            errores.push({ codigo: serieXml === partes[3] ? '1036' : '1035', mensaje: 'La serie o el número del XML no coinciden con el nombre del archivo' });
        }
        const rucXml = (xml.match(/AccountingSupplierParty[\s\S]*?schemeID="6"[^>]*>(\d{11})</) || [])[1];
        if (rucXml && rucXml !== partes[1]) errores.push({ codigo: '1034', mensaje: 'El RUC del XML no coincide con el nombre del archivo' });
        return;
    }
    const lote = nombre.match(/^(\d{11})-((?:RC|RA)-\d{8}-\d+)$/);
    if (!lote) {
        errores.push({ codigo: '0151', mensaje: 'El nombre del resumen o la baja no es RUC-RC/RA-fecha-número' });
        return;
    }
    if (id && id !== lote[2]) errores.push({ codigo: '2220', mensaje: 'El ID del XML no coincide con el nombre del archivo' });
}

module.exports = { validarAntesDeEnviar, ErrorValidacionSunat };
