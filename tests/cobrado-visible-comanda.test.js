'use strict';

const {
  cobradoVisibleDeComanda,
  adelantoReservaVisible,
  adelantoDeComandaPrincipal,
} = require('../src/utils/cobradoVisibleComanda');

describe('cobrado visible de comandas', () => {
  test('suma el voucher activo de la comanda de reserva', () => {
    const bouchers = [
      { comandas: ['reserva'], total: 372, isActive: true },
      { comandas: ['otra'], total: 40, isActive: true },
    ];
    expect(cobradoVisibleDeComanda('reserva', bouchers)).toBe(372);
  });

  test('cuenta el voucher inactivo si la comanda pagada ya no tiene uno activo', () => {
    const bouchers = [
      { comandas: ['mesa5'], total: 36, isActive: false, eliminadaPorComanda: false },
    ];
    expect(cobradoVisibleDeComanda('mesa5', bouchers)).toBe(36);
  });

  test('no suma un voucher inactivo cuando ya hay uno activo', () => {
    const bouchers = [
      { comandas: ['c1'], total: 36, isActive: false },
      { comandas: ['c1'], total: 40, isActive: true },
    ];
    expect(cobradoVisibleDeComanda('c1', bouchers)).toBe(40);
  });

  test('omite vouchers de comanda eliminada', () => {
    const bouchers = [
      { comandas: ['c1'], total: 80, isActive: false, eliminadaPorComanda: true },
    ];
    expect(cobradoVisibleDeComanda('c1', bouchers)).toBe(0);
  });

  test('reparte un voucher que cubre dos comandas', () => {
    const bouchers = [
      { comandas: ['a', 'b'], total: 50, isActive: true },
    ];
    expect(cobradoVisibleDeComanda('a', bouchers)).toBe(25);
    expect(cobradoVisibleDeComanda('b', bouchers)).toBe(25);
  });
});

describe('adelanto de reserva visible', () => {
  test('expone la seña aprobada', () => {
    expect(adelantoReservaVisible({
      activo: true,
      estadoTicket: 'aprobado',
      montoPagado: 100,
      montoPendiente: 0,
      totalPlatos: 472,
    })).toEqual({
      activo: true,
      estadoTicket: 'aprobado',
      totalPlatos: 472,
      montoPagado: 100,
      montoPendiente: 0,
    });
  });

  test('no expone un adelanto inactivo o en cero', () => {
    expect(adelantoReservaVisible({ activo: false, montoPagado: 100 })).toBe(null);
    expect(adelantoReservaVisible({ activo: true, montoPagado: 0 })).toBe(null);
  });

  test('el adelanto queda solo en la comanda principal de la reserva', () => {
    const reserva = {
      estado: 'activa',
      comandaGenerada: 'principal',
      pagoAdelantado: { activo: true, estadoTicket: 'aprobado', montoPagado: 100, totalPlatos: 472, montoPendiente: 0 },
    };
    expect(adelantoDeComandaPrincipal(reserva, { _id: 'principal', origenCreacion: 'reserva' }).montoPagado).toBe(100);
    expect(adelantoDeComandaPrincipal(reserva, { _id: 'extra', origenCreacion: 'mozos' })).toBe(null);
  });

  test('una reserva cancelada no aporta adelanto visible', () => {
    const reserva = {
      estado: 'cancelada',
      comandaGenerada: 'vieja',
      pagoAdelantado: { activo: true, estadoTicket: 'pendiente_aprobacion', montoPagado: 100 },
    };
    expect(adelantoDeComandaPrincipal(reserva, { _id: 'vieja', origenCreacion: 'reserva' })).toBe(null);
  });
});
