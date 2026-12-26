const { fusionarGuarnicionesPreseleccionadas, preseleccionGuarnicionesDeCatalogo } = require('../src/utils/preseleccionGuarniciones');

const platoLeña = {
  nombre: '1/4 Pollo a la leña + papa frita + arroz + ensalada',
  complementos: [
    {
      grupo: 'Guarnicion',
      seleccionFija: false,
      seleccionMultiple: true,
      modoSeleccion: 'multiple',
      opciones: [
        { nombre: 'Papa Frita', preseleccionada: true },
        { nombre: 'Arroz', preseleccionada: true },
        { nombre: 'Ensalada', preseleccionada: true },
        { nombre: 'Frejol', preseleccionada: false },
      ],
    },
    {
      grupo: 'Variacion',
      anexarVarianteAlNombre: true,
      modoSeleccion: 'cantidades',
      opciones: [
        { nombre: 'Pie', pronombre: 'Pie' },
        { nombre: 'Pec', pronombre: 'Pec' },
      ],
    },
  ],
};

describe('fusionarGuarnicionesPreseleccionadas', () => {
  test('catálogo lista las guarniciones marcadas y no la variación', () => {
    const defs = preseleccionGuarnicionesDeCatalogo(platoLeña);
    expect(defs.map((d) => d.opcion).sort()).toEqual(['Arroz', 'Ensalada', 'Papa Frita']);
  });

  test('si el mozo solo mandó la variación, completa Papa/Arroz/Ensalada', () => {
    const out = fusionarGuarnicionesPreseleccionadas(platoLeña, [
      { grupo: 'Variacion', opcion: 'Pie', cantidad: 1 },
    ]);
    const ops = out.map((c) => `${c.grupo}:${c.opcion}`).sort();
    expect(ops).toEqual([
      'Guarnicion:Arroz',
      'Guarnicion:Ensalada',
      'Guarnicion:Papa Frita',
      'Variacion:Pie',
    ]);
  });

  test('si ya hay el grupo de guarnición, no reinserta las no elegidas', () => {
    const out = fusionarGuarnicionesPreseleccionadas(platoLeña, [
      { grupo: 'Guarnicion', opcion: 'Arroz', cantidad: 1 },
      { grupo: 'Variacion', opcion: 'Pec', cantidad: 1 },
    ]);
    const garn = out.filter((c) => c.grupo === 'Guarnicion').map((c) => c.opcion);
    expect(garn).toEqual(['Arroz']);
  });

  test('plato sin marcas no agrega nada', () => {
    const plato = {
      complementos: [{
        grupo: 'Extras',
        opciones: [{ nombre: 'Huevo', preseleccionada: false }],
      }],
    };
    expect(fusionarGuarnicionesPreseleccionadas(plato, [])).toEqual([]);
  });
});

const platoCevicheHuancainaManual = {
  nombre: 'Ceviche de pescado + Huancaína',
  complementos: [
    {
      grupo: 'Guarnicion',
      seleccionFija: false,
      obligatorio: false,
      seleccionMultiple: true,
      modoSeleccion: 'cantidades',
      opciones: [
        { nombre: 'Huancaina', preseleccionada: false, cantidadPreseleccion: 1 },
      ],
    },
    {
      grupo: 'Tipo',
      anexarVarianteAlNombre: true,
      modoSeleccion: 'opciones',
      opciones: [
        { nombre: 'Normal', preseleccionada: true },
        { nombre: 'Sin Aji', preseleccionada: false },
        { nombre: 'Picante', preseleccionada: false },
      ],
    },
    {
      grupo: 'GUARNICIONES',
      seleccionMultiple: true,
      modoSeleccion: 'cantidades',
      opciones: [
        { nombre: 'Papa Frita', preseleccionada: false },
        { nombre: 'Arroz', preseleccionada: false },
      ],
    },
  ],
};

describe('Ceviche de pescado + Huancaína: Huancaina manual', () => {
  test('si el mozo manda Tipo Sin Aji, no inyecta Huancaina', () => {
    const out = fusionarGuarnicionesPreseleccionadas(platoCevicheHuancainaManual, [
      { grupo: 'Tipo', opcion: 'Sin Aji', cantidad: 1 },
    ]);
    expect(out.map((c) => c.opcion)).toEqual(['Sin Aji']);
    expect(out.some((c) => /huanca/i.test(c.opcion))).toBe(false);
  });

  test('si el mozo elige Huancaina, se conserva junto a las otras guarniciones', () => {
    const out = fusionarGuarnicionesPreseleccionadas(platoCevicheHuancainaManual, [
      { grupo: 'Tipo', opcion: 'Sin Aji', cantidad: 1 },
      { grupo: 'Guarnicion', opcion: 'Huancaina', cantidad: 1 },
      { grupo: 'GUARNICIONES', opcion: 'Papa Frita', cantidad: 1 },
    ]);
    expect(out.map((c) => `${c.grupo}:${c.opcion}`)).toEqual([
      'Tipo:Sin Aji',
      'Guarnicion:Huancaina',
      'GUARNICIONES:Papa Frita',
    ]);
  });
});
