const {
  planBajaLinea,
  mapaCantidadesAEliminar,
  platoSigueEnComanda,
  seleccionVaciaLaComanda,
  historialCuentaComoEliminacion,
  unidadesEliminadasHistorial,
} = require('../src/utils/bajaCantidadPlato');

describe('baja por cantidad', () => {
  test('5 menos 3 deja 2', () => {
    expect(planBajaLinea({ cantidadLinea: 5, cantidadQuitar: 3 })).toEqual({
      total: 5,
      quitar: 3,
      restante: 2,
      bajaTotal: false,
    });
  });

  test('sin cantidad o el máximo elimina la línea', () => {
    expect(planBajaLinea({ cantidadLinea: 5 }).bajaTotal).toBe(true);
    expect(planBajaLinea({ cantidadLinea: 5, cantidadQuitar: 5 }).restante).toBe(0);
    expect(planBajaLinea({ cantidadLinea: 5, cantidadQuitar: 9 }).quitar).toBe(5);
  });

  test('el mapa solo guarda índices con cantidad', () => {
    const map = mapaCantidadesAEliminar({
      cantidadesAEliminar: [{ index: 0, cantidad: 3 }, { index: '1', cantidad: 0 }, { index: 2 }],
    });
    expect(map.get(0)).toBe(3);
    expect(map.has(1)).toBe(false);
    expect(map.has(2)).toBe(false);
  });

  test('un plato entregado o pagado sigue contando como plato de la comanda', () => {
    expect(platoSigueEnComanda({ estado: 'entregado' })).toBe(true);
    expect(platoSigueEnComanda({ estado: 'pagado' })).toBe(true);
    expect(platoSigueEnComanda({ estado: 'salio' })).toBe(true);
    expect(platoSigueEnComanda({ estado: 'en_espera', eliminado: true })).toBe(false);
    expect(platoSigueEnComanda({ estado: 'recoger', anulado: true })).toBe(false);
  });

  test('quitar un plato no vacía la comanda si queda otro, aunque esté entregado o pagado', () => {
    const platos = [
      { estado: 'en_espera' },
      { estado: 'entregado' },
      { estado: 'pagado' },
    ];
    expect(seleccionVaciaLaComanda(platos, [0], () => true)).toBe(false);
  });

  test('quitar el único plato vacía la comanda, sea cual sea su estado', () => {
    expect(seleccionVaciaLaComanda([{ estado: 'pagado' }], [0], () => true)).toBe(true);
    expect(seleccionVaciaLaComanda([{ estado: 'entregado' }], [0], () => true)).toBe(true);
    expect(seleccionVaciaLaComanda([{ estado: 'en_espera' }], [0], () => true)).toBe(true);
  });

  test('baja parcial del único plato no vacía la comanda', () => {
    expect(seleccionVaciaLaComanda([{ estado: 'en_espera' }], [0], () => false)).toBe(false);
  });

  test('platos ya eliminados o anulados no impiden vaciar al quitar el último vivo', () => {
    const platos = [
      { estado: 'entregado', eliminado: true },
      { estado: 'recoger', anulado: true },
      { estado: 'en_espera' },
    ];
    expect(seleccionVaciaLaComanda(platos, [2], () => true)).toBe(true);
    expect(seleccionVaciaLaComanda(platos, [0], () => true)).toBe(false);
  });

  test('baja parcial cuenta como platos eliminados', () => {
    const parcial = { estado: 'modificado', cantidadOriginal: 5, cantidadFinal: 3 };
    expect(historialCuentaComoEliminacion(parcial)).toBe(true);
    expect(unidadesEliminadasHistorial(parcial)).toBe(2);
    expect(unidadesEliminadasHistorial({
      estado: 'eliminado',
      cantidadOriginal: 5,
      cantidadFinal: 3,
      cantidadEliminada: 2,
    })).toBe(2);
    expect(unidadesEliminadasHistorial({ estado: 'eliminado', cantidadOriginal: 5, cantidadFinal: 0 })).toBe(5);
  });
});
