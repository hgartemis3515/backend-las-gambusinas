const MapaSemantico = require('../src/database/models/inventarioMapa.model');
const inventario = require('../src/repository/inventario.repository');

jest.mock('../src/utils/inventarioMapas', () => ({ clavesExtra: () => [], leerGuardados: async () => [], sanearLista: (l) => l }));
jest.mock('../src/utils/inventarioSalidaVentas', () => ({ egresosVentaHasta: async () => ({ ventas: [] }), invalidarCacheVentas: () => {} }));
jest.mock('../src/database/models/inventarioMovimiento.model', () => ({ find() {}, findById() {}, exists() {}, distinct() {}, create() {} }));
jest.mock('../src/database/models/inventarioRubro.model', () => ({ find() {}, bulkWrite: async () => ({}) }));
jest.mock('../src/database/models/plato.model', () => ({}));
jest.mock('../src/database/models/inventarioMapa.model', () => ({ findOne: jest.fn(), findOneAndUpdate: jest.fn() }));
jest.mock('../src/database/models/inventarioReporte.model', () => ({}));
jest.mock('../src/utils/logger', () => ({}));

const memoria = new Map();

beforeEach(() => {
    memoria.clear();
    MapaSemantico.findOne.mockImplementation((q) => ({
        lean: async () => memoria.get(q.clave) || null
    }));
    MapaSemantico.findOneAndUpdate.mockImplementation(async (q, update) => {
        const doc = { clave: q.clave, ...(update.$set || {}) };
        memoria.set(q.clave, doc);
        return doc;
    });
});

test('la vista del inventario guarda el orden, los perfiles y los productos ocultos', async () => {
    expect(await inventario.leerVistaInventario()).toBeNull();
    const guardado = await inventario.guardarVistaInventario({
        orden: ['bloque:g-pollo', 'pierna', 'pierna', ''],
        vista: { mostrarPolloFresco: true, filasOcultas: ['filete', 'filete'] },
        perfiles: [
            { id: 'p1', nombre: 'Cierre noche', orden: ['pierna', 'pechuga'], vista: { filasOcultas: ['papas'] } },
            { id: 'malo id', nombre: 'No entra', orden: [] },
            { id: 'p1', nombre: 'Duplicado', orden: ['filete'] }
        ]
    });
    expect(guardado.orden).toEqual(['bloque:g-pollo', 'pierna']);
    expect(guardado.vista.mostrarPolloFresco).toBe(true);
    expect(guardado.vista.filasOcultas).toEqual(['filete']);
    expect(guardado.vista.mostrarSaldoYConteo).toBe(false);
    expect(guardado.perfiles).toEqual([
        expect.objectContaining({ id: 'p1', nombre: 'Cierre noche', orden: ['pierna', 'pechuga'] })
    ]);
    expect(guardado.perfiles[0].vista.filasOcultas).toEqual(['papas']);
    expect(await inventario.leerVistaInventario()).toEqual(guardado);
});
