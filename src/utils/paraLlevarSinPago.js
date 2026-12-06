/** Para llevar que aún no tiene ticket aprobado: no entra a cocina. */
function comandaParaLlevarAntesDePagar(comanda) {
  const platos = (comanda?.platos || []).filter((p) => p && p.eliminado !== true && p.anulado !== true);
  if (!platos.length) return false;
  const soloLlevar = platos.every((p) => p.tipoServicio === 'para_llevar' || p.paraLlevar === true);
  if (!soloLlevar) return false;
  return platos.every((p) => String(p.pagoAdelantado?.estadoTicket || '').toLowerCase() !== 'aprobado');
}

async function mozosBloqueanEliminarParaLlevarSinPago() {
  try {
    const repo = require('../repository/configuracion.repository');
    const cfg = await repo.obtenerConfiguracion();
    return cfg?.mozos?.bloquearEliminarParaLlevarSinPago !== false;
  } catch (e) {
    return true;
  }
}

const MENSAJE = 'Esta comanda para llevar aún no está pagada. Solo el backend puede eliminar platos o la comanda.';

module.exports = {
  comandaParaLlevarAntesDePagar,
  mozosBloqueanEliminarParaLlevarSinPago,
  MENSAJE,
};
