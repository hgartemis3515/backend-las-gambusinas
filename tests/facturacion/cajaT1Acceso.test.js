const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const RUC_EMISOR = '20100000001';
const RUC_OTRO = '20900000009';
const ID_PROPIO = '507f1f77bcf86cd7994390aa';
const ID_AJENO = '507f1f77bcf86cd7994390bb';
const USER_ID = '507f1f77bcf86cd799439011';

const mockDocs = [
    {
        _id: ID_PROPIO,
        ruc: RUC_EMISOR,
        tipo: '03',
        serie: 'B001',
        numero: '00000001',
        idCompleto: 'B001-00000001',
        estado: 'ACEPTADO',
        receptor: { nombre: 'Cliente Uno', numDoc: '12345678' },
        fechaEmision: new Date('2026-01-02T12:00:00Z'),
        xml: { ruta: null },
        cdr: { ruta: null },
    },
    {
        _id: ID_AJENO,
        ruc: RUC_OTRO,
        tipo: '01',
        serie: 'F001',
        numero: '00000002',
        idCompleto: 'F001-00000002',
        estado: 'ACEPTADO',
        receptor: { nombre: 'Otra Empresa', numDoc: '20900000009' },
        fechaEmision: new Date('2026-01-03T12:00:00Z'),
        xml: { ruta: null },
        cdr: { ruta: null },
    },
    {
        _id: '507f1f77bcf86cd7994390cc',
        ruc: RUC_EMISOR,
        tipo: '03',
        serie: 'B001',
        numero: '00000003',
        idCompleto: 'B001-00000003',
        estado: 'ACEPTADO',
        receptor: { nombre: 'Cliente (especial)', numDoc: '87654321' },
        fechaEmision: new Date('2026-01-04T12:00:00Z'),
        xml: { ruta: null },
        cdr: { ruta: null },
    },
];

let mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [], ruc: '' };
let mockDistinctFiltro = null;
let mockFindFiltro = null;
let mockSort = null;
let mockLimit = null;

jest.mock('../../src/facturacion/services/configuracionFiscal', () => ({
    obtenerConfiguracionFiscal: jest.fn(async () => ({
        emisor: { ruc: '20100000001', razonSocial: 'Local', nombreComercial: 'Local', direccion: '', telefono: '' },
        tasaIgv: 10.5,
        preciosIncluyenIGV: true,
        afectacionCortesia: '10',
        series: {},
    })),
    faltantesEnvioProduccion: jest.fn(() => []),
    invalidarConfiguracionFiscal: jest.fn(),
}));

jest.mock('../../src/database/models/mozos.model', () => {
    const modelo = function Mozos() {};
    modelo.findById = jest.fn(() => ({ lean: async () => mockUsuario }));
    modelo.findOne = jest.fn(() => ({ lean: async () => mockUsuario }));
    return modelo;
});

jest.mock('../../src/database/models/roles.model', () => {
    const real = jest.requireActual('../../src/database/models/roles.model');
    return real;
});

function mockCoincide(doc, filtro = {}) {
    if (filtro.ruc && doc.ruc !== filtro.ruc) return false;
    if (filtro.tipo && doc.tipo !== filtro.tipo) return false;
    if (filtro.estado && doc.estado !== filtro.estado) return false;
    if (filtro.$or) {
        const ok = filtro.$or.some((parte) => {
            if (parte.idCompleto) return parte.idCompleto.test(doc.idCompleto);
            if (parte['receptor.nombre']) return parte['receptor.nombre'].test(doc.receptor.nombre);
            if (parte['receptor.numDoc']) return parte['receptor.numDoc'].test(doc.receptor.numDoc);
            if (parte.serie) return parte.serie.test(doc.serie);
            return false;
        });
        if (!ok) return false;
    }
    return true;
}

function mockCadenaFind(filtro) {
    mockFindFiltro = filtro;
    const lista = mockDocs.filter((d) => mockCoincide(d, filtro));
    const api = {
        _skip: 0,
        _limit: lista.length,
        sort(criterio) { mockSort = criterio; return api; },
        skip(n) { api._skip = n; return api; },
        limit(n) { mockLimit = n; api._limit = n; return api; },
        lean: async () => lista.slice(api._skip, api._skip + api._limit),
    };
    return api;
}

jest.mock('../../src/facturacion/models/comprobante.model', () => ({
    find: jest.fn((filtro) => mockCadenaFind(filtro)),
    findById: jest.fn((id) => ({
        lean: async () => mockDocs.find((d) => String(d._id) === String(id)) || null,
    })),
    countDocuments: jest.fn(async (filtro) => mockDocs.filter((d) => mockCoincide(d, filtro)).length),
    distinct: jest.fn(async (_campo, filtro) => {
        mockDistinctFiltro = filtro;
        return [];
    }),
}));

jest.mock('../../src/facturacion/print/pdfA4', () => ({
    generarPdfA4: jest.fn(async () => Buffer.from('%PDF')),
}));

jest.mock('../../src/facturacion/models/turnoCaja.model', () => ({
    findOne: jest.fn(() => ({
        sort: () => ({ lean: async () => null }),
    })),
}));

jest.mock('../../src/facturacion/services/canjeService', () => ({
    canjearBoletaPorFactura: jest.fn(async () => ({ ok: true })),
}));
jest.mock('../../src/facturacion/services/notaCreditoService', () => ({
    emitirNotaCredito: jest.fn(async () => ({ ok: true })),
}));
jest.mock('../../src/facturacion/services/bajaService', () => ({
    comunicarBaja: jest.fn(async () => ({ ok: true })),
}));
jest.mock('../../src/facturacion/services/contingenciaService', () => ({
    registrarContingencia: jest.fn(async (datos) => datos),
}));
jest.mock('../../src/facturacion/services/serieService', () => ({
    asegurarSerie: jest.fn(async (datos) => datos),
}));
jest.mock('../../src/facturacion/services/autorizarSupervisor', () => ({
    autorizarSupervisor: jest.fn(async () => ({ supervisorId: 's1' })),
}));

jest.mock('../../src/facturacion/models/serieComprobante.model', () => ({
    find: jest.fn((filtro) => ({
        sort: () => ({
            lean: async () => ([
                { ruc: RUC_EMISOR, serie: 'B001' },
                { ruc: RUC_OTRO, serie: 'F009' },
            ].filter((s) => !filtro.ruc || s.ruc === filtro.ruc)),
        }),
    })),
}));

const Comprobante = require('../../src/facturacion/models/comprobante.model');
const { JWT_SECRET } = require('../../src/middleware/adminAuth');

let app;

beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api', require('../../src/facturacion/controllers/comprobanteController'));
    app.use('/api', require('../../src/facturacion/controllers/operacionController'));
});

beforeEach(() => {
    mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [], ruc: '' };
    mockDistinctFiltro = null;
    mockFindFiltro = null;
    mockSort = null;
    mockLimit = null;
    const Mozos = require('../../src/database/models/mozos.model');
    Mozos.findById.mockImplementation(() => ({ lean: async () => mockUsuario }));
    Mozos.findOne.mockImplementation(() => ({ lean: async () => mockUsuario }));
    const TurnoCaja = require('../../src/facturacion/models/turnoCaja.model');
    TurnoCaja.findOne.mockImplementation(() => ({
        sort: () => ({ lean: async () => null }),
    }));
    Comprobante.find.mockImplementation((filtro) => mockCadenaFind(filtro));
    Comprobante.findById.mockImplementation((id) => ({
        lean: async () => mockDocs.find((d) => String(d._id) === String(id)) || null,
    }));
    Comprobante.countDocuments.mockImplementation(async (filtro) => mockDocs.filter((d) => mockCoincide(d, filtro)).length);
});

function sesion(consulta, { rol = 'cajero', permisos = [] } = {}) {
    const token = jwt.sign({ id: USER_ID, name: 'Caja', rol, permisos }, JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

describe('compatibilidad de permisos caja', () => {
    test('cajero sin ningún caja-* sigue listando comprobantes como hoy', async () => {
        const res = await sesion(request(app).get('/api/facturacion/comprobantes'));
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
    });

    test('en cuanto tiene un caja-*, listar exige caja-comprobantes', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-caja', permitido: true }];
        const denegado = await sesion(request(app).get('/api/facturacion/comprobantes'), { permisos: ['caja-caja'] });
        expect(denegado.status).toBe(403);

        mockUsuario.permisos = [{ permiso: 'caja-comprobantes', permitido: true }];
        const ok = await sesion(request(app).get('/api/facturacion/comprobantes'), { permisos: ['caja-comprobantes'] });
        expect(ok.status).toBe(200);
    });

    test('admin ve todas las secciones aunque no lleve caja-* en el token', async () => {
        mockUsuario.rol = 'admin';
        const res = await sesion(request(app).get('/api/facturacion/secciones'), { rol: 'admin', permisos: [] });
        expect(res.status).toBe(200);
        expect(res.body.secciones).toEqual(expect.arrayContaining(['dashboard', 'ver', 'empresa', 'contribuyentes']));
    });

    test('con caja-comprobantes, secciones solo trae las de ese permiso', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-comprobantes', permitido: true }];
        const res = await sesion(request(app).get('/api/facturacion/secciones'), { permisos: ['caja-comprobantes'] });
        expect(res.status).toBe(200);
        expect(res.body.secciones).toEqual(expect.arrayContaining(['ver', 'factura']));
        expect(res.body.secciones).not.toContain('dashboard');
        expect(res.body.secciones).not.toContain('empresa');
    });
});

describe('separación por empresa', () => {
    beforeEach(() => {
        mockUsuario.ruc = RUC_OTRO;
    });

    test('lista, detalle y descargas no entregan comprobantes de otro RUC', async () => {
        const lista = await sesion(request(app).get('/api/facturacion/comprobantes'));
        expect(lista.status).toBe(200);
        const ids = (Array.isArray(lista.body) ? lista.body : lista.body.docs).map((d) => String(d._id));
        expect(ids).toContain(ID_AJENO);
        expect(ids).not.toContain(ID_PROPIO);

        await sesion(request(app).get(`/api/facturacion/comprobantes/${ID_PROPIO}`)).expect(404);
        await sesion(request(app).get(`/api/facturacion/comprobantes/${ID_PROPIO}/pdf`)).expect(404);
        await sesion(request(app).get(`/api/facturacion/comprobantes/${ID_PROPIO}/xml`)).expect(404);
        await sesion(request(app).get(`/api/facturacion/comprobantes/${ID_PROPIO}/cdr`)).expect(404);
    });

    test('series se filtran por el RUC del usuario', async () => {
        const res = await sesion(request(app).get('/api/facturacion/series'));
        expect(res.status).toBe(200);
        expect(res.body.map((s) => s.serie)).toEqual(['F009']);
    });

    test('usuario de otro RUC no emite con el emisor configurado', async () => {
        const res = await sesion(request(app).post('/api/facturacion/comprobantes')).send({ tipo: '03', items: [] });
        expect(res.status).toBe(403);
    });
});

describe('paginación de comprobantes', () => {
    test('sin pagina responde un array como hoy', async () => {
        const res = await sesion(request(app).get('/api/facturacion/comprobantes'));
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBeGreaterThan(0);
        expect(res.body.length).toBeLessThanOrEqual(200);
    });

    test('con pagina responde docs, total, pagina y porPagina', async () => {
        const res = await sesion(request(app).get('/api/facturacion/comprobantes?pagina=1&porPagina=1'));
        expect(res.status).toBe(200);
        expect(res.body).toEqual(expect.objectContaining({
            pagina: 1,
            porPagina: 1,
            total: expect.any(Number),
        }));
        expect(Array.isArray(res.body.docs)).toBe(true);
        expect(res.body.docs).toHaveLength(1);
        expect(res.body.total).toBeGreaterThanOrEqual(2);
    });

    test('q con metacaracteres no actúa como comodín de expresión regular', async () => {
        const res = await sesion(request(app).get('/api/facturacion/comprobantes').query({ q: 'Cliente (especial)' }));
        expect(res.status).toBe(200);
        const nombres = res.body.map((d) => d.receptor.nombre);
        expect(nombres).toEqual(['Cliente (especial)']);
    });
});

describe('caja-cobro puede operar el punto de venta', () => {
    beforeEach(() => {
        mockUsuario.permisos = [{ permiso: 'caja-cobro', permitido: true }];
    });

    test('GET series y GET configuracion responden 200 con solo caja-cobro', async () => {
        const series = await sesion(request(app).get('/api/facturacion/series'), { permisos: ['caja-cobro'] });
        expect(series.status).toBe(200);
        const cfg = await sesion(request(app).get('/api/facturacion/configuracion'), { permisos: ['caja-cobro'] });
        expect(cfg.status).toBe(200);
        expect(cfg.body.emisor?.ruc).toBe(RUC_EMISOR);
    });

    test('POST series y POST configuracion siguen en caja-administracion', async () => {
        const series = await sesion(request(app).post('/api/facturacion/series'), { permisos: ['caja-cobro'] }).send({ tipo: '03', serie: 'B001' });
        expect(series.status).toBe(403);
        const cfg = await sesion(request(app).post('/api/facturacion/configuracion'), { permisos: ['caja-cobro'] }).send({ tasaIgv: 10.5 });
        expect(cfg.status).toBe(403);
    });

    test('GET configuracion no entrega claves ni el PEM', async () => {
        const cfg = await sesion(request(app).get('/api/facturacion/configuracion'), { permisos: ['caja-cobro'] });
        expect(cfg.status).toBe(200);
        expect(cfg.body.certificado).toBeUndefined();
        expect(cfg.body.faltantesEnvioProduccion).toBeUndefined();
        const texto = JSON.stringify(cfg.body).toLowerCase();
        expect(texto).not.toMatch(/cert_password|sol_clave|sunat_sol|private.?key|-----begin/);
    });

    test('puede leer el PDF del comprobante que acaba de emitir', async () => {
        const pdf = await sesion(request(app).get(`/api/facturacion/comprobantes/${ID_PROPIO}/pdf`), { permisos: ['caja-cobro'] });
        expect(pdf.status).not.toBe(403);
    });
});

describe('pantallas de inicio no quedan bloqueadas', () => {
    beforeEach(() => {
        mockUsuario.permisos = [{ permiso: 'caja-inicio', permitido: true }];
    });

    test('dashboard y alertas listan comprobantes y leen el turno activo', async () => {
        const lista = await sesion(request(app).get('/api/facturacion/comprobantes'), { permisos: ['caja-inicio'] });
        expect(lista.status).toBe(200);
        const turno = await sesion(request(app).get('/api/facturacion/turnos/activo'), { permisos: ['caja-inicio'] });
        expect(turno.status).toBe(200);
        const cfg = await sesion(request(app).get('/api/facturacion/configuracion'), { permisos: ['caja-inicio'] });
        expect(cfg.status).toBe(200);
    });
});

describe('hallazgos introducidos tanda 1', () => {
    test('T1-01 sin ruc en ficha el listado incluye comprobantes de otro RUC como HEAD', async () => {
        mockUsuario.ruc = '';
        const res = await sesion(request(app).get('/api/facturacion/comprobantes'));
        expect(res.status).toBe(200);
        const ids = res.body.map((d) => String(d._id));
        expect(ids).toEqual(expect.arrayContaining([ID_PROPIO, ID_AJENO]));
        expect(mockFindFiltro.ruc).toBeUndefined();
    });

    test('T1-03 sin ruc en ficha tickets-facturados no filtra por emisor', async () => {
        mockUsuario.ruc = '';
        await sesion(request(app).get('/api/facturacion/tickets-facturados')).expect(200);
        expect(mockDistinctFiltro.ruc).toBeUndefined();
    });

    test('T1-01 sin ruc y sin pagina el listado usa el sort y el limit de HEAD', async () => {
        mockUsuario.ruc = '';
        await sesion(request(app).get('/api/facturacion/comprobantes')).expect(200);
        expect(mockFindFiltro).toEqual({});
        expect(mockSort).toEqual({ fechaEmision: -1 });
        expect(mockLimit).toBe(200);
    });

    test('T1-01 empate de fecha en el limite de 200 no desempata por _id', async () => {
        mockUsuario.ruc = '';
        await sesion(request(app).get('/api/facturacion/comprobantes')).expect(200);
        expect(mockSort._id).toBeUndefined();
    });

    test('T1-01 T1-03 si falla la configuracion fiscal el listado y tickets siguen en 200', async () => {
        mockUsuario.ruc = '';
        const fiscal = require('../../src/facturacion/services/configuracionFiscal');
        fiscal.obtenerConfiguracionFiscal.mockRejectedValue(new Error('fiscal caida'));
        try {
            await sesion(request(app).get('/api/facturacion/comprobantes')).expect(200);
            await sesion(request(app).get('/api/facturacion/tickets-facturados')).expect(200);
        } finally {
            fiscal.obtenerConfiguracionFiscal.mockReset();
            fiscal.obtenerConfiguracionFiscal.mockImplementation(async () => ({
                emisor: { ruc: '20100000001', razonSocial: 'Local', nombreComercial: 'Local', direccion: '', telefono: '' },
                tasaIgv: 10.5,
                preciosIncluyenIGV: true,
                afectacionCortesia: '10',
                series: {},
            }));
        }
    });

    test('T1-02 la paginacion ordena tambien por _id', async () => {
        await sesion(request(app).get('/api/facturacion/comprobantes?pagina=1&porPagina=1')).expect(200);
        expect(mockSort).toEqual({ fechaEmision: -1, _id: -1 });
    });

    test('S1 S2 S3 con ruc en ficha canje, nota de credito y baja de otro RUC responden 404', async () => {
        mockUsuario.ruc = RUC_EMISOR;
        mockUsuario.permisos = [{ permiso: 'caja-comprobantes', permitido: true }];
        const auth = { permisos: ['caja-comprobantes'] };
        await sesion(request(app).post(`/api/facturacion/comprobantes/${ID_AJENO}/canjear`), auth).send({}).expect(404);
        await sesion(request(app).post('/api/facturacion/notas-credito'), auth)
            .send({ comprobanteOrigenId: ID_AJENO, pinSupervisor: '123456', sustento: 'x' })
            .expect(404);
        await sesion(request(app).post('/api/facturacion/bajas'), auth)
            .send({ comprobanteId: ID_AJENO, pinSupervisor: '123456', motivo: 'x' })
            .expect(404);
    });

    test('S4 si la ficha no existe no se opera como el emisor', async () => {
        const Mozos = require('../../src/database/models/mozos.model');
        Mozos.findById.mockImplementation(() => ({ lean: async () => null }));
        const res = await sesion(request(app).get('/api/facturacion/comprobantes'));
        expect(res.status).toBe(403);
    });

    test('S5 contingencia ignora el ruc del body', async () => {
        mockUsuario.ruc = RUC_EMISOR;
        mockUsuario.permisos = [{ permiso: 'caja-comprobantes', permitido: true }];
        const { registrarContingencia } = require('../../src/facturacion/services/contingenciaService');
        await sesion(request(app).post('/api/facturacion/contingencia'), { permisos: ['caja-comprobantes'] })
            .send({ ruc: RUC_OTRO, serieTalonario: '0001', numero: '1' })
            .expect(201);
        expect(registrarContingencia).toHaveBeenCalledWith(expect.objectContaining({ ruc: RUC_EMISOR }));
    });

    test('S8 si falla la lectura de roles no reabre la compatibilidad', async () => {
        const Mozos = require('../../src/database/models/mozos.model');
        Mozos.findById.mockImplementation(() => ({ lean: async () => { throw new Error('db'); } }));
        const res = await sesion(request(app).get('/api/facturacion/comprobantes'));
        expect(res.status).toBeGreaterThanOrEqual(400);
        expect(res.status).not.toBe(200);
    });

    test('S6 con ruc en ficha los comprobantes del turno se filtran por ese RUC', async () => {
        mockUsuario.ruc = RUC_EMISOR;
        mockUsuario.permisos = [{ permiso: 'caja-caja', permitido: true }];
        const TurnoCaja = require('../../src/facturacion/models/turnoCaja.model');
        TurnoCaja.findOne.mockImplementation(() => ({
            sort: () => ({
                lean: async () => ({
                    estado: 'ABIERTO',
                    cajero: 'Caja',
                    terminal: 'CAJA1',
                    fondoInicial: 0,
                    fechaApertura: new Date('2026-01-01'),
                    movimientosCaja: [],
                }),
            }),
        }));
        jest.spyOn(require('../../src/facturacion/models/transaccionPago.model'), 'find').mockReturnValue({ lean: async () => [] });
        await sesion(request(app).get('/api/facturacion/turnos/activo'), { permisos: ['caja-caja'] }).expect(200);
        expect(mockFindFiltro.ruc).toBe(RUC_EMISOR);
    });

    test('S9 con ruc ajeno GET configuracion no entrega el emisor local', async () => {
        mockUsuario.ruc = RUC_OTRO;
        mockUsuario.permisos = [{ permiso: 'caja-cobro', permitido: true }];
        const res = await sesion(request(app).get('/api/facturacion/configuracion'), { permisos: ['caja-cobro'] });
        expect(res.status).toBe(403);
        expect(res.body?.emisor?.ruc).not.toBe(RUC_EMISOR);
    });
});

