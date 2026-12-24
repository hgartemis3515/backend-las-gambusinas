const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const ExcelJS = require('exceljs');
const os = require('os');
const path = require('path');
const fs = require('fs');

const RUC_EMISOR = '20100000001';
const RUC_OTRO = '20900000009';
const USER_ID = '507f1f77bcf86cd799439011';
const ID_CLI = '507f1f77bcf86cd7994390c1';
const ID_PROD = '507f1f77bcf86cd7994390d1';
const ID_CAT = '507f1f77bcf86cd7994390e1';

process.env.FACTURACION_CAJA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'caja-t2b-cat-'));

let mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [{ permiso: 'caja-catalogo', permitido: true }, { permiso: 'caja-cobro', permitido: true }], ruc: RUC_EMISOR };
let mockClientes = [];
let mockProductos = [];
let mockCategorias = [];
let mockUnidades = [];

jest.mock('../../src/facturacion/services/configuracionFiscal', () => ({
    obtenerConfiguracionFiscal: jest.fn(async () => ({
        emisor: { ruc: RUC_EMISOR, razonSocial: 'Local' },
        tasaIgv: 10.5,
    })),
}));

jest.mock('../../src/database/models/mozos.model', () => {
    const modelo = function Mozos() {};
    modelo.findById = jest.fn(() => ({ lean: async () => mockUsuario }));
    return modelo;
});

jest.mock('../../src/repository/roles.repository', () => ({
    obtenerMozoConRol: jest.fn(async () => mockUsuario),
}));

jest.mock('../../src/facturacion/services/padronService', () => ({
    consultarPadron: jest.fn(async (tipo, numero) => ({
        tipoDoc: tipo, numDoc: numero, nombre: 'PADRON DEMO', direccion: 'AV TEST 1', encontrado: true,
    })),
}));

function mockCadena(lista) {
    const api = { sort() { return api; }, skip() { return api; }, limit() { return api; }, lean: async () => lista };
    return api;
}

function mockCoincide(doc, filtro = {}) {
    if (filtro.ruc && doc.ruc !== filtro.ruc) return false;
    if (filtro.activo === true && doc.activo === false) return false;
    if (filtro.destacado === true && !doc.destacado) return false;
    if (filtro.tipoDoc && doc.tipoDoc !== filtro.tipoDoc) return false;
    if (filtro.numDoc && doc.numDoc !== filtro.numDoc) return false;
    if (filtro.codigo && doc.codigo !== filtro.codigo) return false;
    if (filtro.$or) {
        const ok = filtro.$or.some((c) => {
            if (c.nombre) return new RegExp(c.nombre.source || c.nombre, 'i').test(doc.nombre || '');
            if (c.numDoc) return new RegExp(c.numDoc.source || c.numDoc, 'i').test(doc.numDoc || '');
            if (c.codigo) return new RegExp(c.codigo.source || c.codigo, 'i').test(doc.codigo || '');
            return false;
        });
        if (!ok) return false;
    }
    return true;
}

function mockModeloMemoria(getDocs, setDocs) {
    const Modelo = function Doc(data) {
        Object.assign(this, data);
        this._id = this._id || `id-${getDocs().length + 1}`;
        this.save = async () => {
            const docs = getDocs();
            const i = docs.findIndex((d) => String(d._id) === String(this._id));
            if (i >= 0) docs[i] = this; else docs.push(this);
            setDocs(docs);
            return this;
        };
        this.toObject = () => ({ ...this });
    };
    Modelo.find = jest.fn((filtro) => mockCadena(getDocs().filter((d) => mockCoincide(d, filtro))));
    Modelo.findOne = jest.fn(async (filtro) => getDocs().find((d) => mockCoincide(d, filtro)) || null);
    Modelo.findById = jest.fn((id) => {
        const doc = getDocs().find((d) => String(d._id) === String(id)) || null;
        if (!doc) return Object.assign(Promise.resolve(null), { lean: async () => null });
        const wrapped = {
            ...doc,
            save: async function save() {
                const docs = getDocs();
                const i = docs.findIndex((d) => String(d._id) === String(this._id));
                if (i >= 0) docs[i] = { ...docs[i], ...this };
                setDocs(docs);
                return this;
            },
            toObject() { return { ...this }; },
        };
        return Object.assign(Promise.resolve(wrapped), { lean: async () => doc });
    });
    Modelo.create = jest.fn(async (data) => {
        const doc = { _id: data._id || `id-${getDocs().length + 1}`, activo: true, ...data };
        getDocs().push(doc);
        return doc;
    });
    Modelo.countDocuments = jest.fn(async (filtro) => getDocs().filter((d) => mockCoincide(d, filtro)).length);
    return Modelo;
}

jest.mock('../../src/facturacion/models/clienteCaja.model', () => mockModeloMemoria(() => mockClientes, (v) => { mockClientes = v; }));
jest.mock('../../src/facturacion/models/productoCaja.model', () => mockModeloMemoria(() => mockProductos, (v) => { mockProductos = v; }));
jest.mock('../../src/facturacion/models/categoriaCaja.model', () => mockModeloMemoria(() => mockCategorias, (v) => { mockCategorias = v; }));
jest.mock('../../src/facturacion/models/unidadMedida.model', () => mockModeloMemoria(() => mockUnidades, (v) => { mockUnidades = v; }));

jest.mock('../../src/database/models/plato.model', () => ({
    find: jest.fn(() => mockCadena([{ _id: 'p1', nombre: 'Ceviche', precio: 22.1, stock: 5, codigo: 'C1', tipoAfectacionIgv: '10' }])),
}));

let app;

beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api', require('../../src/facturacion/controllers/cajaT2bController'));
});

beforeEach(() => {
    mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [{ permiso: 'caja-catalogo', permitido: true }, { permiso: 'caja-cobro', permitido: true }], ruc: RUC_EMISOR };
    mockClientes = [{
        _id: ID_CLI, ruc: RUC_EMISOR, codigo: 'C0000001', tipoDoc: '6', numDoc: '20100000002',
        nombre: 'ACME SAC', direccion: 'Av 1', activo: true,
    }, {
        _id: 'cli-otro', ruc: RUC_OTRO, codigo: 'C9', tipoDoc: '6', numDoc: '20900000009',
        nombre: 'OTRA', direccion: '', activo: true,
    }];
    mockProductos = [{
        _id: ID_PROD, ruc: RUC_EMISOR, codigo: 'P1', nombre: 'Ceviche', tipo: 'producto',
        unidad: 'NIU', precio: 22.1, costo: 8, destacado: true, activo: true,
        precios: [{ nombre: 'Mayor', precio: 20 }],
        presentaciones: [{ unidad: 'BX', equivalencia: 12, precio: 240 }],
    }];
    mockCategorias = [{ _id: ID_CAT, ruc: RUC_EMISOR, codigo: 'CAT1', nombre: 'Fondos', activo: true }];
    mockUnidades = [];
});

function sesion(consulta, { permisos = ['caja-catalogo'] } = {}) {
    const token = jwt.sign({ id: USER_ID, name: 'Caja', rol: 'cajero', permisos }, process.env.JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

async function excelBuffer(filas) {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('datos');
    filas.forEach((f) => ws.addRow(f));
    return Buffer.from(await wb.xlsx.writeBuffer());
}

describe('clientes caja', () => {
    test('alta con RUC y direccion queda en la empresa', async () => {
        const res = await sesion(request(app).post('/api/facturacion/clientes').send({
            tipoDoc: '6', numDoc: '20100000003', nombre: 'NUEVA SAC', direccion: 'Jr 2',
        }));
        expect(res.status).toBe(201);
        expect(res.body.ruc).toBe(RUC_EMISOR);
        expect(res.body.direccion).toBe('Jr 2');
    });

    test('lista no incluye clientes de otro RUC', async () => {
        const res = await sesion(request(app).get('/api/facturacion/clientes'));
        expect(res.status).toBe(200);
        expect(res.body.docs.map((d) => d.numDoc)).toEqual(['20100000002']);
    });

    test('consulta de padron DNI/RUC', async () => {
        const res = await sesion(request(app).get('/api/facturacion/padron/6/20100000002'));
        expect(res.status).toBe(200);
        expect(res.body.nombre).toBe('PADRON DEMO');
    });

    test('importacion Excel crea y rechaza mas de 700 filas', async () => {
        const ok = await excelBuffer([
            ['tipoDoc', 'numDoc', 'nombre', 'direccion'],
            ['1', '12345678', 'ANA PEREZ', 'Calle 1'],
        ]);
        const res = await sesion(request(app).post('/api/facturacion/clientes/importar').attach('archivo', ok, 'clientes.xlsx'));
        expect(res.status).toBe(200);
        expect(res.body.creados).toBe(1);

        const muchas = [['tipoDoc', 'numDoc', 'nombre']];
        for (let i = 0; i < 701; i += 1) muchas.push(['1', String(10000000 + i), `N${i}`]);
        const grande = await excelBuffer(muchas);
        const tope = await sesion(request(app).post('/api/facturacion/clientes/importar').attach('archivo', grande, 'muchos.xlsx'));
        expect(tope.status).toBe(422);
        expect(tope.body.codigo).toBe('TOPE_FILAS');
    });
});

describe('productos categorias unidades y POS', () => {
    test('ficha fiscal con multiprecio y presentaciones', async () => {
        const res = await sesion(request(app).get(`/api/facturacion/productos/${ID_PROD}`));
        expect(res.status).toBe(200);
        expect(res.body.precios[0].precio).toBe(20);
        expect(res.body.presentaciones[0].equivalencia).toBe(12);
    });

    test('carga masiva de productos tope 500', async () => {
        const filas = [['codigo', 'nombre', 'unidad', 'precio']];
        for (let i = 0; i < 501; i += 1) filas.push([`X${i}`, `Prod ${i}`, 'NIU', 1]);
        const buf = await excelBuffer(filas);
        const res = await sesion(request(app).post('/api/facturacion/productos/importar').attach('archivo', buf, 'prod.xlsx'));
        expect(res.status).toBe(422);
        expect(res.body.codigo).toBe('TOPE_FILAS');
    });

    test('categorias alta y lista', async () => {
        const alta = await sesion(request(app).post('/api/facturacion/categorias').send({ codigo: 'CAT2', nombre: 'Bebidas' }));
        expect(alta.status).toBe(201);
        const lista = await sesion(request(app).get('/api/facturacion/categorias'));
        expect(lista.body.docs.some((c) => c.codigo === 'CAT2')).toBe(true);
    });

    test('unidades salen del catalogo SUNAT', async () => {
        const res = await sesion(request(app).get('/api/facturacion/unidades'));
        expect(res.status).toBe(200);
        const codigos = res.body.docs.map((u) => u.codigo);
        expect(codigos).toContain('NIU');
        expect(codigos).toContain('ZZ');
    });

    test('POS lista destacados y busca cliente', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-cobro', permitido: true }];
        const dest = await sesion(request(app).get('/api/facturacion/pos/destacados'), { permisos: ['caja-cobro'] });
        expect(dest.status).toBe(200);
        expect(dest.body.docs[0].nombre).toBe('Ceviche');
        const cli = await sesion(request(app).get('/api/facturacion/pos/clientes').query({ q: 'ACME' }), { permisos: ['caja-cobro'] });
        expect(cli.status).toBe(200);
        expect(cli.body.docs[0].numDoc).toBe('20100000002');
    });
});
