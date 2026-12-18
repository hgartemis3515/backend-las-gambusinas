'use strict';

const { proyectarStock, completarClaves, saldoParaMozos, clavesPedido, aplicarFamiliasStock } = require('../src/utils/inventarioStockOperativo');

function armar(extra) {
    return proyectarStock({
        filas: [
            { rubro: 'yuca', nombre: 'Yuca', tipoProducto: 'crudo', queda: 0, sinTope: 0, ajusteEmergencia: 0 },
            { rubro: 'yuca', nombre: 'Yuca', tipoProducto: 'cocido', queda: 0, sinTope: 0, ajusteEmergencia: 0 },
            { rubro: 'delicias', nombre: 'Delicias', tipoProducto: 'crudo', queda: 0, sinTope: -3, ajusteEmergencia: 0 },
            { rubro: 'helados', nombre: 'Helados', tipoProducto: 'crudo', queda: 6, sinTope: 6, ajusteEmergencia: 0 },
            { rubro: 'pierna-pollo', nombre: 'Pierna', tipoProducto: 'crudo', queda: 4, sinTope: 4, ajusteEmergencia: 0 },
            { rubro: 'pierna-pollo', nombre: 'Pierna', tipoProducto: 'cocido', queda: 0, sinTope: -2, ajusteEmergencia: 0 },
            { rubro: 'pachamanca', nombre: 'Pachamanca', tipoProducto: 'crudo', queda: 99, sinTope: 99, ajusteEmergencia: 0 },
            { rubro: 'pachamanca-pollo', nombre: 'Pollo pachamanca', tipoProducto: 'crudo', queda: 2, sinTope: 2, ajusteEmergencia: 0 },
            { rubro: 'pachamanca-chancho', nombre: 'Chancho pachamanca', tipoProducto: 'crudo', queda: 3, sinTope: 3, ajusteEmergencia: 0 }
        ],
        opciones: [
            { clave: 'yuca', tieneCocido: false },
            { clave: 'delicias', tieneCocido: false },
            { clave: 'helados', tieneCocido: false },
            { clave: 'pierna-pollo', tieneCocido: true },
            { clave: 'pachamanca-pollo', tieneCocido: false },
            { clave: 'pachamanca-chancho', tieneCocido: false }
        ],
        productos: [
            { clave: 'helados', nombre: 'Helados', unidad: 'pza', grupo: 'suelto' }
        ],
        grupos: [{
            id: 'pachamanca',
            nombre: 'Pachamanca',
            hijos: ['pachamanca-pollo', 'pachamanca-chancho']
        }],
        excluir: new Set(['pachamanca']),
        ...extra
    });
}

test('cero confirmado, faltante y saldo positivo', () => {
    const items = armar();
    expect(items.find((i) => i.clave === 'yuca').texto).toBe('0');
    expect(items.find((i) => i.clave === 'delicias').texto).toBe('No hay stock (3)');
    const helados = items.find((i) => i.clave === 'helados');
    expect(helados.texto).toBe('6');
    expect(helados.unidad).toBe('pza');
});

test('crudo y cocido se desglosan y el grupo no suma sus hijos', () => {
    const items = armar();
    expect(items.find((i) => i.clave === 'pierna-pollo').texto).toBe('crudo 4 · cocido No hay stock (2)');
    expect(items.find((i) => i.clave === 'pachamanca')).toBeUndefined();
    expect(items.find((i) => i.clave === 'pachamanca-pollo').queda).toBe(2);
    expect(items.find((i) => i.clave === 'pachamanca-chancho').queda).toBe(3);
    expect(items.find((i) => i.clave === 'pachamanca-pollo').familia).toBe('Pachamanca');
});

test('mozos usa el cocido si existe y el crudo si no', () => {
    expect(saldoParaMozos({
        disponible: true,
        partes: [
            { tipo: 'crudo', texto: '8', queda: 8 },
            { tipo: 'cocido', texto: '2', queda: 2 }
        ]
    })).toMatchObject({ texto: '2', enCero: false });
    expect(saldoParaMozos({
        disponible: true,
        partes: [{ tipo: 'crudo', texto: '0', queda: 0 }]
    })).toMatchObject({ texto: '0', enCero: true });
});

test('la pieza de panceta muestra el cocido, que es el cuadro del inventario', () => {
    const items = proyectarStock({
        filas: [
            { rubro: 'trozo-panceta', nombre: 'Pieza de panceta', tipoProducto: 'crudo', queda: 0, sinTope: 0, ajusteEmergencia: 0 },
            { rubro: 'trozo-panceta', nombre: 'Pieza de panceta', tipoProducto: 'cocido', queda: 4, sinTope: 4, ajusteEmergencia: 0 }
        ],
        opciones: [{ clave: 'trozo-panceta', tieneCocido: false }],
        productos: [],
        grupos: [],
        excluir: new Set()
    });
    expect(items.find((i) => i.clave === 'trozo-panceta').texto).toBe('4');
});

test('el stock de comandas sigue el orden de la hoja', () => {
    const { ordenarStockComoHoja } = require('../src/utils/inventarioStockOperativo');
    const { GRUPOS } = require('../src/utils/inventarioRubros');
    const items = [
        { clave: 'arroz-blanco', nombre: 'Arroz blanco', familiaId: 'arroz' },
        { clave: 'pachamanca-pollo', nombre: 'Pollo pachamanca', familiaId: 'pachamanca' },
        { clave: 'pierna-lena', nombre: 'Pierna a la leña', familiaId: 'pollo' }
    ];
    const familias = [
        { id: 'arroz', nombre: 'Arroces' },
        { id: 'pachamanca', nombre: 'Pachamanca' },
        { id: 'pollo', nombre: 'Pollo' }
    ];
    const orden = ['bloque:g-pachamancas', 'pollo_pachamanca', 'bloque:g-arroz', 'arroz_blanco', 'bloque:g-pollo', 'pierna_lena'];
    const out = ordenarStockComoHoja(items, familias, orden, GRUPOS);
    expect(out.familias.map((f) => f.id)).toEqual(['pachamanca', 'arroz', 'pollo']);
    expect(out.items.map((it) => it.clave)).toEqual(['pachamanca-pollo', 'arroz-blanco', 'pierna-lena']);
});

test('el arroz blanco muestra el cocido, que es el cuadro del inventario', () => {
    const items = proyectarStock({
        filas: [
            { rubro: 'arroz-blanco', nombre: 'Arroz blanco', tipoProducto: 'crudo', queda: 0, sinTope: 0, ajusteEmergencia: 0 },
            { rubro: 'arroz-blanco', nombre: 'Arroz blanco', tipoProducto: 'cocido', queda: 40, sinTope: 40, ajusteEmergencia: 0 },
            { rubro: 'arroz-verde', nombre: 'Arroz verde', tipoProducto: 'crudo', queda: 0, sinTope: 0, ajusteEmergencia: 0 },
            { rubro: 'arroz-verde', nombre: 'Arroz verde', tipoProducto: 'cocido', queda: 7, sinTope: 7, ajusteEmergencia: 0 }
        ],
        opciones: [
            { clave: 'arroz-blanco', tieneCocido: false },
            { clave: 'arroz-verde', tieneCocido: false }
        ],
        productos: [],
        grupos: [],
        excluir: new Set()
    });
    expect(items.find((i) => i.clave === 'arroz-blanco').texto).toBe('40');
    expect(items.find((i) => i.clave === 'arroz-verde').texto).toBe('7');
});

test('un producto suelto pasa a Bebidas con el nombre de la categoría', () => {
    const items = aplicarFamiliasStock([
        { clave: 'gaseosa-inca-kola-1-2-litro', nombre: 'Inca Kola 1/2 litro', familiaId: 'suelto', familia: 'Suelto' }
    ], {
        nombres: { bebidas: 'Bebidas' },
        propias: [],
        miembros: { 'gaseosa-inca-kola-1-2-litro': 'bebidas' }
    }, [{ id: 'bebidas', nombre: 'Bebidas' }]);
    expect(items[0]).toMatchObject({ familiaId: 'bebidas', familia: 'Bebidas' });
});

test('las claves repetidas no desplazan a las que van después', () => {
    const repetidas = Array.from({ length: 80 }, () => 'pollo').concat(['gaseosa-inca-kola-1-2-litro']);
    expect(clavesPedido(repetidas.join(','), 80)).toEqual(['pollo', 'gaseosa-inca-kola-1-2-litro']);
    expect(clavesPedido('a,a,b', 1)).toEqual(['a']);
    expect(clavesPedido('', 80)).toBeNull();
});

test('una clave retirada queda como stock no disponible', () => {
    const items = armar();
    const pedido = completarClaves(items, ['helados', 'arroz-chaufa-chancho']);
    expect(pedido[0].texto).toBe('6');
    expect(pedido[1]).toMatchObject({ disponible: false, texto: 'Stock no disponible' });
});
