const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const os = require('os');
const path = require('path');
const fs = require('fs');

const RUC_EMISOR = '20100000001';
const RUC_OTRO = '20900000009';
const USER_ID = '507f1f77bcf86cd799439011';
const OTRO_ID = '507f1f77bcf86cd799439022';

process.env.FACTURACION_CAJA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'caja-t2b-adm-'));

let mockUsuario = {
    _id: USER_ID, rol: 'cajero', name: 'Caja Uno', DNI: 11111111, passwordWeb: '',
    permisos: [
        { permiso: 'caja-administracion', permitido: true },
        { permiso: 'caja-caja', permitido: true },
        { permiso: 'caja-cobro', permitido: true },
    ], ruc: RUC_EMISOR, fotoUrl: '',
};
let mockUsuarios = [];
let mockCfg = {
    datosFiscales: { ruc: RUC_EMISOR, razonSocial: 'Local', logoUrl: '' },
    facturacionCaja: {},
    save: async function save() { return this; },
    markModified() {},
};

jest.mock('../../src/facturacion/services/configuracionFiscal', () => ({
    obtenerConfiguracionFiscal: jest.fn(async () => ({
        emisor: { ruc: RUC_EMISOR, razonSocial: 'Local', logoUrl: mockCfg.datosFiscales.logoUrl },
        tasaIgv: 10.5,
        regimen: mockCfg.facturacionCaja.regimen || '',
        modoEnvio: mockCfg.facturacionCaja.modoEnvio || 'enviar',
        reglasStock: mockCfg.facturacionCaja.reglasStock || { restringir: false },
        precioMinimo: mockCfg.facturacionCaja.precioMinimo || false,
    })),
    invalidarConfiguracionFiscal: jest.fn(async () => {}),
}));

jest.mock('../../src/database/models/configuracionSistema.model', () => ({
    obtenerConfiguracion: jest.fn(async () => mockCfg),
}));

jest.mock('../../src/database/models/mozos.model', () => {
    const modelo = function Mozos(data) {
        Object.assign(this, data);
        this.save = async () => {
            const i = mockUsuarios.findIndex((u) => String(u._id) === String(this._id));
            if (i >= 0) mockUsuarios[i] = this; else mockUsuarios.push(this);
            if (String(this._id) === USER_ID) Object.assign(mockUsuario, this);
            return this;
        };
        this.toObject = () => ({ ...this });
    };
    modelo.findById = jest.fn((id) => {
        const doc = String(id) === USER_ID ? mockUsuario : mockUsuarios.find((u) => String(u._id) === String(id));
        if (!doc) return Object.assign(Promise.resolve(null), { lean: async () => null });
        const wrapped = {
            ...doc,
            save: async function save() {
                if (String(this._id) === USER_ID) Object.assign(mockUsuario, this);
                const i = mockUsuarios.findIndex((u) => String(u._id) === String(this._id));
                if (i >= 0) mockUsuarios[i] = { ...mockUsuarios[i], ...this };
                return this;
            },
            toObject() { return { ...this }; },
        };
        return Object.assign(Promise.resolve(wrapped), { lean: async () => ({ ...doc }) });
    });
    modelo.find = jest.fn((filtro = {}) => ({
        lean: async () => mockUsuarios.filter((u) => !filtro.ruc || u.ruc === filtro.ruc),
    }));
    modelo.findOne = jest.fn(async (filtro = {}) => mockUsuarios.find((u) => {
        if (filtro.email && u.email !== filtro.email) return false;
        if (filtro._id && String(u._id) !== String(filtro._id)) return false;
        return true;
    }) || null);
    modelo.create = jest.fn(async (data) => {
        const doc = { _id: data._id || `u-${mockUsuarios.length + 1}`, activo: true, ...data };
        mockUsuarios.push(doc);
        return doc;
    });
    return modelo;
});

jest.mock('../../src/repository/roles.repository', () => ({
    obtenerMozoConRol: jest.fn(async () => mockUsuario),
}));

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

let app;

beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api', require('../../src/facturacion/controllers/cajaT2bController'));
});

beforeEach(() => {
    mockUsuario = {
        _id: USER_ID, rol: 'cajero', name: 'Caja Uno', DNI: 11111111, passwordWeb: '',
        permisos: [
            { permiso: 'caja-administracion', permitido: true },
            { permiso: 'caja-caja', permitido: true },
            { permiso: 'caja-cobro', permitido: true },
        ], ruc: RUC_EMISOR, fotoUrl: '',
        permisosRegistro: { ventas: 'todos', productos: 'todos', verCosto: true },
    };
    mockUsuarios = [
        { ...mockUsuario },
        { _id: OTRO_ID, name: 'Otro', ruc: RUC_EMISOR, rol: 'cajero', permisos: [], activo: true, email: 'otro@ejemplo.test' },
        { _id: 'ajeno', name: 'Ajeno', ruc: RUC_OTRO, rol: 'cajero', permisos: [], activo: true },
    ];
    mockCfg.facturacionCaja = {};
    mockCfg.datosFiscales.logoUrl = '';
});

function sesion(consulta, { permisos = ['caja-administracion'] } = {}) {
    const token = jwt.sign({ id: USER_ID, name: 'Caja Uno', rol: 'cajero', permisos }, process.env.JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

describe('empresa y perfil', () => {
    test('guarda regimen, reglas de stock, precio minimo y modo de envio', async () => {
        const res = await sesion(request(app).post('/api/facturacion/empresa').send({
            regimen: 'RMT', modoEnvio: 'firmar', reglasStock: { restringir: true }, precioMinimo: true,
        }));
        expect(res.status).toBe(200);
        expect(res.body.regimen).toBe('RMT');
        expect(res.body.modoEnvio).toBe('firmar');
        expect(res.body.reglasStock.restringir).toBe(true);
        expect(res.body.precioMinimo).toBe(true);
    });

    test('logo rechaza tipo no imagen y acepta png', async () => {
        const malo = await sesion(request(app).post('/api/facturacion/empresa/logo').attach('archivo', Buffer.from('hola'), 'x.txt'));
        expect(malo.status).toBe(422);
        const ok = await sesion(request(app).post('/api/facturacion/empresa/logo').attach('archivo', PNG, 'logo.png'));
        expect(ok.status).toBe(200);
        expect(ok.body.logoUrl).toMatch(/logo/);
        expect(fs.existsSync(path.join(process.env.FACTURACION_CAJA_DIR, path.basename(ok.body.logoUrl)))).toBe(true);
    });

    test('perfil cambia clave solo con la actual y sube foto', async () => {
        const mal = await sesion(request(app).post('/api/facturacion/perfil/clave').send({ actual: '00000000', nueva: 'claveNueva1' }));
        expect(mal.status).toBe(422);
        expect(mal.body.codigo).toBe('CLAVE_ACTUAL');
        const ok = await sesion(request(app).post('/api/facturacion/perfil/clave').send({ actual: '11111111', nueva: 'claveNueva1' }));
        expect(ok.status).toBe(200);
        expect(mockUsuario.passwordWeb).not.toBe('claveNueva1');
        expect(String(mockUsuario.passwordWeb)).toMatch(/^scrypt\$/);
        const foto = await sesion(request(app).post('/api/facturacion/perfil/foto').attach('archivo', PNG, 'yo.png'));
        expect(foto.status).toBe(200);
        expect(foto.body.fotoUrl).toBeTruthy();
    });
});

describe('usuarios caja', () => {
    test('crea usuario con ruc de la empresa y permisos de menu', async () => {
        const res = await sesion(request(app).post('/api/facturacion/usuarios').send({
            name: 'Nuevo Caja', DNI: 22222222, phoneNumber: 999111222, rol: 'cajero',
            ruc: RUC_EMISOR, permisos: ['caja-caja', 'caja-cobro'],
            permisosRegistro: { ventas: 'todos', productos: 'prohibir' },
        }));
        expect(res.status).toBe(201);
        expect(res.body.ruc).toBe(RUC_EMISOR);
        expect(res.body.permisos.map((p) => p.permiso || p)).toEqual(expect.arrayContaining(['caja-caja']));
    });

    test('no crea usuario de otra empresa', async () => {
        const res = await sesion(request(app).post('/api/facturacion/usuarios').send({
            name: 'Ajeno', DNI: 33333333, phoneNumber: 999111222, ruc: RUC_OTRO,
        }));
        expect(res.status).toBe(403);
        expect(res.body.codigo).toBe('RUC_AJENO');
    });

    test('nadie se sube sus propios permisos', async () => {
        const res = await sesion(request(app).put(`/api/facturacion/usuarios/${USER_ID}`).send({
            permisos: ['caja-administracion', 'caja-proveedor'],
        }));
        expect(res.status).toBe(403);
        expect(res.body.codigo).toBe('PERMISO_PROPIO');
    });

    test('lista no muestra usuarios de otro RUC', async () => {
        const res = await sesion(request(app).get('/api/facturacion/usuarios'));
        expect(res.status).toBe(200);
        expect(res.body.docs.every((u) => u.ruc !== RUC_OTRO)).toBe(true);
    });
});
