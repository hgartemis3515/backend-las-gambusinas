const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const zlib = require('zlib');
const { hashClaveWeb, verificarClaveWeb } = require('../../src/utils/claveWeb');
const { generarPdfA4 } = require('../../src/facturacion/print/pdfA4');

const USER_ID = '507f1f77bcf86cd799439011';
const RUC_EMISOR = '20100000001';
const ID_COMP = '507f1f77bcf86cd7994390f1';

let mockMozo = {
    _id: USER_ID, name: 'Cocinero', DNI: 11111111, phoneNumber: 999111222,
    email: 'cocina@ejemplo.test', rol: 'cocina', activo: true,
    passwordWeb: 'claveWeb1', pinAcceso: '654321',
    pushToken: 'ExponentPushToken[secreto]', pushDeviceId: 'dev-1',
    save: async function save() { Object.assign(mockMozo, this); return this; },
    toObject() { return { ...mockMozo }; },
    markModified() {},
};

let mockUsuario = {
    _id: USER_ID, rol: 'cajero', ruc: RUC_EMISOR,
    permisos: [{ permiso: 'caja-comprobantes', permitido: true }],
    permisosRegistro: { verCosto: true },
};

const mockProductos = [{
    _id: 'p1', ruc: RUC_EMISOR, codigo: 'P1', nombre: 'Ceviche', precio: 22.1,
    costo: 8, destacado: true, activo: true, tipo: 'producto', unidad: 'NIU',
}];
const mockClientes = [{
    _id: 'c1', ruc: RUC_EMISOR, codigo: 'C1', tipoDoc: '6', numDoc: '20100000002',
    nombre: 'ACME SAC', direccion: 'Av 1', activo: true,
}];

const mockDocsRank = [{
    _id: 'd1', ruc: RUC_EMISOR, tipo: '03', estado: 'ACEPTADO', cajero: 'Ana', moneda: 'PEN',
    fechaEmision: new Date('2026-12-22T15:00:00-05:00'),
    receptor: { nombre: 'CLIENTES VARIOS', numDoc: '-' },
    totales: { importeTotal: 116.57 },
    descuentoGlobal: { montoConIgv: 5.53 },
    items: [
        { codigo: 'P1', descripcion: 'Ceviche', unidad: 'NIU', cantidad: 2, precioTotal: 82.1, descuentoGlobalProrrateado: 3.72 },
        { codigo: 'P2', descripcion: 'Lomo', unidad: 'NIU', cantidad: 1, precioTotal: 40, descuentoGlobalProrrateado: 1.81 },
    ],
}];

const mockComp = {
    _id: ID_COMP, ruc: RUC_EMISOR, tipo: '01', serie: 'F001', numero: '00000001',
    idCompleto: 'F001-00000001', estado: 'ACEPTADO', fechaEmision: new Date('2026-12-22T15:00:00-05:00'),
    moneda: 'PEN', porcentajeIgv: 10.5, hash: 'abcHASH', cajero: 'Ana',
    emisor: { razonSocial: 'Local', ruc: RUC_EMISOR, direccion: 'Lima' },
    receptor: { tipoDoc: '6', numDoc: '20100000002', nombre: 'ACME', direccion: 'Lima' },
    items: [{ cantidad: 1, descripcion: 'Ceviche', precioUnitario: 22.1, precioTotal: 22.1 }],
    totales: { gravadas: 20, igv: 2.1, importeTotal: 22.1 },
    leyendas: [{ codigo: '1000', valor: 'SON VEINTIDOS CON 10/100 SOLES' }],
};

jest.mock('../../src/utils/jsonSync', () => ({ syncJsonFile: async () => {} }));
jest.mock('../../src/database/models/configuracionSistema.model', () => ({
    obtenerConfiguracion: jest.fn(async () => ({})),
}));
jest.mock('../../src/repository/roles.repository', () => ({
    obtenerMozoConRol: jest.fn(async () => mockUsuario),
    notificarPermisosCocina: jest.fn(async () => {}),
}));
jest.mock('../../src/utils/estadisticasComandas', () => ({
    rangoLima: () => ({ inicio: new Date(), fin: new Date() }),
    agregarVentasComandasPorMozo: jest.fn(async () => []),
}));
jest.mock('../../src/database/models/mozos.model', () => {
    const modelo = function Mozos() {};
    modelo.find = jest.fn(() => Object.assign(Promise.resolve([mockMozo]), { lean: async () => [{ ...mockMozo }] }));
    modelo.findById = jest.fn(() => {
        const wrapped = {
            ...mockMozo,
            save: async function save() { Object.assign(mockMozo, this); return this; },
            toObject() { return { ...mockMozo, ...this }; },
            markModified() {},
        };
        return Object.assign(Promise.resolve(wrapped), { lean: async () => ({ ...mockUsuario, ...mockMozo }) });
    });
    modelo.findOne = jest.fn(async () => null);
    modelo.create = jest.fn(async (data) => data);
    return modelo;
});
jest.mock('../../src/facturacion/services/configuracionFiscal', () => ({
    obtenerConfiguracionFiscal: jest.fn(async () => ({ emisor: { ruc: RUC_EMISOR, razonSocial: 'Local' }, tasaIgv: 10.5 })),
}));
jest.mock('../../src/facturacion/models/productoCaja.model', () => ({
    find: jest.fn(() => ({
        sort: () => ({ skip: () => ({ limit: () => ({ lean: async () => mockProductos }) }), lean: async () => mockProductos }),
        lean: async () => mockProductos,
    })),
    findById: jest.fn(() => ({ lean: async () => mockProductos[0] })),
}));
jest.mock('../../src/facturacion/models/clienteCaja.model', () => ({
    find: jest.fn(() => ({ sort: () => ({ lean: async () => mockClientes }) })),
    findById: jest.fn(() => ({ lean: async () => mockClientes[0] })),
}));
jest.mock('../../src/facturacion/models/categoriaCaja.model', () => ({
    find: jest.fn(() => ({ sort: () => ({ lean: async () => [] }) })),
}));
jest.mock('../../src/facturacion/models/unidadMedida.model', () => ({
    find: jest.fn(() => ({ lean: async () => [] })),
}));
jest.mock('../../src/database/models/plato.model', () => ({
    find: jest.fn(() => ({ lean: async () => [], limit: () => ({ lean: async () => [] }) })),
}));
jest.mock('../../src/facturacion/models/comprobante.model', () => ({
    find: jest.fn(() => ({ lean: async () => mockDocsRank })),
    findById: jest.fn((id) => ({
        lean: async () => (String(id) === ID_COMP ? mockComp : null),
    })),
}));

function sesion(consulta, permisos) {
    mockUsuario = { ...mockUsuario, permisos: permisos.map((p) => ({ permiso: p, permitido: true })) };
    const token = jwt.sign({ id: USER_ID, name: 'Caja', rol: 'cajero', permisos }, process.env.JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

function mediaBox(pdf) {
    const m = pdf.toString('latin1').match(/\/MediaBox \[0 0 ([0-9.]+) ([0-9.]+)\]/);
    return m ? [Number(m[1]), Number(m[2])] : null;
}

function pdfTexto(pdf) {
    let txt = '';
    let pos = 0;
    while (pos < pdf.length) {
        const s = pdf.indexOf(Buffer.from('stream'), pos);
        if (s < 0) break;
        let start = s + 6;
        if (pdf[start] === 13) start += 1;
        if (pdf[start] === 10) start += 1;
        const end = pdf.indexOf(Buffer.from('endstream'), start);
        if (end < 0) break;
        try { txt += zlib.inflateSync(pdf.subarray(start, end)).toString('latin1'); } catch (_) { /* imagen */ }
        pos = end + 9;
    }
    const plano = [...txt.matchAll(/<([0-9a-fA-F]+)>/g)].map((m) => Buffer.from(m[1], 'hex').toString('latin1')).join('');
    return `${txt}\n${plano}`;
}

describe('MOZOS-01 PIN y secretos vacios en PUT', () => {
    test('actualizarMozo con pinAcceso vacio conserva el PIN guardado', async () => {
        mockMozo.pinAcceso = '654321';
        mockMozo.email = 'cocina@ejemplo.test';
        const { actualizarMozo } = require('../../src/repository/mozos.repository');
        await actualizarMozo(USER_ID, { email: 'nuevo@ejemplo.test', pinAcceso: '' });
        expect(mockMozo.email).toBe('nuevo@ejemplo.test');
        expect(mockMozo.pinAcceso).toBe('654321');
    });

    test('borrar el PIN exige borrarPinAcceso explicito', async () => {
        mockMozo.pinAcceso = '654321';
        const { actualizarMozo } = require('../../src/repository/mozos.repository');
        await actualizarMozo(USER_ID, { borrarPinAcceso: true });
        expect(mockMozo.pinAcceso).toBe('');
    });

    test('passwordWeb DNI y pushToken vacios no pisan lo guardado', async () => {
        mockMozo.passwordWeb = 'claveWeb1';
        mockMozo.DNI = 11111111;
        mockMozo.pushToken = 'ExponentPushToken[secreto]';
        const { actualizarMozo } = require('../../src/repository/mozos.repository');
        await actualizarMozo(USER_ID, { passwordWeb: '', DNI: '', pushToken: '' });
        expect(mockMozo.passwordWeb).toBe('claveWeb1');
        expect(mockMozo.DNI).toBe(11111111);
        expect(mockMozo.pushToken).toBe('ExponentPushToken[secreto]');
    });
});

describe('RV-02 mas vendidos prorratea descuento global', () => {
    let app;
    beforeAll(() => {
        app = express();
        app.use(express.json());
        app.use('/api', require('../../src/facturacion/controllers/cajaT2bController'));
    });

    test('la suma de ventas cuadra al centimo con el importe del comprobante', async () => {
        mockUsuario.permisosRegistro = { verCosto: true };
        const res = await sesion(
            request(app).get('/api/facturacion/rankings/mas-vendidos').query({ desde: '2026-12-22', hasta: '2026-12-23' }),
            ['caja-reportes'],
        );
        expect(res.status).toBe(200);
        expect(res.body.totales.venta).toBe(116.57);
        const suma = res.body.docs.reduce((s, f) => s + f.importe, 0);
        expect(Math.round(suma * 100) / 100).toBe(116.57);
    });
});

describe('RV-03 emitir busca productos y clientes sin catalogo', () => {
    let app;
    beforeAll(() => {
        app = express();
        app.use(express.json());
        app.use('/api', require('../../src/facturacion/controllers/cajaT2bController'));
    });

    test('caja-comprobantes lista productos sin costo y no puede crearlos', async () => {
        const lista = await sesion(request(app).get('/api/facturacion/productos').query({ q: 'Cev' }), ['caja-comprobantes']);
        expect(lista.status).toBe(200);
        expect(lista.body.docs[0].nombre).toBe('Ceviche');
        expect(lista.body.docs[0].costo).toBeUndefined();
        const alta = await sesion(request(app).post('/api/facturacion/productos').send({ codigo: 'X', nombre: 'X', precio: 1 }), ['caja-comprobantes']);
        expect(alta.status).toBe(403);
    });

    test('caja-cobro busca clientes y no gana alta de catalogo', async () => {
        const lista = await sesion(request(app).get('/api/facturacion/clientes').query({ q: 'ACME' }), ['caja-cobro']);
        expect(lista.status).toBe(200);
        expect(lista.body.docs[0].numDoc).toBe('20100000002');
        const alta = await sesion(request(app).post('/api/facturacion/clientes').send({ tipoDoc: '1', numDoc: '12345678', nombre: 'ANA' }), ['caja-cobro']);
        expect(alta.status).toBe(403);
    });
});

describe('RV-06 PDF A4 y ticket', () => {
    let app;
    beforeAll(() => {
        app = express();
        app.use(express.json());
        app.use('/api', require('../../src/facturacion/controllers/comprobanteController'));
    });

    test('sin formato y formato ticket siguen en 80 mm', async () => {
        const hoy = await sesion(request(app).get(`/api/facturacion/comprobantes/${ID_COMP}/pdf`), ['caja-comprobantes']);
        expect(hoy.status).toBe(200);
        expect(hoy.headers['content-type']).toMatch(/pdf/);
        const ticket = await sesion(request(app).get(`/api/facturacion/comprobantes/${ID_COMP}/pdf`).query({ formato: 'ticket' }), ['caja-comprobantes']);
        expect(ticket.status).toBe(200);
        const pdfHoy = await generarPdfA4(mockComp);
        expect(mediaBox(pdfHoy)[0]).toBe(226);
        expect(Buffer.from(ticket.body).toString('latin1')).toContain('/MediaBox [0 0 226');
        expect(Buffer.from(hoy.body).toString('latin1')).toContain('/MediaBox [0 0 226');
    });

    test('formato a4 mide 595 x 842 e incluye hash y letras', async () => {
        const res = await sesion(request(app).get(`/api/facturacion/comprobantes/${ID_COMP}/pdf`).query({ formato: 'a4' }), ['caja-comprobantes']);
        expect(res.status).toBe(200);
        const pdf = Buffer.from(res.body);
        const caja = mediaBox(pdf);
        expect(caja[0]).toBe(595);
        expect(caja[1]).toBe(842);
        const texto = pdfTexto(pdf);
        expect(texto).toMatch(/HASH|abcHASH|48415348/);
        expect(texto).toMatch(/SON VEINTIDOS|Importe|496d706f727465/);
        expect(pdf.toString('latin1')).toMatch(/\/Subtype \/Image/);
    });

    test('el correo adjunta el PDF A4', async () => {
        const { generarPdfHojaA4 } = require('../../src/facturacion/print/pdfHojaA4');
        const pdf = await generarPdfHojaA4(mockComp);
        expect(mediaBox(pdf)).toEqual([595, 842]);
        const { procesarNotificacion } = require('../../src/facturacion/jobs/notificacion.worker');
        const r = await procesarNotificacion({ data: { comprobanteId: ID_COMP, email: 'a@b.pe', serie: 'F001', numero: '1' } });
        expect(r.correo.motivo).toBe('SIN_SMTP');
        const fuente = require('fs').readFileSync(require('path').join(__dirname, '../../src/facturacion/jobs/notificacion.worker.js'), 'utf8');
        expect(fuente).toMatch(/generarPdfHojaA4/);
        expect(fuente).not.toMatch(/generarPdfA4/);
    });

    test('A4 pagina cuando hay muchos items', async () => {
        const { generarPdfHojaA4 } = require('../../src/facturacion/print/pdfHojaA4');
        const items = Array.from({ length: 60 }, (_, i) => ({
            cantidad: 1, descripcion: `Item largo de prueba ${i + 1}`, precioUnitario: 10, precioTotal: 10,
        }));
        const pdf = await generarPdfHojaA4({ ...mockComp, items, totales: { gravadas: 600, igv: 0, importeTotal: 600 } });
        const paginas = (pdf.toString('latin1').match(/\/Type \/Page[^s]/g) || []).length;
        expect(paginas).toBeGreaterThan(1);
        expect(mediaBox(pdf)).toEqual([595, 842]);
    });
});

describe('M1 log de POST mozos y M2 hash hex mayusculas', () => {
    test('POST /mozos no imprime passwordWeb ni pinAcceso', async () => {
        const app = express();
        app.use(express.json());
        app.use('/api', require('../../src/controllers/mozosController'));
        const logs = [];
        const orig = console.log;
        console.log = (...args) => { logs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); };
        try {
            const res = await request(app).post('/api/mozos').send({ name: 'Nuevo', DNI: 22222222, phoneNumber: 1, passwordWeb: 'secretoAlta', pinAcceso: '123456' });
            expect(res.status).toBe(200);
        } finally {
            console.log = orig;
        }
        expect(logs.join('\n')).not.toMatch(/passwordWeb|pinAcceso|secretoAlta|123456|claveWeb1|654321/);
    });

    test('un hash scrypt con hex en mayusculas verifica la clave', () => {
        const hash = hashClaveWeb('claveMayus');
        const alto = hash.replace(/[0-9a-f]/g, (c) => c.toUpperCase()).replace('SCRYPT', 'scrypt');
        const parts = hash.split('$');
        const mayus = `scrypt$${parts[1].toUpperCase()}$${parts[2].toUpperCase()}`;
        expect(verificarClaveWeb(mayus, 'claveMayus')).toBe(true);
        expect(verificarClaveWeb(alto, 'otra')).toBe(false);
    });
});
