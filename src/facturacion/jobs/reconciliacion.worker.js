/**
 * Cada hora: comprobantes enviados sin CDR, o pendientes a menos de 24 h del plazo.
 * @module facturacion/jobs/reconciliacion
 */

const { Worker, Queue } = require('bullmq');
const Comprobante = require('../models/comprobante.model');
const { ESTADO_COMPROBANTE } = require('../constants/catalogosSunat');
const { obtenerProveedorFiscal } = require('../providers');
const { obtenerConexion } = require('./queues');
const { guardarCdr, actualizarLotePorTicket } = require('../services/persistenciaCdr');

const NOMBRE = 'reconciliacion';
const FINALES = new Set(['ACEPTADO', 'ACEPTADO_OBS', 'RECHAZADO', 'ANULADO_NC', 'DE_BAJA']);

/** @param {Object[]} docs @param {Date} [ahora] */
function candidatos(docs, ahora = new Date()) {
    const limiteCercano = ahora.getTime() + 24 * 3600 * 1000;
    return docs.filter((doc) => {
        if (doc.estado === 'BAJA_PENDIENTE' && doc.envio?.ticket) return true;
        if (FINALES.has(doc.estado)) return false;
        if (doc.estado === 'ENVIADO' && !doc.cdr?.codigo) return true;
        const vence = doc.envio?.fechaLimite ? new Date(doc.envio.fechaLimite).getTime() : 0;
        return ['PENDIENTE_ENVIO', 'EMITIDO_LOCAL', 'FIRMADO'].includes(doc.estado) && vence > 0 && vence <= limiteCercano;
    });
}

/**
 * @param {Object[]} docs
 * @param {{ proveedor: { emitir: Function, consultarTicket: Function }, guardar: Function, notificar?: Function }} deps
 */
async function reconciliar(docs, deps) {
    const { assertSunatBeta } = require('../services/configuracionFiscal');
    assertSunatBeta();
    const lista = candidatos(docs);
    const resultados = [];
    for (const doc of lista) {
        const resp = doc.envio?.ticket
            ? await deps.proveedor.consultarTicket(doc.envio.ticket)
            : await deps.proveedor.emitir(doc);
        const codigo = String(resp.codigo ?? '');
        const numero = Number(codigo.replace(/\D/g, '') || NaN);
        if (doc.envio?.ticket) {
            await (deps.actualizarLote || actualizarLotePorTicket)(doc.envio.ticket, resp).catch(() => null);
        }
        if (doc.estado === 'BAJA_PENDIENTE') {
            const rutaBaja = (deps.guardarCdr || guardarCdr)(doc, resp.cdrBase64, '-baja');
            if (codigo === '0' || numero >= 4000) {
                doc.estado = ESTADO_COMPROBANTE.DE_BAJA;
                doc.envio.baja = {
                    ...(doc.envio.baja || {}),
                    estado: 'ACEPTADA',
                    codigo,
                    descripcion: resp.descripcion,
                    cdrRuta: rutaBaja || doc.envio?.baja?.cdrRuta || null,
                };
            } else if (numero >= 2000) {
                doc.estado = doc.envio?.baja?.estadoAnterior || ESTADO_COMPROBANTE.ACEPTADO;
                doc.envio.baja = {
                    ...(doc.envio.baja || {}),
                    estado: 'RECHAZADA',
                    codigo,
                    descripcion: resp.descripcion,
                    cdrRuta: rutaBaja || doc.envio?.baja?.cdrRuta || null,
                };
            }
            await deps.guardar(doc);
        } else if (codigo === '0' || numero >= 4000) {
            doc.estado = (resp.observaciones || []).length || numero >= 4000 ? ESTADO_COMPROBANTE.ACEPTADO_OBS : ESTADO_COMPROBANTE.ACEPTADO;
            const rutaCdr = (deps.guardarCdr || guardarCdr)(doc, resp.cdrBase64, '') || doc.cdr?.ruta || null;
            doc.cdr = { codigo, descripcion: resp.descripcion, observaciones: resp.observaciones || [], fecha: new Date(), ruta: rutaCdr };
            await deps.guardar(doc);
            if (deps.notificar) deps.notificar('comprobante:estado', doc);
        } else if (numero >= 2000) {
            doc.estado = ESTADO_COMPROBANTE.RECHAZADO;
            const rutaCdr = (deps.guardarCdr || guardarCdr)(doc, resp.cdrBase64, '') || doc.cdr?.ruta || null;
            doc.cdr = { codigo, descripcion: resp.descripcion, observaciones: resp.observaciones || [], fecha: new Date(), ruta: rutaCdr };
            await deps.guardar(doc);
            if (deps.notificar) deps.notificar('comprobante:rechazado', doc);
        }
        resultados.push({ idCompleto: doc.idCompleto, codigo: resp.codigo });
    }
    return resultados;
}

/** @param {{ logger?: Console }} [opciones] */
function iniciarWorkerReconciliacion({ logger = console } = {}) {
    const conexion = obtenerConexion();
    const cola = new Queue(NOMBRE, { connection: conexion });
    cola.add(NOMBRE, {}, { repeat: { every: 60 * 60 * 1000 }, jobId: 'reconciliacion-hora' }).catch((err) => logger.error(err.message));
    const worker = new Worker(NOMBRE, async () => {
        const desde = new Date(Date.now() - 4 * 86400000);
        const docs = await Comprobante.find({ fechaEmision: { $gte: desde }, estado: { $nin: [...FINALES] } });
        const { cerrarTicketsContingencia } = require('../services/contingenciaSunat');
        const proveedor = obtenerProveedorFiscal();
        await cerrarTicketsContingencia({ consultarTicket: (ticket) => proveedor.consultarTicket(ticket) }).catch((err) => logger.error(err.message));
        return reconciliar(docs, {
            proveedor,
            guardar: (doc) => doc.save(),
            notificar: (evento, doc) => global.io && global.io.emit(evento, { idCompleto: doc.idCompleto, estado: doc.estado }),
        });
    }, { connection: conexion });
    worker.on('failed', (job, err) => logger.error(`[reconciliacion] ${job?.id} ${err.message}`));
    return worker;
}

module.exports = { candidatos, reconciliar, iniciarWorkerReconciliacion, NOMBRE };
