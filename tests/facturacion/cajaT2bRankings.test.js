const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const RUC_EMISOR = '20100000001';
const RUC_OTRO = '20900000009';
const USER_ID = '507f1f77bcf86cd799439011';

const mockDocs = [
    {
        _id: 'd1', ruc: RUC_EMISOR, tipo: '01', estado: 'ACEPTADO', cajero: 'Ana', moneda: 'PEN',
        fechaEmision: new Date('2026-12-22T15:00:00-05:00'),
        receptor: { nombre: 'ACME SAC', numDoc: '20100000002' },
        totales: { importeTotal: 110.5 },
        items: [{ codigo: 'P1', descripcion: 'Ceviche', unidad: 'NIU', cantidad: 2, precioTotal: 110.5 }],
    },
    {
        _id: 'd2', ruc: RUC_EMISOR, tipo: '03', estado: 'ACEPTADO', cajero: 'Luis', moneda: 'PEN',
        fechaEmision: new Date('2026-12-22T16:00:00-05:00'),
        receptor: { nombre: 'CLIENTES VARIOS', numDoc: '-' },
        totales: { importeTotal: 22.1 },
        items: [{ codigo: 'P1', descripcion: 'Ceviche', unidad: 'NIU', cantidad: 1, precioTotal: 22.1 }],
    },
    {
        _id: 'd3', ruc: RUC_EMISOR, tipo: '07', estado: 'ACEPTADO', cajero: 'Ana', moneda: 'PEN',
        fechaEmision: new Date('2026-12-22T17:00:00-05:00'),
        receptor: { nombre: 'ACME SAC', numDoc: '20100000002' },
        totales: { importeTotal: 11.05 },
        items: [{ codigo: 'P1', descripcion: 'Ceviche', unidad: 'NIU', cantidad: 1, precioTotal: 11.05 }],
    },
    {
        _id: 'd4', ruc: RUC_OTRO, tipo: '01', estado: 'ACEPTADO', cajero: 'Otro', moneda: 'PEN',
        fechaEmision: new Date('2026-12-22T12:00:00-05:00'),
        receptor: { nombre: 'Ajeno', numDoc: '20900000009' },
        totales: { importeTotal: 999 },
        items: [{ codigo: 'Z', descripcion: 'Ajeno', unidad: 'NIU', cantidad: 1, precioTotal: 999 }],
    },
];

let mockUsuario = {
    _id: USER_ID, rol: 'cajero', ruc: RUC_EMISOR,
    permisos: [{ permiso: 'caja-reportes', permitido: true }],
    permisosRegistro: { verCosto: true },
};

jest.mock('../../src/facturacion/services/configuracionFiscal', () => ({
    obtenerConfiguracionFiscal: jest.fn(async () => ({ emisor: { ruc: RUC_EMISOR } })),
}));

jest.mock('../../src/database/models/mozos.model', () => {
    const modelo = function Mozos() {};
    modelo.findById = jest.fn(() => ({ lean: async () => mockUsuario }));
    return modelo;
});

jest.mock('../../src/repository/roles.repository', () => ({
    obtenerMozoConRol: jest.fn(async () => mockUsuario),
}));

function mockCoincide(doc, filtro = {}) {
    if (filtro.ruc && doc.ruc !== filtro.ruc) return false;
    if (filtro.estado?.$in && !filtro.estado.$in.includes(doc.estado)) return false;
    if (filtro.moneda && doc.moneda !== filtro.moneda) return false;
    if (filtro.cajero && doc.cajero !== filtro.cajero) return false;
    if (filtro.fechaEmision?.$gte && new Date(doc.fechaEmision) < new Date(filtro.fechaEmision.$gte)) return false;
    if (filtro.fechaEmision?.$lt && new Date(doc.fechaEmision) >= new Date(filtro.fechaEmision.$lt)) return false;
    return true;
}

jest.mock('../../src/facturacion/models/comprobante.model', () => ({
    find: jest.fn((filtro) => ({
        lean: async () => mockDocs.filter((d) => mockCoincide(d, filtro)),
    })),
}));

jest.mock('../../src/facturacion/models/productoCaja.model', () => ({
    find: jest.fn(() => ({
        lean: async () => [{ ruc: RUC_EMISOR, codigo: 'P1', nombre: 'Ceviche', costo: 8, unidad: 'NIU' }],
    })),
}));

let app;

beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api', require('../../src/facturacion/controllers/cajaT2bController'));
});

beforeEach(() => {
    mockUsuario = {
        _id: USER_ID, rol: 'cajero', ruc: RUC_EMISOR,
        permisos: [{ permiso: 'caja-reportes', permitido: true }],
        permisosRegistro: { verCosto: true },
    };
});

function sesion(consulta, { permisos = ['caja-reportes'] } = {}) {
    const token = jwt.sign({ id: USER_ID, name: 'Caja', rol: 'cajero', permisos }, process.env.JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

describe('rankings', () => {
    test('top clientes resta NC y no mezcla otro RUC', async () => {
        const res = await sesion(request(app).get('/api/facturacion/rankings/clientes').query({
            desde: '2026-12-22', hasta: '2026-12-23', top: 10,
        }));
        expect(res.status).toBe(200);
        expect(res.body.docs[0].numDoc).toBe('20100000002');
        expect(res.body.docs[0].total).toBe(99.45);
        expect(res.body.docs.some((d) => d.numDoc === '20900000009')).toBe(false);
    });

    test('detalle de un cliente lista sus documentos', async () => {
        const res = await sesion(request(app).get('/api/facturacion/rankings/clientes/20100000002').query({
            desde: '2026-12-22', hasta: '2026-12-23',
        }));
        expect(res.status).toBe(200);
        expect(res.body.docs.length).toBe(2);
    });

    test('top colaboradores cuenta clientes distintos', async () => {
        const res = await sesion(request(app).get('/api/facturacion/rankings/colaboradores').query({
            desde: '2026-12-22', hasta: '2026-12-23',
        }));
        expect(res.status).toBe(200);
        const ana = res.body.docs.find((d) => d.vendedor === 'Ana');
        expect(ana.total).toBe(99.45);
        expect(ana.clientes).toBe(1);
    });

    test('mas vendidos incluye costo y utilidad', async () => {
        const res = await sesion(request(app).get('/api/facturacion/rankings/mas-vendidos').query({
            desde: '2026-12-22', hasta: '2026-12-23',
        }));
        expect(res.status).toBe(200);
        expect(res.body.docs[0].codigo).toBe('P1');
        expect(res.body.docs[0].cantidad).toBe(2);
        expect(res.body.docs[0].costo).toBe(16);
        expect(res.body.docs[0].utilidad).toBe(105.55);
        expect(res.body.totales.venta).toBe(121.55);
    });

    test('sin verCosto oculta costo y utilidad', async () => {
        mockUsuario.permisosRegistro = { verCosto: false };
        const res = await sesion(request(app).get('/api/facturacion/rankings/mas-vendidos').query({
            desde: '2026-12-22', hasta: '2026-12-23',
        }));
        expect(res.status).toBe(200);
        expect(res.body.docs[0].costo).toBeNull();
        expect(res.body.docs[0].utilidad).toBeNull();
    });

    test('excel de top clientes', async () => {
        const res = await sesion(request(app).get('/api/facturacion/rankings/clientes/excel').query({
            desde: '2026-12-22', hasta: '2026-12-23',
        }));
        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toMatch(/spreadsheet|excel|octet-stream/);
    });

    test('sin permiso caja-reportes responde 403', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-inicio', permitido: true }];
        const res = await sesion(request(app).get('/api/facturacion/rankings/clientes'), { permisos: ['caja-inicio'] });
        expect(res.status).toBe(403);
    });
});
