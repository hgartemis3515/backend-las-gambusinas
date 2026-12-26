const fs = require('fs');
const path = require('path');
const vm = require('vm');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../src/utils/inventarioMapas', () => ({ clavesExtra: () => [], leerGuardados: async () => [], sanearLista: (l) => l }));
jest.mock('../src/utils/inventarioSalidaVentas', () => ({ egresosVentaHasta: async () => ({ ventas: [] }), invalidarCacheVentas: () => {} }));
jest.mock('../src/utils/inventarioStockAviso', () => ({ marcarStock: jest.fn(), revisionActual: () => 1, EVENTO: 'inventario:stock-actualizado', avisarVisible: jest.fn() }));
jest.mock('../src/utils/logger', () => ({ error: jest.fn(), warn: jest.fn() }));
jest.mock('../src/database/models/plato.model', () => ({}));
jest.mock('../src/database/models/inventarioRubro.model', () => ({ find: () => ({ lean: async () => [] }), findOne: () => ({ select: () => ({ lean: async () => null }) }), bulkWrite: async () => ({}) }));
jest.mock('../src/database/models/inventarioReporte.model', () => ({}));

const mockDocs = [];
const mockMapas = new Map();
let mockFallarEn = 0;
let mockCreados = 0;

function mockCoincide(doc, filtro) {
    if (!filtro) return true;
    if (filtro.lote && doc.lote !== filtro.lote) return false;
    if (filtro._id && filtro._id.$in) return filtro._id.$in.map(String).includes(String(doc._id));
    if (filtro.clave && doc.clave !== filtro.clave) return false;
    return true;
}

jest.mock('../src/database/models/inventarioMovimiento.model', () => ({
    create: async (data) => {
        mockCreados += 1;
        if (mockFallarEn && mockCreados === mockFallarEn) {
            const err = new Error('fallo destino');
            err.statusCode = 500;
            throw err;
        }
        const doc = { ...data, _id: 'm' + mockDocs.length, toObject() { return { ...this }; } };
        mockDocs.push(doc);
        return doc;
    },
    find: (filtro) => ({
        sort: () => ({ lean: async () => mockDocs.filter((d) => mockCoincide(d, filtro)) }),
        lean: async () => mockDocs.filter((d) => mockCoincide(d, filtro))
    }),
    deleteMany: async (filtro) => {
        for (let i = mockDocs.length - 1; i >= 0; i--) {
            if (mockCoincide(mockDocs[i], filtro)) mockDocs.splice(i, 1);
        }
        return { deletedCount: 1 };
    }
}));

jest.mock('../src/database/models/inventarioMapa.model', () => ({
    findOne: (q) => ({ lean: async () => mockMapas.get(q.clave) || null }),
    findOneAndUpdate: async (q, update) => {
        const doc = { clave: q.clave, ...(update.$set || {}) };
        mockMapas.set(q.clave, doc);
        return doc;
    },
    deleteOne: async (q) => {
        mockMapas.delete(q.clave);
        return { deletedCount: 1 };
    }
}));

const inventario = require('../src/repository/inventario.repository');

beforeEach(() => {
    mockDocs.length = 0;
    mockMapas.clear();
    mockFallarEn = 0;
    mockCreados = 0;
});

const pasePollo = [
    { rubro: 'pollo-origen', tipoProducto: 'crudo', clase: 'ingreso', cantidad: -5, motivo: 'Pasa a piezas', nombre: 'Pollo fresco' },
    { rubro: 'pechuga-pollo', tipoProducto: 'crudo', clase: 'ingreso', cantidad: 10, motivo: 'Sale de Pollo fresco', nombre: 'Pecho de Pollo' },
    { rubro: 'pierna-pollo', tipoProducto: 'crudo', clase: 'ingreso', cantidad: 10, motivo: 'Sale de Pollo fresco', nombre: 'Pierna' }
];

test('el lote de 5 pollos guarda la salida y los 10 pechos y 10 piernas juntos', async () => {
    const guardados = await inventario.crearMovimientosLote(pasePollo, null, 'lt-pollo5aaa');
    expect(guardados.map((m) => [m.rubro, m.cantidad])).toEqual([
        ['pollo-origen', -5],
        ['pechuga-pollo', 10],
        ['pierna-pollo', 10]
    ]);
    expect(mockDocs).toHaveLength(3);
});

test('si el destino falla, el lote deshace la salida del pollo fresco', async () => {
    mockFallarEn = 2;
    await expect(inventario.crearMovimientosLote(pasePollo, null, 'lt-pollo5bbb')).rejects.toThrow('fallo destino');
    expect(mockDocs).toHaveLength(0);
    expect(mockMapas.size).toBe(0);
});

test('reenviar el mismo lote no duplica pechos ni piernas', async () => {
    await inventario.crearMovimientosLote(pasePollo, null, 'lt-pollo5ccc');
    const otra = await inventario.crearMovimientosLote(pasePollo, null, 'lt-pollo5ccc');
    expect(otra).toHaveLength(3);
    expect(mockDocs).toHaveLength(3);
});

test('la ruta de lote exige inventario y devuelve los tres movimientos', async () => {
    const router = require('../src/controllers/inventarioController');
    const app = express();
    app.use(express.json());
    app.use('/api', router);
    const token = jwt.sign(
        { id: '507f1f77bcf86cd799439013', rol: 'admin', name: 'Admin' },
        process.env.JWT_SECRET || 'las-gambusinas-admin-secret-key-2024'
    );
    const response = await request(app)
        .post('/api/inventario/movimientos/lote')
        .set('Authorization', 'Bearer ' + token)
        .send({ loteId: 'lt-pollo5ddd', movimientos: pasePollo });
    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.movimientos).toHaveLength(3);
});

test('Transformar guarda el pase en un lote y la recarga espera esas escrituras', () => {
    const appJs = fs.readFileSync(path.join(__dirname, '../public/assets/js/inventarioApp.js'), 'utf8');
    const reloadJs = fs.readFileSync(path.join(__dirname, '../public/assets/js/reload-update.js'), 'utf8');
    expect(appJs).toContain("/inventario/movimientos/lote");
    expect(appJs).toContain('guardarLoteMovimientos');
    expect(appJs).toContain('enviarLotesPendientes');
    expect(reloadJs).toContain('__lgInventarioEscriturasPendientes');
    expect(reloadJs).toContain('inventarioEscribiendo');
});

test('encolar la conversión de pollo fresco manda un solo lote con origen y destinos', async () => {
    const code = fs.readFileSync(path.join(__dirname, '../public/assets/js/inventarioApp.js'), 'utf8');
    const storage = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
    const app = vm.runInNewContext('(' + code.trim() + ')', {
        window: {},
        localStorage: storage,
        sessionStorage: storage,
        setTimeout: (fn) => { fn(); return 0; },
        clearTimeout: () => {}
    })();
    const enviados = [];
    app.api = async (ruta, opts) => {
        enviados.push({ ruta, body: JSON.parse(opts.body) });
        return { success: true };
    };
    app.programarRecargaKardex = () => {};
    app.encolarMovimientos(pasePollo.map((m) => ({ ...m, tipoProducto: m.tipoProducto })));
    await app._colaTransformar;
    expect(enviados).toHaveLength(1);
    expect(enviados[0].ruta).toBe('/inventario/movimientos/lote');
    expect(enviados[0].body.movimientos.map((m) => m.cantidad)).toEqual([-5, 10, 10]);
    expect(enviados[0].body.loteId).toMatch(/^lt-[a-z0-9]{8,32}$/);
});

test('un lote cortado a mitad se limpia y el reintento deja un solo pase', async () => {
    mockDocs.push(
        { _id: 'viejo1', rubro: 'pollo-origen', cantidad: -5 },
        { _id: 'viejo2', rubro: 'pechuga-pollo', cantidad: 10 }
    );
    mockMapas.set('inv-lote-lt-pollo5eee', { clave: 'inv-lote-lt-pollo5eee', movimientoIds: ['viejo1', 'viejo2'] });
    const guardados = await inventario.crearMovimientosLote(pasePollo, null, 'lt-pollo5eee');
    expect(guardados.map((m) => [m.rubro, m.cantidad])).toEqual([
        ['pollo-origen', -5],
        ['pechuga-pollo', 10],
        ['pierna-pollo', 10]
    ]);
    expect(mockDocs.map((d) => d._id)).toEqual(['m0', 'm1', 'm2']);
});
