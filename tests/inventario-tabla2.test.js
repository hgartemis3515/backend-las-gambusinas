const express = require('express');
const request = require('supertest');
jest.mock('../src/database/models/inventarioMapa.model', () => ({
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn()
}));
jest.mock('../src/database/models/inventarioMovimiento.model', () => ({
    find: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); }),
    findById: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); }),
    exists: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); }),
    distinct: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); }),
    create: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); })
}));
jest.mock('../src/database/models/inventarioRubro.model', () => ({
    find: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); }),
    bulkWrite: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); })
}));
jest.mock('../src/database/models/inventarioReporte.model', () => ({
    find: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); }),
    create: jest.fn(() => { throw new Error('Tabla 1 no debe consultarse desde Tabla 2'); })
}));
jest.mock('../src/database/models/cierreCajaRestaurante.model', () => ({}));
jest.mock('../src/database/models/auditoriaAcciones.model', () => ({ create: jest.fn() }));
jest.mock('../src/database/models/plato.model', () => ({}));
jest.mock('../src/repository/roles.repository', () => ({ tienePermiso: jest.fn() }));
jest.mock('../src/utils/inventarioMapas', () => ({
    clavesExtra: () => [],
    leerGuardados: async () => [],
    sanearLista: (lista) => lista
}));
jest.mock('../src/utils/inventarioSalidaVentas', () => ({
    egresosVentaHasta: async () => ({ ventas: [] }),
    invalidarCacheVentas: () => {}
}));
jest.mock('../src/utils/logger', () => ({ error: jest.fn(), warn: jest.fn() }));

const mongoose = require('mongoose');
const originalMongooseModel = mongoose.model.bind(mongoose);
let schemaT2;
const modeloMovimientoT2 = {
    find: jest.fn(),
    aggregate: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
    collection: { collectionName: 'inventario_t2_movimientos' }
};
const spyModeloMongoose = jest.spyOn(mongoose, 'model').mockImplementation((nombre, schema) => {
    if (nombre === 'inventario_t2_movimientos' && schema) {
        schemaT2 = schema;
        modeloMovimientoT2.schema = schema;
        return modeloMovimientoT2;
    }
    return originalMongooseModel(nombre, schema);
});
const MapaSemantico = require('../src/database/models/inventarioMapa.model');
const MovimientoT2 = require('../src/database/models/inventarioTabla2Movimiento.model');
const AuditoriaAcciones = require('../src/database/models/auditoriaAcciones.model');
spyModeloMongoose.mockRestore();
const inventarioTabla2 = require('../src/repository/inventarioTabla2.repository');
const inventarioTabla1 = require('../src/repository/inventario.repository');
const { armarKardexT2, sanearProductoT2, sanearNombresTablas, slugClave } = require('../src/utils/inventarioTabla2');
const { SEMILLA_T2 } = require('../src/utils/inventarioTabla2Semilla');
const { boundsDiaOperativo, ymdOperativo } = require('../src/utils/diaOperativoRestaurante');
const routerT2 = require('../src/controllers/inventarioTabla2Controller');

const mapa = new Map();
let movimientos = [];
let writes = [];
let nextId = 1;

function queryMovimientos(filtro = {}) {
    let rows = movimientos.filter((mov) => {
        if (filtro.clave && mov.clave !== filtro.clave) return false;
        if (filtro.fecha && filtro.fecha.$gte && mov.fecha < filtro.fecha.$gte) return false;
        if (filtro.fecha && filtro.fecha.$lte && mov.fecha > filtro.fecha.$lte) return false;
        return true;
    });
    const query = {
        sort() {
            rows = rows.slice().sort((a, b) => b.fecha - a.fecha || String(b._id).localeCompare(String(a._id)));
            return query;
        },
        limit(n) {
            rows = rows.slice(0, n);
            return query;
        },
        lean: async () => rows
    };
    return query;
}

beforeEach(() => {
    mapa.clear();
    movimientos = [];
    writes = [];
    nextId = 1;
    MapaSemantico.findOne.mockImplementation(({ clave }) => ({
        lean: async () => mapa.has(clave) ? { clave, ...mapa.get(clave) } : null
    }));
    MapaSemantico.findOneAndUpdate.mockImplementation(async ({ clave }, update) => {
        writes.push(clave);
        const actual = { ...(mapa.get(clave) || {}) };
        Object.assign(actual, update.$set || {});
        mapa.set(clave, actual);
        return { clave, ...actual };
    });
    MapaSemantico.updateOne.mockImplementation(async (filtro, update) => {
        writes.push(filtro.clave);
        const yaExiste = mapa.has(filtro.clave);
        const actual = { ...(mapa.get(filtro.clave) || {}) };
        const mapas = Array.isArray(actual.mapas) ? actual.mapas.map((item) => ({ ...item })) : [];

        if (update.$setOnInsert) {
            if (!yaExiste) {
                mapa.set(filtro.clave, { ...actual, ...update.$setOnInsert });
                return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
            }
            return { matchedCount: 1, modifiedCount: 0, upsertedCount: 0 };
        }

        if (update.$push && update.$push.mapas) {
            const prohibida = filtro['mapas.clave'] && filtro['mapas.clave'].$ne;
            if (!yaExiste) return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
            if (prohibida && mapas.some((item) => item.clave === prohibida)) {
                return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
            }
            mapas.push(update.$push.mapas);
            mapa.set(filtro.clave, { ...actual, mapas });
            return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
        }

        if (update.$set && Object.keys(update.$set).some((path) => path.startsWith('mapas.$.'))) {
            const claveEditada = filtro['mapas.clave'];
            const indice = mapas.findIndex((item) => item.clave === claveEditada);
            if (indice < 0) return { matchedCount: 0, modifiedCount: 0 };
            Object.entries(update.$set).forEach(([path, value]) => {
                const campo = path.slice('mapas.$.'.length);
                mapas[indice][campo] = value;
            });
            mapa.set(filtro.clave, { ...actual, mapas });
            return { matchedCount: 1, modifiedCount: 1 };
        }

        if (update.$pull && update.$pull.mapas) {
            const claveQuitada = update.$pull.mapas.clave;
            const longitud = mapas.length;
            const restantes = mapas.filter((item) => item.clave !== claveQuitada);
            if (restantes.length === longitud) return { matchedCount: 0, modifiedCount: 0 };
            mapa.set(filtro.clave, { ...actual, mapas: restantes });
            return { matchedCount: 1, modifiedCount: 1 };
        }

        return { matchedCount: 0, modifiedCount: 0 };
    });
    jest.spyOn(MovimientoT2, 'find').mockImplementation(queryMovimientos);
    jest.spyOn(MovimientoT2, 'aggregate').mockImplementation(async (pipeline) => {
        const hasta = pipeline && pipeline[0] && pipeline[0].$match && pipeline[0].$match.fecha
            ? pipeline[0].$match.fecha.$lt
            : null;
        if (!hasta) return [];
        const porClave = new Map();
        const anterioresOrdenados = movimientos.slice().sort((a, b) =>
            new Date(a.fecha).getTime() - new Date(b.fecha).getTime() ||
            String(a._id || '').localeCompare(String(b._id || ''))
        );
        for (const mov of anterioresOrdenados) {
            if (mov.fecha >= hasta) continue;
            let saldo = porClave.has(mov.clave) ? porClave.get(mov.clave) : 0;
            if (mov.clase === 'ingreso') saldo += mov.cantidad;
            else if (mov.clase === 'salida') saldo -= mov.cantidad;
            else if (mov.clase === 'correccion') saldo += mov.cantidad;
            else if (mov.clase === 'conteo') saldo = mov.cantidad;
            porClave.set(mov.clave, saldo);
        }
        return Array.from(porClave, ([clave, saldoAnterior]) => ({ clave, saldoAnterior }));
    });
    jest.spyOn(MovimientoT2, 'findById').mockImplementation(async (id) => movimientos.find((mov) => String(mov._id) === String(id)) || null);
    jest.spyOn(MovimientoT2, 'create').mockImplementation(async (doc) => {
        const guardado = { ...doc, _id: doc._id || String(nextId++), fecha: doc.fecha || new Date() };
        movimientos.push(guardado);
        return guardado;
    });
    jest.spyOn(MovimientoT2, 'deleteOne').mockImplementation(async ({ _id }) => {
        const index = movimientos.findIndex((mov) => String(mov._id) === String(_id));
        if (index < 0) return { deletedCount: 0 };
        movimientos.splice(index, 1);
        return { deletedCount: 1 };
    });
});

afterEach(() => jest.restoreAllMocks());

test('kardex toma como saldo anterior los movimientos previos al rango', () => {
    const filas = armarKardexT2(
        [{ clave: 'aceite', nombre: 'Aceite', familia: 'aceites', unidad: 'und', stockMinimo: 0 }],
        [{ clave: 'aceite', clase: 'ingreso', cantidad: 8, fecha: new Date('2026-01-01T10:00:00Z') }],
        new Date('2026-01-02T00:00:00Z'),
        new Date('2026-01-02T23:59:59Z')
    );
    expect(filas[0].saldoAnterior).toBe(8);
});

test('kardex acumula ingreso, salida y corrección con signo', () => {
    const filas = armarKardexT2(
        [{ clave: 'aceite', nombre: 'Aceite', stockMinimo: 0 }],
        [
            { clave: 'aceite', clase: 'ingreso', cantidad: 5, fecha: new Date('2026-01-02T10:00:00Z') },
            { clave: 'aceite', clase: 'salida', cantidad: 2, fecha: new Date('2026-01-02T11:00:00Z') },
            { clave: 'aceite', clase: 'correccion', cantidad: -1, fecha: new Date('2026-01-02T12:00:00Z') }
        ],
        new Date('2026-01-02T00:00:00Z'),
        new Date('2026-01-02T23:59:59Z')
    );
    expect(filas[0]).toEqual(expect.objectContaining({ ingreso: 5, salida: 2, correccion: -1, queda: 2 }));
});

test('kardex fija el saldo al contar y aplica los movimientos posteriores', () => {
    const filas = armarKardexT2(
        [{ clave: 'aceite', nombre: 'Aceite' }],
        [
            { clave: 'aceite', clase: 'ingreso', cantidad: 8, fecha: new Date('2026-01-02T10:00:00Z'), _id: '1' },
            { clave: 'aceite', clase: 'conteo', cantidad: 3, fecha: new Date('2026-01-02T11:00:00Z'), _id: '2' },
            { clave: 'aceite', clase: 'ingreso', cantidad: 2, fecha: new Date('2026-01-02T12:00:00Z'), _id: '3' }
        ],
        new Date('2026-01-02T00:00:00Z'),
        new Date('2026-01-02T23:59:59Z')
    );
    expect(filas[0]).toEqual(expect.objectContaining({ ingreso: 10, conteo: 3, queda: 5 }));
});

test('kardex da ceros para productos sin movimientos', () => {
    const filas = armarKardexT2([{ clave: 'aceite', nombre: 'Aceite' }], [], new Date(0), new Date());
    expect(filas[0]).toEqual(expect.objectContaining({
        saldoAnterior: 0, ingreso: 0, salida: 0, correccion: 0, conteo: null, queda: 0, bajoMinimo: false
    }));
});

test('kardex ignora movimientos de claves ausentes de la lista de productos', () => {
    const filas = armarKardexT2([], [
        { clave: 'retirado', clase: 'ingreso', cantidad: 50, fecha: new Date() }
    ], new Date(0), new Date());
    expect(filas).toEqual([]);
});

test('kardex marca bajo mínimo solo cuando hay mínimo positivo y saldo menor', () => {
    const filas = armarKardexT2(
        [
            { clave: 'a', nombre: 'A', stockMinimo: 2 },
            { clave: 'b', nombre: 'B', stockMinimo: 0 }
        ],
        [{ clave: 'a', clase: 'conteo', cantidad: 1, fecha: new Date() }],
        new Date(0),
        new Date()
    );
    expect(filas.map((fila) => fila.bajoMinimo)).toEqual([true, false]);
});

test('kardex redondea saldos a tres decimales', () => {
    const filas = armarKardexT2(
        [{ clave: 'a', nombre: 'A' }],
        [
            { clave: 'a', clase: 'ingreso', cantidad: 0.1, fecha: new Date(1) },
            { clave: 'a', clase: 'ingreso', cantidad: 0.2, fecha: new Date(2) }
        ],
        new Date(0),
        new Date(3)
    );
    expect(filas[0].queda).toBe(0.3);
});

test('slug genera claves válidas y elimina diacríticos', () => {
    expect(slugClave('Táper Deli 800 ml')).toBe('taper-deli-800-ml');
});

test('sanearProductoT2 rechaza una clave explícita fuera del patrón', () => {
    expect(() => sanearProductoT2({ clave: 'aceite.$where', nombre: 'Aceite', familia: 'aceites' }))
        .toThrow(expect.objectContaining({ statusCode: 400 }));
});

test('sanearProductoT2 acepta nombres de hasta 80 caracteres y rechaza el exceso', () => {
    expect(sanearProductoT2({ nombre: 'A'.repeat(80) }).nombre).toHaveLength(80);
    expect(() => sanearProductoT2({ nombre: 'A'.repeat(81) })).toThrow(expect.objectContaining({ statusCode: 400 }));
});

test('sanearProductoT2 asigna la familia otros cuando no reconoce la familia', () => {
    expect(sanearProductoT2({ nombre: 'Insumo', familia: 'desconocida' }).familia).toBe('otros');
});

test('sanearProductoT2 usa unidad und por defecto', () => {
    expect(sanearProductoT2({ nombre: 'Insumo', familia: 'aceites' }).unidad).toBe('und');
});

test('sanearProductoT2 valida longitudes de unidad y presentación', () => {
    expect(() => sanearProductoT2({ nombre: 'Insumo', unidad: 'u'.repeat(21) }))
        .toThrow(expect.objectContaining({ statusCode: 400 }));
    expect(() => sanearProductoT2({ nombre: 'Insumo', presentacion: 'p'.repeat(121) }))
        .toThrow(expect.objectContaining({ statusCode: 400 }));
});

test('sanearProductoT2 admite mínimo cero y rechaza mínimo negativo o no finito', () => {
    expect(sanearProductoT2({ nombre: 'Insumo', stockMinimo: 0 }).stockMinimo).toBe(0);
    expect(() => sanearProductoT2({ nombre: 'Insumo', stockMinimo: -1 })).toThrow(expect.objectContaining({ statusCode: 400 }));
    expect(() => sanearProductoT2({ nombre: 'Insumo', stockMinimo: Infinity })).toThrow(expect.objectContaining({ statusCode: 400 }));
});

test('sanearNombresTablas aplica los nombres predeterminados a campos vacíos', () => {
    expect(sanearNombresTablas({ '1': ' ', '2': '' })).toEqual({ '1': 'Tabla 1', '2': 'Tabla 2' });
});

test('sanearNombresTablas recorta espacios y limita nombres a 40 caracteres', () => {
    expect(sanearNombresTablas({ '1': ' Cocina ', '2': 'Bodega' })).toEqual({ '1': 'Cocina', '2': 'Bodega' });
    expect(() => sanearNombresTablas({ '2': 'X'.repeat(41) })).toThrow(expect.objectContaining({ statusCode: 400 }));
});

test('semilla tiene 87 claves únicas y válidas, 10 familias usadas y nueve nombres por revisar', () => {
    expect(SEMILLA_T2).toHaveLength(87);
    const claves = SEMILLA_T2.map((producto) => slugClave(producto.nombre));
    expect(new Set(claves).size).toBe(87);
    expect(claves.every((clave) => /^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/.test(clave))).toBe(true);
    expect(new Set(SEMILLA_T2.map((producto) => producto.familia)).size).toBe(10);
    expect(SEMILLA_T2.filter((producto) => producto.revisar).length).toBe(9);
});

test('sembrarT2 agrega los productos una vez y luego devuelve cero', async () => {
    expect(await inventarioTabla2.sembrarT2()).toBe(87);
    expect(await inventarioTabla2.sembrarT2()).toBe(0);
    expect(mapa.get('t2-productos').mapas).toHaveLength(87);
});

test('sembrarT2 conserva el nombre editado de una clave existente', async () => {
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite-cocinero-900-ml', nombre: 'Nombre personalizado' }] });
    await inventarioTabla2.sembrarT2();
    expect(mapa.get('t2-productos').mapas.find((producto) => producto.clave === 'aceite-cocinero-900-ml').nombre)
        .toBe('Nombre personalizado');
});

test('las actualizaciones de Tabla 2 solo persisten sus dos claves de mapas', async () => {
    await inventarioTabla2.guardarNombresTablas({ '1': 'Inventario', '2': 'Insumos' });
    await inventarioTabla2.agregarProductoT2({
        nombre: 'Aceite', familia: 'aceites', $set: { clave: 'atacado' }
    });
    expect(writes.every((clave) => ['tablas', 't2-productos'].includes(clave))).toBe(true);
    expect(mapa.get('t2-productos').mapas[0].clave).toBe('aceite');
    expect(mapa.get('t2-productos').mapas[0].$set).toBeUndefined();
});

test('crearMovimientoT2 rechaza un insumo inexistente', async () => {
    await expect(inventarioTabla2.crearMovimientoT2({
        clave: 'aceite', clase: 'ingreso', cantidad: 1
    })).rejects.toEqual(expect.objectContaining({ statusCode: 400 }));
});

test.each(['otro', '$set'])('crearMovimientoT2 rechaza la clase no permitida %s', async (clase) => {
    await expect(inventarioTabla2.crearMovimientoT2({
        clave: 'aceite', clase, cantidad: 1
    })).rejects.toEqual(expect.objectContaining({ statusCode: 400 }));
});

test.each([0, -1, NaN, Infinity, '2', { $gt: 0 }])('crearMovimientoT2 rechaza ingreso con cantidad inválida %p', async (cantidad) => {
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite', familia: 'aceites', unidad: 'und' }] });
    await expect(inventarioTabla2.crearMovimientoT2({
        clave: 'aceite', clase: 'ingreso', cantidad
    })).rejects.toEqual(expect.objectContaining({ statusCode: 400 }));
});

test('crearMovimientoT2 rechaza salida cero y corrección cero', async () => {
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite', familia: 'aceites', unidad: 'und' }] });
    await expect(inventarioTabla2.crearMovimientoT2({ clave: 'aceite', clase: 'salida', cantidad: 0 }))
        .rejects.toEqual(expect.objectContaining({ statusCode: 400 }));
    await expect(inventarioTabla2.crearMovimientoT2({ clave: 'aceite', clase: 'correccion', cantidad: 0 }))
        .rejects.toEqual(expect.objectContaining({ statusCode: 400 }));
});

test('crearMovimientoT2 rechaza conteo negativo', async () => {
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite', familia: 'aceites', unidad: 'und' }] });
    await expect(inventarioTabla2.crearMovimientoT2({ clave: 'aceite', clase: 'conteo', cantidad: -1 }))
        .rejects.toEqual(expect.objectContaining({ statusCode: 400 }));
});

test.each([['salida', 1], ['correccion', -1], ['correccion', 1]])(
    'crearMovimientoT2 admite %s de %s', async (clase, cantidad) => {
        mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite', familia: 'aceites', unidad: 'und' }] });
        await expect(inventarioTabla2.crearMovimientoT2({ clave: 'aceite', clase, cantidad }))
            .resolves.toEqual(expect.objectContaining({ clase, cantidad }));
    }
);

test('crearMovimientoT2 registra conteo cero y guarda el nombre actual del insumo', async () => {
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite comestible', familia: 'aceites', unidad: 'und' }] });
    const mov = await inventarioTabla2.crearMovimientoT2(
        { clave: 'aceite', clase: 'conteo', cantidad: 0, motivo: 'Cierre' },
        '507f1f77bcf86cd799439013'
    );
    expect(mov).toEqual(expect.objectContaining({
        clave: 'aceite', nombre: 'Aceite comestible', cantidad: 0, clase: 'conteo', motivo: 'Cierre'
    }));
    expect(String(mov.usuario)).toBe('507f1f77bcf86cd799439013');
});

test('anularMovimientoT2 rechaza movimientos anteriores al día operativo actual', async () => {
    const id = '507f1f77bcf86cd799439011';
    movimientos.push({ _id: id, fecha: boundsDiaOperativo('2020-01-01').inicio });
    await expect(inventarioTabla2.anularMovimientoT2(id))
        .rejects.toEqual(expect.objectContaining({ statusCode: 409 }));
});

test('anularMovimientoT2 elimina movimientos del día operativo actual', async () => {
    const id = '507f1f77bcf86cd799439012';
    movimientos.push({ _id: id, fecha: new Date() });
    await expect(inventarioTabla2.anularMovimientoT2(id)).resolves.toEqual(expect.objectContaining({ _id: id }));
    expect(movimientos).toHaveLength(0);
});

test('los 27 exports públicos de Tabla 1 no cambian', () => {
    expect(Object.keys(inventarioTabla1).sort()).toEqual([
        'alertasActuales', 'avisarAlertas', 'crearMovimiento', 'eliminarHoy', 'eliminarVentaManual',
        'filasCartaEn', 'filtrarCartaBloqueada', 'guardarBloqueo', 'guardarMapas', 'guardarProductos', 'guardarRelaciones',
        'guardarUmbralRubro', 'guardarVistaInventario', 'invalidarMovimientosAnteriores', 'kardex',
        'kardexCarta', 'leerBloqueo', 'leerMapas', 'leerProductos', 'leerRelaciones',
        'leerVistaInventario', 'listarMovimientos', 'omitirDescuadre', 'ponerEnCero',
        'revertirPase', 'saldosRubroHoy', 'sanearVistaInventario'
    ].sort());
});

test('Tabla 2 conserva sus rangos como fechas operativas estrictas', async () => {
    await expect(inventarioTabla2.kardexT2('2026-02-31', '2026-03-01'))
        .rejects.toEqual(expect.objectContaining({ statusCode: 400 }));
    await expect(inventarioTabla2.kardexT2('2026-03-02', '2026-03-01'))
        .rejects.toEqual(expect.objectContaining({ statusCode: 400 }));
    const ymd = ymdOperativo();
    await expect(inventarioTabla2.kardexT2(ymd, ymd)).resolves.toBeDefined();
});

test('todas las rutas de Tabla 2 exigen autenticación de administrador', async () => {
    const app = express();
    app.use('/api', routerT2);
    const paths = [
        ['get', '/api/inventario/tablas'],
        ['put', '/api/inventario/tablas'],
        ['get', '/api/inventario/t2/productos'],
        ['post', '/api/inventario/t2/productos'],
        ['put', '/api/inventario/t2/productos/aceite'],
        ['delete', '/api/inventario/t2/productos/aceite'],
        ['post', '/api/inventario/t2/semilla'],
        ['get', '/api/inventario/t2/kardex'],
        ['get', '/api/inventario/t2/movimientos'],
        ['post', '/api/inventario/t2/movimientos'],
        ['delete', '/api/inventario/t2/movimientos/507f1f77bcf86cd799439011']
    ];
    for (const [method, path] of paths) {
        const response = await request(app)[method](path);
        expect(response.status).toBe(401);
    }
});

test('el modelo usa colección propia, campos requeridos e índices de Tabla 2', () => {
    expect(MovimientoT2.collection.collectionName).toBe('inventario_t2_movimientos');
    expect(schemaT2.path('clave').isRequired).toBe(true);
    expect(schemaT2.path('nombre').options.maxlength).toBe(80);
    expect(schemaT2.path('clase').enumValues).toEqual(['ingreso', 'salida', 'conteo', 'correccion']);
    expect(schemaT2.path('motivo').options.maxlength).toBe(200);
    expect(schemaT2.path('usuario').options.ref).toBe('mozos');
    const indices = schemaT2.indexes().map(([campos]) => campos);
    expect(indices).toContainEqual({ clave: 1, fecha: 1 });
    expect(indices).toContainEqual({ fecha: -1 });
});

test('dos altas distintas simultáneas conservan ambas', async () => {
    await Promise.all([
        inventarioTabla2.agregarProductoT2({ nombre: 'Vaso', familia: 'descartables' }),
        inventarioTabla2.agregarProductoT2({ nombre: 'Bolsa', familia: 'bolsas' })
    ]);
    expect(mapa.get('t2-productos').mapas.map((producto) => producto.clave).sort())
        .toEqual(['bolsa', 'vaso']);
});

test('siembra y edición simultáneas conservan la edición', async () => {
    const clave = slugClave('Aceite Cocinero 900 ml');
    mapa.set('t2-productos', { mapas: [{ clave, nombre: 'Nombre base', familia: 'aceites', unidad: 'und', stockMinimo: 0 }] });
    const promesaSiembra = inventarioTabla2.sembrarT2();
    const promesaEdicion = inventarioTabla2.editarProductoT2(clave, { nombre: 'Aceite editado' });
    await Promise.all([promesaSiembra, promesaEdicion]);
    expect(mapa.get('t2-productos').mapas.find((producto) => producto.clave === clave).nombre)
        .toBe('Aceite editado');
});

test('dos altas con la misma clave dejan una sola alta y una 409', async () => {
    const resultados = await Promise.allSettled([
        inventarioTabla2.agregarProductoT2({ nombre: 'Vaso', familia: 'descartables' }),
        inventarioTabla2.agregarProductoT2({ nombre: 'Vaso', familia: 'descartables' })
    ]);
    expect(resultados.filter((resultado) => resultado.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.filter((resultado) => resultado.status === 'rejected').every((resultado) =>
        resultado.reason.statusCode === 409
    )).toBe(true);
    expect(mapa.get('t2-productos').mapas.filter((producto) => producto.clave === 'vaso')).toHaveLength(1);
});

test('leerProductosT2 tolera mínimos antiguos mayores a un millón', async () => {
    mapa.set('t2-productos', { mapas: [
        { clave: 'legacy', nombre: 'Mínimo antiguo', stockMinimo: 1000000.01 },
        { clave: 'normal', nombre: 'Insumo válido', stockMinimo: 3 }
    ] });
    await expect(inventarioTabla2.leerProductosT2()).resolves.toEqual(expect.arrayContaining([
        expect.objectContaining({ clave: 'legacy', stockMinimo: 1000000.01 }),
        expect.objectContaining({ clave: 'normal', stockMinimo: 3 })
    ]));
});

test('las escrituras nuevas siguen limitando el stock mínimo a un millón', async () => {
    await expect(inventarioTabla2.agregarProductoT2({
        nombre: 'Mínimo excesivo', clave: 'minimo-excesivo', stockMinimo: 1000000.01
    })).rejects.toEqual(expect.objectContaining({
        statusCode: 400,
        message: 'La cantidad es demasiado grande'
    }));
    mapa.set('t2-productos', { mapas: [{
        clave: 'vaso', nombre: 'Vaso', familia: 'descartables', unidad: 'und', presentacion: '', stockMinimo: 0
    }] });
    await expect(inventarioTabla2.editarProductoT2('vaso', { stockMinimo: 1000000.01 }))
        .rejects.toEqual(expect.objectContaining({
            statusCode: 400,
            message: 'La cantidad es demasiado grande'
        }));
});

test('dos PUT parciales simultáneos conservan ambos campos', async () => {
    mapa.set('t2-productos', { mapas: [{
        clave: 'vaso', nombre: 'Vaso', familia: 'descartables', unidad: 'und', presentacion: '', stockMinimo: 0
    }] });
    await Promise.all([
        inventarioTabla2.editarProductoT2('vaso', { nombre: 'Vaso grande' }),
        inventarioTabla2.editarProductoT2('vaso', { unidad: 'kg' })
    ]);
    expect(mapa.get('t2-productos').mapas[0]).toEqual(expect.objectContaining({
        nombre: 'Vaso grande',
        unidad: 'kg'
    }));
});

test.each([1000000.01, -1000000.01])('crearMovimientoT2 rechaza cantidad fuera del dominio %p', async (cantidad) => {
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite', familia: 'aceites', unidad: 'und' }] });
    await expect(inventarioTabla2.crearMovimientoT2({
        clave: 'aceite', clase: 'correccion', cantidad
    })).rejects.toEqual(expect.objectContaining({
        statusCode: 400,
        message: 'La cantidad es demasiado grande'
    }));
});

test('kardex nuevo equivale al kardex anterior con historiales aleatorios y consulta solo el rango', async () => {
    const anterior = (productos, movimientos, desde, hasta) => {
        const inicio = new Date(desde).getTime();
        const fin = new Date(hasta).getTime();
        const ordenados = movimientos.slice().sort((a, b) =>
            new Date(a.fecha).getTime() - new Date(b.fecha).getTime() ||
            String(a._id || '').localeCompare(String(b._id || ''))
        );
        return productos.map((producto) => {
            let saldo = 0;
            let saldoAnterior = 0;
            let ingreso = 0;
            let salida = 0;
            let correccion = 0;
            let conteo = null;
            for (const mov of ordenados) {
                if (mov.clave !== producto.clave) continue;
                const fecha = new Date(mov.fecha).getTime();
                if (fecha > fin) continue;
                if (fecha >= inicio) {
                    if (mov.clase === 'ingreso') { ingreso += mov.cantidad; saldo += mov.cantidad; }
                    else if (mov.clase === 'salida') { salida += mov.cantidad; saldo -= mov.cantidad; }
                    else if (mov.clase === 'correccion') { correccion += mov.cantidad; saldo += mov.cantidad; }
                    else if (mov.clase === 'conteo') { conteo = mov.cantidad; saldo = mov.cantidad; }
                } else {
                    if (mov.clase === 'ingreso') saldo += mov.cantidad;
                    else if (mov.clase === 'salida') saldo -= mov.cantidad;
                    else if (mov.clase === 'correccion') saldo += mov.cantidad;
                    else if (mov.clase === 'conteo') saldo = mov.cantidad;
                    saldoAnterior = saldo;
                }
            }
            const redondear = (n) => Math.round((n + Number.EPSILON) * 1000) / 1000;
            return {
                ...producto,
                saldoAnterior: redondear(saldoAnterior),
                ingreso: redondear(ingreso),
                salida: redondear(salida),
                correccion: redondear(correccion),
                conteo: conteo === null ? null : redondear(conteo),
                queda: redondear(saldo),
                bajoMinimo: producto.stockMinimo > 0 && redondear(saldo) < producto.stockMinimo
            };
        });
    };

    mapa.set('t2-productos', { mapas: [
        { clave: 'a', nombre: 'A', stockMinimo: 1 },
        { clave: 'b', nombre: 'B', stockMinimo: 0 }
    ] });
    for (let caso = 0; caso < 25; caso += 1) {
        movimientos = [];
        const desde = new Date(`2026-03-${String(10 + caso % 5).padStart(2, '0')}T00:00:00Z`);
        const hasta = new Date(`2026-03-${String(15 + caso % 5).padStart(2, '0')}T23:59:59Z`);
        for (let i = 0; i < 40; i += 1) {
            const dia = 5 + (i % 20);
            const clase = ['ingreso', 'salida', 'correccion', 'conteo'][i % 4];
            movimientos.push({
                _id: String(i + 1).padStart(24, '0'),
                clave: i % 2 ? 'a' : 'b',
                nombre: i % 2 ? 'A' : 'B',
                clase,
                cantidad: clase === 'conteo' ? (i % 7) : ((i % 5) - 2),
                fecha: new Date(`2026-03-${String(dia).padStart(2, '0')}T${String(i % 24).padStart(2, '0')}:00:00Z`)
            });
        }
        movimientos.push({ _id: 'ffffffffffffffffffffffff', clave: 'a', nombre: 'A', clase: 'conteo', cantidad: 3.125, fecha: desde });
        const desdeOperativo = boundsDiaOperativo(desde.toISOString().slice(0, 10)).inicio;
        const hastaOperativo = boundsDiaOperativo(hasta.toISOString().slice(0, 10)).fin;
        const esperado = anterior(
            await inventarioTabla2.leerProductosT2(),
            movimientos,
            desdeOperativo,
            hastaOperativo
        );
        const obtenido = await inventarioTabla2.kardexT2(
            desde.toISOString().slice(0, 10),
            hasta.toISOString().slice(0, 10)
        );
        expect(obtenido.filas).toEqual(esperado);
    }
});

test('kardex consulta movimientos solo dentro de desde y hasta', async () => {
    mapa.set('t2-productos', { mapas: [{ clave: 'a', nombre: 'A', stockMinimo: 0 }] });
    movimientos = [{ _id: '1', clave: 'a', nombre: 'A', clase: 'ingreso', cantidad: 1, fecha: new Date('2026-04-12T10:00:00Z') }];
    await inventarioTabla2.kardexT2('2026-04-12', '2026-04-12');
    expect(MovimientoT2.find).toHaveBeenCalledWith({
        fecha: {
            $gte: boundsDiaOperativo('2026-04-12').inicio,
            $lte: boundsDiaOperativo('2026-04-12').fin
        }
    });
});

test('Tabla 2 devuelve 500 genérico y conserva 400', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api', routerT2);
    const token = require('jsonwebtoken').sign({ id: '507f1f77bcf86cd799439013', rol: 'admin', name: 'Admin' }, process.env.JWT_SECRET || 'las-gambusinas-admin-secret-key-2024');
    jest.spyOn(inventarioTabla2, 'crearMovimientoT2')
        .mockRejectedValueOnce(Object.assign(new Error('detalle interno de Mongo'), { statusCode: 500 }));
    let response = await request(app).post('/api/inventario/t2/movimientos')
        .set('Authorization', `Bearer ${token}`).send({ clave: 'a', clase: 'ingreso', cantidad: 1 });
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ success: false, error: 'Error de inventario' });

    jest.spyOn(inventarioTabla2, 'crearMovimientoT2')
        .mockRejectedValueOnce(Object.assign(new Error('Cantidad inválida'), { statusCode: 400 }));
    response = await request(app).post('/api/inventario/t2/movimientos')
        .set('Authorization', `Bearer ${token}`).send({ clave: 'a', clase: 'ingreso', cantidad: 0 });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ success: false, error: 'Cantidad inválida' });
});

test('auditoría fallida en alta elimina el movimiento recién creado', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api', routerT2);
    const token = require('jsonwebtoken').sign({ id: '507f1f77bcf86cd799439013', rol: 'admin', name: 'Admin' }, process.env.JWT_SECRET || 'las-gambusinas-admin-secret-key-2024');
    mapa.set('t2-productos', { mapas: [{ clave: 'a', nombre: 'A', stockMinimo: 0 }] });
    AuditoriaAcciones.create.mockRejectedValueOnce(new Error('auditoría caída'));
    const response = await request(app).post('/api/inventario/t2/movimientos')
        .set('Authorization', `Bearer ${token}`)
        .send({ clave: 'a', clase: 'ingreso', cantidad: 2 });
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ success: false, error: 'Error de inventario' });
    expect(movimientos).toHaveLength(0);
});

test('auditoría fallida en anulación vuelve a insertar el movimiento', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api', routerT2);
    const token = require('jsonwebtoken').sign({ id: '507f1f77bcf86cd799439013', rol: 'admin', name: 'Admin' }, process.env.JWT_SECRET || 'las-gambusinas-admin-secret-key-2024');
    const id = '507f1f77bcf86cd799439012';
    movimientos.push({ _id: id, clave: 'a', nombre: 'A', clase: 'ingreso', cantidad: 2, motivo: '', fecha: new Date() });
    AuditoriaAcciones.create.mockRejectedValueOnce(new Error('auditoría caída'));
    const response = await request(app).delete(`/api/inventario/t2/movimientos/${id}`)
        .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ success: false, error: 'Error de inventario' });
    expect(movimientos.some((mov) => String(mov._id) === id)).toBe(true);
});
