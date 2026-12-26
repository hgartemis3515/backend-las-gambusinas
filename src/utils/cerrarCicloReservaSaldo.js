/**
 * Cierra el ciclo de una reserva cuando el saldo ya se cobró y los platos ya salieron.
 * No crea vouchers ni cambia montos. Solo marca pagado lo que ya estaba cobrado
 * y deja de mostrar la mesa como reservada.
 */

const moment = require('moment-timezone');

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function platosYaEntregados(comanda) {
  const activos = (comanda?.platos || []).filter((p) => p && p.eliminado !== true && p.anulado !== true);
  if (!activos.length) return false;
  return activos.every((p) => {
    const e = String(p.estado || '').toLowerCase();
    return e === 'salio' || e === 'entregado' || e === 'pagado';
  });
}

function saldoReservaYaCobrado(reserva, ticket) {
  if (ticket?.saldoReservaCobrado === true) return true;
  const pa = reserva?.pagoAdelantado;
  if (!pa?.activo) return false;
  const pendiente = Number(pa.montoPendiente);
  if (Number.isFinite(pendiente) && pendiente > 0.009) return false;
  const total = Number(pa.totalPlatos) || 0;
  const pagado = Number(pa.montoPagado) || 0;
  return total > 0 && total - pagado <= 0.009;
}

function saldoReservaSiguePendiente(reserva, ticket) {
  const pa = reserva?.pagoAdelantado;
  if (!pa?.activo) return false;
  return !saldoReservaYaCobrado(reserva, ticket);
}

async function cerrarCicloReservaTrasSaldo(reservaId, deps = {}) {
  if (!reservaId) return { cerrada: false, motivo: 'sin_reserva' };

  const Reserva = deps.Reserva || require('../database/models/reserva.model');
  const Comanda = deps.Comanda || require('../database/models/comanda.model');
  const Ticket = deps.Ticket || require('../database/models/ticketPagoAdelantado.model');
  const Mesa = deps.Mesa || require('../database/models/mesas.model');
  const Pedido = deps.Pedido || require('../database/models/pedido.model');
  const recalcularEstadoMesa = deps.recalcularEstadoMesa
    || require('../repository/comanda.repository').recalcularEstadoMesa;

  const reserva = await Reserva.findById(reservaId);
  if (!reserva) return { cerrada: false, motivo: 'reserva_no_encontrada' };

  const estadoReserva = String(reserva.estado || '').toLowerCase();
  if (estadoReserva === 'cancelada' || estadoReserva === 'rechazada') {
    return { cerrada: false, motivo: 'reserva_cerrada' };
  }

  const ticketId = reserva.pagoAdelantado?.ticketId;
  const ticket = ticketId ? await Ticket.findById(ticketId).lean() : null;
  if (!saldoReservaYaCobrado(reserva, ticket)) {
    return { cerrada: false, motivo: 'saldo_pendiente' };
  }

  const comandaId = reserva.comandaGenerada?._id || reserva.comandaGenerada || ticket?.comandas?.[0];
  const comanda = comandaId ? await Comanda.findById(comandaId) : null;
  if (!comanda) return { cerrada: false, motivo: 'comanda_no_encontrada' };
  if (!platosYaEntregados(comanda)) {
    return { cerrada: false, motivo: 'platos_pendientes' };
  }

  const ahora = moment.tz('America/Lima').toDate();
  const statusAnterior = comanda.status;
  let comandaCerrada = false;

  if (!(comanda.status === 'pagado' && comanda.IsActive === false)) {
    for (const plato of comanda.platos || []) {
      if (!plato || plato.eliminado === true || plato.anulado === true) continue;
      if (String(plato.estado || '').toLowerCase() === 'pagado') continue;
      plato.estado = 'pagado';
      if (!plato.tiempos) plato.tiempos = {};
      if (!plato.tiempos.pagado) plato.tiempos.pagado = ahora;
    }
    comanda.status = 'pagado';
    comanda.IsActive = false;
    if (!comanda.tiempoPagado) comanda.tiempoPagado = ahora;
    if (!Array.isArray(comanda.historialEstados)) comanda.historialEstados = [];
    comanda.historialEstados.push({
      status: 'pagado',
      statusAnterior,
      timestamp: ahora,
      accion: 'Cierre: saldo de reserva cobrado y platos ya entregados',
      sourceApp: 'sistema',
      motivo: 'saldo_reserva_cobrado',
    });
    comanda.markModified('platos');
    await comanda.save();
    comandaCerrada = true;
  }

  if (estadoReserva !== 'completada') {
    reserva.estado = 'completada';
    if (reserva.pagoAdelantado) {
      reserva.pagoAdelantado.montoPendiente = 0;
      reserva.markModified('pagoAdelantado');
    }
    await reserva.save();
  }

  const mesaId = reserva.mesa?._id || reserva.mesa || comanda.mesas;
  let mesaLiberada = false;
  if (mesaId) {
    const otras = await Comanda.countDocuments({
      mesas: mesaId,
      _id: { $ne: comanda._id },
      IsActive: true,
      eliminada: { $ne: true },
      status: { $nin: ['pagado', 'completado', 'cancelado'] },
    });
    if (otras === 0) {
      const pedidoAbierto = await Pedido.findOne({ mesa: mesaId, estado: 'abierto', isActive: true });
      if (pedidoAbierto) {
        pedidoAbierto.estado = 'pagado';
        if (!pedidoAbierto.fechaPago) pedidoAbierto.fechaPago = ahora;
        pedidoAbierto.isActive = false;
        await pedidoAbierto.save();
      }
      if (typeof recalcularEstadoMesa === 'function') {
        await recalcularEstadoMesa(mesaId, null, { forzar: true });
      }
      const mesa = await Mesa.findById(mesaId).select('estado').lean();
      if (mesa && mesa.estado !== 'libre') {
        await Mesa.updateOne({ _id: mesaId }, { $set: { estado: 'libre' } });
      }
      mesaLiberada = true;
    }
  }

  return {
    cerrada: true,
    comandaCerrada,
    reservaId: String(reserva._id),
    comandaId: String(comanda._id),
    mesaId: mesaId ? String(mesaId) : null,
    mesaLiberada,
    totalCuenta: round2(comanda.totalCalculado),
  };
}

module.exports = {
  platosYaEntregados,
  saldoReservaYaCobrado,
  saldoReservaSiguePendiente,
  cerrarCicloReservaTrasSaldo,
};
