const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const USER_ID = '507f1f77bcf86cd799439011';
const RUC_EMISOR = '20100000001';

let mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [], ruc: '' };

jest.mock('../../src/facturacion/services/configuracionFiscal', () => ({
    obtenerConfiguracionFiscal: jest.fn(async () => ({
        emisor: { ruc: RUC_EMISOR, razonSocial: 'Local', nombreComercial: 'Local', direccion: '', telefono: '' },
        tasaIgv: 10.5,
        preciosIncluyenIGV: true,
        afectacionCortesia: '10',
        series: {},
    })),
    faltantesEnvioProduccion: jest.fn(() => ['certificado']),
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

jest.mock('../../src/facturacion/models/comprobante.model', () => ({
    find: jest.fn(() => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }), lean: async () => [] })),
    findById: jest.fn(() => ({ lean: async () => null })),
    countDocuments: jest.fn(async () => 0),
    distinct: jest.fn(async () => []),
}));

jest.mock('../../src/facturacion/models/serieComprobante.model', () => ({
    find: jest.fn(() => ({ sort: () => ({ lean: async () => [] }) })),
}));

jest.mock('../../src/facturacion/models/turnoCaja.model', () => ({
    findOne: jest.fn(() => ({ sort: () => ({ lean: async () => null }) })),
}));

function appCaja() {
    const app = express();
    app.use(express.json());
    app.use('/api', require('../../src/facturacion/controllers/comprobanteController'));
    return app;
}

function sesion(consulta, { rol = 'cajero', permisos = [] } = {}) {
    const token = jwt.sign({ id: USER_ID, name: 'Caja', rol, permisos }, process.env.JWT_SECRET);
    return consulta.set('Authorization', `Bearer ${token}`);
}

describe('JWT sin clave de respaldo', () => {
    afterEach(() => {
        if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'caja-t2a-jwt-prueba';
    });

    test('sin JWT_SECRET exigirJwtSecret dice por qué no arranca', () => {
        const previo = process.env.JWT_SECRET;
        delete process.env.JWT_SECRET;
        jest.resetModules();
        const { exigirJwtSecret } = require('../../src/utils/jwtSecret');
        expect(() => exigirJwtSecret()).toThrow(/JWT_SECRET/);
        process.env.JWT_SECRET = previo;
    });

    test('el proceso de arranque sale distinto de 0 y nombra JWT_SECRET', () => {
        const r = spawnSync(process.execPath, ['-e', "process.env.JWT_SECRET=''; require('./src/utils/jwtSecret').exigirJwtSecret();"], {
            cwd: path.join(__dirname, '../..'),
            encoding: 'utf8',
            env: { ...process.env, JWT_SECRET: '' },
        });
        expect(r.status).not.toBe(0);
        expect(`${r.stderr}${r.stdout}`).toMatch(/JWT_SECRET/);
    });

    test('src ya no contiene la clave de respaldo del JWT', () => {
        const raiz = path.join(__dirname, '../../src');
        const hallados = [];
        const recorrer = (dir) => {
            for (const nombre of fs.readdirSync(dir)) {
                const ruta = path.join(dir, nombre);
                if (fs.statSync(ruta).isDirectory()) recorrer(ruta);
                else if (nombre.endsWith('.js') && fs.readFileSync(ruta, 'utf8').includes('las-gambusinas-admin-secret-key-2024')) {
                    hallados.push(path.relative(raiz, ruta));
                }
            }
        };
        recorrer(raiz);
        expect(hallados).toEqual([]);
    });
});

describe('R1 metadatos de certificado', () => {
    jest.setTimeout(15000);

    beforeAll(() => {
        appCaja();
    });

    beforeEach(() => {
        mockUsuario = { _id: USER_ID, rol: 'cajero', permisos: [{ permiso: 'caja-cobro', permitido: true }], ruc: '' };
    });

    test('caja-cobro no recibe certificado ni faltantes de producción', async () => {
        const res = await sesion(request(appCaja()).get('/api/facturacion/configuracion'), { permisos: ['caja-cobro'] });
        expect(res.status).toBe(200);
        expect(res.body.emisor.ruc).toBe(RUC_EMISOR);
        expect(res.body.certificado).toBeUndefined();
        expect(res.body.faltantesEnvioProduccion).toBeUndefined();
    });

    test('caja-administracion sí recibe metadatos de certificado', async () => {
        mockUsuario.permisos = [{ permiso: 'caja-administracion', permitido: true }];
        const res = await sesion(request(appCaja()).get('/api/facturacion/configuracion'), { permisos: ['caja-administracion'] });
        expect(res.status).toBe(200);
        expect(res.body.certificado).toEqual(expect.any(Object));
        expect(res.body).toHaveProperty('faltantesEnvioProduccion');
    });

    test('sin ningún caja-* se conserva la compatibilidad y ve metadatos', async () => {
        mockUsuario.permisos = [];
        const res = await sesion(request(appCaja()).get('/api/facturacion/configuracion'), { permisos: [] });
        expect(res.status).toBe(200);
        expect(res.body.certificado).toEqual(expect.any(Object));
    });
});

describe('persistencia de lotes en carpeta temporal', () => {
    test('guardarXmlLote escribe bajo FACTURACION_CPE_DIR y no toca uploads del repo', () => {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cpe-lote-'));
        const previo = process.env.FACTURACION_CPE_DIR;
        process.env.FACTURACION_CPE_DIR = tmp;
        jest.resetModules();
        const { guardarXmlLote } = require('../../src/facturacion/services/persistenciaCdr');
        const ruta = guardarXmlLote('20100000001', '20100000001-RC-20260101-1', '<xml/>');
        expect(ruta.startsWith(tmp)).toBe(true);
        expect(fs.readFileSync(ruta, 'utf8')).toBe('<xml/>');
        const repo = path.join(__dirname, '../../uploads/cpe/20131312955/lotes/20131312955-RC-20261107-10.xml');
        const antes = fs.existsSync(repo) ? fs.readFileSync(repo, 'utf8') : null;
        guardarXmlLote('20131312955', '20131312955-RC-20261107-10', '<otro/>');
        if (antes != null) expect(fs.readFileSync(repo, 'utf8')).toBe(antes);
        if (previo == null) delete process.env.FACTURACION_CPE_DIR;
        else process.env.FACTURACION_CPE_DIR = previo;
    });
});
