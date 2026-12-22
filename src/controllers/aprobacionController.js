/**
 * Controller de Aprobación de Comandas — Las Gambusinas
 *
 * Endpoints:
 *   GET  /api/aprobacion/buscar-ticket        — Busca por número (comanda + PPA, incl. inactivos)
 *   GET  /api/aprobacion/pendientes           — Lista unificada (comandas + PPA)
 *   GET  /api/aprobacion/pendiente-cobro    — Suma y lista comandas por cobrar del mozo
 *   PUT  /api/aprobacion/:id/aprobar          — Aprueba comanda o PPA
 *   PUT  /api/aprobacion/:id/reportar          — Reporta comanda con motivo obligatorio
 *   GET  /api/comanda/:id/ticket-imprimible    — Datos mapeados para plantilla comanda
 */
const express = require('express');
const router = express.Router();

const moment = require('moment-timezone');
const mongoose = require('mongoose');
const aprobacionService = require('../services/aprobacionComanda.service');
const ticketAprobacionRepository = require('../repository/ticketAprobacion.repository');
const ticketPagoAdelantadoRepository = require('../repository/ticketPagoAdelantado.repository');
const comandaModel = require('../database/models/comanda.model');
const boucherModel = require('../database/models/boucher.model');
const configuracionRepository = require('../repository/configuracion.repository');
const { NOMBRE_CLIENTE_FALLBACK } = require('../constants/clienteDefaults');
const labelMetodoPago = require('../services/boucherPagoService').labelMetodoPago;
const logger = require('../utils/logger');
const { adminAuth, checkRole } = require('../middleware/adminAuth');
const { authMozoOpcional } = require('../middleware/authMozoOpcional');
const rolesTablaTickets = [adminAuth, checkRole(['admin', 'supervisor', 'cajero'])];
const {
  resolverComandasNumbers,
  formatComandasNumbersLabel,
  formatLetreroDesdeNumeros,
  formatLetreroTicket,
  numerosDiaDeComandas,
  ticketAnulacionPayload,
} = require('../utils/comandasNumbers');
const { resolverTotalesPedidoPPA } = require('../utils/totalesTicketPPA');
const { totalesConDescuentoImpresion } = require('../utils/descuentoTicketSnapshot');
const { SELECT_PLATO_COCINA } = require('../constants/platoPopulateCocina');
const {
  imprimirSoloNombreComercial,
  aplicarOpcionesImpresionProductos,
} = require('../utils/impresionComandaOpciones');

async function snapshotIgvImpresion() {
  try {
    const config = await configuracionRepository.obtenerConfiguracionMoneda();
    const pct = Number(config?.igvPorcentaje);
    return {
      igvPorcentaje: Number.isFinite(pct) ? pct : 18,
      nombreImpuesto: config?.nombreImpuestoPrincipal || 'IGV',
    };
  } catch (_) {
    return { igvPorcentaje: 18, nombreImpuesto: 'IGV' };
  }
}

async function conIgvImpresion(datos) {
  const snap = await snapshotIgvImpresion();
  let solo = true;
  try {
    const config = await configuracionRepository.obtenerConfiguracion();
    solo = imprimirSoloNombreComercial(config);
  } catch (_) { /* default: ocultar guarniciones */ }
  return {
    ...datos,
    ...snap,
    productos: aplicarOpcionesImpresionProductos(datos?.productos, { soloNombreComercial: solo }),
  };
}

function tipoServicioImpresion(p) {
  if (!p) return 'mesa';
  if (p.tipoServicio === 'para_llevar' || p.paraLlevar === true) return 'para_llevar';
  const raw = String(p.tipoServicio || '').toLowerCase().trim().replace(/\s+/g, '_');
  return (raw === 'para_llevar' || raw === 'llevar') ? 'para_llevar' : 'mesa';
}

function comandaEstaAnulada(comanda) {
  if (!comanda) return false;
  return comanda.eliminada === true || String(comanda.status || '').toLowerCase() === 'cancelado';
}

async function datosTicketComandaAnulada(id) {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) return null;
  const comanda = await comandaModel.findById(id)
    .populate('platos.plato')
    .populate('mozos', 'name _id')
    .populate({ path: 'mesas', populate: { path: 'area' } })
    .populate('cliente')
    .populate('origenReserva', 'clienteNombre clienteTelefono pagoAdelantado fechaReserva')
    .lean();
  if (!comandaEstaAnulada(comanda)) return null;

  const productos = (comanda.platos || [])
    .filter((p) => p)
    .map((p, i) => mapLineaProductoImprimible(p, comanda, i));
  const dias = numerosDiaDeComandas([comanda]);
  const comandasNumbers = dias.length
    ? dias
    : [comanda.numeroComandaDia ?? comanda.comandaNumber].filter((n) => n != null);
  const comandaNumeroDisplay = formatLetreroDesdeNumeros(comandasNumbers, [comanda])
    || formatLetreroTicket([comanda])
    || (comanda.comandaNumber != null ? `#${comanda.comandaNumber}` : '');
  const reserva = comanda.origenCreacion === 'reserva'
    || !!comanda.origenReserva
    || comanda.programadaPorReserva === true;
  const adelanto = Number(comanda.origenReserva?.pagoAdelantado?.montoPagado) || null;
  const total = Number(comanda.precioTotalOriginal) > 0
    ? Number(comanda.precioTotalOriginal)
    : (Number(comanda.precioTotal) || productos.reduce((s, p) => s + (Number(p.subtotal) || 0), 0));

  return conIgvImpresion({
    ticketId: null,
    ticketNumber: comanda.comandaNumber,
    tipo: 'COMANDA',
    comandaNumero: comandasNumbers[0] ?? comanda.comandaNumber,
    comandasNumbers,
    comandaNumeroDisplay,
    cantidadComandas: comandasNumbers.length || 1,
    fechaPedido: comanda.createdAt,
    mesa: comanda.mesas?.nummesa ?? comanda.mesaNumero ?? null,
    mozo: comanda.mozos?.name || comanda.mozoNombre || 'N/A',
    area: comanda.mesas?.area?.nombre ?? comanda.areaNombre ?? null,
    moneda: 'PEN',
    tipoPago: 'Anulado',
    observaciones: comanda.observaciones || '',
    productos,
    subtotal: total,
    total,
    montoDescuento: 0,
    cliente: {
      nombre: comanda.clienteNombre || comanda.origenReserva?.clienteNombre || comanda.cliente?.nombre || NOMBRE_CLIENTE_FALLBACK,
      dni: '',
    },
    reserva,
    montoCobrado: adelanto,
    adelanto,
    origen: reserva ? 'reserva' : null,
    fechaAtencion: comanda.fechaAtencion || comanda.origenReserva?.fechaReserva || '',
    anulacion: ticketAnulacionPayload(comanda, {
      usuario: comanda.eliminadaPorNombre,
      motivo: comanda.motivoEliminacion,
      hora: comanda.fechaEliminacion,
    }),
  });
}

function mapLineaProductoImprimible(p, comanda, index) {
  const tipoServicio = tipoServicioImpresion(p);
  const cantidad = Number(p.cantidad || comanda?.cantidades?.[index] || 1) || 1;
  const precio = Number(p.precioUnitario ?? p.precio ?? p.plato?.precio) || 0;
  const sub = Number(p.subtotal);
  return {
    nombre: p.plato?.nombre || p.nombre || 'Plato',
    plato: p.plato,
    cantidad,
    precio,
    subtotal: Number.isFinite(sub) && sub > 0 ? sub : precio * cantidad,
    tipoServicio,
    complementos: (p.complementosSeleccionados || p.complementos || []).map((c) => ({
      grupo: c.grupo,
      opcion: c.opcion,
      cantidad: c.cantidad || 1,
      precio: c.precio || 0,
    })),
    notaEspecial: p.notaEspecial || '',
    paraLlevar: tipoServicio === 'para_llevar',
    mostrarResumenComplementos: !!p.mostrarResumenComplementos,
    resumenComplementosImpresion: {
      mostrarCantidad: p.resumenComplementosImpresion?.mostrarCantidad !== false,
      mostrarMontoExtra: p.resumenComplementosImpresion?.mostrarMontoExtra !== false,
    },
  };
}

/**
 * GET /api/aprobacion/pendientes
 * Lista tickets pendientes de aprobación, tipo COMANDA y/o ADELANTADO.
 * Query params: tipo=COMANDA|ADELANTADO (opcional), fecha=YYYY-MM-DD (opcional).
 * Sin fecha: todos los pendientes activos, incluidos los de días anteriores.
 */
router.get('/aprobacion/pendientes', async (req, res) => {
  try {
    const { tipo, fecha } = req.query;

    if (tipo === 'ADELANTADO') {
      const tickets = await ticketPagoAdelantadoRepository.obtenerTicketsPendientes(fecha || null);
      return res.json({
        success: true,
        tickets: tickets.map((t) => ({ ...t, tipo: 'ADELANTADO' })),
      });
    }

    if (tipo === 'COMANDA') {
      const tickets = await ticketAprobacionRepository.obtenerTicketsPendientes(fecha || null);
      return res.json({
        success: true,
        tickets: tickets.map((t) => ({
          ...t,
          tipo: t.tipo === 'pago_parcial' ? 'PAGO_PARCIAL' : 'COMANDA',
        })),
      });
    }

    // Sin tipo: lista unificada
    const tickets = await aprobacionService.obtenerTicketsUnificadosPendientes(fecha || null);
    res.json({ success: true, tickets });
  } catch (error) {
    logger.error('Error al obtener tickets de aprobación', { error: error.message });
    res.status(500).json({ success: false, message: 'Error al obtener tickets de aprobación' });
  }
});

/**
 * GET /api/aprobacion/pendiente-cobro?mozoId=
 * Saldo y lista de comandas abiertas del mozo (neto − seña/forzar/pagado).
 * ?pagadasHoy=1 — comandas pagadas del mozo en el día America/Lima.
 */
router.get('/aprobacion/pendiente-cobro', async (req, res) => {
  try {
    const mozoId = req.query.mozoId || req.query.mozo || req.userId || req.admin?.id;
    if (!mozoId) {
      return res.status(400).json({ success: false, message: 'mozoId es requerido' });
    }
    const pagadasHoy = req.query.pagadasHoy === '1'
      || String(req.query.filtro || '').toLowerCase() === 'pagadas';
    if (pagadasHoy) {
      const data = await aprobacionService.listarComandasPagadasHoyMozo(mozoId);
      return res.json({
        success: true,
        total: data.totalPagado,
        comandas: data.comandas || [],
        pagadasHoy: true,
      });
    }
    const data = await aprobacionService.listarComandasPorCobrarMozo(mozoId);
    res.json({
      success: true,
      total: data.totalPendiente,
      comandas: data.comandas || [],
    });
  } catch (error) {
    logger.error('Error al obtener pendiente de cobro del mozo', { error: error.message });
    res.status(500).json({ success: false, message: 'Error al obtener pendiente de cobro' });
  }
});

/**
 * GET /api/aprobacion/turnos-dia
 * Misma respuesta que /cierre-caja/turnos-dia, con JWT de cocina (sin permiso admin).
 */
router.get('/aprobacion/turnos-dia', async (req, res) => {
  try {
    const cajaAdicionalService = require('../services/cajaAdicional.service');
    const data = await cajaAdicionalService.resumenTurno();
    res.json(data);
  } catch (error) {
    logger.error('Error al obtener turnos DIA/NOCHE', { error: error.message });
    res.status(500).json({ success: false, message: 'Error al obtener turnos del día' });
  }
});

function fechaDesgloseValida(s) {
  if (!s || typeof s !== 'string') return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s.trim())) return true;
  return Number.isFinite(Date.parse(s));
}

/**
 * GET /api/aprobacion/desglose-ventas
 * Mismos totales que reportes / cierre (comandas vigentes, no suma de tickets).
 * Query: fechaInicio, fechaFin (YYYY-MM-DD o ISO). DIA/NOCHE usa ISO del corte.
 */
router.get('/aprobacion/desglose-ventas', async (req, res) => {
  try {
    const { fechaInicio, fechaFin } = req.query;
    if (!fechaDesgloseValida(fechaInicio) || !fechaDesgloseValida(fechaFin)) {
      return res.status(400).json({
        success: false,
        message: 'fechaInicio y fechaFin son requeridos (YYYY-MM-DD o ISO)',
      });
    }
    const { rangoLima } = require('../utils/estadisticasComandas');
    const { desgloseVentasPorAprobacion } = require('../utils/desgloseVentasTickets');
    const { inicio, fin } = rangoLima(fechaInicio, fechaFin);
    const d = await desgloseVentasPorAprobacion(inicio, fin, { tablaTickets: true });
    const ventasPendientes = Number(d.ventasPendientes) || 0;
    const ventasAprobadas = Number(d.ventasAprobadas) || 0;
    res.json({
      success: true,
      ventasPendientes,
      ventasAprobadas,
      totalVentas: Math.round((ventasPendientes + ventasAprobadas) * 100) / 100,
      meta: { fechaInicio, fechaFin, inicio, fin },
    });
  } catch (error) {
    logger.error('Error al obtener desglose de ventas (cocina)', { error: error.message });
    res.status(500).json({ success: false, message: 'Error al obtener desglose de ventas' });
  }
});

/**
 * GET /api/aprobacion/buscar-ticket?n=12
 * Lista tickets COMANDA y PPA con ese número (activos e inactivos).
 */
router.get('/aprobacion/buscar-ticket', async (req, res) => {
  try {
    const n = req.query.n || req.query.ticketNumber || req.query.numero;
    const tickets = await aprobacionService.buscarTicketsPorNumero(n);
    res.json({ success: true, ticketNumber: Number(String(n).replace(/\D/g, '')) || n, tickets });
  } catch (error) {
    logger.error('Error al buscar ticket por número', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const ZONA_FECHA = 'America/Lima';
const MAX_DIAS_RANGO = 90;

function resolverRangoFechas(fechaDesde, fechaHasta) {
  if (!fechaDesde || !FECHA_ISO.test(fechaDesde)) return null;
  const hastaRaw = fechaHasta && FECHA_ISO.test(fechaHasta) ? fechaHasta : fechaDesde;
  let start = moment.tz(fechaDesde, ZONA_FECHA);
  let end = moment.tz(hastaRaw, ZONA_FECHA);
  if (!start.isValid() || !end.isValid()) return null;
  if (end.isBefore(start)) {
    const tmp = start;
    start = end;
    end = tmp;
  }
  if (end.diff(start, 'days') > MAX_DIAS_RANGO) {
    end = start.clone().add(MAX_DIAS_RANGO, 'days');
  }
  return {
    desde: start.format('YYYY-MM-DD'),
    hasta: end.format('YYYY-MM-DD'),
  };
}

/**
 * GET /api/aprobacion/fecha/:fecha
 * Lista tickets de aprobación (cualquier estado) de una fecha.
 * Query opcional: hasta=YYYY-MM-DD para rango (máx. 90 días).
 */
router.get('/aprobacion/fecha/:fecha', async (req, res) => {
  try {
    const rango = resolverRangoFechas(req.params.fecha, req.query.hasta);
    if (!rango) {
      return res.status(400).json({ success: false, message: 'Fecha inválida' });
    }

    const ticketsComanda = await ticketAprobacionRepository.obtenerTicketsPorFecha(rango.desde, rango.hasta);
    const ticketsPPA = await ticketPagoAdelantadoRepository.obtenerTicketsPorFecha(rango.desde, rango.hasta);

    const { ticketSigueVigenteParaCierre, reservaAnuladaEnTablaCocina } = require('../utils/estadisticasComandas');
    const { sanearTotalCeroEnLista } = aprobacionService;
    const incluirReservasAnuladas = String(req.query.incluirReservasAnuladas || '') === '1';
    const visibleEnTabla = (t) => ticketSigueVigenteParaCierre(t)
      || (incluirReservasAnuladas && reservaAnuladaEnTablaCocina(t));
    const tickets = [
      ...ticketsComanda.map((t) => sanearTotalCeroEnLista(t)),
      ...ticketsPPA.map((t) => ({ ...t, tipo: 'ADELANTADO' })),
    ]
      .filter(visibleEnTabla)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ success: true, tickets, desde: rango.desde, hasta: rango.hasta });
  } catch (error) {
    logger.error('Error al obtener comandas pendientes de aprobación', { error: error.message });
    res.status(500).json({ success: false, message: 'Error al obtener comandas pendientes' });
  }
});

async function emitirTrasForzarPago(result) {
  if (result?.ticket && global.emitComandaAprobada) {
    const estadoMesaFinal = result.mesaEstado || (result.forzado ? 'pedido' : 'pendiente_aprobar');
    try {
      await global.emitComandaAprobada(result.ticket, result.platosLiberados, estadoMesaFinal);
    } catch (e) {
      logger.warn('Error emitiendo comanda-aprobada (forzar pago)', { error: e.message });
    }
  }

  if (result?.ticket?.mesa && global.emitMesaActualizada) {
    try {
      await global.emitMesaActualizada(result.ticket.mesa.toString());
    } catch (e) {
      logger.warn('Error emitiendo mesa-actualizada tras forzar pago', { error: e.message });
    }
  }

  if (!(result?.comoPpa && result.ticket)) return;
  try {
    const io = global.io;
    if (!io) return;
    const mesaId = result.ticket.mesa?.toString?.() || result.ticket.mesa;
    const comandasIds = (result.ticket.comandas || []).map((c) => c?.toString?.() || c);
    const payloadPpa = {
      ticketId: result.ticket._id,
      ticket: result.ticket,
      ticketNumber: result.ticket.ticketNumber,
      comandas: result.ticket.comandas,
      mesa: mesaId,
      mesaId,
      estadoMesa: result.mesaEstado || 'pedido',
      nummesa: result.ticket.numMesa,
      pagoForzado: true,
      origen: 'forzado',
    };
    const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
    io.of('/mozos').emit('ticket-ppa-creado', payloadPpa);
    io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-nuevo', {
      ticket: result.ticket,
      message: 'Pago adelantado forzado desde caja',
    });
    io.of('/admin').emit('ticket-ppa-nuevo', { ticket: result.ticket });
    for (const comandaId of comandasIds) {
      if (!comandaId) continue;
      const comandaActualizada = await comandaModel.findById(comandaId)
        .populate('platos.plato', SELECT_PLATO_COCINA)
        .populate('mozos', 'name')
        .populate('mesas', 'nummesa estado nombreCombinado')
        .lean();
      const payloadComanda = {
        comandaId: String(comandaId),
        comanda: comandaActualizada,
        mesaId: mesaId ? String(mesaId) : null,
        status: comandaActualizada?.status,
        pagoForzado: true,
      };
      if (mesaId) {
        io.of('/mozos').to(`mesa-${mesaId}`).emit('comanda-actualizada', payloadComanda);
      }
      io.of('/mozos').emit('comanda-actualizada', payloadComanda);
      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('comanda-actualizada', payloadComanda);
    }
  } catch (e) {
    logger.warn('Error emitiendo PPA tras forzar pago', { error: e.message });
  }
}

/**
 * POST /api/aprobacion/pago-en-partes
 * Una tanda: todas las partes de la mesa. También acepta una sola parte (modo/monto/platoLineaIds).
 */
router.post('/aprobacion/pago-en-partes', authMozoOpcional, async (req, res) => {
  try {
    const rol = String(req.usuario?.rol || '').toLowerCase();
    if (!req.usuario || !['admin', 'supervisor', 'cajero', 'mozo'].includes(rol)) {
      return res.status(403).json({ success: false, message: 'No autorizado para partir la cuenta' });
    }
    const body = req.body || {};
    const resultado = await aprobacionService.crearPagoEnPartes({
      comandaIds: body.comandaIds,
      modo: body.modo,
      monto: body.monto,
      platoLineaIds: body.platoLineaIds,
      metodoPago: body.metodoPago,
      partes: body.partes,
      cobroDirecto: body.cobroDirecto === true,
      usuario: {
        _id: req.usuario._id || req.usuario.id,
        name: req.usuario.name,
        rol: req.usuario.rol,
      },
    });
    res.status(201).json({ success: true, ...resultado });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    logger.error('Error al crear pago en partes', { error: error.message });
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/aprobacion/comandas-imprimibles?desde&hasta
 * Comandas del período, incluidas las eliminadas, para el ticket de caja.
 */
router.get('/aprobacion/comandas-imprimibles', adminAuth, async (req, res) => {
  try {
    const rango = resolverRangoFechas(req.query.desde, req.query.hasta || req.query.desde);
    if (!rango) return res.status(400).json({ success: false, message: 'Fecha inválida' });
    const idsSinCobro = await require('../repository/reserva.repository').idsReservasPendientesCobro();
    const inicioDia = moment.tz(rango.desde, ZONA_FECHA).startOf('day').toDate();
    const finDia = moment.tz(rango.hasta, ZONA_FECHA).endOf('day').toDate();
    const filtroComandas = { createdAt: { $gte: inicioDia, $lte: finDia } };
    if (idsSinCobro.length) {
      filtroComandas.$or = [
        { origenReserva: { $nin: idsSinCobro } },
        { eliminada: true },
        { status: 'cancelado' },
      ];
    }
    const lista = await comandaModel.find(filtroComandas)
      .select('numeroComandaDia comandaNumber revisionTicket mesaNumero mozoNombre clienteNombre clienteNombreParaLlevar eliminada sinMesa status createdAt')
      .sort({ numeroComandaDia: 1, comandaNumber: 1 })
      .lean();
    const comandas = lista.map((c) => ({
      _id: c._id,
      numero: c.numeroComandaDia || c.comandaNumber,
      revisionTicket: Number(c.revisionTicket) || 0,
      mesa: c.sinMesa ? 'Sin mesa' : (c.mesaNumero != null ? `M${c.mesaNumero}` : ''),
      mozo: c.mozoNombre || '',
      clienteNombre: c.clienteNombre || c.clienteNombreParaLlevar || '',
      eliminada: c.eliminada === true || String(c.status || '').toLowerCase() === 'cancelado',
      createdAt: c.createdAt,
    }));
    res.json({ success: true, comandas });
  } catch (error) {
    logger.error('Error al listar comandas imprimibles', { error: error.message });
    res.status(500).json({ success: false, message: 'Error al listar comandas' });
  }
});

/**
 * PUT /api/aprobacion/grupo/forzar-pago
 * Cobra todas las comandas pendientes de un grupo. Debe ir antes de /:id.
 */
router.put('/aprobacion/grupo/forzar-pago', ...rolesTablaTickets, async (req, res) => {
  try {
    const { ticketIds, usuarioId, usuarioNombre, metodoPago, montoRecibido, vuelto, motivo } = req.body || {};
    const result = await aprobacionService.forzarPagoGrupoTickets(ticketIds, {
      usuarioId,
      usuarioNombre,
      metodoPago,
      montoRecibido,
      vuelto,
      motivo,
    });
    for (const item of result.resultados || []) {
      await emitirTrasForzarPago(item);
    }
    res.json({
      success: true,
      message: 'Pago forzado del grupo y tickets aprobados',
      resultado: result,
    });
  } catch (error) {
    logger.error('Error al forzar pago de grupo', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/aprobacion/:id/forzar-pago
 * Caja cobra el ticket de la comanda (boucher + aprobado). La mesa no pasa a pendiente_aprobar.
 */
router.put('/aprobacion/:id/forzar-pago', ...rolesTablaTickets, async (req, res) => {
  try {
    const { id } = req.params;
    const { usuarioId, usuarioNombre, metodoPago, montoRecibido, vuelto, motivo } = req.body || {};
    const result = await aprobacionService.forzarPagoTicketComanda(id, {
      usuarioId,
      usuarioNombre,
      metodoPago,
      montoRecibido,
      vuelto,
      motivo,
    });
    await emitirTrasForzarPago(result);
    res.json({
      success: true,
      message: result.forzado ? 'Pago forzado y ticket aprobado' : 'Ticket aprobado',
      resultado: result,
    });
  } catch (error) {
    logger.error('Error al forzar pago de ticket', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/aprobacion/:id/aprobar
 * Aprueba un ticket (comanda completa o PPA).
 * Body: { tipo?: 'COMANDA'|'ADELANTADO', usuarioId, usuarioNombre }
 */
router.put('/aprobacion/:id/aprobar', ...rolesTablaTickets, async (req, res) => {
  try {
    const { id } = req.params;
    const { tipo, usuarioId, usuarioNombre } = req.body;

    // Normalizar tipo (puede estar vacío — el servicio lo detecta automáticamente)
    const tipoHint = tipo
      ? (String(tipo).toUpperCase() === 'ADELANTADO' ? 'ADELANTADO' : 'COMANDA')
      : 'COMANDA';

    const result = await aprobacionService.aprobarTicketUnificado(id, tipoHint, usuarioId, usuarioNombre);

    // Emitir sockets según tipo real del resultado
    const tipoReal = result.tipo;

    const io = global.io;

    if (tipoReal === 'COMANDA' && result.ticket) {
      // PLAN_BUG_CONEXION_APROBACION_TICKETS_COCINA:
      // emitComandaAprobada ya emite 'comanda-aprobada' (a cocina, mozos y admin)
      // + 'comanda-actualizada' por cada comanda. NO duplicar aquí.
      // También propagamos el estado real de la mesa.
      const estadoMesaFinal = result.mesaEstado || 'pendiente_aprobar';

      if (global.emitComandaAprobada) {
        try {
          await global.emitComandaAprobada(result.ticket, result.platosLiberados, estadoMesaFinal);
        } catch (e) {
          logger.warn('Error emitiendo comanda-aprobada', { error: e.message });
        }
      }

      // mesa-actualizada: un único canal vía emitMesaActualizada (lee estado de DB).
      if (global.emitMesaActualizada) {
        try {
          await global.emitMesaActualizada(result.ticket.mesa?.toString());
        } catch (e) {
          logger.warn('Error emitiendo mesa-actualizada tras aprobación', { error: e.message });
        }
      }

      // Nota: NO emitimos 'comanda-aprobada' ni 'ticket-ppa-actualizado' aquí;
      // emitComandaAprobada() ya los emitió a cocina/mozos/admin.
      // Antes existía una emisión duplicada que disparaba múltiples fetchItems()
      // en el frontend (tormenta HTTP que se percibía como pérdida de conexión).
    }

    if (tipoReal === 'ADELANTADO' && result.ticket) {
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const ticket = result.ticket;
      const esReserva = ticket.origen === 'reserva' || result.reservaConfirmada === true;

      let estadoMesaPPA = result.mesaEstado || null;
      try {
        const mesaDoc = await mongoose.model('Mesa').findById(ticket.mesa).select('estado nummesa').lean();
        if (mesaDoc) {
          estadoMesaPPA = mesaDoc.estado;
        }
      } catch (e) {
        logger.warn('No se pudo leer estado de mesa tras aprobar PPA', { error: e.message });
      }

      if (io) {
        const payloadAprobado = {
          ticketId: ticket._id,
          ticketNumber: ticket.ticketNumber,
          comandas: ticket.comandas,
          platosLiberados: result.platosLiberados || [],
          mesa: ticket.mesa,
          nummesa: ticket.numMesa,
          origen: ticket.origen || 'comanda',
          aprobadoPorNombre: ticket.aprobadoPorNombre || null,
          fechaAprobacion: ticket.fechaAprobacion || null,
          reservaId: ticket.reserva || null,
          estadoMesa: esReserva ? (estadoMesaPPA || result.mesaEstado || null) : (estadoMesaPPA || 'pedido'),
          message: esReserva
            ? `Reserva aprobada para mesa ${ticket.numMesa}`
            : `Ticket PPA #${ticket.ticketNumber} aprobado`,
        };

        io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-aprobado', payloadAprobado);
        io.of('/mozos').emit('ticket-ppa-aprobado', payloadAprobado);
        io.of('/admin').emit('ticket-ppa-aprobado', payloadAprobado);

        // Reserva inmediata: platos ya en pedido (activarReservaProgramada).
        // Reserva programada: platos siguen pendiente y el KDS vivo los filtra;
        // Mozos necesita el evento para salir de "pendiente de aprobación".
        for (const comandaId of (ticket.comandas || [])) {
          try {
            const comandaActualizada = await mongoose.model('Comanda').findById(comandaId)
              .populate('platos.plato', SELECT_PLATO_COCINA)
              .populate('mozos', 'name')
              .populate('mesas', 'nummesa estado nombreCombinado')
              .lean();

            if (comandaActualizada) {
              io.of('/cocina').to(`fecha-${fechaHoy}`).emit('comanda-actualizada', {
                comandaId,
                comanda: comandaActualizada,
                status: comandaActualizada.status,
              });
              io.of('/mozos').to(`mesa-${ticket.mesa}`).emit('comanda-actualizada', {
                comandaId,
                comanda: comandaActualizada,
                status: comandaActualizada.status,
              });
            }
          } catch (emitErr) {
            logger.warn('Error emitiendo comanda-actualizada tras aprobación PPA', { error: emitErr.message });
          }
        }

        io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-actualizado', {
          ticketId: ticket._id,
          estado: 'aprobado',
          ticket,
        });
        io.of('/admin').emit('ticket-ppa-actualizado', {
          ticketId: ticket._id,
          estado: 'aprobado',
        });

        if (ticket.mesa && global.emitMesaActualizada) {
          try {
            await global.emitMesaActualizada(ticket.mesa);
          } catch (e) {
            logger.warn('Error emitiendo mesa-actualizada tras aprobación PPA', { error: e.message });
          }
        }

        if (esReserva && ticket.reserva) {
          try {
            const Reserva = require('../database/models/reserva.model');
            const reservaDoc = await Reserva.findById(ticket.reserva)
              .populate('mesa', 'nummesa estado')
              .populate('mozo', 'name')
              .populate('cocineroEncargado', 'name alias');
            if (reservaDoc) {
              if (global.emitReservaActualizada) {
                await global.emitReservaActualizada(reservaDoc._id, {
                  estado: reservaDoc.estado,
                  origen: 'aprobacion_ppa'
                });
              }
              if (global.emitReservaCreada) await global.emitReservaCreada(reservaDoc);
              const comandaDoc = reservaDoc.comandaGenerada
                ? await mongoose.model('Comanda').findById(reservaDoc.comandaGenerada)
                : null;
              if (global.emitReservaProgramada) await global.emitReservaProgramada(reservaDoc, comandaDoc);
            }
          } catch (e) {
            logger.error('Error al emitir reserva confirmada (aprobación unificada)', { error: e.message });
          }
        }
      }
    }

    res.json({
      success: true,
      message: `Ticket ${tipoReal} aprobado exitosamente`,
      resultado: result,
    });
  } catch (error) {
    logger.error('Error al aprobar ticket de aprobación', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/aprobacion/:id/reportar
 * Reporta una comanda completa con motivo obligatorio.
 * NO aplica a PPA (usar rechazar en PPA existente).
 * Body: { motivo, usuarioId, usuarioNombre }
 */
router.put('/aprobacion/:id/reportar', ...rolesTablaTickets, async (req, res) => {
  try {
    const { id } = req.params;
    const { motivo, usuarioId, usuarioNombre } = req.body;

    const result = await aprobacionService.reportarTicketComanda(id, motivo, usuarioId, usuarioNombre);

    // Socket mozos: mesa reportada (rojo en mapa)
    if (result.ticket && global.emitMesaReportada) {
      try {
        await global.emitMesaReportada(
          result.ticket.mesa.toString(),
          'reportado',
          result.motivo
        );
      } catch (e) {
        logger.warn('Error emitiendo mesa-reportada', { error: e.message });
      }
    }

    // Socket cocina: actualizar bandeja
    if (result.ticket && global.emitTicketReportado) {
      try {
        await global.emitTicketReportado(result.ticket);
      } catch (e) {
        logger.warn('Error emitiendo ticket-reportado', { error: e.message });
      }
    }

    res.json({
      success: true,
      message: 'Comanda reportada exitosamente',
      resultado: {
        ticketId: result.ticket._id,
        ticketNumber: result.ticket.ticketNumber,
        mesaId: result.ticket.mesa,
        numMesa: result.ticket.numMesa,
        mozoNombre: result.ticket.nombreMozo || result.ticket.mozoNombre,
        comandasNumbers: result.ticket.comandasNumbers,
        estado: result.ticket.estado,
        motivo: result.motivo,
      },
    });
  } catch (error) {
    logger.error('Error al reportar comanda', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/aprobacion/desde-comanda/:id
 * Dashboard: crea un TicketAprobacion ya aprobado para una comanda sin ticket.
 * No cambia mesa ni manda el ticket a la bandeja pendiente de cocina.
 */
router.post('/aprobacion/desde-comanda/:id', async (req, res) => {
  try {
    const source = String(req.body?.sourceApp || req.headers['x-source-app'] || '').toLowerCase();
    if (source !== 'dashboard' && req.body?.forzarAdmin !== true) {
      return res.status(403).json({ success: false, message: 'Solo disponible desde el dashboard' });
    }

    const ticket = await aprobacionService.crearTicketAprobadoDesdeComanda(req.params.id, {
      usuarioId: req.body?.usuarioId,
      usuarioNombre: req.body?.usuarioNombre,
    });

    if (global.emitTicketAprobacionNuevo) {
      try {
        await global.emitTicketAprobacionNuevo(ticket);
      } catch (e) {
        logger.warn('No se pudo emitir ticket creado desde dashboard', { error: e.message });
      }
    }

    res.json({ success: true, ticket });
  } catch (error) {
    logger.error('Error al crear ticket de aprobación desde comanda', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/comanda/:id/tickets
 * Lista todos los tickets (comanda, parcial, adelantado) asociados a una comanda.
 */
router.get('/comanda/:id/tickets', async (req, res) => {
  try {
    const { id } = req.params;
    const incluirInactivos = req.query.incluirInactivos === 'true' || req.query.incluirInactivos === '1';
    const tickets = await aprobacionService.obtenerTicketsPorComanda(id, { incluirInactivos });
    res.json({ success: true, tickets });
  } catch (error) {
    logger.error('Error al obtener tickets de comanda', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/aprobacion/:id/editar
 * Edita observaciones, método de pago y precios de platos (pendiente o aprobado).
 * Body: { tipo?: 'COMANDA'|'ADELANTADO', observaciones?, metodoPago?, platos?: [{ platoLineaId, precio, cantidad }], platosEliminar?: string[] }
 */
router.put('/aprobacion/:id/editar', async (req, res) => {
  try {
    const { id } = req.params;
    const { tipo, observaciones, metodoPago, platos, platosEliminar } = req.body;

    const result = await aprobacionService.actualizarTicketUnificado(id, tipo, {
      observaciones,
      metodoPago,
      platos,
      platosEliminar,
    });

    const io = global.io;
    if (io) {
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const payload = {
        ticketId: result.ticket._id,
        ticket: result.ticket,
        tipo: result.tipo,
        estado: result.ticket.estado,
        comandas: result.ticket.comandas,
      };
      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-actualizado', payload);
      io.of('/admin').emit('ticket-actualizado', payload);
      if (result.tipo === 'ADELANTADO') {
        io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-actualizado', payload);
        io.of('/admin').emit('ticket-ppa-actualizado', payload);
      }
      for (const comandaId of (result.comandasAfectadas || [])) {
        try {
          const comandaActualizada = await comandaModel.findById(comandaId)
            .populate('platos.plato', SELECT_PLATO_COCINA)
            .populate('mozos', 'name')
            .populate('mesas', 'nummesa estado nombreCombinado')
            .lean();
          if (comandaActualizada) {
            io.of('/cocina').to(`fecha-${fechaHoy}`).emit('comanda-actualizada', {
              comandaId,
              comanda: comandaActualizada,
              status: comandaActualizada.status,
            });
            io.of('/admin').emit('comanda-actualizada', {
              comandaId,
              comanda: comandaActualizada,
              status: comandaActualizada.status,
            });
            io.of('/mozos').emit('comanda-actualizada', {
              comandaId,
              comanda: comandaActualizada,
              status: comandaActualizada.status,
            });
          }
        } catch (emitErr) {
          logger.warn('Error emitiendo comanda tras editar precios de ticket', { error: emitErr.message });
        }
      }
    }

    res.json({
      success: true,
      ticket: result.ticket,
      tipo: result.tipo,
      comandasAfectadas: result.comandasAfectadas || [],
    });
  } catch (error) {
    logger.error('Error al editar ticket', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/aprobacion/:id/eliminar
 * Anula un ticket. Si duplicado=true, solo isActive=false (no toca platos ni PPA).
 * Body: { tipo?, motivo, usuarioId?, usuarioNombre?, duplicado? }
 */
router.put('/aprobacion/:id/eliminar', async (req, res) => {
  try {
    const { id } = req.params;
    const { tipo, motivo, usuarioId, usuarioNombre, duplicado } = req.body;

    const result = await aprobacionService.eliminarTicketUnificado(
      id,
      tipo,
      motivo,
      usuarioId || 'admin',
      usuarioNombre || 'Admin',
      { duplicado: duplicado === true }
    );

    const io = global.io;
    if (io) {
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const ticket = result.ticket;
      const payload = {
        ticketId: ticket._id,
        estado: result.duplicado ? 'anulado' : (result.tipo === 'ADELANTADO' ? 'rechazado' : 'anulado'),
        tipo: result.tipo,
        duplicado: result.duplicado === true,
        comandas: ticket.comandas,
        comandasAfectadas: result.comandasAfectadas || [],
      };
      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-eliminado', payload);
      io.of('/admin').emit('ticket-eliminado', payload);

      for (const comandaId of (result.comandasAfectadas || ticket.comandas || [])) {
        try {
          const comandaActualizada = await comandaModel.findById(comandaId)
            .populate('platos.plato', SELECT_PLATO_COCINA)
            .populate('mozos', 'name')
            .populate('mesas', 'nummesa estado nombreCombinado')
            .lean();
          if (comandaActualizada) {
            io.of('/admin').emit('comanda-actualizada', {
              comandaId,
              comanda: comandaActualizada,
              status: comandaActualizada.status,
            });
          }
        } catch (emitErr) {
          logger.warn('Error emitiendo comanda tras eliminar ticket', { error: emitErr.message });
        }
      }
    }

    res.json({
      success: true,
      message: 'Ticket eliminado correctamente',
      resultado: result,
    });
  } catch (error) {
    logger.error('Error al eliminar ticket', { error: error.message });
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    res.status(statusCode).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/aprobacion/:id/ticket-imprimible
 * Datos de impresión para un TicketAprobacion o TicketPagoAdelantado específico.
 */
router.get('/aprobacion/:id/ticket-imprimible', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'ID de ticket inválido' });
    }

    const ticketAprobacion = await mongoose.model('TicketAprobacion').findOne({
      _id: id,
      isActive: true,
    }).lean();

    if (ticketAprobacion) {
      const imprimible = await ticketAprobacionRepository.obtenerTicketImprimible(ticketAprobacion._id);
      return res.json({ success: true, datos: imprimible });
    }

    const ticketPPA = await mongoose.model('TicketPagoAdelantado').findOne({
      _id: id,
    })
      .populate('comandas', 'comandaNumber numeroComandaDia revisionTicket descuento montoDescuento motivoDescuento totalSinDescuento totalCalculado')
      .populate('boucher', 'moneda montoRecibido vuelto metodoPago voucherId montoDescuento descuentos totalSinDescuento')
      .lean();

    if (ticketPPA) {
      const idsComandaPpa = (ticketPPA.comandas || []).map((c) => c?._id || c).filter(Boolean);
      if (idsComandaPpa.length) {
        const anuladas = await comandaModel.find({
          _id: { $in: idsComandaPpa },
          $or: [{ eliminada: true }, { status: 'cancelado' }],
        }).select('_id').lean();
        if (anuladas.length === idsComandaPpa.length) {
          const datosAnulados = await datosTicketComandaAnulada(idsComandaPpa[0]);
          if (datosAnulados) return res.json({ success: true, datos: datosAnulados });
        }
      }
      const boucherPPA = ticketPPA.boucher || null;
      const totalesPPA = resolverTotalesPedidoPPA(ticketPPA);
      const descPPA = totalesConDescuentoImpresion(ticketPPA, totalesPPA);
      const diasPpa = numerosDiaDeComandas(ticketPPA.comandas);
      const ppaComandasNumbers = diasPpa.length
        ? diasPpa
        : resolverComandasNumbers({
          comandasNumbers: ticketPPA.comandasNumbers,
          platos: ticketPPA.platos,
        });
      const ppaDisplay = formatLetreroDesdeNumeros(ppaComandasNumbers, ticketPPA.comandas)
        || formatComandasNumbersLabel(ppaComandasNumbers)
        || (ppaComandasNumbers[0] != null ? `#${ppaComandasNumbers[0]}` : '');
      return res.json({
        success: true,
        datos: await conIgvImpresion({
          ticketId: ticketPPA._id,
          ticketNumber: ticketPPA.ticketNumber,
          tipo: 'ADELANTADO',
          comandaNumero: ppaComandasNumbers[0] ?? null,
          comandasNumbers: ppaComandasNumbers,
          comandaNumeroDisplay: ppaDisplay,
          cantidadComandas: ppaComandasNumbers.length || 1,
          fechaPedido: ticketPPA.createdAt,
          mesa: ticketPPA.numMesa,
          mozo: ticketPPA.nombreMozo || ticketPPA.mozoNombre,
          area: null,
          moneda: ticketPPA.moneda || boucherPPA?.moneda || 'PEN',
          tipoPago: labelMetodoPago(ticketPPA.metodoPago || boucherPPA?.metodoPago) || ticketPPA.metodoPago || 'Pendiente',
          observaciones: ticketPPA.observaciones || '',
          productos: (ticketPPA.platos || []).filter((p) => p && !p.eliminado && !p.anulado).map((p) => mapLineaProductoImprimible(p)),
          subtotal: descPPA.subtotal,
          igv: ticketPPA.igv,
          total: descPPA.total,
          montoCobrado: ticketPPA.montoCobrado != null ? Number(ticketPPA.montoCobrado) : null,
          adelanto: ticketPPA.montoCobrado != null ? Number(ticketPPA.montoCobrado) : null,
          origen: ticketPPA.origen || null,
          reserva: ticketPPA.origen === 'reserva' || !!ticketPPA.reserva,
          montoDescuento: descPPA.montoDescuento,
          totalSinDescuento: descPPA.totalSinDescuento,
          descuentos: descPPA.descuentos,
          cliente: {
            nombre: ticketPPA.clienteNombre || NOMBRE_CLIENTE_FALLBACK,
            dni: ticketPPA.clienteDni || '',
          },
          montoRecibido: ticketPPA.montoRecibido ?? boucherPPA?.montoRecibido ?? null,
          vuelto: ticketPPA.vuelto ?? boucherPPA?.vuelto ?? null,
          voucherId: ticketPPA.voucherId || boucherPPA?.voucherId || null,
        }),
      });
    }

    return res.status(404).json({ success: false, message: 'Ticket no encontrado' });
  } catch (error) {
    logger.error('Error al obtener ticket imprimible por id', { error: error.message });
    res.status(500).json({ success: false, message: 'Error al obtener datos de impresión' });
  }
});

/**
 * GET /api/comanda/:id/ticket-imprimible
 * Devuelve los datos mapeados de una comanda para la plantilla de impresión de comanda.
 * Busca primero por comandaId; si no existe ticket de aprobación, construye
 * datos imprimibles desde la comanda + boucher asociado.
 */
router.get('/comanda/:id/ticket-imprimible', async (req, res) => {
  try {
    const { id } = req.params;
    const { ticketId } = req.query;
    const soloComanda = req.query.soloComanda === '1' || req.query.soloComanda === 'true';

    const datosAnulados = await datosTicketComandaAnulada(id);
    if (datosAnulados) {
      return res.json({ success: true, datos: datosAnulados });
    }

    // Una comanda del grupo: no devolver el ticket ni el pago que agrupa a las demás.
    if (!soloComanda && ticketId && mongoose.Types.ObjectId.isValid(ticketId)) {
      const ticketEspecifico = await mongoose.model('TicketAprobacion').findOne({
        _id: ticketId,
        comandas: id,
        isActive: true,
      }).lean();

      if (ticketEspecifico) {
        const imprimible = await ticketAprobacionRepository.obtenerTicketImprimible(ticketEspecifico._id);
        return res.json({ success: true, datos: imprimible });
      }
    }

    // 1. Buscar TicketAprobacion que contenga esta comanda
    const ticketComanda = await ticketAprobacionRepository.obtenerTicketPorId
      ? await ticketAprobacionRepository.obtenerTicketsPendientes()
      : [];

    // Buscar por comandas array. soloComanda no usa el ticket del grupo.
    const ticketAprobacion = soloComanda ? null : await mongoose.model('TicketAprobacion').findOne({
      comandas: id,
      isActive: true,
    }).sort({ createdAt: -1 }).lean();

    if (ticketAprobacion) {
      const imprimible = await ticketAprobacionRepository.obtenerTicketImprimible(ticketAprobacion._id);
      return res.json({ success: true, datos: imprimible });
    }

    // 2. Buscar TicketPagoAdelantado. soloComanda imprime solo esa comanda.
    const ticketPPA = soloComanda ? null : await mongoose.model('TicketPagoAdelantado').findOne({
      comandas: id,
    }).sort({ isActive: -1, createdAt: -1 })
      .populate('comandas', 'comandaNumber numeroComandaDia revisionTicket descuento montoDescuento motivoDescuento totalSinDescuento totalCalculado origenReserva origenCreacion')
      .lean();

    if (ticketPPA) {
      const totalesPPA = resolverTotalesPedidoPPA(ticketPPA);
      const descPPA = totalesConDescuentoImpresion(ticketPPA, totalesPPA);
      const diasPpa = numerosDiaDeComandas(ticketPPA.comandas);
      const ppaComandasNumbers = diasPpa.length
        ? diasPpa
        : resolverComandasNumbers({
          comandasNumbers: ticketPPA.comandasNumbers,
          platos: ticketPPA.platos,
        });
      const ppaDisplay = formatLetreroDesdeNumeros(ppaComandasNumbers, ticketPPA.comandas)
        || formatComandasNumbersLabel(ppaComandasNumbers)
        || (ppaComandasNumbers[0] != null ? `#${ppaComandasNumbers[0]}` : '');
      return res.json({
        success: true,
        datos: await conIgvImpresion({
          ticketId: ticketPPA._id,
          ticketNumber: ticketPPA.ticketNumber,
          tipo: 'ADELANTADO',
          comandaNumero: ppaComandasNumbers[0] ?? null,
          comandasNumbers: ppaComandasNumbers,
          comandaNumeroDisplay: ppaDisplay,
          cantidadComandas: ppaComandasNumbers.length || 1,
          fechaPedido: ticketPPA.createdAt,
          mesa: ticketPPA.mesa?.nummesa ?? ticketPPA.numMesa,
          mozo: ticketPPA.mozo?.name || ticketPPA.nombreMozo || ticketPPA.mozoNombre,
          area: null,
          moneda: 'PEN',
          tipoPago: labelMetodoPago(ticketPPA.metodoPago) || ticketPPA.metodoPago || 'Pendiente',
          observaciones: ticketPPA.observaciones || '',
          productos: (ticketPPA.platos || []).filter((p) => p && !p.eliminado && !p.anulado).map((p) => mapLineaProductoImprimible(p)),
          subtotal: descPPA.subtotal,
          igv: ticketPPA.igv,
          total: descPPA.total,
          montoCobrado: ticketPPA.montoCobrado != null ? Number(ticketPPA.montoCobrado) : null,
          adelanto: ticketPPA.montoCobrado != null ? Number(ticketPPA.montoCobrado) : null,
          origen: ticketPPA.origen || null,
          montoDescuento: descPPA.montoDescuento,
          totalSinDescuento: descPPA.totalSinDescuento,
          descuentos: descPPA.descuentos,
          cliente: { nombre: ticketPPA.clienteNombre || NOMBRE_CLIENTE_FALLBACK, dni: '' },
          voucherId: ticketPPA.voucherId || null,
          reserva: ticketPPA.origen === 'reserva' || !!ticketPPA.reserva,
        }),
      });
    }

    // 3. Sin ticket: construir datos imprimibles desde la comanda directamente
    const comanda = await comandaModel.findById(id)
      .populate('platos.plato')
      .populate('mozos', 'name _id')
      .populate({ path: 'mesas', populate: { path: 'area' } })
      .populate('cliente')
      .populate('origenReserva', 'clienteNombre clienteTelefono pagoAdelantado')
      .lean();

    if (!comanda) {
      return res.status(404).json({ success: false, message: 'Comanda no encontrada' });
    }

    // Buscar boucher asociado (fuente de comandasNumbers post-pago)
    let boucher = await boucherModel.findOne({
      comandas: comanda._id,
      isActive: { $ne: false },
    }).sort({ createdAt: -1 }).lean();
    if (soloComanda && Array.isArray(boucher?.comandas) && boucher.comandas.length > 1) {
      boucher = null;
    }

    const dias = numerosDiaDeComandas([comanda]);
    let comandasNumbers = dias.length
      ? dias
      : (soloComanda
        ? [comanda.numeroComandaDia ?? comanda.comandaNumber].filter((n) => n != null)
        : (boucher?.comandasNumbers?.length
          ? resolverComandasNumbers({ comandasNumbers: boucher.comandasNumbers })
          : [comanda.comandaNumber]));

    if (!soloComanda && !dias.length && !boucher?.comandasNumbers?.length && comanda.pedido) {
      try {
        const pedido = await mongoose.model('Pedido').findById(comanda.pedido).lean();
        if (pedido?.comandasNumbers?.length) {
          comandasNumbers = resolverComandasNumbers({ comandasNumbers: pedido.comandasNumbers });
        }
      } catch (e) {
        // Pedido no encontrado: usar comandaNumber individual
      }
    }

    const comandaNumeroDisplay = formatLetreroDesdeNumeros(comandasNumbers, [comanda])
      || formatComandasNumbersLabel(comandasNumbers)
      || (comanda.comandaNumber != null ? `#${comanda.comandaNumber}` : '');

    const config = await configuracionRepository.obtenerConfiguracion();

    let productos = [];
    (comanda.platos || []).forEach((p, i) => {
      if (!p || p.eliminado || p.anulado) return;
      productos.push(mapLineaProductoImprimible(p, comanda, i));
    });
    productos = aplicarOpcionesImpresionProductos(productos, {
      soloNombreComercial: imprimirSoloNombreComercial(config),
    });

    const imprimible = {
      ticketId: null,
      ticketNumber: comanda.comandaNumber,
      tipo: 'COMANDA',
      comandaNumero: comandasNumbers[0] ?? comanda.comandaNumber,
      comandasNumbers,
      comandaNumeroDisplay,
      cantidadComandas: comandasNumbers.length || 1,
      fechaPedido: comanda.createdAt,
      mesa: comanda.mesas?.nummesa ?? comanda.mesaNumero ?? null,
      mozo: comanda.mozos?.name || comanda.mozoNombre || 'N/A',
      area: comanda.mesas?.area?.nombre ?? comanda.areaNombre ?? null,
      moneda: boucher?.moneda || config.moneda || 'PEN',
      tipoPago: boucher?.metodoPagoLabel || labelMetodoPago(boucher?.metodoPago) || 'Pendiente',
      observaciones: comanda.observaciones || '',
      productos,
      subtotal: Number(boucher?.subtotal) || Number(comanda.precioTotal) || productos.reduce((s, p) => s + (Number(p.subtotal) || 0), 0),
      igv: boucher?.igv ?? 0,
      igvPorcentaje: Number.isFinite(Number(config.igvPorcentaje)) ? Number(config.igvPorcentaje) : 18,
      nombreImpuesto: config.nombreImpuestoPrincipal || 'IGV',
      total: (Number(comanda.descuento) > 0 || Number(comanda.montoDescuento) > 0)
        ? (Number.isFinite(Number(comanda.totalCalculado))
          ? Number(comanda.totalCalculado)
          : Math.max(0, productos.reduce((s, p) => s + (Number(p.subtotal) || 0), 0) - (Number(comanda.montoDescuento) || 0)))
        : (Number(boucher?.total) > 0
          ? Number(boucher.total)
          : (Number(comanda.totalCalculado) > 0
            ? Number(comanda.totalCalculado)
            : (Number(comanda.precioTotal) || productos.reduce((s, p) => s + (Number(p.subtotal) || 0), 0)))),
      montoDescuento: (Number(comanda.descuento) > 0 || Number(comanda.montoDescuento) > 0)
        ? (Number(comanda.montoDescuento) || 0)
        : (Number(boucher?.montoDescuento) || 0),
      totalSinDescuento: comanda.totalSinDescuento ?? boucher?.totalSinDescuento ?? null,
      descuentos: (Number(comanda.descuento) > 0 || Number(comanda.montoDescuento) > 0)
        ? [{ porcentaje: comanda.descuento, motivo: comanda.motivoDescuento, monto: comanda.montoDescuento }]
        : (boucher?.descuentos || []),
      cliente: {
        nombre: boucher?.clienteNombre || comanda.clienteNombre || comanda.cliente?.nombre || NOMBRE_CLIENTE_FALLBACK,
        dni: boucher?.clienteDni || comanda.cliente?.dni || '',
      },
      voucherId: boucher?.voucherId || boucher?.boucherNumber || null,
      reserva: comanda.origenCreacion === 'reserva'
        || !!comanda.origenReserva
        || comanda.programadaPorReserva === true,
      montoCobrado: Number(comanda.origenReserva?.pagoAdelantado?.montoPagado) || null,
      adelanto: Number(comanda.origenReserva?.pagoAdelantado?.montoPagado) || null,
      origen: comanda.origenCreacion === 'reserva' ? 'reserva' : null,
    };

    res.json({ success: true, datos: imprimible });
  } catch (error) {
    logger.error('Error al obtener datos imprimible', { error: error.message });
    res.status(500).json({ success: false, message: 'Error al obtener datos de comanda imprimible' });
  }
});

module.exports = router;