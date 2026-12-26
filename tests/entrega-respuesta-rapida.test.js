const {
  destinosCambioEstadoPlato,
  pasosCadenaEntregaAbsoluta
} = require('../src/utils/cadenaEntregaPlato');
const {
  debePopularComandaTrasCambio,
  opcionesCambioEstadoRespuestaRapida
} = require('../src/utils/entregaRespuestaRapida');

describe('entrega respuesta rapida', () => {
  test('por defecto se sigue populando la comanda, igual que hoy', () => {
    expect(debePopularComandaTrasCambio()).toBe(true);
    expect(debePopularComandaTrasCambio({})).toBe(true);
  });

  test('la ruta rapida de Entregar pide no popular antes de responder', () => {
    expect(debePopularComandaTrasCambio({ popular: false })).toBe(false);
    expect(opcionesCambioEstadoRespuestaRapida()).toEqual({
      emitir: false,
      popular: false
    });
  });

  test('Entregar plato desde recoger con espera de mozos queda en salio', () => {
    expect(destinosCambioEstadoPlato('recoger', 'salio', false, 15)).toEqual(['salio']);
  });

  test('si la espera de mozos es 0, salio cierra en entregado', () => {
    expect(destinosCambioEstadoPlato('recoger', 'salio', false, 0)).toEqual(['salio', 'entregado']);
  });

  test('el lote absoluto de cocina conserva la cadena actual con delay interno 1', () => {
    expect(pasosCadenaEntregaAbsoluta('pedido', 1)).toEqual(['recoger', 'salio']);
    expect(pasosCadenaEntregaAbsoluta('recoger', 1)).toEqual(['salio']);
  });
});
