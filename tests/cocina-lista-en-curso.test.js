const { crearCargadorListaCocina } = require('../src/utils/cocinaListaEnCurso');

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('lista de cocina compartida', () => {
  test('varias lecturas simultaneas de la misma fecha usan una sola carga', async () => {
    let cargas = 0;
    const cargar = crearCargadorListaCocina(async (fecha, incluirEntregadas) => {
      cargas += 1;
      await esperar(40);
      return [{ fecha, incluirEntregadas, n: cargas }];
    });

    const resultados = await Promise.all([
      cargar('2026-12-25', false),
      cargar('2026-12-25', false),
      cargar('2026-12-25', false),
      cargar('2026-12-25', false)
    ]);

    expect(cargas).toBe(1);
    expect(resultados[0]).toBe(resultados[1]);
    expect(resultados[1]).toBe(resultados[2]);
    expect(resultados[0].data).toEqual([{ fecha: '2026-12-25', incluirEntregadas: false, n: 1 }]);
    expect(JSON.parse(resultados[0].json)).toEqual(resultados[0].data);
  });

  test('una lectura posterior vuelve a cargar, sin reutilizar la respuesta anterior', async () => {
    let cargas = 0;
    const cargar = crearCargadorListaCocina(async () => {
      cargas += 1;
      return [{ n: cargas }];
    });

    const primera = await cargar('2026-12-25', false);
    const segunda = await cargar('2026-12-25', false);

    expect(cargas).toBe(2);
    expect(primera.data[0].n).toBe(1);
    expect(segunda.data[0].n).toBe(2);
  });

  test('fechas o filtros distintos no comparten la carga', async () => {
    let cargas = 0;
    const cargar = crearCargadorListaCocina(async (fecha, incluirEntregadas) => {
      cargas += 1;
      await esperar(20);
      return [{ fecha, incluirEntregadas }];
    });

    await Promise.all([
      cargar('2026-12-25', false),
      cargar('2026-12-24', false),
      cargar('2026-12-25', true)
    ]);

    expect(cargas).toBe(3);
  });

  test('si la carga falla, la siguiente lectura puede reintentar', async () => {
    let cargas = 0;
    const cargar = crearCargadorListaCocina(async () => {
      cargas += 1;
      if (cargas === 1) throw new Error('fallo temporal');
      return [{ ok: true }];
    });

    await expect(cargar('2026-12-25', false)).rejects.toThrow('fallo temporal');
    const segunda = await cargar('2026-12-25', false);
    expect(cargas).toBe(2);
    expect(segunda.data).toEqual([{ ok: true }]);
  });
});
