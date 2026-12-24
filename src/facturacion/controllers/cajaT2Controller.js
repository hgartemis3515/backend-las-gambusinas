/**
 * Endpoints de caja tanda 2: dashboard, notificaciones, resumen, acciones de fila.
 * @module facturacion/controllers/cajaT2Controller
 */

const express = require('express');
const mongoose = require('mongoose');
const { adminAuth } = require('../../middleware/adminAuth');
const {
    exigirPermisoCaja,
    exigirEmisorPropio,
    rucDelUsuario,
    rucFichaDelUsuario,
    assertDocDelUsuario,
} = require('../services/accesoCaja');
const Comprobante = require('../models/comprobante.model');
const { fechaLima } = require('../services/resumenDiario');
const {
    pendientesResumen,
    enviarResumenDelDia,
    consultarTicketResumen,
    historialResumenes,
} = require('../services/resumenCaja');
const { obtenerProveedorFiscal } = require('../providers');
const { destinoProduccion } = require('../services/configuracionFiscal');
const { encolarNotificacion, enlaceWhatsapp } = require('../jobs/notificacion.worker');

const router = express.Router();

const ESTADOS_NETO = ['ACEPTADO', 'ACEPTADO_OBS', 'EMITIDO_LOCAL', 'FIRMADO', 'PENDIENTE_ENVIO', 'ENVIADO'];
const ESTADOS_PENDIENTE = ['EMITIDO_LOCAL', 'FIRMADO', 'PENDIENTE_ENVIO'];

function responderError(res, err) {
    const status = err.statusCode || 500;
    res.status(status).json({ message: err.message, codigo: err.codigo || err.name });
}

function rangoPeriodo(query) {
    const periodo = ['dia', 'mes', 'anio'].includes(query.periodo) ? query.periodo : 'dia';
    if (query.desde || query.hasta) {
        const desde = query.desde ? new Date(query.desde) : new Date('1970-01-01');
        const hasta = query.hasta ? new Date(query.hasta) : new Date();
        return { desde, hasta, periodo };
    }
    const hoy = fechaLima(new Date());
    if (periodo === 'mes') {
        const desde = new Date(`${hoy.slice(0, 7)}-01T00:00:00-05:00`);
        const hasta = new Date(desde);
        hasta.setMonth(hasta.getMonth() + 1);
        return { desde, hasta, periodo };
    }
    if (periodo === 'anio') {
        const desde = new Date(`${hoy.slice(0, 4)}-01-01T00:00:00-05:00`);
        const hasta = new Date(`${Number(hoy.slice(0, 4)) + 1}-01-01T00:00:00-05:00`);
        return { desde, hasta, periodo };
    }
    const desde = new Date(`${hoy}T00:00:00-05:00`);
    return { desde, hasta: new Date(desde.getTime() + 86400000), periodo };
}

function indicador(docs, tipo) {
    const lista = docs.filter((d) => d.tipo === tipo);
    const total = lista.reduce((s, d) => s + Number(d.totales?.importeTotal || 0), 0);
    return { cantidad: lista.length, total: Math.round(total * 100) / 100 };
}

async function cargarDoc(id, req) {
    if (!mongoose.isValidObjectId(id)) {
        const err = new Error('ID inválido');
        err.statusCode = 400;
        throw err;
    }
    const doc = await Comprobante.findById(id).lean();
    if (!doc) {
        const err = new Error('Comprobante no encontrado');
        err.statusCode = 404;
        throw err;
    }
    await assertDocDelUsuario(doc, req);
    return doc;
}

router.get('/facturacion/dashboard', adminAuth, exigirPermisoCaja('caja-inicio'), async (req, res) => {
    try {
        const fichaRuc = await rucFichaDelUsuario(req);
        const { desde, hasta, periodo } = rangoPeriodo(req.query);
        const filtro = { fechaEmision: { $gte: desde, $lt: hasta }, estado: { $in: ESTADOS_NETO } };
        if (fichaRuc) filtro.ruc = fichaRuc;
        if (req.query.vendedor) filtro.cajero = String(req.query.vendedor);
        const docs = await Comprobante.find(filtro).lean();
        const facturas = indicador(docs, '01');
        const boletas = indicador(docs, '03');
        const notasCredito = indicador(docs, '07');
        const notasDebito = indicador(docs, '08');
        const neto = Math.round((facturas.total + boletas.total + notasDebito.total - notasCredito.total) * 100) / 100;
        const pendientesSunat = docs.filter((d) => ESTADOS_PENDIENTE.includes(d.estado)).length;
        res.json({
            periodo,
            desde,
            hasta,
            vendedor: req.query.vendedor || null,
            neto,
            indicadores: { facturas, boletas, notasCredito, notasDebito },
            pendientesSunat,
        });
    } catch (err) {
        responderError(res, err);
    }
});

router.get('/facturacion/notificaciones/conteo', adminAuth, exigirPermisoCaja('caja-inicio'), async (req, res) => {
    try {
        const fichaRuc = await rucFichaDelUsuario(req);
        const filtro = { estado: { $in: ESTADOS_PENDIENTE } };
        if (fichaRuc) filtro.ruc = fichaRuc;
        const pendientes = await Comprobante.countDocuments(filtro);
        res.json({ pendientes });
    } catch (err) {
        responderError(res, err);
    }
});

router.get('/facturacion/notificaciones', adminAuth, exigirPermisoCaja('caja-inicio'), async (req, res) => {
    try {
        const fichaRuc = await rucFichaDelUsuario(req);
        const filtro = { estado: { $in: ESTADOS_PENDIENTE } };
        if (fichaRuc) filtro.ruc = fichaRuc;
        const docs = await Comprobante.find(filtro)
            .select('_id tipo serie numero idCompleto estado fechaEmision receptor totales ruc cajero')
            .sort({ fechaEmision: -1, _id: -1 })
            .limit(100)
            .lean();
        res.json({
            docs: docs.map((d) => ({
                _id: d._id,
                tipo: d.tipo,
                serie: d.serie,
                numero: d.numero,
                idCompleto: d.idCompleto,
                estado: d.estado,
                fechaEmision: d.fechaEmision,
                receptor: d.receptor ? { nombre: d.receptor.nombre, numDoc: d.receptor.numDoc } : undefined,
                totales: d.totales,
            })),
            total: docs.length,
        });
    } catch (err) {
        responderError(res, err);
    }
});

router.post('/facturacion/comprobantes/:id/verificar-sunat', adminAuth, exigirPermisoCaja('caja-comprobantes'), async (req, res) => {
    try {
        if (destinoProduccion(process.env)) {
            return res.status(422).json({ message: 'SUNAT solo está habilitado en beta', codigo: 'SUNAT_SOLO_BETA' });
        }
        const doc = await cargarDoc(req.params.id, req);
        const proveedor = obtenerProveedorFiscal();
        let consulta;
        if (doc.envio?.ticket) consulta = await proveedor.consultarTicket(doc.envio.ticket);
        else consulta = await proveedor.consultarEstado({ ruc: doc.ruc, tipo: doc.tipo, serie: doc.serie, numero: doc.numero });
        res.json({
            idCompleto: doc.idCompleto,
            estado: doc.estado,
            codigo: consulta.codigo,
            descripcion: consulta.descripcion,
            aceptado: Boolean(consulta.aceptado),
        });
    } catch (err) {
        responderError(res, err);
    }
});

router.post('/facturacion/comprobantes/:id/whatsapp', adminAuth, exigirPermisoCaja('caja-comprobantes'), exigirEmisorPropio, async (req, res) => {
    try {
        const doc = await cargarDoc(req.params.id, req);
        const telefono = String(req.body.telefono || doc.receptor?.celular || '').replace(/\D/g, '');
        if (telefono.length < 9) return res.status(422).json({ message: 'Indique un celular', codigo: 'TELEFONO_REQUERIDO' });
        const whatsapp = enlaceWhatsapp({
            telefono,
            tipo: doc.tipo,
            serie: doc.serie,
            numero: doc.numero,
            total: doc.totales?.importeTotal,
            url: `${process.env.PUBLIC_URL || 'http://localhost:5174'}/cpe`,
        });
        res.json({ whatsapp, idCompleto: doc.idCompleto });
    } catch (err) {
        responderError(res, err);
    }
});

router.post('/facturacion/comprobantes/:id/correo', adminAuth, exigirPermisoCaja('caja-comprobantes'), exigirEmisorPropio, async (req, res) => {
    try {
        const doc = await cargarDoc(req.params.id, req);
        const email = String(req.body.email || '').trim();
        if (!email || !email.includes('@')) return res.status(422).json({ message: 'Indique un correo', codigo: 'EMAIL_REQUERIDO' });
        const job = await encolarNotificacion({ comprobanteId: String(doc._id), email });
        res.status(202).json(job);
    } catch (err) {
        responderError(res, err);
    }
});

router.get('/facturacion/resumenes/pendientes', adminAuth, exigirPermisoCaja('caja-comprobantes'), async (req, res) => {
    try {
        const info = await rucDelUsuario(req);
        const docs = await pendientesResumen({ fecha: req.query.fecha, ruc: info.filtrar ? info.ruc : undefined });
        res.json({ docs });
    } catch (err) {
        responderError(res, err);
    }
});

router.post('/facturacion/resumenes', adminAuth, exigirPermisoCaja('caja-comprobantes'), exigirEmisorPropio, async (req, res) => {
    try {
        const info = await rucDelUsuario(req);
        const resultado = await enviarResumenDelDia({
            fecha: req.body.fecha,
            ruc: info.filtrar ? info.ruc : info.emisor,
        });
        res.status(202).json(resultado);
    } catch (err) {
        responderError(res, err);
    }
});

router.post('/facturacion/resumenes/ticket', adminAuth, exigirPermisoCaja('caja-comprobantes'), async (req, res) => {
    try {
        const info = await rucDelUsuario(req);
        const resultado = await consultarTicketResumen({ ticket: req.body.ticket, ruc: info.filtrar ? info.ruc : undefined });
        res.json(resultado);
    } catch (err) {
        responderError(res, err);
    }
});

router.get('/facturacion/resumenes', adminAuth, exigirPermisoCaja('caja-comprobantes'), async (req, res) => {
    try {
        const info = await rucDelUsuario(req);
        const lotes = await historialResumenes({ ruc: info.filtrar ? info.ruc : undefined });
        res.json({ lotes });
    } catch (err) {
        responderError(res, err);
    }
});

module.exports = router;
