/**
 * Resumen diario de boletas para la pantalla de caja.
 * @module facturacion/services/resumenCaja
 */

const Comprobante = require('../models/comprobante.model');
const LoteSunat = require('../models/loteSunat.model');
const { xmlResumen, lineaDesdeComprobante, fechaLima, validarEmisor } = require('./resumenDiario');
const { reservarEnvio } = require('./correlativoEnvio');
const { firmarXml } = require('./firmaService');
const { guardarXmlLote } = require('./persistenciaCdr');
const { obtenerProveedorFiscal } = require('../providers');
const { obtenerConfiguracionFiscal, destinoProduccion } = require('./configuracionFiscal');

const PENDIENTE = ['EMITIDO_LOCAL', 'FIRMADO', 'PENDIENTE_ENVIO'];
const RESUMEN_STALE_MS = 2 * 60 * 1000;

function resumenEnCursoVigente(doc, ahora = Date.now()) {
    if (!doc?.envio?.resumenEnCurso) return false;
    const desde = doc.envio.resumenEnCursoDesde ? new Date(doc.envio.resumenEnCursoDesde).getTime() : 0;
    return Boolean(desde) && ahora - desde < RESUMEN_STALE_MS;
}

class ErrorResumenCaja extends Error {
    constructor(mensaje, codigo, statusCode = 422) {
        super(mensaje);
        this.name = 'ErrorResumenCaja';
        this.codigo = codigo;
        this.statusCode = statusCode;
    }
}

function rangoDia(fecha) {
    const dia = String(fecha || fechaLima(new Date())).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new ErrorResumenCaja('Fecha inválida', 'FECHA_INVALIDA');
    const desde = new Date(`${dia}T00:00:00-05:00`);
    const hasta = new Date(desde.getTime() + 86400000);
    return { dia, desde, hasta };
}

function esDocResumen(doc) {
    if (doc.tipo === '03') return true;
    if ((doc.tipo === '07' || doc.tipo === '08') && doc.referencia?.tipo === '03') return true;
    return false;
}

async function pendientesResumen({ fecha, ruc } = {}, deps = {}) {
    const Modelo = deps.Modelo || Comprobante;
    const { desde, hasta } = rangoDia(fecha);
    const filtro = {
        fechaEmision: { $gte: desde, $lt: hasta },
        estado: { $in: PENDIENTE },
        $or: [{ tipo: '03' }, { tipo: '07', 'referencia.tipo': '03' }, { tipo: '08', 'referencia.tipo': '03' }],
    };
    if (ruc) filtro.ruc = ruc;
    const docs = await Modelo.find(filtro).sort({ fechaEmision: 1, _id: 1 }).lean();
    return docs.filter((d) => esDocResumen(d) && !d.envio?.ticket && !resumenEnCursoVigente(d));
}

async function enviarResumenDelDia({ fecha, ruc }, deps = {}) {
    if (destinoProduccion(process.env)) {
        throw new ErrorResumenCaja('SUNAT solo está habilitado en beta', 'SUNAT_SOLO_BETA', 422);
    }
    const candidatos = await pendientesResumen({ fecha, ruc }, deps);
    if (!candidatos.length) throw new ErrorResumenCaja('No hay boletas pendientes para esa fecha', 'SIN_PENDIENTES');
    const Modelo = deps.Modelo || Comprobante;
    const docs = [];
    if (typeof Modelo.findOneAndUpdate === 'function') {
        for (const d of candidatos) {
            const claimed = await Modelo.findOneAndUpdate(
                {
                    _id: d._id,
                    'envio.ticket': { $in: [null, ''] },
                    $or: [
                        { 'envio.resumenEnCurso': { $ne: true } },
                        { 'envio.resumenEnCursoDesde': { $lt: new Date(Date.now() - RESUMEN_STALE_MS) } },
                        { 'envio.resumenEnCurso': true, 'envio.resumenEnCursoDesde': { $in: [null, undefined] } },
                    ],
                },
                { $set: { 'envio.resumenEnCurso': true, 'envio.resumenEnCursoDesde': new Date() } },
                { new: true },
            );
            if (claimed) docs.push(claimed.lean ? await claimed : claimed);
        }
        if (!docs.length) throw new ErrorResumenCaja('No hay boletas pendientes para esa fecha', 'SIN_PENDIENTES');
    } else {
        docs.push(...candidatos);
    }
    const cfg = deps.obtenerConfig ? await deps.obtenerConfig() : await obtenerConfiguracionFiscal();
    validarEmisor(cfg.emisor);
    const { dia } = rangoDia(fecha);
    const reservar = deps.reservar || reservarEnvio;
    try {
        const { id } = await reservar({ ruc: ruc || cfg.emisor.ruc, tipo: 'RC', fecha: dia });
        const xml = xmlResumen({
            id,
            fechaReferencia: dia,
            fechaGeneracion: fechaLima(new Date()),
            emisor: cfg.emisor,
            lineas: docs.map(lineaDesdeComprobante),
        });
        const firmado = deps.firmar ? deps.firmar(xml) : (process.env.CERT_PATH ? firmarXml(xml) : { xml, hash: null });
        const nombre = `${cfg.emisor.ruc}-${id}`;
        const persistir = deps.guardarXmlLote || guardarXmlLote;
        const xmlRuta = persistir(cfg.emisor.ruc, nombre, firmado.xml || firmado);
        const proveedor = deps.proveedor || obtenerProveedorFiscal();
        const enviado = await proveedor.enviarResumen({ nombre, xml: firmado.xml || firmado, ticket: null });
        const Lote = deps.Lote || LoteSunat;
        await Lote.findOneAndUpdate(
            { ruc: cfg.emisor.ruc, codigo: id },
            {
                $set: {
                    ruc: cfg.emisor.ruc,
                    tipo: 'RC',
                    codigo: id,
                    fechaReferencia: dia,
                    comprobantes: docs.map((d) => d.idCompleto),
                    ticket: enviado.ticket,
                    xmlRuta,
                    estado: 'EN_PROCESO',
                },
            },
            { upsert: true },
        );
        if (typeof Modelo.updateMany === 'function') {
            await Modelo.updateMany(
                { _id: { $in: docs.map((d) => d._id) } },
                { $set: { estado: 'ENVIADO', 'envio.ticket': enviado.ticket, 'envio.resumenEnCurso': false, 'envio.resumenEnCursoDesde': null } },
            );
        }
        return { id, ticket: enviado.ticket, enviados: docs.length, xmlRuta };
    } catch (err) {
        if (typeof Modelo.updateMany === 'function') {
            await Modelo.updateMany(
                { _id: { $in: docs.map((d) => d._id) } },
                { $set: { 'envio.resumenEnCurso': false, 'envio.resumenEnCursoDesde': null } },
            );
        }
        throw err;
    }
}

async function consultarTicketResumen({ ticket, ruc }, deps = {}) {
    if (!ticket) throw new ErrorResumenCaja('Indique el ticket', 'TICKET_REQUERIDO');
    if (destinoProduccion(process.env)) {
        throw new ErrorResumenCaja('SUNAT solo está habilitado en beta', 'SUNAT_SOLO_BETA', 422);
    }
    const Lote = deps.Lote || LoteSunat;
    const filtro = { ticket };
    if (ruc) filtro.ruc = ruc;
    const lote = typeof Lote.findOne === 'function' ? await Lote.findOne(filtro) : null;
    if (!lote) throw new ErrorResumenCaja('Ticket no encontrado', 'NO_ENCONTRADO', 404);
    const proveedor = deps.proveedor || obtenerProveedorFiscal();
    const resp = await proveedor.consultarTicket(ticket);
    if (typeof Lote.updateOne === 'function') {
        await Lote.updateOne({ _id: lote._id }, { $set: { codigoRespuesta: resp.codigo, estado: resp.aceptado ? 'ACEPTADO' : lote.estado } });
    }
    return { ticket, ...resp };
}

async function historialResumenes({ ruc } = {}, deps = {}) {
    const Lote = deps.Lote || LoteSunat;
    const filtro = { tipo: 'RC' };
    if (ruc) filtro.ruc = ruc;
    return Lote.find(filtro).sort({ createdAt: -1 }).lean();
}

module.exports = {
    pendientesResumen,
    enviarResumenDelDia,
    consultarTicketResumen,
    historialResumenes,
    ErrorResumenCaja,
    PENDIENTE,
};
