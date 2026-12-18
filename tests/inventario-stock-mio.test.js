const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mockTienePermiso = jest.fn();

jest.mock('../src/repository/inventario.repository', () => ({
    filasCartaEn: async () => ({
        filas: [
            { rubro: 'pierna', tipoProducto: 'crudo', queda: 8 },
            { rubro: 'pierna', tipoProducto: 'cocido', queda: 2 },
            { rubro: 'yuca', tipoProducto: 'crudo', queda: 0 }
        ],
        cocidoOpciones: [{ clave: 'pierna', tieneCocido: true }]
    }),
    leerProductos: async () => []
}));
jest.mock('../src/repository/roles.repository', () => ({ tienePermiso: mockTienePermiso }));
jest.mock('../src/database/models/inventarioMapa.model', () => ({
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn()
}));
jest.mock('../src/database/models/plato.model', () => ({}));
jest.mock('../src/database/models/auditoriaAcciones.model', () => ({}));
jest.mock('../src/utils/logger', () => ({ error: jest.fn(), warn: jest.fn() }));

const USUARIO = '507f1f77bcf86cd799439013';
const OTRO = '507f1f77bcf86cd799439014';
const VISIBLE = '/api/inventario/stock-visible';
const MIO = '/api/inventario/stock-mio';
const PANEL = '/api/inventario/stock-panel';
const memoria = new Map();
let app;
let secret;

beforeEach(() => {
    memoria.clear();
    mockTienePermiso.mockReset().mockResolvedValue(false);
    jest.isolateModules(() => {
        const mapa = require('../src/database/models/inventarioMapa.model');
        mapa.findOne.mockImplementation(({ clave }) => ({
            select: () => ({ lean: async () => memoria.get(clave) || null })
        }));
        mapa.findOneAndUpdate.mockImplementation(async ({ clave }, { $set }) => {
            const doc = memoria.get(clave) || { clave };
            Object.entries($set).forEach(([ruta, valor]) => {
                const partes = ruta.split('.');
                const campo = partes.pop();
                const destino = partes.reduce((obj, paso) => obj[paso] ||= {}, doc);
                destino[campo] = valor;
            });
            memoria.set(clave, doc);
            return doc;
        });
        secret = require('../src/middleware/adminAuth').JWT_SECRET;
        app = express();
        app.use(express.json());
        app.use('/api', require('../src/controllers/inventarioController'));
    });
});

afterEach(() => {
    delete global.io;
});

function sesion(consulta, rol = 'mozo', permisos = [], id = USUARIO) {
    const token = jwt.sign({ id, rol, permisos }, secret);
    return consulta.set('Authorization', 'Bearer ' + token);
}

function configurar(cuerpo) {
    return sesion(request(app).put(VISIBLE), 'admin').send(cuerpo).expect(200);
}

test('mi stock requiere un JWT válido', async () => {
    await request(app).get(MIO + '?superficie=mozos').expect(401);
    await request(app).put(MIO).set('Authorization', 'Bearer inválido')
        .send({ superficie: 'mozos', claves: [] }).expect(401);
});

test('sin configuración quedan habilitadas las dos superficies de cocina', async () => {
    const { body: cfg } = await sesion(request(app).get(VISIBLE), 'admin').expect(200);
    expect(cfg).toEqual({
        success: true,
        comandas: { activo: true, max: 20, usuarios: [] },
        monitor: { activo: true, max: 40, usuarios: [] },
        mozos: { activo: false, max: 12, usuarios: [] },
        catalogo: []
    });
    const { body } = await sesion(request(app).get(MIO + '?superficie=comandas'), 'cocinero').expect(200);
    expect(body).toMatchObject({ success: true, habilitado: true, max: 20, claves: [], items: [] });
    const { body: mozos } = await sesion(request(app).get(MIO + '?superficie=mozos')).expect(200);
    expect(mozos.habilitado).toBe(false);
});

test('la superficie apagada devuelve listas vacías y omite el catálogo', async () => {
    await configurar({ superficie: 'mozos', activo: false });
    const { body } = await sesion(request(app).get(MIO + '?superficie=mozos&catalogo=1')).expect(200);
    expect(body).toMatchObject({ superficie: 'mozos', habilitado: false, claves: [], items: [] });
    expect(body).not.toHaveProperty('catalogo');
});

test('la lista vacía admite todas las sesiones y la lista explícita limita a sus usuarios', async () => {
    await configurar({ superficie: 'mozos', activo: true, usuarios: [] });
    const consulta = () => sesion(request(app).get(MIO + '?superficie=mozos')).expect(200);
    expect((await consulta()).body.habilitado).toBe(true);
    await configurar({ superficie: 'mozos', usuarios: [OTRO] });
    expect((await consulta()).body.habilitado).toBe(false);
    await configurar({ superficie: 'mozos', usuarios: [USUARIO.toUpperCase()] });
    expect((await consulta()).body.habilitado).toBe(true);
});

test('comandas y monitor respetan el rol y los permisos de stock', async () => {
    const consulta = (superficie) => request(app).get(MIO + '?superficie=' + superficie);
    expect((await sesion(consulta('comandas')).expect(200)).body.habilitado).toBe(false);
    expect((await sesion(consulta('monitor'), 'mozo', ['ver-cocina-personalizado']).expect(200)).body.habilitado)
        .toBe(true);
    mockTienePermiso.mockImplementation(async (_, permiso) => permiso === 'ver-comandas-cocina');
    expect((await sesion(consulta('comandas')).expect(200)).body.habilitado).toBe(true);
    await sesion(consulta('tabla2'), 'cocinero').expect(400);
    await sesion(request(app).get(MIO), 'cocinero').expect(400);
});

test('exceder el máximo devuelve el mensaje acordado', async () => {
    await configurar({ superficie: 'mozos', activo: true, max: 1 });
    await sesion(request(app).put(MIO)).send({ superficie: 'mozos', claves: ['pierna', 'yuca'] })
        .expect(400, { success: false, error: 'Puedes elegir hasta 1 productos' });
});

test('rechaza productos fuera del catálogo, inexistentes o con clave inválida', async () => {
    await configurar({ superficie: 'mozos', activo: true });
    await configurar({ catalogo: ['pierna'] });
    for (const clave of ['yuca', 'producto-inexistente', '.inválida']) {
        await sesion(request(app).put(MIO)).send({ superficie: 'mozos', claves: [clave] }).expect(400);
    }
});

test('no se guarda una elección si el usuario no tiene habilitada la superficie', async () => {
    await sesion(request(app).put(MIO)).send({ superficie: 'mozos', claves: [] })
        .expect(403, { success: false, error: 'El stock personal no está habilitado' });
});

test('mi selección y las preferencias del panel se conservan al guardar en cualquier orden', async () => {
    const panel = () => sesion(request(app).put(PANEL), 'cocinero');
    await panel().send({ orden: ['pierna'], estilo: { clave: 'pierna', nombre: 'Pierna corta' } }).expect(200);
    const { body: eleccion } = await sesion(request(app).put(MIO), 'cocinero')
        .send({ superficie: 'comandas', claves: ['yuca', 'pierna'] }).expect(200);
    expect(eleccion).toEqual({ success: true, claves: ['yuca', 'pierna'] });
    let respuesta = await sesion(request(app).get(PANEL), 'cocinero').expect(200);
    expect(respuesta.body).toMatchObject({ orden: ['pierna'], estilos: { pierna: { nombre: 'Pierna corta' } } });
    await panel().send({ orden: ['yuca'] }).expect(200);
    await configurar({ superficie: 'mozos', activo: true });
    respuesta = await sesion(request(app).get(MIO + '?superficie=mozos')).expect(200);
    expect(respuesta.body.claves).toEqual(['yuca', 'pierna']);
    expect(respuesta.body.items).toMatchObject([
        { clave: 'yuca', textoMozo: '0', enCero: true, bajo: false },
        { clave: 'pierna', textoMozo: '2', enCero: false, bajo: true }
    ]);
    respuesta = await sesion(request(app).get(MIO + '?superficie=mozos'), 'mozo', [], OTRO).expect(200);
    expect(respuesta.body.claves).toEqual([]);
});

test('el catálogo restringe lo visible y la lista de monitor sigue en el perfil del cocinero', async () => {
    memoria.set('stock-cocina', { vista: { filas: [{ clave: 'pierna', abreviatura: 'Pierna corta', tipo: 'crudo' }] } });
    await sesion(request(app).put(MIO), 'cocinero')
        .send({ superficie: 'comandas', claves: ['yuca', 'pierna'] }).expect(200);
    await configurar({ catalogo: ['pierna'] });
    const { body } = await sesion(request(app).get(MIO + '?superficie=comandas&catalogo=1'), 'cocinero').expect(200);
    expect(body.claves).toEqual(['pierna']);
    expect(body.items).toMatchObject([{ nombre: 'Pierna corta', texto: '8' }]);
    expect(body.catalogo).toEqual([{
        clave: 'pierna', nombre: 'pierna', familia: expect.any(String), familiaId: expect.any(String), unidad: 'unid'
    }]);
    const { body: monitor } = await sesion(request(app).get(MIO + '?superficie=monitor&catalogo=1'), 'cocinero')
        .expect(200);
    expect(monitor).toMatchObject({ habilitado: true, max: 40, claves: [], items: [], catalogo: body.catalogo });
});

test('solo ver-inventario administra stock visible y el PUT avisa a cocina y mozos', async () => {
    const emit = jest.fn();
    global.io = { of: jest.fn(() => ({ emit })) };
    for (const rol of ['cocinero', 'mozo']) {
        await sesion(request(app).get(VISIBLE), rol).expect(403);
        await sesion(request(app).put(VISIBLE), rol).send({ superficie: 'mozos', activo: true }).expect(403);
    }
    expect(emit).not.toHaveBeenCalled();
    const { body } = await sesion(request(app).put(VISIBLE), 'supervisor', ['ver-inventario'])
        .send({ superficie: 'mozos', activo: true, max: 9 }).expect(200);
    expect(body.mozos).toEqual({ activo: true, max: 9, usuarios: [] });
    expect(global.io.of.mock.calls).toEqual([['/cocina'], ['/mozos']]);
    expect(emit.mock.calls).toEqual([
        ['inventario:stock-visible', { en: expect.any(String) }],
        ['inventario:stock-visible', { en: expect.any(String) }]
    ]);
    await sesion(request(app).get(VISIBLE), 'admin').expect(200, body);
});

test('valida máximos, usuarios y catálogo de la configuración global', async () => {
    const casos = [
        [{ superficie: 'mozos', max: 41 }, 'El máximo va de 1 a 40'],
        [{ superficie: 'mozos', max: 1.5 }, 'El máximo va de 1 a 40'],
        [{ superficie: 'mozos', usuarios: ['no-id'] }, 'Hay un usuario que no es válido'],
        [{ superficie: 'mozos', usuarios: Array(201).fill(USUARIO) }, 'Hay un usuario que no es válido'],
        [{ catalogo: ['producto-inexistente'] }, 'Hay un producto que no se puede elegir'],
        [{ catalogo: Array(401).fill('pierna') }, 'Hay un producto que no se puede elegir']
    ];
    for (const [cuerpo, error] of casos) {
        await sesion(request(app).put(VISIBLE), 'admin').send(cuerpo).expect(400, { success: false, error });
    }
});
