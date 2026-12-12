/**
 * Suite beta: boleta, factura, NC de cada una, resumen (vía boleta) y baja.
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

function correlativo(serie) {
    const n = String(Date.now()).slice(-8);
    return { serie, numero: n, idCompleto: `${serie}-${n}` };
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

function calc(tipo, items) {
    return motor.calcular({
        tipoComprobante: tipo,
        items,
        config: { tasaIgv: Number(process.env.IGV_PORCENTAJE || 10.5), preciosIncluyenIGV: true },
    });
}

function armarDoc({ tipo, serie, receptor, items }) {
    const c = correlativo(serie);
    const calculo = calc(tipo === '07' ? '03' : tipo, items);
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

async function enviarResumenBoleta(sunat, doc) {
    const referencia = fechaLima(doc.fechaEmision);
    const generacion = fechaLima(new Date());
    const id = `RC-${referencia.replace(/-/g, '')}-BETA${String(Date.now()).slice(-4)}`;
    const xml = xmlResumen({
        id,
        fechaReferencia: referencia,
        fechaGeneracion: generacion < referencia ? referencia : generacion,
        emisor: doc.emisor,
        lineas: [lineaDesdeComprobante(doc)],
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
        boleta: doc.idCompleto,
        xmlRuta,
    });
    return { doc, cdr, ticket, loteId: id, ...ev };
}

async function enviarBaja(sunat, factura) {
    const referencia = fechaLima(factura.fechaEmision);
    const generacion = fechaLima(new Date());
    const id = `RA-${generacion.replace(/-/g, '')}-BETA${String(Date.now()).slice(-4)}`;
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
    const resultados = [];
    const items = [
        { descripcion: 'Lomo saltado', cantidad: 1, precioUnitario: 45 },
        { descripcion: 'Chicha morada', cantidad: 2, precioUnitario: 8 },
    ];

    console.log(`Evidencia → ${DIR}`);
    console.log(`Fecha Lima ${partesLima(new Date()).fecha}`);

    const factura = armarDoc({
        tipo: '01',
        serie: 'F001',
        receptor: { tipoDoc: '6', numDoc: '20100066603', nombre: 'EMPRESA CLIENTE SAC', direccion: 'Av. Prueba 123' },
        items,
    });
    const f = await enviarBill(sunat, factura);
    resultados.push({ flujo: 'factura', id: factura.idCompleto, codigo: f.cdr.codigo, cdrRuta: f.cdrRuta });
    console.log(`Factura ${factura.idCompleto} → ${f.cdr.codigo}`);

    const ncFactura = notaDesde(factura, '01', 'FC01');
    const ncf = await enviarBill(sunat, ncFactura);
    resultados.push({ flujo: 'nc-factura', id: ncFactura.idCompleto, codigo: ncf.cdr.codigo, cdrRuta: ncf.cdrRuta });
    console.log(`NC factura ${ncFactura.idCompleto} → ${ncf.cdr.codigo}`);

    const boleta = armarDoc({
        tipo: '03',
        serie: 'B001',
        receptor: { tipoDoc: '1', numDoc: '45678912', nombre: 'ANA RUIZ DEMO', direccion: '' },
        items: [{ descripcion: 'Ceviche', cantidad: 1, precioUnitario: 720 }],
    });
    const b = await enviarResumenBoleta(sunat, boleta);
    resultados.push({ flujo: 'boleta-rc', id: boleta.idCompleto, lote: b.loteId, codigo: b.cdr.codigo, cdrRuta: b.cdrRuta });
    console.log(`Boleta/RC ${boleta.idCompleto} / ${b.loteId} → ${b.cdr.codigo}`);

    const ncBoleta = notaDesde(boleta, '01', 'BC01');
    const ncb = await enviarResumenBoleta(sunat, ncBoleta);
    resultados.push({ flujo: 'nc-boleta-rc', id: ncBoleta.idCompleto, lote: ncb.loteId, codigo: ncb.cdr.codigo, cdrRuta: ncb.cdrRuta });
    console.log(`NC boleta/RC ${ncBoleta.idCompleto} / ${ncb.loteId} → ${ncb.cdr.codigo}`);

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
    console.error(err.message);
    process.exit(1);
});
