const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const os = require('os');
const path = require('path');
const fs = require('fs');

const RUC_EMISOR = '20100000001';
const RUC_OTRO = '20900000009';
const USER_ID = '507f1f77bcf86cd799439011';
const ID_BOLETA = '507f1f77bcf86cd7994390b1';
const ID_FACTURA = '507f1f77bcf86cd7994390f1';
const ID_NC = '507f1f77bcf86cd7994390c1';
const ID_AJENO = '507f1f77bcf86cd7994390aa';

process.env.FACTURACION_CAJA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'caja-t2b-'));

const mockDocs = [
    {
        _id: ID_BOLETA, ruc: RUC_EMISOR, tipo: '03', serie: 'B001', numero: '00000001', idCompleto: 'B001-00000001',
        estado: 'ACEPTADO', cajero: 'Ana', moneda: 'PEN', fechaEmision: new Date('2026-12-22T15:00:00-05:00'),
        receptor: { nombre: 'CLIENTES VARIOS', numDoc: '-' },
        totales: { importeTotal: 22.1, gravadas: 20, igv: 2.1 },
        formaPago: { tipo: 'Contado', montoPendiente: 0 },
        mediosPago: [{ medio: 'efectivo', monto: 22.1 }],
        items: [{ orden: 1, descripcion: 'Ceviche', cantidad: 1, precioTotal: 22.1 }],
    },
    {
        _id: ID_FACTURA, ruc: RUC_EMISOR, tipo: '01', serie: 'F001', numero: '00000002', idCompleto: 'F001-00000002',
        estado: 'ACEPTADO', cajero: 'Luis', moneda: 'PEN', fechaEmision: new Date('2026-12-22T16:00:00-05:00'),
        receptor: { nombre: 'ACME SAC', numDoc: '20100000002' },
        totales: { importeTotal: 110.5, gravadas: 100, igv: 10.5 },
        formaPago: { tipo: 'Credito', montoPendiente: 50 },
        mediosPago: [{ medio: 'transferencia', monto: 60.5 }],
        items: [{ orden: 1, descripcion: 'Menu', cantidad: 2, precioTotal: 110.5 }],
    },
    {
        _id: ID_NC, ruc: RUC_EMISOR, tipo: '07', serie: 'FC01', numero: '00000003', idCompleto: 'FC01-00000003',
        estado: 'ACEPTADO', cajero: 'Ana', moneda: 'PEN', fechaEmision: new Date('2026-12-22T17:00:00-05:00'),
        receptor: { nombre: 'ACME SAC', numDoc: '20100000002' },
        totales: { importeTotal: 11.05, gravadas: 10, igv: 1.05 },
        formaPago: { tipo: 'Contado', montoPendiente: 0 },
        mediosPago: [{ medio: 'efectivo', monto: 11.05 }],
        referencia: { tipo: '01', motivoCodigo: '09' },
        items: [],
    },
    {
        _id: ID_AJENO, ruc: RUC_OTRO, tipo: '03', serie: 'B009', numero: '00000009', idCompleto: 'B009-00000009',
        estado: 'ACEPTADO', cajero: 'Otro', moneda: 'PEN', fechaEmision: new Date('2026-12-22T12:00:00-05:00'),
        receptor: { nombre: 'Ajeno', numDoc: '-' },
        totales: { importeTotal: 999, gravadas: 900, igv: 99 },
        formaPago: { tipo: 'Contado', montoPendiente: 0 },
        mediosPago: [{ medio: 'efectivo', monto: 999 }],
        items: [],
    },
];

let mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [], ruc: '', DNI: 11111111, passwordWeb: '' };
let mockMovs = [];

jest.mock('../../src/facturacion/services/configuracionFiscal', () => ({
    obtenerConfiguracionFiscal: jest.fn(async () => ({
        emisor: { ruc: RUC_EMISOR, razonSocial: 'Local', nombreComercial: 'Local' },
        tasaIgv: 10.5,
    })),
}));

jest.mock('../../src/database/models/mozos.model', () => {
    const modelo = function Mozos() {};
    modelo.findById = jest.fn(() => ({ lean: async () => mockUsuario }));
    modelo.findOne = jest.fn(() => ({ lean: async () => mockUsuario }));
    return modelo;
});

jest.mock('../../src/repository/roles.repository', () => ({
    obtenerMozoConRol: jest.fn(async () => mockUsuario),
}));

function mockCoincide(doc, filtro = {}) {
    if (filtro.ruc && doc.ruc !== filtro.ruc) return false;
    if (filtro.tipo && doc.tipo !== filtro.tipo) return false;
    if (filtro.estado?.$in && !filtro.estado.$in.includes(doc.estado)) return false;
    if (filtro.cajero && doc.cajero !== filtro.cajero) return false;
    if (filtro.moneda && doc.moneda !== filtro.moneda) return false;
    if (filtro.fechaEmision?.$gte && new Date(doc.fechaEmision) < new Date(filtro.fechaEmision.$gte)) return false;
    if (filtro.fechaEmision?.$lt && new Date(doc.fechaEmision) >= new Date(filtro.fechaEmision.$lt)) return false;
    if (filtro.fechaEmision?.$lte && new Date(doc.fechaEmision) > new Date(filtro.fechaEmision.$lte)) return false;
    return true;
}

function mockCadena(lista) {
    const api = {
        sort() { return api; },
        skip() { return api; },
        limit() { return api; },
        lean: async () => lista,
    };
    return api;
}

jest.mock('../../src/facturacion/models/comprobante.model', () => ({
    find: jest.fn((filtro) => mockCadena(mockDocs.filter((d) => mockCoincide(d, filtro)))),
    findById: jest.fn((id) => ({ lean: async () => mockDocs.find((d) => String(d._id) === String(id)) || null })),
}));

jest.mock('../../src/facturacion/models/movimientoCajaChica.model', () => {
    const Modelo = function Movimiento(data) {
        Object.assign(this, data);
        this._id = this._id || `mov-${mockMovs.length + 1}`;
        this.save = async () => {
            mockMovs.push(this);
            return this;
        };
        this.toObject = () => ({ ...this });
    };
    Modelo.find = jest.fn((filtro = {}) => mockCadena(mockMovs.filter((m) => {
        if (filtro.ruc && m.ruc !== filtro.ruc) return false;
        if (filtro.activo === true && m.activo === false) return false;
        if (filtro.moneda && m.moneda !== filtro.moneda) return false;
        return true;
    })));
    Modelo.findById = jest.fn((id) => {
        const doc = mockMovs.find((m) => String(m._id) === String(id)) || null;
        if (!doc) return { lean: async () => null };
        doc.save = async () => doc;
        return Object.assign(Promise.resolve(doc), { lean: async () => doc });
    });
    Modelo.create = jest.fn(async (data) => {
        const doc = { _id: `mov-${mockMovs.length + 1}`, activo: true, ...data };
        mockMovs.push(doc);
        return doc;
    });
    return Modelo;
});

let app;

beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api', require('../../src/facturacion/controllers/cajaT2bController'));
});

beforeEach(() => {
    mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [{ permiso: 'caja-caja', permitido: true }], ruc: RUC_EMISOR, DNI: 11111111 };
    mockMovs = [];
});

function sesion(consulta, { rol = 'cajero', permisos = ['caja-caja'] } = {}) {
    const token = jwt.sign({ id: USER_ID, name: 'Caja', rol, permisos }, process.env.JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

describe('caja chica matriz', () => {
    test('el cobrado de una boleta en efectivo no se suma dos veces', async () => {
        const res = await sesion(request(app).get('/api/facturacion/caja-chica/matriz').query({
            desde: '2026-12-22', hasta: '2026-12-23', moneda: 'PEN',
        }));
        expect(res.status).toBe(200);
        expect(res.body.filas.boletas.efectivo).toBe(22.1);
        expect(res.body.cobrado).toBe(71.55);
        expect(res.body.cobrado).not.toBe(143.1);
        expect(res.body.filas.facturas.cuentaPorCobrar).toBe(50);
        expect(res.body.filas.facturas.transferencia).toBe(60.5);
        expect(res.body.filas.notasCredito.efectivo).toBe(-11.05);
    });

    test('filtra por vendedor y no mezcla otro RUC', async () => {
        const res = await sesion(request(app).get('/api/facturacion/caja-chica/matriz').query({
            desde: '2026-12-22', hasta: '2026-12-23', vendedor: 'Ana',
        }));
        expect(res.status).toBe(200);
        expect(res.body.filas.facturas.total).toBe(0);
        expect(res.body.filas.boletas.efectivo).toBe(22.1);
        expect(JSON.stringify(res.body)).not.toContain('999');
    });

    test('sin permiso caja-caja responde 403', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-inicio', permitido: true }];
        const res = await sesion(request(app).get('/api/facturacion/caja-chica/matriz'), { permisos: ['caja-inicio'] });
        expect(res.status).toBe(403);
    });
});

describe('caja chica movimientos y detalle', () => {
    test('registra ingreso, lista, ticket y baja logica', async () => {
        const alta = await sesion(request(app).post('/api/facturacion/caja-chica/movimientos').send({
            tipo: 'INGRESO', descripcion: 'Fondo extra', monto: 30, moneda: 'PEN', medio: 'efectivo',
        }));
        expect(alta.status).toBe(201);
        expect(alta.body.monto).toBe(30);
        const lista = await sesion(request(app).get('/api/facturacion/caja-chica/movimientos').query({ desde: '2026-12-22', hasta: '2026-12-23' }));
        expect(lista.body.docs).toHaveLength(1);
        const ticket = await sesion(request(app).get(`/api/facturacion/caja-chica/movimientos/${alta.body._id}/ticket`));
        expect(ticket.status).toBe(200);
        expect(ticket.headers['content-type']).toMatch(/pdf/);
        const baja = await sesion(request(app).delete(`/api/facturacion/caja-chica/movimientos/${alta.body._id}`));
        expect(baja.status).toBe(200);
        expect(mockMovs[0].activo).toBe(false);
    });

    test('monto cero se rechaza', async () => {
        const res = await sesion(request(app).post('/api/facturacion/caja-chica/movimientos').send({
            tipo: 'EGRESO', descripcion: 'Nada', monto: 0,
        }));
        expect(res.status).toBe(422);
        expect(res.body.codigo).toBe('MONTO_INVALIDO');
    });

    test('detalle de boletas en efectivo lista el documento una vez', async () => {
        const res = await sesion(request(app).get('/api/facturacion/caja-chica/documentos').query({
            tipo: '03', medio: 'efectivo', desde: '2026-12-22', hasta: '2026-12-23',
        }));
        expect(res.status).toBe(200);
        expect(res.body.docs).toHaveLength(1);
        expect(res.body.docs[0].idCompleto).toBe('B001-00000001');
        expect(res.body.docs[0].items).toHaveLength(1);
    });

    test('detalle de abonos existe aunque CxC sea tanda posterior', async () => {
        const res = await sesion(request(app).get('/api/facturacion/caja-chica/abonos').query({
            desde: '2026-12-22', hasta: '2026-12-23',
        }));
        expect(res.status).toBe(200);
        expect(res.body.docs).toEqual([]);
        expect(res.body.total).toBe(0);
    });

    test('hoja de liquidacion calcula total en caja en el backend', async () => {
        await sesion(request(app).post('/api/facturacion/caja-chica/movimientos').send({
            tipo: 'INGRESO', descripcion: 'Caja', monto: 10, moneda: 'PEN', medio: 'efectivo',
        }));
        await sesion(request(app).post('/api/facturacion/caja-chica/movimientos').send({
            tipo: 'EGRESO', descripcion: 'Compra', monto: 4, moneda: 'PEN', medio: 'efectivo',
        }));
        const res = await sesion(request(app).get('/api/facturacion/caja-chica/liquidacion').query({
            desde: '2026-12-22', hasta: '2026-12-23', moneda: 'PEN',
        }));
        expect(res.status).toBe(200);
        expect(res.body.ingresos).toBe(10);
        expect(res.body.egresos).toBe(4);
        expect(res.body.totalEnCaja).toBe(Math.round((res.body.cobrado + 10 - 4) * 100) / 100);
        const pdf = await sesion(request(app).get('/api/facturacion/caja-chica/liquidacion.pdf').query({
            desde: '2026-12-22', hasta: '2026-12-23', moneda: 'PEN',
        }));
        expect(pdf.status).toBe(200);
        expect(pdf.headers['content-type']).toMatch(/pdf/);
    });
});
