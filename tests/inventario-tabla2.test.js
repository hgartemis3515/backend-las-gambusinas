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
jest.mock('../src/database/models/comanda.model', () => ({ aggregate: jest.fn() }));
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
    deleteMany: jest.fn(),
    insertMany: jest.fn(),
    bulkWrite: jest.fn(),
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
const Comanda = require('../src/database/models/comanda.model');
spyModeloMongoose.mockRestore();
const inventarioTabla2 = require('../src/repository/inventarioTabla2.repository');
const inventarioTabla1 = require('../src/repository/inventario.repository');
const { armarKardexT2, ventasInsumoPorDia, sanearProductoT2, sanearNombresTablas, sanearRecetasT2, slugClave } = require('../src/utils/inventarioTabla2');
const { SEMILLA_T2 } = require('../src/utils/inventarioTabla2Semilla');
const { boundsDiaOperativo, ymdOperativo } = require('../src/utils/diaOperativoRestaurante');
const routerT2 = require('../src/controllers/inventarioTabla2Controller');

const mapa = new Map();
let movimientos = [];
let writes = [];
let nextId = 1;

function coincidenMovimientos(filtro = {}) {
    return movimientos.filter((mov) => {
        if (filtro.clave && mov.clave !== filtro.clave && !filtro.clave.$in?.includes(mov.clave)) return false;
        if (filtro.clase && mov.clase !== filtro.clase) return false;
        if (filtro.loteId && mov.loteId !== filtro.loteId) return false;
        if (filtro.fecha && filtro.fecha.$gte && mov.fecha < filtro.fecha.$gte) return false;
        if (filtro.fecha && filtro.fecha.$lte && mov.fecha > filtro.fecha.$lte) return false;
        return true;
    });
}

function queryMovimientos(filtro) {
    let rows = coincidenMovimientos(filtro);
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
    Comanda.aggregate.mockReset().mockResolvedValue([]);
    MovimientoT2.find.mockClear();
    MovimientoT2.aggregate.mockClear();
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

        if (filtro.clave === 't2-escritura-grupal') {
            const bloqueo = actual.vista;
            const vence = filtro.$or?.[1]['vista.vence'].$lte;
            if ((vence && bloqueo && bloqueo.vence > vence) ||
                (filtro['vista.token'] && bloqueo?.token !== filtro['vista.token']) ||
                (filtro['vista.vence'] && bloqueo.vence <= filtro['vista.vence'].$gt)) {
                return { matchedCount: 0 };
            }
            mapa.set(filtro.clave, { ...actual, vista: update.$set.vista });
            return { matchedCount: 1, modifiedCount: 1 };
        }

        if (Array.isArray(update) && filtro.clave === 't2-recetas') {
            const [anteriores, nuevas] = update[0].$set.mapas.$concatArrays;
            const [conservadas, cerradas] = anteriores.$concatArrays;
            const [, platoId] = conservadas.$filter.cond.$not[0].$and[0].$eq;
            const vigentes = mapas.filter((linea) => linea.platoId === platoId && linea.hasta == null);
            const restantes = mapas.filter((linea) => linea.platoId !== platoId || linea.hasta != null);
            const expresion = nuevas.$let.in.$map;
            const [, desdeHoy] = expresion.in.$mergeObjects[1].desde.$let.in.$ifNull;
            const hastaAyer = cerradas.$map.in.$mergeObjects[1].hasta;
            const mismas = (a, b) => a.clave === b.clave && a.servicio === b.servicio && a.cantidad === b.cantidad;
            const candidatas = expresion.input.$literal;
            const historial = vigentes.filter((previa) => previa.desde < desdeHoy && !candidatas.some((nueva) => mismas(previa, nueva)))
                .map((previa) => ({ ...previa, hasta: hastaAyer }));
            if (restantes.length + historial.length > filtro.$expr.$lte[1]) return { matchedCount: 0 };
            if (filtro.$and?.some(({ mapas }) => !vigentes.some((previa) => mismas(previa, mapas.$elemMatch)))) {
                return { matchedCount: 0 };
            }
            const lineas = candidatas.map((linea) => ({
                ...linea,
                desde: vigentes.find((previa) => mismas(previa, linea))?.desde ?? desdeHoy
            }));
            mapa.set(filtro.clave, { ...actual, mapas: restantes.concat(historial, lineas) });
            return { matchedCount: 1 };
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
            const indice = mapas.findIndex((item) => filtro.clave === 't2-proveedores'
                ? item.id === filtro['mapas.id']
                : item.clave === filtro['mapas.clave']);
            if (indice < 0) return { matchedCount: 0, modifiedCount: 0 };
            Object.entries(update.$set).forEach(([path, value]) => {
                const campo = path.slice('mapas.$.'.length);
                mapas[indice][campo] = value;
            });
            mapa.set(filtro.clave, { ...actual, mapas });
            return { matchedCount: 1, modifiedCount: 1 };
        }

        if (update.$pull && update.$pull.mapas) {
            const criterio = update.$pull.mapas;
            const longitud = mapas.length;
            const restantes = mapas.filter((item) => !Object.entries(criterio).every(([k, v]) => item[k] === v));
            if (restantes.length === longitud) return { matchedCount: 0, modifiedCount: 0 };
            mapa.set(filtro.clave, { ...actual, mapas: restantes });
            return { matchedCount: 1, modifiedCount: 1 };
        }

        if (update.$pull?.['mapas.$[].claves']) {
            const retirada = update.$pull['mapas.$[].claves'];
            mapa.set(filtro.clave, { ...actual, mapas: mapas.map((item) => ({
                ...item, claves: item.claves.filter((clave) => clave !== retirada)
            })) });
            return { matchedCount: 1, modifiedCount: 1 };
        }

        return { matchedCount: 0, modifiedCount: 0 };
    });
    jest.spyOn(MovimientoT2, 'find').mockImplementation(queryMovimientos);
    MovimientoT2.aggregate.mockResolvedValue([]);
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
    MovimientoT2.insertMany.mockReset().mockImplementation(async (docs) => {
        const guardados = docs.map((doc) => ({ ...doc, _id: new mongoose.Types.ObjectId() }));
        movimientos.push(...guardados);
        return guardados;
    });
    MovimientoT2.deleteMany.mockReset().mockImplementation(async ({ loteId }) => {
        const eliminados = movimientos.filter((mov) => mov.loteId === loteId);
        movimientos = movimientos.filter((mov) => mov.loteId !== loteId);
        return { acknowledged: true, deletedCount: eliminados.length };
    });
    MovimientoT2.bulkWrite.mockReset().mockImplementation(async (operaciones) => {
        for (const { updateOne } of operaciones) {
            if (!movimientos.some((mov) => mov._id === updateOne.filter._id)) {
                movimientos.push(updateOne.update.$setOnInsert);
            }
        }
        return { acknowledged: true };
    });
});

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

const platoA = '507f1f77bcf86cd799439011';
const platoB = '507f1f77bcf86cd799439012';
const lineaAceite = { platoId: platoA, plato: ' Plato A ', clave: 'aceite', cantidad: 0.1 };

test('sanea la receta y reserva la fecha de vigencia para el servidor', () => {
    expect(sanearRecetasT2([{ ...lineaAceite, servicio: 'otro', desde: '2000-01-01' }], [{ clave: 'aceite' }]))
        .toEqual([{ ...lineaAceite, plato: 'Plato A', servicio: 'todos' }]);
});

test.each([
    [{ platoId: 'invalido' }, 'Plato inválido'],
    [{ clave: 'quitado' }, 'Ese insumo no está en la Tabla 2'],
    [{ clave: '$aceite' }, 'Ese insumo no está en la Tabla 2'],
    [{ cantidad: 0 }, 'La cantidad por plato debe ser mayor a cero'],
    [{ cantidad: Infinity }, 'La cantidad por plato debe ser mayor a cero'],
    [{ cantidad: 1000.001 }, 'La cantidad por plato es demasiado grande'],
    [{ plato: 'x'.repeat(161) }, 'El plato no puede superar 160 caracteres']
])('rechaza una línea de receta inválida %p', (cambio, message) => {
    expect(() => sanearRecetasT2([{ ...lineaAceite, ...cambio }], [{ clave: 'aceite' }]))
        .toThrow(expect.objectContaining({ statusCode: 400, message }));
});

test('limita las recetas a 2000 líneas, 50 por plato y una por insumo y servicio', () => {
    const productos = Array.from({ length: 51 }, (_, i) => ({ clave: `insumo-${i}` }));
    expect(() => sanearRecetasT2(Array(2001).fill(lineaAceite), productos))
        .toThrow('Demasiadas líneas de receta');
    expect(() => sanearRecetasT2(productos.map(({ clave }) => ({ ...lineaAceite, clave })), productos))
        .toThrow('Demasiados insumos para un plato');
    expect(() => sanearRecetasT2([lineaAceite, { ...lineaAceite, servicio: 'otro' }], [{ clave: 'aceite' }]))
        .toThrow('Ese insumo ya está en la receta de ese plato');
    expect(sanearRecetasT2([lineaAceite, { ...lineaAceite, servicio: 'llevar' }], [{ clave: 'aceite' }]))
        .toHaveLength(2);
});

function apiRecetas() {
    const app = express();
    app.use(express.json());
    app.use('/api', routerT2);
    const token = require('jsonwebtoken').sign({ id: platoA, rol: 'admin', name: 'Admin' }, process.env.JWT_SECRET || 'las-gambusinas-admin-secret-key-2024');
    const ruta = '/api/inventario/t2/recetas';
    return {
        guardar: (body) => request(app).put(ruta).set('Authorization', `Bearer ${token}`).send(body),
        leer: () => request(app).get(ruta).set('Authorization', `Bearer ${token}`)
    };
}

test('PUT de recetas conserva el consumo pasado y descarta las versiones reemplazadas el mismo día', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout'] });
    jest.setSystemTime(new Date('2026-01-10T09:00:00.000Z'));
    const hoy = '2026-01-10';
    const ayer = '2026-01-09';
    const primera = { ...lineaAceite, cantidad: 0.05, servicio: 'todos', desde: '2026-01-01' };
    const sinCambios = { ...primera, servicio: 'llevar' };
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite' }] });
    mapa.set('t2-recetas', { mapas: [primera, sinCambios] });
    const ventas = Array.from({ length: 10 }, (_, i) => ({
        dia: `2026-01-${String(i + 1).padStart(2, '0')}`, plato: platoA, llevar: false, cantidad: 100
    }));
    Comanda.aggregate.mockResolvedValue(ventas);
    const antes = await inventarioTabla2.kardexT2(hoy);
    const { guardar, leer } = apiRecetas();
    const response = await guardar({
        platoId: platoA, plato: ' $Plato nuevo ', lineas: [
            { clave: 'aceite', cantidad: 0.1, desde: '2000-01-01', hasta: '2000-01-01' },
            { clave: 'aceite', cantidad: 0.05, servicio: 'llevar' }
        ]
    });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, recetas: [
        { ...primera, plato: '$Plato nuevo', cantidad: 0.1, desde: hoy },
        { ...sinCambios, plato: '$Plato nuevo' }
    ] });
    expect((await leer()).body).toEqual(response.body);
    expect(mapa.get('t2-recetas').mapas).toContainEqual({ ...primera, hasta: ayer });
    const despues = await inventarioTabla2.kardexT2(hoy);
    expect(antes.filas[0]).toMatchObject({ saldoAnterior: -45, venta: 5 });
    expect(despues.filas[0]).toMatchObject({ saldoAnterior: -45, venta: 10 });
    const cambio = await guardar({ platoId: platoA, lineas: [{ clave: 'aceite', cantidad: 0.2 }] });
    expect(cambio.body.recetas).toEqual([{ ...primera, plato: '', cantidad: 0.2, desde: hoy }]);
    const borrado = await guardar({ platoId: platoA, lineas: [] });
    expect(borrado.body).toEqual({ success: true, recetas: [] });
    expect(mapa.get('t2-recetas').mapas).toEqual([{ ...primera, hasta: ayer }, { ...sinCambios, plato: '$Plato nuevo', hasta: ayer }]);
    const cerrado = await inventarioTabla2.kardexT2(hoy);
    expect(cerrado.filas[0]).toMatchObject({ saldoAnterior: -45, venta: 0 });
});

test('dos PUT concurrentes de platos distintos conservan las recetas de ambos', async () => {
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite' }] });
    const { guardar, leer } = apiRecetas();
    const respuestas = await Promise.all([
        guardar({ platoId: platoA, plato: 'Plato A', lineas: [{ clave: 'aceite', cantidad: 0.1 }] }),
        guardar({ platoId: platoB, plato: 'Plato B', lineas: [{ clave: 'aceite', cantidad: 0.2 }] })
    ]);
    expect(respuestas.map(({ status }) => status)).toEqual([200, 200]);
    const { recetas } = (await leer()).body;
    expect(recetas).toHaveLength(2);
    expect(recetas).toEqual(expect.arrayContaining([
        expect.objectContaining({ platoId: platoA, cantidad: 0.1 }),
        expect.objectContaining({ platoId: platoB, cantidad: 0.2 })
    ]));
});

test('PUT permite conservar un insumo quitado solo si la línea sigue vigente e idéntica en el mismo plato', async () => {
    const retirada = { ...lineaAceite, plato: 'Plato A', clave: 'retirado', servicio: 'llevar', desde: '2026-01-01' };
    const linea = { clave: retirada.clave, cantidad: retirada.cantidad, servicio: retirada.servicio };
    mapa.set('t2-productos', { mapas: [{ clave: 'aceite', nombre: 'Aceite' }] });
    mapa.set('t2-recetas', { mapas: [retirada] });
    const { guardar } = apiRecetas();
    const body = { platoId: platoA, plato: 'Plato A', lineas: [linea, { clave: 'aceite', cantidad: 1 }] };
    const conservada = await guardar(body);
    expect(conservada.status).toBe(200);
    expect(conservada.body.recetas).toContainEqual(retirada);
    const rechazada = { success: false, error: 'Ese insumo no está en la Tabla 2' };
    for (const cambio of [
        { platoId: platoB },
        { lineas: [{ ...linea, cantidad: 0.2 }] },
        { lineas: [{ ...linea, servicio: 'todos' }] }
    ]) {
        const respuesta = await guardar({ ...body, ...cambio });
        expect(respuesta.status).toBe(400);
        expect(respuesta.body).toEqual(rechazada);
    }
    await guardar({ ...body, lineas: [] });
    const reactivada = await guardar(body);
    expect(reactivada.status).toBe(400);
    expect(reactivada.body).toEqual(rechazada);
});

test('el documento de recetas vacío se lee como una lista vacía', async () => {
    await expect(inventarioTabla2.leerRecetasT2()).resolves.toEqual([]);
});

const dia1 = '2026-01-01';
const dia2 = '2026-01-02';
const dia3 = '2026-01-03';
const insumoAceite = { clave: 'aceite', nombre: 'Aceite', stockMinimo: 3 };

test('kardex toma como saldo anterior el cierre previo con las ventas de receta', () => {
    const ventas = new Map([['aceite', new Map([[dia1, 10]])]]);
    const filas = armarKardexT2([insumoAceite], [{ clave: 'aceite', dia: dia1, ingreso: 8 }], ventas, dia2, dia2);
    expect(filas[0]).toMatchObject({ saldoAnterior: -2, ingresoTotal: 0, venta: 0, queda: -2, bajoMinimo: true });
});

test('kardex suma ingreso, corrección, venta y descarga manual en el rango', () => {
    const filas = armarKardexT2(
        [insumoAceite],
        [{ clave: 'aceite', dia: dia2, ingreso: 5, salida: 2, correccion: -1 }],
        new Map([['aceite', new Map([[dia2, 1]])]]), dia2, dia2
    );
    expect(filas[0]).toMatchObject({ ingreso: 5, salida: 2, correccion: -1, venta: 1, ingresoTotal: 5, queda: 1 });
});

test('el saldo real cierra el día y abre el siguiente sin modificar el saldo calculado del mismo día', () => {
    const dias = [{ clave: 'aceite', dia: dia2, ingreso: 12, saldoReal: 10 }];
    const hoy = armarKardexT2([insumoAceite], dias, new Map(), dia2, dia2);
    const siguiente = armarKardexT2([insumoAceite], dias, new Map(), dia3, dia3);
    const ambos = armarKardexT2([insumoAceite], dias, new Map(), dia2, dia3);
    expect(hoy[0]).toMatchObject({ queda: 12, saldoReal: 10, conteo: 10, diferencia: -2 });
    expect(siguiente[0]).toMatchObject({ saldoAnterior: 10, queda: 10, saldoReal: null, diferencia: null });
    expect(ambos[0]).toMatchObject({ saldoAnterior: 0, queda: 10, saldoReal: 10, diferencia: -2 });
});

test('no aplica conteos futuros y el conteo cero reemplaza un saldo intermedio', () => {
    const dias = [
        { clave: 'aceite', dia: dia3, saldoReal: 99 },
        { clave: 'aceite', dia: dia1, ingreso: 4, saldoReal: 0 },
        { clave: 'aceite', dia: dia2, ingreso: 2 }
    ];
    const filas = armarKardexT2([insumoAceite], dias, new Map(), dia1, dia2);
    expect(filas[0]).toMatchObject({ ingreso: 6, queda: 2, conteo: 0, saldoReal: 0, diferencia: -4 });
});

test('kardex da ceros para productos sin movimientos', () => {
    const filas = armarKardexT2([{ clave: 'aceite', nombre: 'Aceite' }], [], new Map(), dia2, dia2);
    expect(filas[0]).toMatchObject({
        saldoAnterior: 0, ingreso: 0, salida: 0, correccion: 0, venta: 0, ingresoTotal: 0,
        conteo: null, saldoReal: null, diferencia: null, queda: 0, bajoMinimo: false
    });
});

test('kardex ignora movimientos y ventas de insumos ausentes del catálogo', () => {
    const filas = armarKardexT2([insumoAceite], [
        { clave: 'retirado', dia: dia2, ingreso: 50 }
    ], new Map([['retirado', new Map([[dia2, 9]])]]), dia2, dia2);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ clave: 'aceite', ingreso: 0, venta: 0, queda: 0 });
});

test('kardex marca bajo mínimo solo cuando hay mínimo positivo y saldo menor', () => {
    const filas = armarKardexT2([insumoAceite, { clave: 'vaso', stockMinimo: 0 }],
        [{ clave: 'aceite', dia: dia2, ingreso: 1 }], new Map(), dia2, dia2);
    expect(filas.map((fila) => fila.bajoMinimo)).toEqual([true, false]);
});

test('ventas por receta respeta vigencia y llevar y redondea 0,1 por 3', () => {
    const filas = [
        { dia: dia1, plato: platoA, llevar: true, cantidad: 100 },
        { dia: dia2, plato: platoA, llevar: false, cantidad: 3 },
        { dia: dia3, plato: platoA, llevar: true, cantidad: 1 }
    ];
    const recetas = [
        { ...lineaAceite, servicio: 'todos', desde: dia2 },
        { ...lineaAceite, clave: 'taper', cantidad: 1, servicio: 'llevar', desde: dia2 }
    ];
    const ventas = ventasInsumoPorDia(filas, recetas);
    expect(ventas.get('aceite')).toEqual(new Map([[dia2, 0.3], [dia3, 0.1]]));
    expect(ventas.get('taper')).toEqual(new Map([[dia3, 1]]));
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

test('sanearProductoT2 acepta familias personalizadas con slug válido', () => {
    expect(sanearProductoT2({ nombre: 'Insumo', familia: 'especias' }).familia).toBe('especias');
    expect(sanearProductoT2({ nombre: 'Insumo', familia: 'DESCONOCIDA!!' }).familia).toBe('otros');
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
        ['get', '/api/inventario/t2/recetas'],
        ['put', '/api/inventario/t2/recetas'],
        ['get', '/api/inventario/t2/ventas'],
        ['get', '/api/inventario/t2/reporte'],
        ['get', '/api/inventario/t2/proveedores'],
        ['post', '/api/inventario/t2/proveedores'],
        ['put', '/api/inventario/t2/proveedores/proveedor'],
        ['delete', '/api/inventario/t2/proveedores/proveedor'],
        ['get', '/api/inventario/t2/lotes'],
        ['post', '/api/inventario/t2/lotes'],
        ['delete', '/api/inventario/t2/lotes/lote'],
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
    expect(indices).toContainEqual({ loteId: 1 });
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

test('el kardex por días lee un agregado acotado por fin y omite comandas sin receta', async () => {
    mapa.set('t2-productos', { mapas: [insumoAceite] });
    MovimientoT2.aggregate.mockResolvedValueOnce([
        { clave: 'aceite', dia: dia1, ingreso: 12, saldoReal: 10 },
        { clave: 'aceite', dia: dia2, salida: 2, saldoReal: null }
    ]);
    const resultado = await inventarioTabla2.kardexT2(dia2);
    expect(resultado).toMatchObject({
        desde: boundsDiaOperativo(dia2).inicio, hasta: boundsDiaOperativo(dia2).fin,
        filas: [expect.objectContaining({ saldoAnterior: 10, queda: 8 })]
    });
    expect(MovimientoT2.aggregate).toHaveBeenCalledTimes(1);
    expect(MovimientoT2.aggregate.mock.calls[0][0][0]).toEqual({ $match: { fecha: { $lte: boundsDiaOperativo(dia2).fin } } });
    expect(MovimientoT2.find).not.toHaveBeenCalled();
    expect(Comanda.aggregate).not.toHaveBeenCalled();
});

test('el kardex consulta ventas desde el día después del último saldo real e ignora recetas de insumos quitados', async () => {
    mapa.set('t2-productos', { mapas: [insumoAceite] });
    mapa.set('t2-recetas', { mapas: [
        { ...lineaAceite, servicio: 'todos', desde: '2025-01-01' },
        { ...lineaAceite, platoId: platoB, clave: 'retirado', servicio: 'todos', desde: '2024-01-01' }
    ] });
    MovimientoT2.aggregate.mockResolvedValueOnce([{ clave: 'aceite', dia: dia1, ingreso: 2, saldoReal: 5 }]);
    Comanda.aggregate.mockResolvedValueOnce([
        { dia: dia2, plato: platoA, llevar: false, cantidad: 30 },
        { dia: dia3, plato: platoA, llevar: true, cantidad: 10 }
    ]);
    const resultado = await inventarioTabla2.kardexT2(dia3);
    expect(resultado.filas[0]).toMatchObject({ saldoAnterior: 2, venta: 1, queda: 1 });
    expect(Comanda.aggregate).toHaveBeenCalledTimes(1);
    expect(Comanda.aggregate.mock.calls[0][0][0]).toEqual({ $match: {
        createdAt: { $gte: boundsDiaOperativo(dia2).inicio, $lte: boundsDiaOperativo(dia3).fin },
        eliminada: { $ne: true }, fechaEliminacion: { $eq: null }, status: { $nin: ['cancelado', 'cancelada'] },
        'platos.plato': { $in: [new mongoose.Types.ObjectId(platoA)] }
    } });
});

test('el agregado de ventas descarta líneas anuladas y conserva los índices para cantidades heredadas', async () => {
    const { inicio, fin } = boundsDiaOperativo(dia2);
    const id = new mongoose.Types.ObjectId(platoA);
    await inventarioTabla2.platosVendidosPorDia(inicio, fin, [id]);
    const pipeline = Comanda.aggregate.mock.calls[0][0];
    const indice = pipeline.findIndex((etapa) => etapa.$unwind);
    expect(pipeline[indice]).toEqual({ $unwind: { path: '$platos', includeArrayIndex: 'i' } });
    expect(pipeline[indice + 1]).toEqual({ $match: {
        'platos.plato': { $in: [id] }, 'platos.eliminado': { $ne: true }, 'platos.anulado': { $ne: true }
    } });
    const campos = pipeline[indice + 2].$project;
    expect(campos.dia.$dateToString).toEqual({
        format: '%Y-%m-%d', date: { $subtract: ['$createdAt', 14400000] }, timezone: 'America/Lima'
    });
    const cantidad = campos.cantidad.$let;
    expect(cantidad.vars.cantidad.$convert.input).toBe('$platos.cantidad');
    const alternativa = cantidad.in.$cond[2].$let;
    expect(alternativa.vars.cantidad.$convert.input).toEqual({ $arrayElemAt: ['$cantidades', '$i'] });
    expect(alternativa.in.$cond[2]).toBe(1);
});

test('registra saldo real pasado en el fin operativo menos 1 ms y valida dia', async () => {
    mapa.set('t2-productos', { mapas: [insumoAceite] });
    const datos = { clave: 'aceite', clase: 'conteo', cantidad: 10 };
    const guardado = await inventarioTabla2.crearMovimientoT2({ ...datos, dia: dia1 });
    expect(guardado.fecha.getTime()).toBe(boundsDiaOperativo(dia1).fin.getTime() - 1);
    for (const dia of ['2026-02-30', '2999-01-01', null]) {
        await expect(inventarioTabla2.crearMovimientoT2({ ...datos, dia })).rejects.toMatchObject({ statusCode: 400 });
    }
    await expect(inventarioTabla2.crearMovimientoT2({ ...datos, clase: 'ingreso', dia: dia1 }))
        .rejects.toMatchObject({ statusCode: 400 });
});

test('ventas devuelve un total y detalle de receta y descargas manuales', async () => {
    const fecha = new Date('2026-01-02T09:10:00Z');
    mapa.set('t2-productos', { mapas: [insumoAceite] });
    mapa.set('t2-recetas', { mapas: [{ ...lineaAceite, plato: 'Plato A', servicio: 'todos', desde: dia1 }] });
    Comanda.aggregate.mockResolvedValueOnce([{
        dia: dia2, plato: platoA, llevar: true, cantidad: 3
    }]).mockResolvedValueOnce([{
        _id: platoB, createdAt: fecha, comandaNumber: 12, dia: dia2, plato: platoA, llevar: true, cantidad: 3
    }]);
    const descarga = { _id: '1', cantidad: 2, motivo: 'Prueba', fecha };
    MovimientoT2.aggregate.mockResolvedValueOnce([{ manuales: [descarga], totales: [{ cantidad: 2 }] }]);
    const obtenido = await inventarioTabla2.ventasT2(dia2, dia2, 'aceite');
    expect(obtenido).toEqual({ total: 2.3, detalle: [{
        comandaId: platoB, comanda: 'Comanda 12', hora: fecha, plato: 'Plato A',
        platos: 3, factor: 0.1, cantidad: 0.3, llevar: true
    }], manuales: [descarga] });
    await expect(inventarioTabla2.ventasT2(dia2, dia2)).rejects.toMatchObject({ statusCode: 400 });
    await expect(inventarioTabla2.ventasT2(dia2, dia2, 'retirado')).rejects.toMatchObject({ statusCode: 400 });
});

test('ventas corta el detalle a 500 líneas y conserva el total del período', async () => {
    mapa.set('t2-productos', { mapas: [insumoAceite] });
    mapa.set('t2-recetas', { mapas: [{ ...lineaAceite, servicio: 'todos', desde: dia1 }] });
    const vendida = { dia: dia2, plato: platoA, llevar: false, cantidad: 1, _id: platoB };
    Comanda.aggregate.mockResolvedValueOnce([{ ...vendida, cantidad: 550 }])
        .mockResolvedValueOnce(Array(501).fill(vendida));
    const resultado = await inventarioTabla2.ventasT2(dia2, dia2, 'aceite');
    expect(resultado).toMatchObject({ total: 55, manuales: [], truncado: true });
    expect(resultado.detalle).toHaveLength(500);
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

const productosGrupales = [{ clave: 'aceite', nombre: 'Aceite' }, { clave: 'arroz', nombre: 'Arroz' }];
const datosLote = {
    clase: 'ingreso', motivo: 'Compra',
    lineas: [{ clave: 'aceite', cantidad: 5 }, { clave: 'arroz', cantidad: 2 }]
};

function apiGrupal() {
    mapa.set('t2-productos', { mapas: productosGrupales });
    const app = express();
    app.use(express.json());
    app.use('/api', routerT2);
    const token = require('jsonwebtoken').sign({ id: platoA, rol: 'admin' }, process.env.JWT_SECRET || 'las-gambusinas-admin-secret-key-2024');
    return (metodo, ruta, datos) => {
        const req = request(app)[metodo]('/api/inventario/t2/' + ruta).set('Authorization', 'Bearer ' + token);
        return datos === undefined ? req : req.send(datos);
    };
}

test('recupera un bloqueo vencido, obtiene 15 segundos y lo libera al guardar', async () => {
    const api = apiGrupal();
    const clave = 't2-escritura-grupal';
    mapa.set(clave, { vista: { token: 'proceso-caído', vence: new Date(Date.now() - 1) } });

    const respuesta = await api('post', 'lotes', datosLote);

    expect(respuesta.status).toBe(201);
    const [filtro, actualizacion] = MapaSemantico.updateOne.mock.calls.findLast(([filtro]) => filtro.clave === clave && filtro.$or);
    const corte = filtro.$or[1]['vista.vence'].$lte;
    const { token, vence } = actualizacion.$set.vista;
    expect(token).not.toBe('proceso-caído');
    expect(vence - corte).toBeGreaterThanOrEqual(15_000);
    expect(vence - corte).toBeLessThan(16_000);
    expect(mapa.get(clave).vista).toBeNull();
    expect(movimientos).toHaveLength(2);
});

test('el bloqueo vigente devuelve el 409 de escritura ocupada tras cinco segundos', async () => {
    const api = apiGrupal();
    const clave = 't2-escritura-grupal';
    const vista = { token: 'otro-proceso', vence: new Date(Date.now() + 15_000) };
    mapa.set(clave, { vista });

    const inicio = performance.now();
    const respuesta = await api('post', 'lotes', datosLote);

    expect(performance.now() - inicio).toBeGreaterThanOrEqual(5_000);
    expect(performance.now() - inicio).toBeLessThan(7_500);
    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({ error: 'Otra carga de inventario se está guardando. Intenta de nuevo en unos segundos.' });
    expect(mapa.get(clave).vista).toEqual(vista);
    expect(movimientos).toHaveLength(0);
}, 10_000);

function kardexConFilasGuardadas() {
    MovimientoT2.aggregate.mockImplementation(async () => {
        const resumen = new Map();
        for (const mov of movimientos) {
            const dia = ymdOperativo(mov.fecha);
            const id = mov.clave + ':' + dia;
            const fila = resumen.get(id) || { clave: mov.clave, dia };
            if (mov.clase === 'conteo') fila.saldoReal = mov.cantidad;
            else fila[mov.clase] = (fila[mov.clase] || 0) + mov.cantidad;
            resumen.set(id, fila);
        }
        return [...resumen.values()];
    });
}

test('proveedores admiten dos productos, claves compartidas y un catálogo vacío', async () => {
    const api = apiGrupal();
    const a = await api('post', 'proveedores', { nombre: ' Proveedor A ', claves: ['aceite', 'arroz'] });
    const b = await api('post', 'proveedores', { nombre: 'Proveedor B', claves: ['aceite'] });
    const c = await api('post', 'proveedores', { nombre: 'Proveedor C', claves: [] });
    expect([a.status, b.status, c.status]).toEqual([201, 201, 201]);
    expect(a.body).toEqual({ id: expect.any(String), nombre: 'Proveedor A', claves: ['aceite', 'arroz'] });
    expect(b.body.claves).toEqual(['aceite']);
    expect(c.body.claves).toEqual([]);
    const rechazo = await api('put', 'proveedores/' + a.body.id, { nombre: 'Otro', claves: ['ausente'] });
    expect(rechazo.status).toBe(400);
    expect(rechazo.body).toEqual({ error: expect.any(String) });
    const lista = await api('get', 'proveedores');
    expect(lista.body).toEqual([a.body, b.body, c.body]);
    const actualizado = await api('put', 'proveedores/' + b.body.id, { nombre: 'Proveedor editado' });
    expect(actualizado.body).toEqual({ ...b.body, nombre: 'Proveedor editado' });
    await expect(inventarioTabla2.crearMovimientoT2({ clave: 'aceite', clase: 'ingreso', cantidad: 1 })).resolves.toBeDefined();
    expect((await api('delete', 'productos/aceite')).status).toBe(200);
    expect((await api('get', 'proveedores')).body.map(({ claves }) => claves)).toEqual([['arroz'], [], []]);
    expect(movimientos).toHaveLength(1);
    const borrado = await api('delete', 'proveedores/' + a.body.id);
    expect(borrado.body).toEqual({ ok: true });
    expect((await api('delete', 'proveedores/' + a.body.id)).status).toBe(404);
    expect((await api('put', 'proveedores/' + a.body.id, { nombre: 'Otro' })).status).toBe(404);
    expect(movimientos).toHaveLength(1);
});

test('dos ingresos del proveedor suman en el kardex, una salida resta y revertir devuelve el saldo', async () => {
    const api = apiGrupal();
    kardexConFilasGuardadas();
    const { body: proveedor } = await api('post', 'proveedores', { nombre: 'Mercado', claves: ['aceite'] });
    const primero = await api('post', 'lotes', { ...datosLote, proveedorId: proveedor.id });
    expect(primero.status).toBe(201);
    expect(primero.body).toEqual({
        loteId: expect.any(String), clase: 'ingreso', fecha: expect.any(String), totalUnidades: 7, totalProductos: 2
    });
    expect(AuditoriaAcciones.create).toHaveBeenLastCalledWith(expect.objectContaining({
        accion: 'INVENTARIO_INGRESO', entidadId: primero.body.loteId, entidadTipo: 'inventario', motivo: 'Compra',
        datosDespues: expect.objectContaining({ loteId: primero.body.loteId, totalProductos: 2, totalUnidades: 7, anulado: false })
    }));
    expect(movimientos).toHaveLength(2);
    expect(movimientos).toEqual(productosGrupales.map((producto, i) => expect.objectContaining({
        ...producto, cantidad: [5, 2][i], loteId: primero.body.loteId, fecha: new Date(primero.body.fecha),
        proveedorId: proveedor.id, proveedor: 'Mercado', motivo: 'Compra'
    })));
    const revisarQueda = async (aceite, arroz) => {
        const { body } = await api('get', 'kardex');
        expect(body.filas.map(({ queda }) => queda)).toEqual([aceite, arroz]);
    };
    await revisarQueda(5, 2);
    const segundo = await api('post', 'lotes', {
        ...datosLote, proveedorId: proveedor.id, lineas: [{ clave: 'aceite', cantidad: 4 }]
    });
    expect(segundo.status).toBe(201);
    expect(segundo.body.loteId).not.toBe(primero.body.loteId);
    await revisarQueda(9, 2);
    const salida = await api('post', 'lotes', {
        ...datosLote, clase: 'salida', lineas: [{ clave: 'aceite', cantidad: 3 }, { clave: 'arroz', cantidad: 1 }]
    });
    expect(salida.status).toBe(201);
    expect(AuditoriaAcciones.create).toHaveBeenLastCalledWith(expect.objectContaining({
        accion: 'INVENTARIO_EGRESO', entidadId: salida.body.loteId
    }));
    await revisarQueda(6, 1);
    const revertido = await api('delete', 'lotes/' + salida.body.loteId);
    expect(revertido.body).toEqual({ ok: true, filas: 2 });
    expect(AuditoriaAcciones.create).toHaveBeenLastCalledWith(expect.objectContaining({
        accion: 'INVENTARIO_CORRECCION', entidadId: salida.body.loteId,
        datosDespues: expect.objectContaining({ loteId: salida.body.loteId, totalProductos: 2, totalUnidades: 4, anulado: true })
    }));
    await revisarQueda(9, 2);
    expect((await api('delete', 'lotes/' + salida.body.loteId)).status).toBe(404);
    expect((await api('delete', 'proveedores/' + proveedor.id)).status).toBe(200);
    expect(movimientos.filter(({ proveedorId }) => proveedorId === proveedor.id)).toHaveLength(3);
});

test('una auditoría de alta fallida borra solo las filas del lote nuevo', async () => {
    const api = apiGrupal();
    await api('post', 'lotes', datosLote);
    const originales = [...movimientos];
    AuditoriaAcciones.create.mockRejectedValueOnce(new Error('auditoría caída'));

    const fallo = await api('post', 'lotes', datosLote);

    expect(fallo.status).toBe(500);
    expect(fallo.body).toEqual({ error: 'Error de inventario' });
    expect(movimientos).toEqual(originales);
});

test('una auditoría de reversión fallida restaura las filas originales del lote', async () => {
    const api = apiGrupal();
    const { body } = await api('post', 'lotes', datosLote);
    const originales = [...movimientos];
    AuditoriaAcciones.create.mockRejectedValueOnce(new Error('auditoría caída'));

    const fallo = await api('delete', 'lotes/' + body.loteId);

    expect(fallo.status).toBe(500);
    expect(fallo.body).toEqual({ error: 'Error de inventario' });
    expect(movimientos).toEqual(originales);
});

test('rechaza todo el descargue si una línea supera el Queda y devuelve solo las claves excedidas', async () => {
    const api = apiGrupal();
    kardexConFilasGuardadas();
    await api('post', 'lotes', { ...datosLote, lineas: [{ clave: 'aceite', cantidad: 12 }, datosLote.lineas[1]] });
    const rechazo = await api('post', 'lotes', {
        ...datosLote, clase: 'salida', lineas: [{ clave: 'aceite', cantidad: 30 }, datosLote.lineas[1]]
    });
    expect(rechazo.status).toBe(409);
    expect(rechazo.body).toEqual({ error: expect.any(String), claves: ['aceite'] });
    expect(movimientos.map(({ clase }) => clase)).toEqual(['ingreso', 'ingreso']);
});

test('un conteo hoy impide ingresar el lote y un conteo posterior bloquea revertirlo entero', async () => {
    const api = apiGrupal();
    const ayer = new Date(boundsDiaOperativo(ymdOperativo()).inicio.getTime() - 60_000);
    const anterior = await api('post', 'lotes', datosLote);
    for (const mov of movimientos) mov.fecha = ayer;
    await inventarioTabla2.crearMovimientoT2({ clave: 'arroz', clase: 'conteo', cantidad: 0 });
    const ingreso = await api('post', 'lotes', datosLote);
    expect(ingreso.status).toBe(409);
    expect(ingreso.body).toEqual({ error: expect.any(String), claves: ['arroz'] });
    const reversion = await api('delete', 'lotes/' + anterior.body.loteId);
    expect(reversion.status).toBe(409);
    expect(reversion.body).toEqual({ error: expect.any(String), claves: ['arroz'] });
    expect(movimientos).toHaveLength(3);
    expect(MovimientoT2.deleteMany).not.toHaveBeenCalled();
});

test('un conteo en el mismo día operativo del lote bloquea su reversión', async () => {
    const api = apiGrupal();
    const { body } = await api('post', 'lotes', datosLote);
    await inventarioTabla2.crearMovimientoT2({ clave: 'arroz', clase: 'conteo', cantidad: 10 });
    expect((await api('delete', 'lotes/' + body.loteId)).status).toBe(409);
    expect(movimientos).toHaveLength(3);
});

test.each([
    [{ lineas: [] }], [{ motivo: '  ' }], [{ motivo: 'x'.repeat(201) }],
    [{ lineas: Array(151).fill({ clave: 'aceite', cantidad: 5 }) }],
    [{ lineas: [{ clave: 'aceite' }] }],
    [{ lineas: [{ clave: 'aceite', cantidad: 0 }] }],
    [{ lineas: [{ clave: 'aceite', cantidad: 0.0001 }] }],
    [{ lineas: [{ clave: 'aceite', cantidad: 1000000.001 }] }],
    [{ lineas: [datosLote.lineas[0], datosLote.lineas[0]] }],
    [{ lineas: [datosLote.lineas[0], { clave: 'ausente', cantidad: 1 }] }],
    [{ lineas: [datosLote.lineas[0], { ...datosLote.lineas[1], clase: 'salida' }] }]
])('un lote inválido devuelve 400 sin escribir filas %p', async (cambio) => {
    const api = apiGrupal();
    const rechazo = await api('post', 'lotes', { ...datosLote, ...cambio });
    expect(rechazo.status).toBe(400);
    expect(rechazo.body).toEqual({ error: expect.any(String) });
    expect(MovimientoT2.insertMany).not.toHaveBeenCalled();
});

test('un lote con proveedor ausente devuelve 404 y uno sin proveedor admite tres decimales', async () => {
    const api = apiGrupal();
    const rechazo = await api('post', 'lotes', { ...datosLote, proveedorId: 'inexistente' });
    expect(rechazo.status).toBe(404);
    expect(movimientos).toHaveLength(0);
    const lineas = [{ clave: 'aceite', cantidad: 0.1 }, { clave: 'arroz', cantidad: 0.201 }];
    const valido = await api('post', 'lotes', { ...datosLote, lineas });
    expect(valido.status).toBe(201);
    expect(valido.body.totalUnidades).toBe(0.301);
});

test('anulación individual solo borra la fila suelta del día operativo actual', async () => {
    const api = apiGrupal();
    await api('post', 'lotes', datosLote);
    const hoy = new Date();
    const ayer = new Date(boundsDiaOperativo(ymdOperativo(hoy)).inicio.getTime() - 60_000);
    const sueltoHoy = '507f1f77bcf86cd799439014';
    const sueltoAyer = '507f1f77bcf86cd799439015';
    for (const [_id, fecha] of [[sueltoHoy, hoy], [sueltoAyer, ayer]]) {
        movimientos.push({ _id, fecha, clave: 'aceite', nombre: 'Aceite', clase: 'ingreso', cantidad: 1 });
    }
    expect((await api('delete', 'movimientos/' + movimientos[0]._id)).status).toBe(409);
    expect((await api('delete', 'movimientos/' + sueltoAyer)).status).toBe(409);
    expect((await api('delete', 'movimientos/' + sueltoHoy)).status).toBe(200);
    expect(movimientos).toHaveLength(3);
});

test('si falla el insert después de una fila, la compensación elimina todas las filas de ese lote', async () => {
    const api = apiGrupal();
    const previo = await api('post', 'lotes', datosLote);
    MovimientoT2.insertMany.mockImplementationOnce(async ([fila]) => {
        movimientos.push(fila);
        throw new Error('Mongo interrumpió el insert');
    });
    const fallo = await api('post', 'lotes', datosLote);
    expect(fallo.status).toBe(500);
    expect(fallo.body).toEqual({ error: 'Error de inventario' });
    const [filtro] = MovimientoT2.deleteMany.mock.calls[0];
    expect(filtro.loteId).not.toBe(previo.body.loteId);
    expect(await MovimientoT2.find(filtro).lean()).toEqual([]);
    expect(movimientos).toHaveLength(2);
});

test('una reversión interrumpida restaura solo las filas que llegó a borrar', async () => {
    const api = apiGrupal();
    const { body } = await api('post', 'lotes', datosLote);
    const originales = [...movimientos];
    MovimientoT2.deleteMany.mockImplementationOnce(async () => {
        movimientos.shift();
        throw new Error('Mongo interrumpió el borrado');
    });
    const fallo = await api('delete', 'lotes/' + body.loteId);
    expect(fallo.status).toBe(500);
    expect(movimientos).toHaveLength(2);
    expect(movimientos).toEqual(expect.arrayContaining(originales));
});

test('dos salidas concurrentes no consumen el mismo Queda', async () => {
    const api = apiGrupal();
    kardexConFilasGuardadas();
    await api('post', 'lotes', datosLote);
    const salida = { ...datosLote, clase: 'salida', lineas: [{ clave: 'aceite', cantidad: 3 }] };
    const respuestas = await Promise.all([api('post', 'lotes', salida), api('post', 'lotes', salida)]);
    expect(respuestas.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(movimientos.filter(({ clase }) => clase === 'salida')).toHaveLength(1);
});

test('la lista conserva lotes de fechas distintas, el filtro de proveedor y el límite', async () => {
    const api = apiGrupal();
    const proveedor = { id: 'proveedor', nombre: 'Mercado' };
    const fechas = [new Date('2026-12-19T10:00:00Z'), new Date('2026-12-18T10:00:00Z')];
    const lotes = fechas.map((fecha, i) => ({
        loteId: `lote-${i}`, clase: 'ingreso', fecha: fecha.toISOString(), motivo: 'Compra',
        proveedorId: proveedor.id, proveedor: proveedor.nombre, lineas: [{ ...productosGrupales[0], cantidad: 5 }],
        totalProductos: 1, totalUnidades: 5
    }));
    MovimientoT2.aggregate.mockResolvedValueOnce(lotes);
    const listado = await api('get', 'lotes?proveedor=proveedor&limite=2');
    expect(listado.body).toEqual(lotes);
    const [pipeline] = MovimientoT2.aggregate.mock.calls[0];
    expect(pipeline[0]).toEqual({ $match: { loteId: { $type: 'string' }, proveedorId: proveedor.id } });
    expect(pipeline).toEqual(expect.arrayContaining([
        { $group: expect.objectContaining({ _id: '$loteId' }) }, { $sort: { fecha: -1, _id: -1 } }, { $limit: 2 }
    ]));
    expect((await api('get', 'lotes?limite=0')).status).toBe(400);
});

test('el script agrega solo los productos faltantes, completa proveedores y en la segunda corrida no escribe', async () => {
    const { sembrarProveedoresT2 } = require('../scripts/proveedores-tabla2');
    const [{ mapas: respaldo }] = require('../backups/tabla2-2026-12-17T15-43-17/inventario_mapas.json');
    const existentes = respaldo.slice(1).concat({
        clave: 'azucar-blanca', nombre: 'Azúcar editada', familia: 'otros', unidad: 'bolsa', stockMinimo: 12
    });
    mapa.set('t2-productos', { mapas: existentes });
    mapa.set('t2-proveedores', { mapas: [{ id: 'fuerza', nombre: 'Fuerza del Chino Market', claves: ['azucar-blanca'] }] });
    const primera = await sembrarProveedoresT2();
    expect(primera).toEqual({ agregados: 28, existentes: 1, proveedores: [
        { nombre: 'Fuerza del Chino Market', claves: 87 }, { nombre: 'Chino Market Tabi', claves: 29 }
    ] });
    expect(mapa.get('t2-productos').mapas.slice(0, existentes.length)).toEqual(existentes);
    const [fuerza, tabi] = mapa.get('t2-proveedores').mapas;
    expect(fuerza.id).toBe('fuerza');
    expect(fuerza.claves).not.toContain(respaldo[0].clave);
    expect(new Set(tabi.claves).size).toBe(29);
    const estado = structuredClone([...mapa]);
    writes = [];
    expect(await sembrarProveedoresT2()).toEqual({ ...primera, agregados: 0, existentes: 29 });
    expect(writes).toEqual([]);
    expect([...mapa]).toEqual(estado);
});

test('el reporte del día de Tabla 2 junta ingresos, descargas y motivos', async () => {
    mapa.set('t2-productos', { mapas: [insumoAceite] });
    const fecha = new Date(boundsDiaOperativo(dia2).inicio.getTime() + 6 * 60 * 60 * 1000);
    movimientos.push(
        { _id: 'ing1', clave: 'aceite', nombre: 'Aceite', clase: 'ingreso', cantidad: 5, motivo: 'Compra Tabi', proveedor: 'Chino Market Tabi', fecha },
        { _id: 'sal1', clave: 'aceite', nombre: 'Aceite', clase: 'salida', cantidad: 1, motivo: 'Merma cocina', fecha }
    );
    MovimientoT2.aggregate.mockResolvedValueOnce([
        { clave: 'aceite', dia: dia2, ingreso: 5, salida: 1, saldoReal: null }
    ]);
    const reporte = await inventarioTabla2.reporteDiaT2(dia2, dia2);
    expect(reporte.filas[0]).toMatchObject({ clave: 'aceite', ingreso: 5, salida: 1 });
    expect(reporte.movimientos).toEqual(expect.arrayContaining([
        expect.objectContaining({ clase: 'ingreso', motivo: 'Compra Tabi', proveedor: 'Chino Market Tabi' }),
        expect.objectContaining({ clase: 'salida', motivo: 'Merma cocina' })
    ]));
    expect(reporte.ventas).toEqual([
        expect.objectContaining({
            clave: 'aceite',
            total: 1,
            detalle: [],
            manuales: [expect.objectContaining({ motivo: 'Merma cocina', cantidad: 1 })]
        })
    ]);
});
