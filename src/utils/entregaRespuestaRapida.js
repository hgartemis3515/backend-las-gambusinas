/**
 * Entregar en Ver Comandas: guardar el estado y responder.
 * El populate y los sockets siguen ocurriendo; solo dejan de retener el botón.
 * Por defecto cambiarEstadoPlato sigue populando, para no alterar otros flujos.
 */

function debePopularComandaTrasCambio(opciones = {}) {
  return opciones.popular !== false;
}

function opcionesCambioEstadoRespuestaRapida(extra = {}) {
  return {
    emitir: false,
    popular: false,
    ...extra
  };
}

function avisarDespuesDeResponder(trabajo) {
  setImmediate(() => {
    Promise.resolve()
      .then(trabajo)
      .catch((error) => {
        console.warn('[entrega] aviso posterior a la respuesta:', error.message);
      });
  });
}

module.exports = {
  debePopularComandaTrasCambio,
  opcionesCambioEstadoRespuestaRapida,
  avisarDespuesDeResponder
};
