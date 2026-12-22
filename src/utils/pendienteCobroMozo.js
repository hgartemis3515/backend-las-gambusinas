/**
 * Saldo que el mozo aún debe cobrar: neto de comandas abiertas
 * menos seña de reserva, bouchers (pago / forzar / PPA) y descuento.
 */

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function sumaPlatosActivos(comanda) {
  let s = 0;
  (comanda.platos || []).forEach((p, i) => {
    if (!p || p.eliminado === true || p.anulado === true) return;
    const cant = Number(p.cantidad ?? comanda.cantidades?.[i] ?? 1) || 1;
    const precio = Number(p.precioUnitario ?? p.precio ?? p.plato?.precio) || 0;
    s += precio * cant;
  });
  return round2(s);
}

function netoComanda(c) {
  const desc = Number(c.montoDescuento) || 0;
  const pct = Number(c.descuento) || 0;
  const calc = Number(c.totalCalculado);
  if (desc > 0 || pct > 0) {
    if (Number.isFinite(calc) && calc >= 0) return round2(Math.max(0, calc));
    const bruto = Number(c.totalSinDescuento) > 0 ? Number(c.totalSinDescuento) : sumaPlatosActivos(c);
    return round2(Math.max(0, bruto - desc));
  }
  if (Number.isFinite(calc) && calc > 0) return round2(calc);
  if (Number(c.totalSinDescuento) > 0) return round2(c.totalSinDescuento);
  return sumaPlatosActivos(c);
}

function cobradoBouchersDeComanda(comandaId, bouchers) {
  const id = String(comandaId);
  let sum = 0;
  for (const b of bouchers || []) {
    const ids = (b.comandas || []).map((x) => String(x?._id || x));
    if (!ids.includes(id)) continue;
    const tot = Number(b.total) || 0;
    sum += ids.length <= 1 ? tot : tot / ids.length;
  }
  return round2(sum);
}

function esComandaCerradaParaPendiente(c) {
  if (!c) return true;
  if (c.eliminada === true || c.eliminado === true) return true;
  if (c.IsActive === false || c.isActive === false) return true;
  const st = String(c.status || '').toLowerCase();
  return ['pagado', 'completado', 'cancelado', 'anulado', 'cerrado'].includes(st);
}

function platoCobradoEnCaja(plato) {
  if (!plato) return false;
  const e = String(plato.estado || '').toLowerCase();
  if (e === 'pagado') return true;
  if (plato.pagoAdelantado?.cobrado === true) return true;
  const et = String(plato.pagoAdelantado?.estadoTicket || '').toLowerCase();
  return et === 'aprobado';
}

function pendienteDeComanda(c, { adelanto = 0, cobradoBouchers = 0 } = {}) {
  if (esComandaCerradaParaPendiente(c)) return 0;
  const platos = (c.platos || []).filter((p) => p && p.eliminado !== true && p.anulado !== true);
  if (!platos.length) return 0;
  const esReserva = !!(c.origenReserva || c.origenCreacion === 'reserva');
  if (!esReserva && platos.every(platoCobradoEnCaja)) return 0;

  const neto = netoComanda(c);
  const collected = round2(Math.max(0, Number(adelanto) || 0) + Math.max(0, Number(cobradoBouchers) || 0));
  return round2(Math.max(0, neto - collected));
}

function platoMarcadoPagoAdelantado(plato) {
  if (platoCobradoEnCaja(plato)) return true;
  const et = String(plato?.pagoAdelantado?.estadoTicket || '').toLowerCase();
  return et === 'pendiente_aprobacion';
}

/** Pagada en caja, PPA cobrado o ticket adelantado (pendiente/aprobado). */
function esComandaPagadaCaja(c) {
  if (!c) return false;
  const st = String(c.status || '').toLowerCase();
  if (['pagado', 'completado'].includes(st)) return true;
  if (c.tiempoPagado) return true;
  const platos = (c.platos || []).filter((p) => p && p.eliminado !== true && p.anulado !== true);
  if (platos.length && platos.every(platoMarcadoPagoAdelantado)) return true;
  return false;
}

function fechaReferenciaPago(c) {
  if (!c) return null;
  if (c.tiempoPagado) return new Date(c.tiempoPagado);
  for (const p of c.platos || []) {
    const t = p?.tiempos?.pagado;
    if (t) return new Date(t);
  }
  if (c.updatedAt) return new Date(c.updatedAt);
  if (c.createdAt) return new Date(c.createdAt);
  return null;
}

function fechaEnRango(d, inicio, fin) {
  if (!d || !inicio || !fin) return false;
  const t = d instanceof Date ? d.getTime() : new Date(d).getTime();
  if (!Number.isFinite(t)) return false;
  const a = inicio instanceof Date ? inicio.getTime() : new Date(inicio).getTime();
  const b = fin instanceof Date ? fin.getTime() : new Date(fin).getTime();
  return t >= a && t <= b;
}

function esComandaSinMesaDoc(c) {
  if (!c) return false;
  if (c.sinMesa === true) return true;
  const mesaId = c.mesas?._id
    ? String(c.mesas._id)
    : (c.mesas && typeof c.mesas !== 'object' ? String(c.mesas) : null);
  const mesaNumero = c.mesaNumero ?? c.mesas?.nummesa ?? c.mesas?.numero ?? null;
  return !mesaId && (mesaNumero == null || mesaNumero === '');
}

/** Platos aún en cocina / pass (no entregados). Sin mesa no tiene mesa que tocar en Inicio. */
function comandaAunEnServicio(c) {
  const st = String(c?.status || '').toLowerCase();
  if (['completado', 'cancelado', 'anulado'].includes(st)) return false;
  const platos = (c.platos || []).filter((p) => p && p.eliminado !== true && p.anulado !== true);
  if (!platos.length) return false;
  return platos.some((p) => {
    const e = String(p.estado || '').toLowerCase();
    return !['entregado', 'pagado'].includes(e);
  });
}

function seguimientoSinMesaEnPendientes(c) {
  return esComandaSinMesaDoc(c) && comandaAunEnServicio(c);
}

/** Cobro ya pedido y aún sin aprobar en cocina (pago normal o adelantado). */
function esperaAprobacionCocina(c) {
  if (!c) return false;
  const st = String(c.status || '').toLowerCase();
  if (st === 'pendiente_aprobar') return true;
  const platos = (c.platos || []).filter((p) => p && p.eliminado !== true && p.anulado !== true);
  return platos.some((p) => String(p.pagoAdelantado?.estadoTicket || '').toLowerCase() === 'pendiente_aprobacion');
}

/** Comandas abiertas que el mozo aún debe cobrar (no pagado/completado). */
const ESTADOS_POR_COBRAR = [
  'pendiente',
  'pedido',
  'pendiente_aprobar',
  'en_espera',
  'recoger',
  'salio',
  'entregado',
];

function cocineroDeBloque(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const nombre = String(obj.alias || obj.nombre || obj.name || '').trim();
  const cocineroId = obj.cocineroId || obj.usuarioId || null;
  if (!nombre && !cocineroId) return null;
  return {
    nombre: nombre || 'Cocinero',
    cocineroId: cocineroId ? String(cocineroId) : null,
  };
}

function cocineroDePlato(p) {
  return cocineroDeBloque(p?.procesandoPor)
    || cocineroDeBloque(p?.procesadoPor)
    || cocineroDeBloque(p?.finalizadoPor);
}

function esComandaSinCobro(c) {
  return round2(netoComanda(c)) <= 0.009;
}

function estadoEntregaCaja(estado) {
  const e = String(estado || '').toLowerCase();
  return e === 'entregado' || e === 'pagado';
}

function estadoEntregaKds(estado) {
  const e = String(estado || '').toLowerCase();
  return e === 'salio' || e === 'entregado' || e === 'pagado';
}

/**
 * Liberar mesa sin pasar por caja: PPA / para llevar, o comanda total 0 ya entregada.
 */
function comandaCalificaLiberarSinCaja(comanda, esCobradoPPA) {
  const platosActivos = (comanda?.platos || []).filter((p) => !p?.eliminado && !p?.anulado);
  if (!platosActivos.length) return false;
  const sinCobro = esComandaSinCobro(comanda);
  const okEstado = sinCobro
    ? platosActivos.every((p) => estadoEntregaCaja(p.estado))
    : platosActivos.every((p) => estadoEntregaKds(p.estado));
  if (!okEstado) return false;
  if (sinCobro) return true;
  if (platosActivos.every((p) => p.tipoServicio === 'para_llevar')) return true;
  if (typeof esCobradoPPA === 'function' && platosActivos.every(esCobradoPPA)) return true;
  return false;
}

function mapComandaPorCobrar(c, pendienteCobro, extras = {}) {
  const platos = [];
  const cocinerosMap = new Map();
  (c.platos || []).forEach((p, i) => {
    if (!p || p.eliminado === true || p.anulado === true) return;
    const nombre = p.plato?.nombre || p.plato?.nombreCocina || p.nombre || p.platoNombre || 'Plato';
    const cantidad = Number(p.cantidad ?? c.cantidades?.[i] ?? 1) || 1;
    const coc = cocineroDePlato(p);
    if (coc) {
      const key = String(coc.cocineroId || coc.nombre);
      if (!cocinerosMap.has(key)) cocinerosMap.set(key, coc);
    }
    platos.push({
      _id: p._id || p.platoId || undefined,
      nombre,
      cantidad,
      estado: p.estado || 'pedido',
      cocinero: coc,
    });
  });
  const cocComanda = cocineroDeBloque(c.procesandoPor) || cocineroDeBloque(c.procesadoPor);
  if (cocComanda) {
    const key = String(cocComanda.cocineroId || cocComanda.nombre);
    if (!cocinerosMap.has(key)) cocinerosMap.set(key, cocComanda);
  }
  const mesaId = c.mesas?._id
    ? String(c.mesas._id)
    : (c.mesas && typeof c.mesas !== 'object' ? String(c.mesas) : null);
  const mesaNumero = c.mesaNumero ?? c.mesas?.nummesa ?? c.mesas?.numero ?? null;
  const esSinMesa = c.sinMesa === true || (!mesaId && (mesaNumero == null || mesaNumero === ''));
  return {
    _id: c._id,
    comandaNumber: c.comandaNumber,
    numeroComandaDia: c.numeroComandaDia ?? null,
    numeroComandaMozo: c.numeroComandaMozo ?? null,
    status: c.status,
    createdAt: c.createdAt,
    mesaId,
    mesaNumero,
    mesaEstado: c.mesas?.estado || null,
    mesaNombre: c.mesas?.nombreCombinado || null,
    sinMesa: c.sinMesa === true,
    esSinMesa,
    tiempoPagado: c.tiempoPagado || null,
    pagadaHoy: extras.pagadaHoy === true,
    seguimientoPpa: extras.seguimientoPpa === true,
    esperaAprobacion: extras.esperaAprobacion === true,
    total: netoComanda(c),
    pendienteCobro: round2(pendienteCobro),
    observaciones: c.observaciones || '',
    platos,
    platosResumen: platos.map((p) => (p.cantidad > 1 ? `${p.nombre} x${p.cantidad}` : p.nombre)).join(', '),
    cocineros: [...cocinerosMap.values()],
    pedidoId: c.pedido?._id ? String(c.pedido._id) : (c.pedido ? String(c.pedido) : (c.pedidoId ? String(c.pedidoId) : null)),
    clienteId: c.cliente?._id ? String(c.cliente._id) : (c.cliente ? String(c.cliente) : (c.clienteId ? String(c.clienteId) : null)),
    clienteNombre: c.clienteNombre || c.clienteNombreParaLlevar || c.cliente?.nombre || null,
    origenCreacion: c.origenCreacion || null,
    createdByDashboard: c.createdByDashboard ? String(c.createdByDashboard._id || c.createdByDashboard) : null,
  };
}

module.exports = {
  round2,
  netoComanda,
  cobradoBouchersDeComanda,
  pendienteDeComanda,
  esComandaCerradaParaPendiente,
  platoCobradoEnCaja,
  platoMarcadoPagoAdelantado,
  esComandaPagadaCaja,
  fechaReferenciaPago,
  fechaEnRango,
  esComandaSinMesaDoc,
  comandaAunEnServicio,
  seguimientoSinMesaEnPendientes,
  esperaAprobacionCocina,
  ESTADOS_POR_COBRAR,
  cocineroDeBloque,
  cocineroDePlato,
  mapComandaPorCobrar,
  esComandaSinCobro,
  comandaCalificaLiberarSinCaja,
};
