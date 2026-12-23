/**
 * Cobrado visible en comandas.html: suma de vouchers de cada comanda.
 * No cambia montos de cobro. Un voucher inactivo cuenta solo si esa comanda
 * no tiene otro voucher activo, porque al cerrar la mesa el ticket pagado
 * puede quedar isActive false.
 */

const { cobradoBouchersDeComanda, round2 } = require('./pendienteCobroMozo');
const { esComandaPrincipalDeReserva } = require('./reservaComandas');

function idDe(valor) {
  if (!valor) return '';
  if (typeof valor === 'object') return String(valor._id || valor.id || '');
  return String(valor);
}

function boucherCubreComanda(boucher, comandaId) {
  const id = String(comandaId);
  const ids = (boucher?.comandas || []).map(idDe).filter(Boolean);
  if (ids.includes(id)) return true;
  if (ids.length === 0 && idDe(boucher?.usadoEnComanda) === id) return true;
  return false;
}

function bouchersParaCobradoVisible(bouchers) {
  const vivos = [];
  const inactivos = [];
  for (const b of bouchers || []) {
    if (!b || b.eliminadaPorComanda === true) continue;
    if (b.isActive === false) inactivos.push(b);
    else vivos.push(b);
  }
  return { vivos, inactivos };
}

function cobradoVisibleDeComanda(comandaId, bouchers) {
  const { vivos, inactivos } = bouchersParaCobradoVisible(bouchers);
  const activos = vivos.filter((b) => boucherCubreComanda(b, comandaId));
  if (activos.length) return cobradoBouchersDeComanda(comandaId, normalizarBouchers(activos));
  const cerrados = inactivos.filter((b) => boucherCubreComanda(b, comandaId));
  return cobradoBouchersDeComanda(comandaId, normalizarBouchers(cerrados));
}

function normalizarBouchers(bouchers) {
  return (bouchers || []).map((b) => {
    const ids = (b.comandas || []).map(idDe).filter(Boolean);
    if (ids.length) return b;
    const usado = idDe(b.usadoEnComanda);
    if (!usado) return b;
    return { ...b, comandas: [usado] };
  });
}

function adelantoReservaVisible(pagoAdelantado) {
  if (!pagoAdelantado || pagoAdelantado.activo === false) return null;
  const montoPagado = round2(Number(pagoAdelantado.montoPagado) || 0);
  if (montoPagado <= 0) return null;
  return {
    activo: pagoAdelantado.activo !== false,
    estadoTicket: pagoAdelantado.estadoTicket || null,
    totalPlatos: round2(Number(pagoAdelantado.totalPlatos) || 0),
    montoPagado,
    montoPendiente: pagoAdelantado.montoPendiente == null
      ? null
      : round2(Number(pagoAdelantado.montoPendiente) || 0),
  };
}

function reservaAdmiteAdelantoVisible(reserva) {
  const estado = String(reserva?.estado || '').toLowerCase();
  return estado !== 'cancelada' && estado !== 'rechazada';
}

function adelantoDeComandaPrincipal(reserva, comanda) {
  if (!reserva || !comanda) return null;
  if (!reservaAdmiteAdelantoVisible(reserva)) return null;
  if (reserva.comandaGenerada) {
    if (!esComandaPrincipalDeReserva(reserva, comanda)) return null;
  } else if (String(comanda.origenCreacion || '') !== 'reserva') {
    return null;
  }
  return adelantoReservaVisible(reserva.pagoAdelantado);
}

async function adjuntarCobradoYAdelanto(comandas, deps = {}) {
  if (!Array.isArray(comandas) || comandas.length === 0) return comandas;

  const ids = comandas.map((c) => c && c._id).filter(Boolean);
  if (!ids.length) return comandas;

  const Boucher = deps.Boucher || require('../database/models/boucher.model');
  const Reserva = deps.Reserva || require('../database/models/reserva.model');

  const reservaIds = [...new Set(
    comandas
      .map((c) => idDe(c?.origenReserva))
      .filter((id) => id && id.length === 24)
  )];

  const [bouchers, reservas] = await Promise.all([
    Boucher.find({
      eliminadaPorComanda: { $ne: true },
      $or: [
        { comandas: { $in: ids } },
        { usadoEnComanda: { $in: ids } },
      ],
    }).select('comandas usadoEnComanda total isActive eliminadaPorComanda').lean(),
    reservaIds.length
      ? Reserva.find({ _id: { $in: reservaIds } }).select('pagoAdelantado comandaGenerada estado').lean()
      : [],
  ]);

  const reservaById = new Map((reservas || []).map((r) => [String(r._id), r]));

  for (const comanda of comandas) {
    if (!comanda || !comanda._id) continue;
    comanda.cobrado = cobradoVisibleDeComanda(comanda._id, bouchers);
    const reserva = reservaById.get(idDe(comanda.origenReserva));
    comanda.adelantoReserva = adelantoDeComandaPrincipal(reserva, comanda);
  }

  return comandas;
}

module.exports = {
  cobradoVisibleDeComanda,
  adelantoReservaVisible,
  adelantoDeComandaPrincipal,
  adjuntarCobradoYAdelanto,
  boucherCubreComanda,
};
