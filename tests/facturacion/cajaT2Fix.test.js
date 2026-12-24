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
const OTRO_ID = '507f1f77bcf86cd799439022';
const ADMIN_ID = '507f1f77bcf86cd799439033';
const ID_VENTA = '507f1f77bcf86cd7994390f1';
const ID_NC = '507f1f77bcf86cd7994390c1';

process.env.FACTURACION_CAJA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'caja-t2-fix-'));

let mockUsuario = {
    _id: USER_ID, rol: 'cajero', name: 'Caja Uno', DNI: 11111111, passwordWeb: '', pinAcceso: '123456',
    permisos: [{ permiso: 'caja-administracion', permitido: true }], ruc: RUC_EMISOR,
    permisosRegistro: { ventas: 'todos', productos: 'todos', verCosto: true },
};
let mockUsuarios = [];
let mockDocs = [];
let mockMovs = [];
let mockProductos = [];
let mockUnidades = [];
let mockLotes = [];
let mockCfg = { facturacionCaja: { modoEnvio: 'enviar' }, datosFiscales: { ruc: RUC_EMISOR, razonSocial: 'Local' }, save: async function save() { return this; }, markModified() {} };

jest.mock('../../src/facturacion/services/configuracionFiscal', () => {
    const real = jest.requireActual('../../src/facturacion/services/configuracionFiscal');
    return {
        ...real,
        obtenerConfiguracionFiscal: jest.fn(async () => ({
            emisor: { ruc: RUC_EMISOR, razonSocial: 'Local', nombreComercial: 'Local' },
            tasaIgv: 10.5,
            preciosIncluyenIGV: true,
            series: { '01': 'F001', '03': 'B001' },
            modoEnvio: mockCfg.facturacionCaja?.modoEnvio || 'enviar',
            plazoEnvioDias: 3,
        })),
        invalidarConfiguracionFiscal: jest.fn(async () => {}),
        destinoProduccion: jest.fn((env = process.env) => real.destinoProduccion(env)),
    };
});

jest.mock('../../src/database/models/configuracionSistema.model', () => ({
    obtenerConfiguracion: jest.fn(async () => mockCfg),
}));

jest.mock('../../src/database/models/mozos.model', () => {
    const modelo = function Mozos(data) { Object.assign(this, data); };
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
    modelo.findOne = jest.fn(async () => null);
    modelo.create = jest.fn(async (data) => {
        const doc = { _id: data._id || `u-${mockUsuarios.length + 1}`, activo: true, ...data };
        mockUsuarios.push(doc);
        return { ...doc, toObject: () => ({ ...doc }) };
    });
    return modelo;
});

jest.mock('../../src/repository/roles.repository', () => ({
    obtenerMozoConRol: jest.fn(async () => mockUsuario),
}));

function mockCadena(lista) {
    const api = { sort() { return api; }, skip() { return api; }, limit() { return api; }, lean: async () => lista, select() { return api; } };
    return api;
}

function mockCoincideDoc(doc, filtro = {}) {
    if (filtro.ruc && doc.ruc !== filtro.ruc) return false;
    if (filtro.tipo && doc.tipo !== filtro.tipo) return false;
    if (filtro.estado?.$in && !filtro.estado.$in.includes(doc.estado)) return false;
    if (filtro.estado?.$nin && filtro.estado.$nin.includes(doc.estado)) return false;
    if (filtro.cajero && doc.cajero !== filtro.cajero) return false;
    if (filtro.moneda && doc.moneda !== filtro.moneda) return false;
    if (filtro.fechaEmision?.$gte && new Date(doc.fechaEmision) < new Date(filtro.fechaEmision.$gte)) return false;
    if (filtro.fechaEmision?.$lt && new Date(doc.fechaEmision) >= new Date(filtro.fechaEmision.$lt)) return false;
    if (filtro['referencia.motivoCodigo'] && doc.referencia?.motivoCodigo !== filtro['referencia.motivoCodigo']) return false;
    return true;
}

jest.mock('../../src/facturacion/models/comprobante.model', () => ({
    find: jest.fn((filtro) => mockCadena(mockDocs.filter((d) => mockCoincideDoc(d, filtro)))),
    findById: jest.fn((id) => ({ lean: async () => mockDocs.find((d) => String(d._id) === String(id)) || null })),
    updateMany: jest.fn(async () => ({ modifiedCount: 0 })),
    findOneAndUpdate: jest.fn(async () => null),
}));

jest.mock('../../src/facturacion/models/movimientoCajaChica.model', () => ({
    find: jest.fn((filtro = {}) => mockCadena(mockMovs.filter((m) => {
        if (filtro.ruc && m.ruc !== filtro.ruc) return false;
        if (filtro.activo === true && m.activo === false) return false;
        if (filtro.moneda && m.moneda !== filtro.moneda) return false;
        if (filtro.vendedor && m.vendedor !== filtro.vendedor) return false;
        return true;
    }))),
    findById: jest.fn(async () => null),
    create: jest.fn(async (d) => d),
}));

jest.mock('../../src/facturacion/models/productoCaja.model', () => ({
    find: jest.fn(() => mockCadena(mockProductos)),
    findById: jest.fn((id) => ({ lean: async () => mockProductos.find((p) => String(p._id) === String(id)) || null })),
    findOne: jest.fn(async () => null),
    create: jest.fn(async (d) => d),
    countDocuments: jest.fn(async () => mockProductos.length),
}));

jest.mock('../../src/facturacion/models/clienteCaja.model', () => ({
    find: jest.fn(() => mockCadena([])),
    findById: jest.fn(() => ({ lean: async () => null })),
    findOne: jest.fn(async () => null),
    create: jest.fn(async (d) => d),
    countDocuments: jest.fn(async () => 0),
}));

jest.mock('../../src/facturacion/models/categoriaCaja.model', () => ({
    find: jest.fn(() => mockCadena([])),
    findById: jest.fn(() => ({ lean: async () => null })),
    findOne: jest.fn(async () => null),
    create: jest.fn(async (d) => d),
}));

jest.mock('../../src/facturacion/models/unidadMedida.model', () => ({
    find: jest.fn(() => mockCadena(mockUnidades)),
    findOne: jest.fn(async (f) => mockUnidades.find((u) => u.codigo === f.codigo) || null),
    create: jest.fn(async (d) => { mockUnidades.push(d); return d; }),
}));

jest.mock('../../src/facturacion/models/loteSunat.model', () => ({
    find: jest.fn(() => mockCadena(mockLotes)),
    findOne: jest.fn(async (f) => mockLotes.find((l) => (!f.ticket || l.ticket === f.ticket) && (!f.ruc || l.ruc === f.ruc)) || null),
    findOneAndUpdate: jest.fn(async () => ({})),
    updateOne: jest.fn(async () => ({})),
}));

jest.mock('../../src/database/models/plato.model', () => ({
    find: jest.fn(() => mockCadena([])),
}));

jest.mock('../../src/facturacion/services/emisionService', () => ({
    emitir: jest.fn(async (solicitud) => ({
        comprobante: { tipo: solicitud.tipo, modo: solicitud.modo, estado: 'FIRMADO' },
        cola: { encolado: solicitud.modo !== 'guardar' },
    })),
}));

jest.mock('../../src/facturacion/providers', () => ({
    obtenerProveedorFiscal: () => ({
        consultarTicket: async (ticket) => ({ aceptado: true, codigo: '0', descripcion: `Ticket ${ticket}`, ticket }),
        enviarResumen: async () => ({ ticket: 'MOCK-RC' }),
    }),
}));

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
let app;

beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api', require('../../src/facturacion/controllers/comprobanteController'));
    app.use('/api', require('../../src/facturacion/controllers/cajaT2Controller'));
    app.use('/api', require('../../src/facturacion/controllers/cajaT2bController'));
});

beforeEach(() => {
    mockUsuario = {
        _id: USER_ID, rol: 'cajero', name: 'Caja Uno', DNI: 11111111, passwordWeb: '', pinAcceso: '123456',
        permisos: [
            { permiso: 'caja-administracion', permitido: true },
            { permiso: 'caja-catalogo', permitido: true },
            { permiso: 'caja-cobro', permitido: true },
            { permiso: 'caja-caja', permitido: true },
            { permiso: 'caja-inicio', permitido: true },
            { permiso: 'caja-comprobantes', permitido: true },
            { permiso: 'caja-reportes', permitido: true },
        ],
        ruc: RUC_EMISOR,
        permisosRegistro: { ventas: 'todos', productos: 'todos', verCosto: true },
    };
    mockUsuarios = [
        { ...mockUsuario },
        { _id: OTRO_ID, name: 'Otro', ruc: RUC_EMISOR, rol: 'cajero', permisos: [], activo: true, DNI: 22222222, passwordWeb: 'secreto', pinAcceso: '654321' },
        { _id: ADMIN_ID, name: 'AdminLocal', ruc: '', rol: 'admin', permisos: [], activo: true, DNI: 33333333, passwordWeb: 'adminclave', pinAcceso: '111111' },
    ];
    mockDocs = [];
    mockMovs = [];
    mockProductos = [{ _id: 'p1', ruc: RUC_EMISOR, codigo: 'P1', nombre: 'Ceviche', costo: 8, precio: 22, activo: true }];
    mockUnidades = [];
    mockLotes = [];
    mockCfg.facturacionCaja = { modoEnvio: 'enviar' };
    process.env.SUNAT_AMBIENTE = 'beta';
});

function sesion(consulta, { rol = 'cajero', permisos } = {}) {
    const token = jwt.sign({
        id: USER_ID, name: 'Caja Uno', rol,
        permisos: permisos || mockUsuario.permisos.map((p) => p.permiso),
    }, process.env.JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

function sinSecretos(body) {
    const texto = JSON.stringify(body);
    expect(texto).not.toMatch(/passwordWeb|pinAcceso|"DNI"|pushToken|claveNueva|secreto|adminclave/);
}

describe('S1 secretos en alta y edicion', () => {
    test('POST y PUT de usuarios no devuelven clave PIN ni DNI', async () => {
        const alta = await sesion(request(app).post('/api/facturacion/usuarios').send({
            name: 'Nuevo', DNI: 44444444, phoneNumber: 999111222, password: 'claveNueva',
            permisos: ['caja-caja'],
        }));
        expect(alta.status).toBe(201);
        sinSecretos(alta.body);
        const ed = await sesion(request(app).put(`/api/facturacion/usuarios/${OTRO_ID}`).send({ name: 'Otro Editado' }));
        expect(ed.status).toBe(200);
        sinSecretos(ed.body);
    });
});

describe('S2 clave hasheada', () => {
    test('cambiar clave no guarda passwordWeb en claro', async () => {
        const ok = await sesion(request(app).post('/api/facturacion/perfil/clave').send({ actual: '11111111', nueva: 'claveNueva1' }));
        expect(ok.status).toBe(200);
        expect(mockUsuario.passwordWeb).not.toBe('claveNueva1');
        expect(String(mockUsuario.passwordWeb)).toMatch(/^scrypt\$/);
        expect(JSON.stringify(ok.body)).not.toContain('claveNueva1');
    });
});

describe('S3 alta no crea admin', () => {
    test('POST usuarios con rol admin responde 422', async () => {
        const res = await sesion(request(app).post('/api/facturacion/usuarios').send({
            name: 'Falso Admin', DNI: 55555555, phoneNumber: 999111222, rol: 'admin',
        }));
        expect(res.status).toBe(422);
        expect(res.body.codigo).toBe('ROL_INVALIDO');
    });
});

describe('S4 alta no otorga permisos ajenos', () => {
    test('no asigna caja-proveedor si el creador no lo tiene', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-administracion', permitido: true }];
        const res = await sesion(request(app).post('/api/facturacion/usuarios').send({
            name: 'Escalado', DNI: 66666666, phoneNumber: 999111222, permisos: ['caja-proveedor'],
        }), { permisos: ['caja-administracion'] });
        expect(res.status).toBe(403);
        expect(res.body.codigo).toBe('PERMISO_AJENO');
    });
});

describe('S5 fichas sin RUC', () => {
    test('PUT y DELETE del admin local sin RUC responden 404', async () => {
        const put = await sesion(request(app).put(`/api/facturacion/usuarios/${ADMIN_ID}`).send({ name: 'Hack' }));
        expect(put.status).toBe(404);
        const del = await sesion(request(app).delete(`/api/facturacion/usuarios/${ADMIN_ID}`));
        expect(del.status).toBe(404);
    });
});

describe('S6 y T2-02 SUNAT solo beta en emision baja y NC', () => {
    test('emitir baja y NC en produccion responden 422 SUNAT_SOLO_BETA', async () => {
        process.env.SUNAT_AMBIENTE = 'produccion';
        const { emitir } = jest.requireActual('../../src/facturacion/services/emisionService');
        await expect(emitir({
            tipo: '03', modo: 'enviar',
            items: [{ descripcion: 'X', cantidad: 1, precioUnitario: 10, tipoAfectacionIgv: '10' }],
            cliente: { tipoDoc: '0', numDoc: '-', nombre: 'CLIENTES VARIOS' },
        }, {
            obtenerConfig: async () => ({
                emisor: { ruc: '20131312955', razonSocial: 'Local' },
                tasaIgv: 10.5, preciosIncluyenIGV: true, series: { '03': 'B001' }, plazoEnvioDias: 3,
            }),
        })).rejects.toMatchObject({ codigo: 'SUNAT_SOLO_BETA', statusCode: 422 });

        const { comunicarBaja } = jest.requireActual('../../src/facturacion/services/bajaService');
        await expect(comunicarBaja({ comprobanteId: ID_VENTA, motivo: 'error de emision' }, {
            Modelo: { findById: async () => ({ _id: ID_VENTA, tipo: '01', estado: 'ACEPTADO', fechaEmision: new Date(), ruc: RUC_EMISOR, emisor: { ruc: RUC_EMISOR, razonSocial: 'L' }, serie: 'F001', numero: '00000001' }) },
        })).rejects.toMatchObject({ codigo: 'SUNAT_SOLO_BETA' });

        const { emitirNotaCredito } = jest.requireActual('../../src/facturacion/services/notaCreditoService');
        await expect(emitirNotaCredito({
            comprobanteOrigenId: ID_VENTA, motivoCodigo: '01', sustento: 'anulacion de prueba',
        }, {
            Modelo: { findById: async () => ({ _id: ID_VENTA, tipo: '01', estado: 'ACEPTADO', receptor: { nombre: 'ACME SAC' }, ruc: RUC_EMISOR }) },
        })).rejects.toMatchObject({ codigo: 'SUNAT_SOLO_BETA' });

        const { procesarFirmarEnviar } = require('../../src/facturacion/jobs/firmarEnviar.worker');
        await expect(procesarFirmarEnviar(
            { data: { comprobanteId: ID_VENTA, idCompleto: 'B001-1' } },
            { Modelo: { findById: async () => ({ estado: 'FIRMADO', envio: {}, save: async () => {} }) }, proveedor: { emitir: async () => ({ codigo: '0' }), nombre: 'mock' } },
        )).rejects.toMatchObject({ codigo: 'SUNAT_SOLO_BETA' });
    });
});

describe('S7 auto permisosRegistro', () => {
    test('el propio usuario no cambia permisosRegistro', async () => {
        const res = await sesion(request(app).put(`/api/facturacion/usuarios/${USER_ID}`).send({
            permisosRegistro: { verCosto: true, productos: 'todos' },
        }));
        expect(res.status).toBe(403);
        expect(res.body.codigo).toBe('PERMISO_PROPIO');
    });
});

describe('S8 y T2-01 GET empresa RUC ajeno', () => {
    test('GET empresa con RUC ajeno responde 403 RUC_AJENO', async () => {
        mockUsuario.ruc = RUC_OTRO;
        const res = await sesion(request(app).get('/api/facturacion/empresa'));
        expect(res.status).toBe(403);
        expect(res.body.codigo).toBe('RUC_AJENO');
    });
});

describe('S9 formulas Excel', () => {
    test('libroExcel escapa celdas que empiezan por igual', async () => {
        const { libroExcel } = require('../../src/facturacion/services/archivosCaja');
        const buf = await libroExcel('t', ['nombre'], [['=HYPERLINK("http://x")']]);
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(buf);
        const valor = wb.worksheets[0].getRow(2).getCell(1).value;
        expect(String(valor?.text || valor)).not.toMatch(/^=HYPERLINK/);
        expect(String(valor?.text || valor)).toContain('HYPERLINK');
    });
});

describe('S10 y T2-03 registro productos y ventas', () => {
    test('PUT importar y emitir respetan prohibir', async () => {
        mockUsuario.permisosRegistro = { productos: 'prohibir', ventas: 'prohibir', verCosto: true };
        const put = await sesion(request(app).put('/api/facturacion/productos/p1').send({ precio: 1 }));
        expect(put.status).toBe(403);
        const ExcelJS2 = ExcelJS;
        const wb = new ExcelJS2.Workbook();
        const ws = wb.addWorksheet('p');
        ws.addRow(['codigo', 'nombre', 'unidad', 'precio']);
        ws.addRow(['Z1', 'Prod', 'NIU', 1]);
        const buf = Buffer.from(await wb.xlsx.writeBuffer());
        const imp = await sesion(request(app).post('/api/facturacion/productos/importar').attach('archivo', buf, 'p.xlsx'));
        expect(imp.status).toBe(403);
        const emitir = await sesion(request(app).post('/api/facturacion/comprobantes').send({ tipo: '03', items: [] }));
        expect(emitir.status).toBe(403);
    });

    test('GET perfil lo lee una sesion de solo reportes', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-reportes', permitido: true }];
        const res = await sesion(request(app).get('/api/facturacion/perfil'), { permisos: ['caja-reportes'] });
        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Caja Uno');
        sinSecretos(res.body);
    });

    test('GET perfil lo lee cualquier sesion de caja autenticada', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-guias', permitido: true }];
        mockUsuario.nombres = 'Ana';
        mockUsuario.apellidos = 'Perez';
        mockUsuario.email = 'caja@ejemplo.test';
        const guias = await sesion(request(app).get('/api/facturacion/perfil'), { permisos: ['caja-guias'] });
        expect(guias.status).toBe(200);
        expect(guias.body).toEqual(expect.objectContaining({
            id: USER_ID, name: 'Caja Uno', nombres: 'Ana', apellidos: 'Perez',
            email: 'caja@ejemplo.test', fotoUrl: '', ruc: RUC_EMISOR,
        }));
        sinSecretos(guias.body);

        mockUsuario.permisos = [{ permiso: 'caja-otro', permitido: true }];
        const sinSeccion = await sesion(request(app).get('/api/facturacion/perfil'), { permisos: ['caja-otro'] });
        expect(sinSeccion.status).toBe(200);
        expect(sinSeccion.body.name).toBe('Caja Uno');
        sinSecretos(sinSeccion.body);

        const sinToken = await request(app).get('/api/facturacion/perfil');
        expect(sinToken.status).toBe(401);
    });
});

describe('S11 costo oculto', () => {
    test('GET productos omite costo si verCosto es falso', async () => {
        mockUsuario.permisosRegistro = { verCosto: false, productos: 'todos' };
        const lista = await sesion(request(app).get('/api/facturacion/productos'));
        expect(lista.status).toBe(200);
        expect(lista.body.docs[0].costo).toBeUndefined();
        const uno = await sesion(request(app).get('/api/facturacion/productos/p1'));
        expect(uno.status).toBe(200);
        expect(uno.body.costo).toBeUndefined();
    });
});

describe('S12 ticket RC de otro RUC', () => {
    test('consultar ticket sin lote propio responde 404 y no llama a SUNAT', async () => {
        mockLotes = [{ ticket: 'T-AJENO', ruc: RUC_OTRO, tipo: 'RC' }];
        const { consultarTicketResumen } = require('../../src/facturacion/services/resumenCaja');
        let llamado = false;
        await expect(consultarTicketResumen({ ticket: 'T-AJENO', ruc: RUC_EMISOR }, {
            proveedor: { consultarTicket: async () => { llamado = true; return { aceptado: true }; } },
            Lote: { findOne: async (f) => mockLotes.find((l) => l.ticket === f.ticket && l.ruc === f.ruc) || null },
        })).rejects.toMatchObject({ statusCode: 404 });
        expect(llamado).toBe(false);
    });
});

describe('S13 modoEnvio de empresa', () => {
    test('si el body omite modo usa modoEnvio guardar', async () => {
        mockCfg.facturacionCaja.modoEnvio = 'guardar';
        const { emitir } = jest.requireActual('../../src/facturacion/services/emisionService');
        let encolado = false;
        const resultado = await emitir({
            tipo: '03',
            items: [{ descripcion: 'X', cantidad: 1, precioUnitario: 10.5, tipoAfectacionIgv: '10' }],
            cliente: { tipoDoc: '0', numDoc: '-', nombre: 'CLIENTES VARIOS' },
            pagos: [{ medio: 'efectivo', monto: 10.5 }],
            imprimir: false,
        }, {
            obtenerConfig: async () => ({
                emisor: { ruc: '20131312955', razonSocial: 'Local' },
                tasaIgv: 10.5, preciosIncluyenIGV: true, series: { '03': 'B001' }, modoEnvio: 'guardar', plazoEnvioDias: 3,
            }),
            Modelo: {
                findOne: () => ({ select: () => ({ lean: async () => null }) }),
                create: async (arr) => arr.map((d, i) => ({ ...d, _id: `c${i}` })),
                updateOne: async () => ({}),
            },
            SerieModelo: { findOneAndUpdate: async () => ({ ultimoNumero: 1, serie: 'B001' }) },
            encolar: async () => { encolado = true; return { encolado: true, jobId: 'x' }; },
            firmar: async () => ({ hash: 'h', xml: {}, qr: 'q' }),
        });
        expect(encolado).toBe(false);
        expect(resultado.cola.motivo).toBe('SOLO_GUARDAR');
        expect(resultado.comprobante.estado).toBe('EMITIDO_LOCAL');
    });
});

describe('S14 doble resumen', () => {
    test('el segundo envio concurrente no reenvia las mismas boletas', async () => {
        const { enviarResumenDelDia } = require('../../src/facturacion/services/resumenCaja');
        const docs = [{ _id: 'b1', tipo: '03', ruc: RUC_EMISOR, estado: 'FIRMADO', envio: {}, idCompleto: 'B001-1', fechaEmision: new Date(), totales: {}, receptor: {}, items: [], emisor: { ruc: RUC_EMISOR } }];
        let envios = 0;
        const Modelo = {
            find: () => ({ sort: () => ({ lean: async () => docs.filter((d) => !d.envio?.ticket && !d.envio?.resumenEnCurso) }) }),
            findOneAndUpdate: async (filtro, upd) => {
                const d = docs.find((x) => String(x._id) === String(filtro._id) && !x.envio?.resumenEnCurso && !x.envio?.ticket);
                if (!d) return null;
                d.envio = { ...(d.envio || {}), resumenEnCurso: true };
                return d;
            },
            updateMany: async () => ({ modifiedCount: 1 }),
        };
        const deps = {
            Modelo,
            Lote: { findOneAndUpdate: async () => ({}) },
            obtenerConfig: async () => ({ emisor: { ruc: RUC_EMISOR, razonSocial: 'Local' } }),
            reservar: async () => ({ id: `RC-${envios + 1}` }),
            firmar: (xml) => ({ xml }),
            guardarXmlLote: () => 'x.xml',
            proveedor: { enviarResumen: async () => { envios += 1; return { ticket: `T${envios}` }; } },
        };
        const [a, b] = await Promise.allSettled([
            enviarResumenDelDia({ fecha: '2026-12-22', ruc: RUC_EMISOR }, deps),
            enviarResumenDelDia({ fecha: '2026-12-22', ruc: RUC_EMISOR }, deps),
        ]);
        const ok = [a, b].filter((x) => x.status === 'fulfilled');
        expect(ok).toHaveLength(1);
        expect(envios).toBe(1);
    });
});

describe('S15 notificaciones sin rutas', () => {
    test('GET notificaciones no incluye xml.ruta ni cdr.ruta', async () => {
        mockDocs = [{
            _id: 'n1', ruc: RUC_EMISOR, tipo: '03', serie: 'B001', numero: '00000002', idCompleto: 'B001-00000002',
            estado: 'EMITIDO_LOCAL', fechaEmision: new Date(), receptor: { nombre: 'X' }, totales: { importeTotal: 10 },
            xml: { ruta: 'E:/secreto/xml.xml' }, cdr: { ruta: 'E:/secreto/cdr.xml' },
        }];
        const res = await sesion(request(app).get('/api/facturacion/notificaciones'), { permisos: ['caja-inicio'] });
        expect(res.status).toBe(200);
        expect(JSON.stringify(res.body)).not.toContain('secreto');
        expect(res.body.docs[0].xml).toBeUndefined();
        expect(res.body.docs[0].cdr).toBeUndefined();
    });
});

describe('T2-04 NC 01 fuera de filtro', () => {
    test('venta anulada por NC 01 de otro dia no entra al cobrado', async () => {
        mockDocs = [
            {
                _id: ID_VENTA, ruc: RUC_EMISOR, tipo: '03', serie: 'B001', numero: '00000001', idCompleto: 'B001-00000001',
                estado: 'ACEPTADO', cajero: 'Ana', moneda: 'PEN', fechaEmision: new Date('2026-12-22T15:00:00-05:00'),
                totales: { importeTotal: 80 }, formaPago: { montoPendiente: 0 }, mediosPago: [{ medio: 'efectivo', monto: 80 }],
            },
            {
                _id: ID_NC, ruc: RUC_EMISOR, tipo: '07', serie: 'BC01', numero: '00000002', idCompleto: 'BC01-00000002',
                estado: 'ACEPTADO', cajero: 'Luis', moneda: 'PEN', fechaEmision: new Date('2026-12-23T10:00:00-05:00'),
                totales: { importeTotal: 80 }, formaPago: { montoPendiente: 0 }, mediosPago: [{ medio: 'efectivo', monto: 80 }],
                referencia: { motivoCodigo: '01', comprobante: ID_VENTA, serie: 'B001', numero: '00000001' },
            },
        ];
        const res = await sesion(request(app).get('/api/facturacion/caja-chica/matriz').query({
            desde: '2026-12-22', hasta: '2026-12-22', moneda: 'PEN',
        }));
        expect(res.status).toBe(200);
        expect(res.body.cobrado).toBe(0);
        expect(res.body.filas.boletas.efectivo).toBe(0);
    });
});

describe('T2-05 moneda y vendedor', () => {
    test('matriz sin moneda no mezcla USD y liquidacion filtra vendedor', async () => {
        mockDocs = [
            {
                _id: 'pen', ruc: RUC_EMISOR, tipo: '03', estado: 'ACEPTADO', cajero: 'Ana', moneda: 'PEN',
                fechaEmision: new Date('2026-12-22T15:00:00-05:00'),
                totales: { importeTotal: 10 }, formaPago: { montoPendiente: 0 }, mediosPago: [{ medio: 'efectivo', monto: 10 }],
            },
            {
                _id: 'usd', ruc: RUC_EMISOR, tipo: '03', estado: 'ACEPTADO', cajero: 'Ana', moneda: 'USD',
                fechaEmision: new Date('2026-12-22T16:00:00-05:00'),
                totales: { importeTotal: 34 }, formaPago: { montoPendiente: 0 }, mediosPago: [{ medio: 'efectivo', monto: 34 }],
            },
        ];
        const matriz = await sesion(request(app).get('/api/facturacion/caja-chica/matriz').query({ desde: '2026-12-22', hasta: '2026-12-23' }));
        expect(matriz.body.cobrado).toBe(10);
        expect(matriz.body.moneda).toBe('PEN');
        mockMovs = [
            { ruc: RUC_EMISOR, tipo: 'INGRESO', monto: 20, moneda: 'PEN', vendedor: 'Luis', activo: true, fecha: new Date('2026-12-22') },
            { ruc: RUC_EMISOR, tipo: 'INGRESO', monto: 5, moneda: 'PEN', vendedor: 'Ana', activo: true, fecha: new Date('2026-12-22') },
        ];
        const liq = await sesion(request(app).get('/api/facturacion/caja-chica/liquidacion').query({
            desde: '2026-12-22', hasta: '2026-12-23', vendedor: 'Ana', moneda: 'PEN',
        }));
        expect(liq.body.ingresos).toBe(5);
    });
});

describe('T2-06 firmar sin certificado y modo vacio', () => {
    test('firmar sin CERT_PATH no devuelve exito y modo vacio es MODO_INVALIDO', async () => {
        const prev = process.env.CERT_PATH;
        delete process.env.CERT_PATH;
        const { emitir } = jest.requireActual('../../src/facturacion/services/emisionService');
        await expect(emitir({
            tipo: '03', modo: 'firmar',
            items: [{ descripcion: 'X', cantidad: 1, precioUnitario: 10.5, tipoAfectacionIgv: '10' }],
            cliente: { tipoDoc: '0', numDoc: '-', nombre: 'CLIENTES VARIOS' },
            pagos: [{ medio: 'efectivo', monto: 10.5 }],
        }, {
            obtenerConfig: async () => ({
                emisor: { ruc: '20131312955', razonSocial: 'Local' },
                tasaIgv: 10.5, preciosIncluyenIGV: true, series: { '03': 'B001' }, plazoEnvioDias: 3,
            }),
        })).rejects.toMatchObject({ codigo: 'CERTIFICADO_AUSENTE' });
        await expect(emitir({
            tipo: '03', modo: '',
            items: [{ descripcion: 'X', cantidad: 1, precioUnitario: 10.5, tipoAfectacionIgv: '10' }],
        })).rejects.toMatchObject({ codigo: 'MODO_INVALIDO' });
        if (prev) process.env.CERT_PATH = prev;
    });
});

describe('T2-07 unidades fusionadas', () => {
    test('editar NIU no borra ZZ del catalogo', async () => {
        mockUnidades = [{ codigo: 'NIU', nombre: 'Unidad editada', simbolo: 'u', activo: true }];
        const res = await sesion(request(app).get('/api/facturacion/unidades'));
        expect(res.status).toBe(200);
        const codigos = res.body.docs.map((u) => u.codigo);
        expect(codigos).toContain('NIU');
        expect(codigos).toContain('ZZ');
        expect(res.body.docs.find((u) => u.codigo === 'NIU').nombre).toBe('Unidad editada');
    });
});

describe('T2-08 multer tamano', () => {
    test('archivo mayor a 2 MiB responde 422 ARCHIVO_GRANDE', async () => {
        const grande = Buffer.alloc(2 * 1024 * 1024 + 10, 1);
        grande[0] = 0x50; grande[1] = 0x4b;
        const res = await sesion(request(app).post('/api/facturacion/clientes/importar').attach('archivo', grande, 'g.xlsx'));
        expect(res.status).toBe(422);
        expect(res.body.codigo).toBe('ARCHIVO_GRANDE');
        const logo = Buffer.alloc(2 * 1024 * 1024 + 10, 1);
        const logoRes = await sesion(request(app).post('/api/facturacion/empresa/logo').attach('archivo', logo, 'l.png'));
        expect(logoRes.status).toBe(422);
        expect(logoRes.body.codigo).toBe('ARCHIVO_GRANDE');
    });
});

describe('T2-09 pruebas T2b bajo 5s', () => {
    test('catalogo 701 filas y excel de ranking terminan en menos de 5s', async () => {
        const inicio = Date.now();
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('c');
        ws.addRow(['tipoDoc', 'numDoc', 'nombre']);
        for (let i = 0; i < 701; i += 1) ws.addRow(['1', String(10000000 + i), `N${i}`]);
        const buf = Buffer.from(await wb.xlsx.writeBuffer());
        const tope = await sesion(request(app).post('/api/facturacion/clientes/importar').attach('archivo', buf, 'm.xlsx'));
        expect(tope.status).toBe(422);
        const excel = await sesion(request(app).get('/api/facturacion/rankings/clientes/excel').query({ desde: '2026-12-22', hasta: '2026-12-23' }));
        expect(excel.status).toBe(200);
        expect(Date.now() - inicio).toBeLessThan(5000);
    });
});
