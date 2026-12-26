'use strict';

const {
  platosYaEntregados,
  saldoReservaYaCobrado,
  saldoReservaSiguePendiente,
} = require('../src/utils/cerrarCicloReservaSaldo');

describe('cierre de reserva tras cobrar el saldo', () => {
  test('los platos entregados ya pueden cerrarse', () => {
    expect(platosYaEntregados({
      platos: [
        { estado: 'entregado' },
        { estado: 'entregado', eliminado: true },
      ],
    })).toBe(true);
  });

  test('un plato todavía en cocina no cierra la reserva', () => {
    expect(platosYaEntregados({
      platos: [
        { estado: 'entregado' },
        { estado: 'en_espera' },
      ],
    })).toBe(false);
  });

  test('el saldo cobrado se reconoce por el ticket, no por el adelanto', () => {
    const reserva = {
      pagoAdelantado: { activo: true, totalPlatos: 472, montoPagado: 100, montoPendiente: 0 },
    };
    expect(saldoReservaYaCobrado(reserva, { saldoReservaCobrado: true })).toBe(true);
    expect(saldoReservaYaCobrado(reserva, { saldoReservaCobrado: false })).toBe(false);
    expect(saldoReservaSiguePendiente(reserva, { saldoReservaCobrado: true })).toBe(false);
    expect(saldoReservaSiguePendiente(
      { pagoAdelantado: { activo: true, totalPlatos: 472, montoPagado: 100, montoPendiente: 372 } },
      { saldoReservaCobrado: false }
    )).toBe(true);
  });
});
