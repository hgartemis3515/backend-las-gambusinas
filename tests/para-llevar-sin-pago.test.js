const { comandaParaLlevarAntesDePagar } = require('../src/utils/paraLlevarSinPago');

describe('para llevar antes de pagar', () => {
  test('sin ticket aprobado es para llevar pendiente', () => {
    expect(comandaParaLlevarAntesDePagar({
      platos: [{ tipoServicio: 'para_llevar', estado: 'pedido' }],
    })).toBe(true);
  });

  test('con ticket aprobado ya puede ir a cocina', () => {
    expect(comandaParaLlevarAntesDePagar({
      platos: [{ tipoServicio: 'para_llevar', pagoAdelantado: { estadoTicket: 'aprobado' } }],
    })).toBe(false);
  });

  test('una comanda de mesa no entra en esta regla', () => {
    expect(comandaParaLlevarAntesDePagar({
      platos: [{ tipoServicio: 'mesa' }, { tipoServicio: 'para_llevar' }],
    })).toBe(false);
  });
});
