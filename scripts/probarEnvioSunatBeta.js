/**
 * Set básico beta (guía de homologación SUNAT, grupos del salón):
 * facturas gravada, exonerada, inafecta, gratuita y con descuento;
 * NC de factura; resumen de boletas (máx. 5); NC de boleta; comunicación de baja.
 * Series del sistema: F001, B001, FC01, BC01. ISC, percepción, otra moneda y nota de débito no aplican.
 * Guarda XML/CDR en uploads/cpe/evidencia-beta/<timestamp>/.
 * Uso: npm run test:sunat:beta
 * Casos adicionales: node scripts/probarEnvioSunatBeta.js --pendientes [--solo=<flujo>]
 * Exit 0 con CDR 0 u observaciones (códigos a partir de 4000).
 */

require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const { randomInt } = require('crypto');
const motor = require('../src/facturacion/services/motorTributario');
const { destinoProduccion } = require('../src/facturacion/services/configuracionFiscal');
const { cuerpoNota } = require('../src/facturacion/services/notaCreditoService');
const { lineaTalonario } = require('../src/facturacion/services/contingenciaSunat');
const { construir, nombreArchivo, partesLima } = require('../src/facturacion/services/ublBuilder');
const { firmarXml } = require('../src/facturacion/services/firmaService');
const { xmlResumen, lineaDesdeComprobante, fechaLima } = require('../src/facturacion/services/resumenDiario');
const { xmlBaja } = require('../src/facturacion/services/bajaService');
const SunatDirecto = require('../src/facturacion/providers/sunatDirecto');
const { guardarCdr, guardarXmlLote } = require('../src/facturacion/services/persistenciaCdr');

const RUC = process.env.SUNAT_RUC || '20000000001';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const DIR = path.join(process.cwd(), 'uploads', 'cpe', 'evidencia-beta', stamp);

let nro;
let loteSeq;
const NRO_ALTO = 10000000;
const LOTE_ALTO = 10000;

function correlativo(serie) {
    nro = nro >= 99999999 ? NRO_ALTO : nro + 1;
    const numero = String(nro).padStart(8, '0');
    return { serie, numero, idCompleto: `${serie}-${numero}` };
}

function idLote(tipo, fecha) {
    loteSeq = loteSeq >= 99999 ? LOTE_ALTO : loteSeq + 1;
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

async function enviarBill(sunat, doc, registrar) {
    const firmado = firmarXml(construir(doc));
    const nombre = nombreArchivo(doc);
    if (registrar) return registrar(doc.idCompleto, firmado.xml, () => sunat.sendBill(nombre, firmado.xml));
    const cdr = await sunat.sendBill(nombre, firmado.xml);
    const ev = guardarEvidencia(doc.idCompleto, firmado.xml, cdr.cdrBase64, {
        flujo: doc.tipo,
        codigo: cdr.codigo,
        descripcion: cdr.descripcion,
    });
    return { doc, cdr, ...ev, hash: firmado.hash };
}

async function enviarResumenBoleta(sunat, docs, registrar) {
    const lista = Array.isArray(docs) ? docs : [docs];
    const doc = lista[0];
    return enviarResumen(sunat, doc.fechaEmision, doc.emisor, lista.map(lineaDesdeComprobante), lista.map((d) => d.idCompleto), registrar);
}

async function enviarResumen(sunat, fechaEmision, emisorResumen, lineas, documentos, registrar) {
    const referencia = fechaLima(fechaEmision);
    const generacion = fechaLima(new Date());
    const id = idLote('RC', referencia);
    const xml = xmlResumen({
        id,
        fechaReferencia: referencia,
        fechaGeneracion: generacion < referencia ? referencia : generacion,
        emisor: emisorResumen,
        lineas,
    });
    const firmado = firmarXml(xml);
    const nombre = `${RUC}-${id}`;
    if (registrar) {
        return registrar(id, firmado.xml, async (meta) => {
            const { ticket } = await sunat.enviarResumenFirmado(nombre, firmado.xml);
            meta.ticket = ticket;
            return esperarTicket(sunat, ticket);
        }, { documentos });
    }
    const xmlRuta = guardarXmlLote(RUC, nombre, firmado.xml);
    const { ticket } = await sunat.enviarResumenFirmado(nombre, firmado.xml);
    const cdr = await esperarTicket(sunat, ticket);
    const ev = guardarEvidencia(id, firmado.xml, cdr.cdrBase64, {
        flujo: 'RC',
        ticket,
        codigo: cdr.codigo,
        descripcion: cdr.descripcion,
        boletas: documentos,
        xmlRuta,
    });
    return { cdr, ticket, loteId: id, ...ev };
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

function notaDesde(origen, motivoCodigo, serie, motivoTexto = 'Anulación de la operación') {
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
            motivoTexto,
        },
    };
}

async function ejecutarPendientes(sunat, { solo, receptorFactura, receptorBoleta, items }) {
    const resultados = [];
    const tabla = path.join(DIR, 'evidencia.json');
    const registrar = (flujo) => async (id, xml, enviar, extra = {}) => {
        let cdr;
        try {
            cdr = await enviar(extra);
        } catch (error) {
            cdr = { codigo: error.codigo || 'ERROR', descripcion: error.message, observaciones: error.errores };
        }
        const { codigo, descripcion, observaciones } = cdr;
        const meta = { flujo, id, codigo, descripcion, observaciones, ...extra };
        const { cdrRuta, xmlRuta } = guardarEvidencia(id, xml, cdr.cdrBase64, meta);
        resultados.push({ ...meta, cdrRuta, xmlRuta });
        fs.writeFileSync(tabla, JSON.stringify({ stamp, ruc: RUC, resultados }, null, 2));
        console.log(`${flujo} ${id} → ${codigo} ${descripcion || ''}`);
        if (String(codigo) !== '0' && !(Number(codigo) >= 4000)) {
            throw new Error(`${flujo} ${id}: ${codigo} ${descripcion || ''}`);
        }
    };

    const factura = () => armarDoc({ tipo: '01', serie: 'F001', receptor: receptorFactura, items });
    const boleta = (lineas = items) => armarDoc({ tipo: '03', serie: 'B001', receptor: receptorBoleta, items: lineas });
    const notas = [
        ['02', 'Anulación por error en el RUC', {}],
        ['04', 'Descuento global', { monto: 5 }],
        ['06', 'Devolución total', {}],
        ['07', 'Devolución por ítem', { lineas: [{ orden: 2, cantidad: 1 }] }],
    ];
    const flujos = Object.fromEntries(notas.map(([motivo, sustento, solicitud]) => {
        const flujo = `nc-factura-${motivo}`;
        return [flujo, async () => {
            const origen = factura();
            await enviarBill(sunat, origen, registrar(`${flujo}-origen`));
            const nota = { ...notaDesde(origen, motivo, 'FC01', sustento), ...cuerpoNota(origen, motivo, solicitud) };
            await enviarBill(sunat, nota, registrar(flujo));
        }];
    }));
    flujos['cortesia-rc'] = async () => {
        const cortesia = boleta([{ descripcion: 'Cortesía de la casa', cantidad: 1, precioUnitario: 10, cortesia: true }]);
        await enviarResumenBoleta(sunat, [cortesia, boleta()], registrar('cortesia-rc'));
        const nota = { ...notaDesde(cortesia, '01', 'BC01'), ...cuerpoNota(cortesia, '01', {}) };
        await enviarResumenBoleta(sunat, nota, registrar('cortesia-nc-rc'));
    };
    flujos.canje = async () => {
        const origen = boleta();
        await enviarResumenBoleta(sunat, origen, registrar('canje-boleta-rc'));
        // Valores que clonar() aporta al XML de ambos comprobantes del canje.
        const consumo = {
            ...origen,
            descuentoGlobal: origen.descuentoGlobal || null,
            cargosGlobales: origen.cargosGlobales || [],
            leyendas: origen.leyendas.filter((l) => l.codigo === '1000'),
            formaPago: { tipo: 'Contado', montoPendiente: 0, cuotas: [] },
        };
        const nota = { ...notaDesde(consumo, '01', 'BC01'), mediosPago: consumo.mediosPago };
        await enviarResumenBoleta(sunat, nota, registrar('canje-nc-rc'));
        const nueva = {
            ...consumo,
            ...correlativo('F001'),
            tipo: '01',
            fechaEmision: nota.fechaEmision,
            receptor: receptorFactura,
            observacion: `Sustituye a la boleta ${origen.idCompleto} anulada con ${nota.idCompleto}`,
        };
        await enviarBill(sunat, nueva, registrar('canje-factura'));
    };
    flujos.talonario = async () => {
        const tasa = Number(process.env.IGV_PORCENTAJE || 10.5);
        const docs = [22.10, 44.20].map((total) => {
            const { serie, numero, idCompleto } = correlativo('0001');
            return { serieTalonario: serie, numero, idCompleto, total, cliente: receptorBoleta };
        });
        await enviarResumen(sunat, new Date(), emisor(), docs.map((doc) => lineaTalonario(doc, tasa)),
            docs.map((d) => d.idCompleto), registrar('talonario'));
    };

    if (solo && !Object.hasOwn(flujos, solo)) throw new Error(`Flujo desconocido: ${solo}. Use ${Object.keys(flujos).join(', ')}`);
    const fallos = [];
    for (const flujo of solo ? [solo] : Object.keys(flujos)) {
        try {
            await flujos[flujo]();
        } catch (error) {
            fallos.push(error.message);
        }
    }
    if (fallos.length) throw new Error(fallos.join('\n'));
    console.log(`Tabla ${tabla}`);
    console.log('[OK] Suite beta con CDR guardados');
}

async function main(args = process.argv.slice(2)) {
    const url = process.env.SUNAT_BILL_SERVICE_URL;
    if (destinoProduccion(process.env) || process.env.SUNAT_AMBIENTE !== 'beta'
        || (url && (!URL.canParse(url) || new URL(url).origin !== 'https://e-beta.sunat.gob.pe'))) {
        throw new Error('Este script solo envía al beta de SUNAT');
    }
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

    const soloArg = args.find((arg) => arg.startsWith('--solo='));
    if (soloArg && (!args.includes('--pendientes') || soloArg === '--solo=')) {
        throw new Error('Use --pendientes --solo=<flujo>');
    }
    nro = randomInt(NRO_ALTO, 99999999);
    loteSeq = randomInt(LOTE_ALTO, 99999);
    if (args.includes('--pendientes')) {
        return ejecutarPendientes(sunat, { solo: soloArg?.slice('--solo='.length), receptorFactura, receptorBoleta, items });
    }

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

if (require.main === module) {
    main().catch((err) => {
        console.error(err.message);
        if (err.errores) console.error(JSON.stringify(err.errores));
        process.exit(1);
    });
}

module.exports = { main };
