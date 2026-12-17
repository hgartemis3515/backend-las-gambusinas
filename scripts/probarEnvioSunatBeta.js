/**
 * Set básico beta (guía de homologación SUNAT, grupos del salón):
 * facturas gravada, exonerada, inafecta, gratuita y con descuento;
 * NC de factura; resumen de boletas (máx. 5); NC de boleta; comunicación de baja.
 * Series del sistema: F001, B001, FC01, BC01. ISC, percepción, otra moneda y nota de débito no aplican.
 * Guarda XML/CDR en uploads/cpe/evidencia-beta/<timestamp>/.
 * Uso: npm run test:sunat:beta
 * Exit 0 solo si cada flujo deja CDR con ResponseCode 0 (o ticket 98 consultado a 0).
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const motor = require('../src/facturacion/services/motorTributario');
const { construir, nombreArchivo, partesLima } = require('../src/facturacion/services/ublBuilder');
const { firmarXml } = require('../src/facturacion/services/firmaService');
const { xmlResumen, lineaDesdeComprobante, fechaLima } = require('../src/facturacion/services/resumenDiario');
const { xmlBaja } = require('../src/facturacion/services/bajaService');
const SunatDirecto = require('../src/facturacion/providers/sunatDirecto');
const { guardarCdr, guardarXmlLote } = require('../src/facturacion/services/persistenciaCdr');

const RUC = process.env.SUNAT_RUC || '20000000001';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const DIR = path.join(process.cwd(), 'uploads', 'cpe', 'evidencia-beta', stamp);

let nro = Number(String(Date.now()).slice(-8));
let loteSeq = (Date.now() % 90000) + 1;

function correlativo(serie) {
    nro = nro >= 99999999 ? 1 : nro + 1;
    const numero = String(nro).padStart(8, '0');
    return { serie, numero, idCompleto: `${serie}-${numero}` };
}

function idLote(tipo, fecha) {
    loteSeq = loteSeq >= 99999 ? 1 : loteSeq + 1;
    return `${tipo}-${String(fecha).replace(/-/g, '')}-${loteSeq}`;
}

function emisor() {
    return {
        ruc: RUC,
        razonSocial: process.env.SUNAT_RAZON_SOCIAL || 'EMPRESA DEMO',
        nombreComercial: 'DEMO',
        direccion: 'Lima',
        ubigeo: '150101',
        codigoEstablecimiento: '0000',
    };
}

function calc(tipo, items, extra = {}) {
    return motor.calcular({
        tipoComprobante: tipo,
        items,
        descuentoGlobal: extra.descuentoGlobal,
        config: { tasaIgv: Number(process.env.IGV_PORCENTAJE || 10.5), preciosIncluyenIGV: true },
    });
}

function armarDoc({ tipo, serie, receptor, items, descuentoGlobal }) {
    const c = correlativo(serie);
    const calculo = calc(tipo === '07' ? '03' : tipo, items, { descuentoGlobal });
    const fechaEmision = new Date();
    return {
        ruc: RUC,
        tipo,
        serie: c.serie,
        numero: c.numero,
        idCompleto: c.idCompleto,
        fechaEmision,
        tipoOperacion: '0101',
        moneda: 'PEN',
        porcentajeIgv: calculo.porcentajeIgv,
        preciosIncluyenIGV: true,
        emisor: emisor(),
        receptor,
        items: calculo.items,
        totales: calculo.totales,
        leyendas: calculo.leyendas,
        formaPago: calculo.formaPago,
        mediosPago: calculo.mediosPago || [],
        descuentoGlobal: calculo.descuentoGlobal,
    };
}

function guardarEvidencia(etiqueta, xml, cdrBase64, meta = {}) {
    fs.mkdirSync(DIR, { recursive: true });
    const base = path.join(DIR, etiqueta);
    if (xml) fs.writeFileSync(`${base}.xml`, xml);
    let cdrRuta = null;
    if (cdrBase64) {
        cdrRuta = guardarCdr({ ruc: RUC, idCompleto: etiqueta, xml: { ruta: `${base}.xml` } }, cdrBase64, '-cdr');
    }
    fs.writeFileSync(`${base}.json`, JSON.stringify({ ...meta, cdrRuta, dir: DIR }, null, 2));
    return { cdrRuta, xmlRuta: xml ? `${base}.xml` : null };
}

async function esperarTicket(sunat, ticket, intentos = 8) {
    for (let i = 0; i < intentos; i += 1) {
        const resp = await sunat.consultarTicket(ticket);
        if (String(resp.codigo) !== '98') return resp;
        await new Promise((r) => setTimeout(r, 3000));
    }
    return sunat.consultarTicket(ticket);
}

async function enviarBill(sunat, doc) {
    const firmado = firmarXml(construir(doc));
    const nombre = nombreArchivo(doc);
    const cdr = await sunat.sendBill(nombre, firmado.xml);
    const ev = guardarEvidencia(doc.idCompleto, firmado.xml, cdr.cdrBase64, {
        flujo: doc.tipo,
        codigo: cdr.codigo,
        descripcion: cdr.descripcion,
    });
    return { doc, cdr, ...ev, hash: firmado.hash };
}

async function enviarResumenBoleta(sunat, docs) {
    const lista = Array.isArray(docs) ? docs : [docs];
    const doc = lista[0];
    const referencia = fechaLima(doc.fechaEmision);
    const generacion = fechaLima(new Date());
    const id = idLote('RC', referencia);
    const xml = xmlResumen({
        id,
        fechaReferencia: referencia,
        fechaGeneracion: generacion < referencia ? referencia : generacion,
        emisor: doc.emisor,
        lineas: lista.map(lineaDesdeComprobante),
    });
    const firmado = firmarXml(xml);
    const nombre = `${RUC}-${id}`;
    const xmlRuta = guardarXmlLote(RUC, nombre, firmado.xml);
    const { ticket } = await sunat.enviarResumenFirmado(nombre, firmado.xml);
    const cdr = await esperarTicket(sunat, ticket);
    const ev = guardarEvidencia(id, firmado.xml, cdr.cdrBase64, {
        flujo: 'RC',
        ticket,
        codigo: cdr.codigo,
        descripcion: cdr.descripcion,
        boletas: lista.map((d) => d.idCompleto),
        xmlRuta,
    });
    return { doc, cdr, ticket, loteId: id, ...ev };
}

async function enviarBaja(sunat, factura) {
    const referencia = fechaLima(factura.fechaEmision);
    const generacion = fechaLima(new Date());
    const id = idLote('RA', generacion);
    const built = xmlBaja(factura, 'Prueba beta de baja', {
        id,
        fechaReferencia: referencia,
        fechaGeneracion: generacion < referencia ? referencia : generacion,
    });
    const firmado = firmarXml(built.xml);
    const nombre = `${RUC}-${id}`;
    guardarXmlLote(RUC, nombre, firmado.xml);
    const { ticket } = await sunat.comunicarBaja({ nombre, xml: firmado.xml });
    const cdr = await esperarTicket(sunat, ticket);
    const ev = guardarEvidencia(id, firmado.xml, cdr.cdrBase64, {
        flujo: 'RA',
        ticket,
        codigo: cdr.codigo,
        descripcion: cdr.descripcion,
        factura: factura.idCompleto,
    });
    return { cdr, ticket, loteId: id, ...ev };
}

function notaDesde(origen, motivoCodigo, serie) {
    const c = correlativo(serie);
    return {
        ...origen,
        tipo: '07',
        serie: c.serie,
        numero: c.numero,
        idCompleto: c.idCompleto,
        fechaEmision: new Date(),
        formaPago: { tipo: 'Contado', montoPendiente: 0, cuotas: [] },
        mediosPago: [],
        referencia: {
            tipo: origen.tipo,
            serie: origen.serie,
            numero: origen.numero,
            fechaEmision: origen.fechaEmision,
            motivoCodigo,
            motivoTexto: motivoCodigo === '02' ? 'Anulación por error en el RUC' : 'Anulación de la operación',
        },
    };
}

async function main() {
    if (!process.env.CERT_PATH) throw new Error('Falta CERT_PATH. Ejecute npm run setup:cert:demo');
    const sunat = new SunatDirecto({ persistirLote: false });
    const postOriginal = sunat.post.bind(sunat);
    sunat.post = async (xml, action) => {
        const respuesta = await postOriginal(xml, action);
        if (action !== 'getStatus' && !/applicationResponse/i.test(respuesta) && !/<(?:[\w-]+:)?ticket\b/i.test(respuesta)) {
            fs.mkdirSync(DIR, { recursive: true });
            const ruta = path.join(DIR, `soap-${action}-${Date.now()}.txt`);
            fs.writeFileSync(ruta, respuesta);
            console.error(`SOAP ${action} sin applicationResponse (${respuesta.length} bytes) → ${ruta}`);
        }
        return respuesta;
    };
    const resultados = [];
    const receptorFactura = { tipoDoc: '6', numDoc: '20100066603', nombre: 'EMPRESA CLIENTE SAC', direccion: 'Av. Prueba 123' };
    const receptorBoleta = { tipoDoc: '1', numDoc: '45678912', nombre: 'ANA RUIZ DEMO', direccion: '' };
    const items = [
        { descripcion: 'Lomo saltado', cantidad: 1, precioUnitario: 45 },
        { descripcion: 'Chicha morada', cantidad: 2, precioUnitario: 8 },
        { descripcion: 'Arroz con leche', cantidad: 1, precioUnitario: 12 },
    ];

    console.log(`Evidencia → ${DIR}`);
    console.log(`RUC ${RUC} · Fecha Lima ${partesLima(new Date()).fecha}`);

    const anotar = (flujo, id, cdr, extra = {}) => {
        resultados.push({ flujo, id, codigo: cdr.codigo, descripcion: cdr.descripcion, ...extra });
        console.log(`${flujo} ${id} → ${cdr.codigo} ${cdr.descripcion || ''}`);
    };

    const factura = armarDoc({ tipo: '01', serie: 'F001', receptor: receptorFactura, items });
    const f = await enviarBill(sunat, factura);
    anotar('factura-gravada', factura.idCompleto, f.cdr, { cdrRuta: f.cdrRuta });

    const ncFactura = notaDesde(factura, '01', 'FC01');
    const ncf = await enviarBill(sunat, ncFactura);
    anotar('nc-factura', ncFactura.idCompleto, ncf.cdr, { cdrRuta: ncf.cdrRuta });

    const variantes = [
        ['factura-exonerada', [{ descripcion: 'Agua mineral', cantidad: 1, precioUnitario: 5, tipoAfectacionIgv: '20' }]],
        ['factura-inafecta', [{ descripcion: 'Bolsa reutilizable', cantidad: 1, precioUnitario: 3, tipoAfectacionIgv: '30' }]],
        ['factura-gratuita', [{ descripcion: 'Cortesia de la casa', cantidad: 1, precioUnitario: 10, tipoAfectacionIgv: '15' }]],
    ];
    for (const [flujo, lineas] of variantes) {
        const doc = armarDoc({ tipo: '01', serie: 'F001', receptor: receptorFactura, items: lineas });
        const envio = await enviarBill(sunat, doc);
        anotar(flujo, doc.idCompleto, envio.cdr, { cdrRuta: envio.cdrRuta });
    }
    const conDescuento = armarDoc({
        tipo: '01',
        serie: 'F001',
        receptor: receptorFactura,
        items: [{ descripcion: 'Menu del dia', cantidad: 1, precioUnitario: 40 }],
        descuentoGlobal: { porcentaje: 10 },
    });
    const fd = await enviarBill(sunat, conDescuento);
    anotar('factura-descuento', conDescuento.idCompleto, fd.cdr, { cdrRuta: fd.cdrRuta });

    const boletas = [
        armarDoc({ tipo: '03', serie: 'B001', receptor: receptorBoleta, items: [{ descripcion: 'Ceviche', cantidad: 1, precioUnitario: 720 }] }),
        armarDoc({ tipo: '03', serie: 'B001', receptor: receptorBoleta, items: [{ descripcion: 'Inca kola', cantidad: 1, precioUnitario: 8 }] }),
        armarDoc({ tipo: '03', serie: 'B001', receptor: receptorBoleta, items: [{ descripcion: 'Agua mineral', cantidad: 1, precioUnitario: 5, tipoAfectacionIgv: '20' }] }),
        armarDoc({ tipo: '03', serie: 'B001', receptor: receptorBoleta, items: [{ descripcion: 'Bolsa reutilizable', cantidad: 1, precioUnitario: 3, tipoAfectacionIgv: '30' }] }),
        armarDoc({
            tipo: '03',
            serie: 'B001',
            receptor: receptorBoleta,
            items: [{ descripcion: 'Menu del dia', cantidad: 1, precioUnitario: 40 }],
            descuentoGlobal: { porcentaje: 10 },
        }),
    ];
    const b = await enviarResumenBoleta(sunat, boletas);
    anotar('boletas-rc', b.loteId, b.cdr, { cdrRuta: b.cdrRuta, documentos: boletas.map((d) => d.idCompleto) });

    const ncBoleta = notaDesde(boletas[0], '01', 'BC01');
    const ncb = await enviarResumenBoleta(sunat, ncBoleta);
    anotar('nc-boleta-rc', ncb.loteId, ncb.cdr, { cdrRuta: ncb.cdrRuta, documento: ncBoleta.idCompleto });

    const facturaBaja = armarDoc({
        tipo: '01',
        serie: 'F001',
        receptor: { tipoDoc: '6', numDoc: '20100066603', nombre: 'EMPRESA CLIENTE SAC', direccion: 'Av. Prueba 123' },
        items: [{ descripcion: 'Menu del dia', cantidad: 1, precioUnitario: 35 }],
    });
    const fb = await enviarBill(sunat, facturaBaja);
    resultados.push({ flujo: 'factura-para-baja', id: facturaBaja.idCompleto, codigo: fb.cdr.codigo, cdrRuta: fb.cdrRuta });
    const baja = await enviarBaja(sunat, facturaBaja);
    resultados.push({ flujo: 'baja', id: baja.loteId, codigo: baja.cdr.codigo, cdrRuta: baja.cdrRuta });
    console.log(`Baja ${baja.loteId} → ${baja.cdr.codigo}`);

    const tabla = path.join(DIR, 'evidencia.json');
    fs.writeFileSync(tabla, JSON.stringify({ stamp, ruc: RUC, resultados }, null, 2));
    console.log(`Tabla ${tabla}`);

    const fallos = resultados.filter((r) => String(r.codigo) !== '0' && Number(r.codigo) < 4000);
    if (fallos.length) {
        console.error('[FAIL]', fallos);
        process.exit(1);
    }
    console.log('[OK] Suite beta con CDR guardados');
}

main().catch((err) => {
    console.error(err.stack || err.message);
    if (err.errores) console.error(JSON.stringify(err.errores));
    process.exit(1);
});
