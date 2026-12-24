const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const RUC_EMISOR = '20100000001';
const RUC_OTRO = '20900000009';
const USER_ID = '507f1f77bcf86cd799439011';
const ID_FACTURA = '507f1f77bcf86cd7994390f1';
const ID_BOLETA = '507f1f77bcf86cd7994390b1';
const ID_NC = '507f1f77bcf86cd7994390c1';
const ID_AJENO = '507f1f77bcf86cd7994390aa';

const mockDocs = [
    {
        _id: ID_FACTURA, ruc: RUC_EMISOR, tipo: '01', serie: 'F001', numero: '00000001', idCompleto: 'F001-00000001',
        estado: 'ACEPTADO', cajero: 'Ana', fechaEmision: new Date('2026-12-22T15:00:00-05:00'),
        receptor: { nombre: 'ACME SAC', numDoc: '20100000002', email: 'cliente@ejemplo.test', celular: '999111222' },
        totales: { importeTotal: 110.5, gravadas: 100, igv: 10.5 }, envio: {},
    },
    {
        _id: ID_BOLETA, ruc: RUC_EMISOR, tipo: '03', serie: 'B001', numero: '00000002', idCompleto: 'B001-00000002',
        estado: 'EMITIDO_LOCAL', cajero: 'Luis', fechaEmision: new Date('2026-12-22T16:00:00-05:00'),
        receptor: { nombre: 'CLIENTES VARIOS', numDoc: '-' },
        totales: { importeTotal: 22.1, gravadas: 20, igv: 2.1 }, envio: {},
    },
    {
        _id: ID_NC, ruc: RUC_EMISOR, tipo: '07', serie: 'FC01', numero: '00000003', idCompleto: 'FC01-00000003',
        estado: 'ACEPTADO', cajero: 'Ana', fechaEmision: new Date('2026-12-22T17:00:00-05:00'),
        receptor: { nombre: 'ACME SAC', numDoc: '20100000002' },
        totales: { importeTotal: 11.05, gravadas: 10, igv: 1.05 },
        referencia: { tipo: '01', serie: 'F001', numero: '00000001' }, envio: {},
    },
    {
        _id: ID_AJENO, ruc: RUC_OTRO, tipo: '01', serie: 'F009', numero: '00000009', idCompleto: 'F009-00000009',
        estado: 'ACEPTADO', cajero: 'Otro', fechaEmision: new Date('2026-12-22T12:00:00-05:00'),
        receptor: { nombre: 'Ajeno', numDoc: '20900000009' },
        totales: { importeTotal: 999, gravadas: 900, igv: 99 }, envio: {},
    },
];

let mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [], ruc: '' };
let mockLotes = [];
let mockEmitirArgs = null;
let mockNcArgs = null;
let mockBajaArgs = null;
let mockResumenArgs = null;

jest.mock('../../src/facturacion/services/configuracionFiscal', () => ({
    obtenerConfiguracionFiscal: jest.fn(async () => ({
        emisor: { ruc: RUC_EMISOR, razonSocial: 'Local', nombreComercial: 'Local', direccion: '', telefono: '' },
        tasaIgv: 10.5,
        preciosIncluyenIGV: true,
        afectacionCortesia: '10',
        series: { '01': 'F001', '03': 'B001' },
    })),
    faltantesEnvioProduccion: jest.fn(() => []),
    destinoProduccion: jest.fn(() => false),
    invalidarConfiguracionFiscal: jest.fn(),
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
    if (filtro.estado && typeof filtro.estado === 'string' && doc.estado !== filtro.estado) return false;
    if (filtro.estado?.$in && !filtro.estado.$in.includes(doc.estado)) return false;
    if (filtro.estado?.$nin && filtro.estado.$nin.includes(doc.estado)) return false;
    if (filtro.cajero && doc.cajero !== filtro.cajero) return false;
    if (filtro.fechaEmision?.$gte && new Date(doc.fechaEmision) < new Date(filtro.fechaEmision.$gte)) return false;
    if (filtro.fechaEmision?.$lt && new Date(doc.fechaEmision) >= new Date(filtro.fechaEmision.$lt)) return false;
    if (filtro.fechaEmision?.$lte && new Date(doc.fechaEmision) > new Date(filtro.fechaEmision.$lte)) return false;
    if (filtro['referencia.tipo'] && doc.referencia?.tipo !== filtro['referencia.tipo']) return false;
    return true;
}

function mockCadena(lista) {
    const api = {
        sort() { return api; },
        skip() { return api; },
        limit() { return api; },
        select() { return api; },
        lean: async () => lista,
    };
    return api;
}

jest.mock('../../src/facturacion/models/comprobante.model', () => ({
    find: jest.fn((filtro) => mockCadena(mockDocs.filter((d) => mockCoincide(d, filtro)))),
    findById: jest.fn((id) => {
        const doc = mockDocs.find((d) => String(d._id) === String(id)) || null;
        return {
            lean: async () => doc,
            then: (resolve, reject) => Promise.resolve(doc).then(resolve, reject),
        };
    }),
    countDocuments: jest.fn(async (filtro) => mockDocs.filter((d) => mockCoincide(d, filtro)).length),
}));

jest.mock('../../src/facturacion/models/loteSunat.model', () => ({
    find: jest.fn((filtro) => mockCadena(mockLotes.filter((l) => !filtro.ruc || l.ruc === filtro.ruc))),
    findOne: jest.fn(async (filtro) => mockLotes.find((l) => (!filtro.ticket || l.ticket === filtro.ticket) && (!filtro.ruc || l.ruc === filtro.ruc)) || null),
    findOneAndUpdate: jest.fn(async () => ({})),
    updateOne: jest.fn(async () => ({})),
}));

jest.mock('../../src/facturacion/services/correlativoEnvio', () => ({
    reservarEnvio: jest.fn(async () => ({ id: 'RC-20261222-1', numero: 1 })),
}));

jest.mock('../../src/facturacion/services/emisionService', () => ({
    emitir: jest.fn(async (solicitud) => {
        mockEmitirArgs = solicitud;
        return {
            comprobante: {
                tipo: solicitud.tipo,
                totales: { gravadas: 100, igv: 10.5, importeTotal: 110.5, precioVenta: 110.5 },
                porcentajeIgv: 10.5,
                estado: solicitud.modo === 'guardar' ? 'EMITIDO_LOCAL' : 'FIRMADO',
            },
            cola: { encolado: solicitud.modo !== 'guardar' && solicitud.modo !== 'firmar' },
        };
    }),
}));

jest.mock('../../src/facturacion/services/notaCreditoService', () => ({
    emitirNotaCredito: jest.fn(async (solicitud) => {
        mockNcArgs = solicitud;
        return { nc: { tipo: '07', referencia: { motivoCodigo: solicitud.motivoCodigo } } };
    }),
}));

jest.mock('../../src/facturacion/services/bajaService', () => ({
    comunicarBaja: jest.fn(async (solicitud) => {
        mockBajaArgs = solicitud;
        return { id: 'RA-20261222-1', ticket: 'MOCK-RA', estado: 'BAJA_PENDIENTE' };
    }),
}));

jest.mock('../../src/facturacion/services/autorizarSupervisor', () => ({
    autorizarSupervisor: jest.fn(async () => ({ supervisorId: 's1' })),
}));

jest.mock('../../src/facturacion/jobs/notificacion.worker', () => ({
    encolarNotificacion: jest.fn(async (datos) => ({
        encolado: false,
        correo: { enviado: false, motivo: 'SIN_SMTP' },
        whatsapp: datos.telefono ? `https://wa.me/51${datos.telefono}` : null,
    })),
    enlaceWhatsapp: jest.fn(({ telefono }) => `https://wa.me/51${telefono}`),
}));

jest.mock('../../src/facturacion/providers', () => ({
    obtenerProveedorFiscal: () => ({
        consultarEstado: async ({ serie, numero }) => ({
            aceptado: true, codigo: '0', descripcion: `Comprobante ${serie}-${numero} aceptado`,
        }),
        consultarTicket: async (ticket) => ({ aceptado: true, codigo: '0', descripcion: `Ticket ${ticket}`, ticket }),
        enviarResumen: async () => ({ ticket: 'MOCK-RC-1' }),
    }),
}));

let app;

beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api', require('../../src/facturacion/controllers/comprobanteController'));
    app.use('/api', require('../../src/facturacion/controllers/operacionController'));
    app.use('/api', require('../../src/facturacion/controllers/cajaT2Controller'));
});

beforeEach(() => {
    mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [], ruc: '' };
    mockLotes = [{ ruc: RUC_EMISOR, tipo: 'RC', codigo: 'RC-20261222-1', ticket: 'T-1', estado: 'EN_PROCESO', fechaReferencia: '2026-12-22' }];
    mockEmitirArgs = null;
    mockNcArgs = null;
    mockBajaArgs = null;
    mockResumenArgs = null;
});

function sesion(consulta, { rol = 'cajero', permisos = [] } = {}) {
    const token = jwt.sign({ id: USER_ID, name: 'Caja', rol, permisos }, process.env.JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

describe('dashboard', () => {
    test('neto del día resta NC y no mezcla otro RUC', async () => {
        mockUsuario.ruc = RUC_EMISOR;
        mockUsuario.permisos = [{ permiso: 'caja-inicio', permitido: true }];
        const res = await sesion(request(app).get('/api/facturacion/dashboard').query({ periodo: 'dia', desde: '2026-12-22', hasta: '2026-12-23' }), { permisos: ['caja-inicio'] });
        expect(res.status).toBe(200);
        expect(res.body.neto).toBe(121.55);
        expect(res.body.indicadores.facturas.total).toBe(110.5);
        expect(res.body.indicadores.boletas.total).toBe(22.1);
        expect(res.body.indicadores.notasCredito.total).toBe(11.05);
        expect(res.body.pendientesSunat).toBe(1);
    });

    test('filtra por vendedor', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-inicio', permitido: true }];
        const res = await sesion(request(app).get('/api/facturacion/dashboard').query({ vendedor: 'Ana', desde: '2026-12-22', hasta: '2026-12-23' }), { permisos: ['caja-inicio'] });
        expect(res.status).toBe(200);
        expect(res.body.neto).toBe(99.45);
        expect(res.body.indicadores.boletas.cantidad).toBe(0);
    });

    test('sin caja-inicio responde 403', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-cobro', permitido: true }];
        const res = await sesion(request(app).get('/api/facturacion/dashboard'), { permisos: ['caja-cobro'] });
        expect(res.status).toBe(403);
    });
});

describe('notificaciones de pendientes', () => {
    test('cuenta y lista solo pendientes de envío', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-inicio', permitido: true }];
        const conteo = await sesion(request(app).get('/api/facturacion/notificaciones/conteo'), { permisos: ['caja-inicio'] });
        expect(conteo.status).toBe(200);
        expect(conteo.body.pendientes).toBe(1);
        const lista = await sesion(request(app).get('/api/facturacion/notificaciones'), { permisos: ['caja-inicio'] });
        expect(lista.status).toBe(200);
        expect(lista.body.docs).toHaveLength(1);
        expect(lista.body.docs[0].idCompleto).toBe('B001-00000002');
    });
});

describe('acciones por fila', () => {
    beforeEach(() => {
        mockUsuario.permisos = [{ permiso: 'caja-comprobantes', permitido: true }];
    });

    test('verificar en SUNAT usa el proveedor mock y no sale a red', async () => {
        const res = await sesion(request(app).post(`/api/facturacion/comprobantes/${ID_FACTURA}/verificar-sunat`), { permisos: ['caja-comprobantes'] });
        expect(res.status).toBe(200);
        expect(res.body.codigo).toBe('0');
        expect(res.body.idCompleto).toBe('F001-00000001');
    });

    test('WhatsApp devuelve enlace wa.me', async () => {
        const res = await sesion(request(app).post(`/api/facturacion/comprobantes/${ID_FACTURA}/whatsapp`), { permisos: ['caja-comprobantes'] }).send({ telefono: '999111222' });
        expect(res.status).toBe(200);
        expect(res.body.whatsapp).toMatch(/^https:\/\/wa\.me\/51/);
    });

    test('correo exige email', async () => {
        const res = await sesion(request(app).post(`/api/facturacion/comprobantes/${ID_FACTURA}/correo`), { permisos: ['caja-comprobantes'] }).send({});
        expect(res.status).toBe(422);
    });

    test('baja de NC de factura llama comunicarBaja', async () => {
        const res = await sesion(request(app).post('/api/facturacion/bajas'), { permisos: ['caja-comprobantes'] }).send({
            comprobanteId: ID_NC, motivo: 'Error en el cliente', pinSupervisor: '123456',
        });
        expect(res.status).toBe(202);
        expect(mockBajaArgs.comprobanteId).toBe(ID_NC);
    });

    test('documento de otro RUC responde 404', async () => {
        mockUsuario.ruc = RUC_EMISOR;
        const res = await sesion(request(app).post(`/api/facturacion/comprobantes/${ID_AJENO}/verificar-sunat`), { permisos: ['caja-comprobantes'] });
        expect(res.status).toBe(404);
    });
});

describe('resumen diario', () => {
    beforeEach(() => {
        mockUsuario.permisos = [{ permiso: 'caja-comprobantes', permitido: true }];
    });

    test('lista pendientes del día', async () => {
        const res = await sesion(request(app).get('/api/facturacion/resumenes/pendientes').query({ fecha: '2026-12-22' }), { permisos: ['caja-comprobantes'] });
        expect(res.status).toBe(200);
        expect(res.body.docs[0].tipo).toBe('03');
    });

    test('envía el resumen y devuelve ticket', async () => {
        const res = await sesion(request(app).post('/api/facturacion/resumenes'), { permisos: ['caja-comprobantes'] }).send({ fecha: '2026-12-22' });
        expect(res.status).toBe(202);
        expect(res.body.ticket).toBeTruthy();
    });

    test('consulta ticket e historial', async () => {
        const ticket = await sesion(request(app).post('/api/facturacion/resumenes/ticket'), { permisos: ['caja-comprobantes'] }).send({ ticket: 'T-1' });
        expect(ticket.status).toBe(200);
        expect(ticket.body.codigo).toBe('0');
        const hist = await sesion(request(app).get('/api/facturacion/resumenes'), { permisos: ['caja-comprobantes'] });
        expect(hist.status).toBe(200);
        expect(hist.body.lotes[0].codigo).toBe('RC-20261222-1');
    });
});

describe('emisión libre', () => {
    beforeEach(() => {
        mockUsuario.permisos = [{ permiso: 'caja-comprobantes', permitido: true }];
    });

    test('calcula en backend con IGV 10.5 y modo firmar no encola', async () => {
        const res = await sesion(request(app).post('/api/facturacion/comprobantes'), { permisos: ['caja-comprobantes'] }).send({
            tipo: '01',
            modo: 'firmar',
            cliente: { tipoDoc: '6', numDoc: '20100000002', nombre: 'ACME SAC', direccion: 'Lima' },
            items: [{ descripcion: 'Menu', cantidad: 1, precioUnitario: 110.5 }],
            pagos: [{ medio: 'efectivo', monto: 110.5 }],
            cargos: [{ tipo: 'propina', monto: 5 }],
        });
        expect(res.status).toBe(201);
        expect(res.body.comprobante.porcentajeIgv).toBe(10.5);
        expect(mockEmitirArgs.modo).toBe('firmar');
        expect(mockEmitirArgs.cargos || []).toEqual([]);
    });

    test('modo guardar deja el comprobante local', async () => {
        const res = await sesion(request(app).post('/api/facturacion/comprobantes'), { permisos: ['caja-comprobantes'] }).send({
            tipo: '03', modo: 'guardar',
            items: [{ descripcion: 'Menu', cantidad: 1, precioUnitario: 22.1 }],
        });
        expect(res.status).toBe(201);
        expect(mockEmitirArgs.modo).toBe('guardar');
    });
});

describe('nota de crédito desde comprobante', () => {
    test('acepta motivos 03, 05, 08 y 09', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-comprobantes', permitido: true }];
        for (const motivo of ['03', '05', '08', '09']) {
            const res = await sesion(request(app).post('/api/facturacion/notas-credito'), { permisos: ['caja-comprobantes'] }).send({
                comprobanteOrigenId: ID_FACTURA,
                motivoCodigo: motivo,
                sustento: 'Correccion de prueba',
                pinSupervisor: '123456',
                monto: 5,
                lineas: [{ orden: 1, cantidad: 1 }],
            });
            expect(res.status).toBe(201);
            expect(mockNcArgs.motivoCodigo).toBe(motivo);
        }
    });
});
