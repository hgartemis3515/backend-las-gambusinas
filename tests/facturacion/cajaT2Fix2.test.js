const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { reconciliar } = require('../../src/facturacion/jobs/reconciliacion.worker');
const { declararContingencia, cerrarTicketsContingencia } = require('../../src/facturacion/services/contingenciaSunat');
const { pendientesResumen } = require('../../src/facturacion/services/resumenCaja');
const { hashClaveWeb, verificarClaveWeb } = require('../../src/utils/claveWeb');

const USER_ID = '507f1f77bcf86cd799439011';
const RUC_EMISOR = '20100000001';

let mockMozo = {
    _id: USER_ID, mozoId: 7, name: 'Ana Perez', nombres: 'Ana', apellidos: 'Perez',
    DNI: 11111111, phoneNumber: 999111222, email: 'ana@ejemplo.test', rol: 'mozos',
    activo: true, fotoUrl: '/fotos/ana.png', colorPerfil: '#112233',
    platosFavoritos: ['p1'], prefsApp: { cuadroCategoriaEscala: 100 },
    direccion: 'Calle 1', fechaNacimiento: '1990-01-01', genero: 'F',
    contactoEmergenciaNombre: 'Luis', contactoEmergenciaTelefono: '999000111',
    passwordWeb: 'legado', pinAcceso: '123456',
    pushToken: 'ExponentPushToken[secreto]', pushDeviceId: 'dev-1',
    save: async function save() { Object.assign(mockMozo, this); return this; },
    toObject() { return { ...mockMozo }; },
    markModified() {},
};
let mockCreados = [];
let mockUsuarioCaja = {
    _id: USER_ID, rol: 'cajero', ruc: RUC_EMISOR,
    permisos: [{ permiso: 'caja-cobro', permitido: true }],
    permisosRegistro: { verCosto: false },
};

jest.mock('../../src/utils/jsonSync', () => ({ syncJsonFile: async () => {} }));

jest.mock('../../src/database/models/configuracionSistema.model', () => ({
    obtenerConfiguracion: jest.fn(async () => ({})),
}));

jest.mock('../../src/repository/roles.repository', () => ({
    obtenerMozoConRol: jest.fn(async () => ({ ...mockMozo, ...mockUsuarioCaja, permisosEfectivos: ['crear-comandas', 'caja-cobro'] })),
    notificarPermisosCocina: jest.fn(async () => {}),
}));

jest.mock('../../src/utils/estadisticasComandas', () => ({
    rangoLima: () => ({ inicio: new Date(), fin: new Date() }),
    agregarVentasComandasPorMozo: jest.fn(async () => []),
}));

jest.mock('../../src/database/models/mozos.model', () => {
    const modelo = function Mozos() {};
    modelo.find = jest.fn(() => {
        const lista = mockCreados.length ? mockCreados : [mockMozo];
        return Object.assign(Promise.resolve(lista), { lean: async () => lista.map((m) => ({ ...m })) });
    });
    modelo.findById = jest.fn(() => {
        const wrapped = {
            ...mockMozo,
            save: async function save() { Object.assign(mockMozo, this); return this; },
            toObject() { return { ...mockMozo, ...this }; },
            markModified() {},
        };
        return Object.assign(Promise.resolve(wrapped), { lean: async () => ({ ...mockMozo, ...mockUsuarioCaja }) });
    });
    modelo.findOne = jest.fn(async () => null);
    modelo.findByIdAndUpdate = jest.fn(async (_id, upd) => {
        Object.assign(mockMozo, upd.$set || upd);
        return mockMozo;
    });
    modelo.create = jest.fn(async (data) => {
        mockCreados.push({ ...data });
        return data;
    });
    return modelo;
});

jest.mock('../../src/facturacion/services/configuracionFiscal', () => {
    const real = jest.requireActual('../../src/facturacion/services/configuracionFiscal');
    return {
        ...real,
        obtenerConfiguracionFiscal: jest.fn(async () => ({ emisor: { ruc: RUC_EMISOR, razonSocial: 'Local' } })),
    };
});

jest.mock('../../src/facturacion/models/productoCaja.model', () => ({
    find: () => ({
        lean: async () => [{ _id: 'p1', nombre: 'Ceviche', precio: 22, costo: 8, destacado: true, ruc: RUC_EMISOR, activo: true }],
        sort: () => ({ lean: async () => [] }),
    }),
}));

jest.mock('../../src/database/models/plato.model', () => ({
    find: () => ({ limit: () => ({ lean: async () => [] }), lean: async () => [] }),
}));

function sinSecretos(body) {
    const texto = JSON.stringify(body);
    expect(texto).not.toMatch(/passwordWeb|pinAcceso|pushToken|pushDeviceId|ExponentPushToken/);
}

describe('R1 secretos en GET /api/mozos', () => {
    let app;
    beforeAll(() => {
        app = express();
        app.use(express.json());
        app.use('/api', require('../../src/controllers/mozosController'));
    });

    test('GET /mozos y GET /mozos/:id omiten clave PIN y token y conservan lo que lee la app', async () => {
        const lista = await request(app).get('/api/mozos');
        expect(lista.status).toBe(200);
        expect(lista.body[0]).toEqual(expect.objectContaining({
            _id: USER_ID, name: 'Ana Perez', rol: 'mozos', activo: true,
        }));
        sinSecretos(lista.body);

        const uno = await request(app).get(`/api/mozos/${USER_ID}`);
        expect(uno.status).toBe(200);
        expect(uno.body).toEqual(expect.objectContaining({
            _id: USER_ID, name: 'Ana Perez', nombres: 'Ana', apellidos: 'Perez',
            DNI: 11111111, phoneNumber: 999111222, email: 'ana@ejemplo.test',
            fotoUrl: '/fotos/ana.png', colorPerfil: '#112233', rol: 'mozos',
            direccion: 'Calle 1', genero: 'F',
            contactoEmergenciaNombre: 'Luis', contactoEmergenciaTelefono: '999000111',
        }));
        expect(uno.body.platosFavoritos).toEqual(['p1']);
        expect(uno.body.prefsApp.cuadroCategoriaEscala).toBe(100);
        expect(uno.body.permisosEfectivos).toEqual(['crear-comandas', 'caja-cobro']);
        sinSecretos(uno.body);
    });

    test('PUT y POST /mozos/auth tampoco devuelven secretos', async () => {
        const put = await request(app).put(`/api/mozos/${USER_ID}`).send({ name: 'Ana Perez' });
        expect(put.status).toBe(200);
        sinSecretos(put.body);
        const auth = await request(app).post('/api/mozos/auth').send({ name: 'Ana Perez', DNI: '11111111' });
        expect(auth.status).toBe(200);
        sinSecretos(auth.body);
        expect(auth.body.mozo.name).toBe('Ana Perez');
        expect(auth.body.mozo.DNI).toBe(11111111);
    });
});

describe('R2 passwordWeb hasheada en alta y edicion de mozos', () => {
    test('crearMozo y actualizarMozo guardan scrypt', async () => {
        mockCreados = [];
        const { crearMozo, actualizarMozo } = require('../../src/repository/mozos.repository');
        await crearMozo({ name: 'Ana', DNI: 1, phoneNumber: 1, passwordWeb: 'clavePlana1' });
        expect(mockCreados[0].passwordWeb).not.toBe('clavePlana1');
        expect(String(mockCreados[0].passwordWeb)).toMatch(/^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
        mockMozo.passwordWeb = '';
        await actualizarMozo(USER_ID, { passwordWeb: 'otraClave2' });
        expect(mockMozo.passwordWeb).not.toBe('otraClave2');
        expect(String(mockMozo.passwordWeb)).toMatch(/^scrypt\$/);
    });
});

describe('LOGIN-01 clave legado que empieza por scrypt$', () => {
    test('el texto legado scrypt$claveVieja verifica y un hash real no sirve como clave', () => {
        expect(verificarClaveWeb('scrypt$claveVieja', 'scrypt$claveVieja')).toBe(true);
        expect(verificarClaveWeb('scrypt$claveVieja', 'otra')).toBe(false);
        const hash = hashClaveWeb('nuevaClave');
        expect(verificarClaveWeb(hash, 'nuevaClave')).toBe(true);
        expect(verificarClaveWeb(hash, hash)).toBe(false);
    });

    test('autenticarPasswordWeb deja entrar la clave legado scrypt$claveVieja', async () => {
        mockMozo.passwordWeb = 'scrypt$claveVieja';
        mockMozo.name = 'Caja Uno';
        mockCreados = [];
        const { autenticarPasswordWeb } = require('../../src/repository/mozos.repository');
        const ok = await autenticarPasswordWeb('Caja Uno', 'scrypt$claveVieja');
        expect(ok).toBeTruthy();
        expect(ok.name).toBe('Caja Uno');
    });
});

describe('R3 SUNAT solo beta en conciliacion y contingencia', () => {
    const ambientePrevio = process.env.SUNAT_AMBIENTE;
    afterEach(() => {
        if (ambientePrevio == null) delete process.env.SUNAT_AMBIENTE;
        else process.env.SUNAT_AMBIENTE = ambientePrevio;
    });

    test('reconciliar en produccion no llama al proveedor', async () => {
        process.env.SUNAT_AMBIENTE = 'produccion';
        let llamado = false;
        await expect(reconciliar([{
            estado: 'ENVIADO', idCompleto: 'B001-1', envio: { ticket: 'T-1' },
        }], {
            proveedor: {
                consultarTicket: async () => { llamado = true; return { codigo: '0' }; },
                emitir: async () => { llamado = true; return { codigo: '0' }; },
            },
            guardar: async () => {},
            guardarCdr: () => null,
            actualizarLote: async () => null,
        })).rejects.toMatchObject({ codigo: 'SUNAT_SOLO_BETA', statusCode: 422 });
        expect(llamado).toBe(false);
    });

    test('declararContingencia y cerrar tickets en produccion no envian', async () => {
        process.env.SUNAT_AMBIENTE = 'produccion';
        let enviado = false;
        let consultado = false;
        await expect(declararContingencia({
            ruc: '20131312955',
            emisor: { ruc: '20131312955', razonSocial: 'LAS GAMBUSINAS SAC' },
            tasaIgv: 10.5,
        }, {
            Modelo: {
                find: async () => [{ _id: 'c1', fechaEmision: new Date(), total: 10, serieTalonario: 'B001', numero: 1, cliente: {} }],
                updateMany: async () => ({}),
            },
            enviar: async () => { enviado = true; return { ticket: 'T' }; },
            firmar: (xml) => xml,
            reservar: async () => ({ id: 'RC-1' }),
        })).rejects.toMatchObject({ codigo: 'SUNAT_SOLO_BETA' });
        expect(enviado).toBe(false);
        await expect(cerrarTicketsContingencia({
            Modelo: { find: async () => [{ _id: 'c1', ticketSunat: 'T-9', estado: 'ENVIADO' }] },
            consultarTicket: async () => { consultado = true; return { codigo: '0' }; },
        })).rejects.toMatchObject({ codigo: 'SUNAT_SOLO_BETA' });
        expect(consultado).toBe(false);
    });
});

describe('R4 costo en destacados', () => {
    test('GET pos/destacados omite costo si verCosto es falso', async () => {
        const app = express();
        app.use(express.json());
        app.use('/api', require('../../src/facturacion/controllers/cajaT2bController'));
        const token = jwt.sign({ id: USER_ID, name: 'Caja', rol: 'cajero', permisos: ['caja-cobro'] }, process.env.JWT_SECRET);
        const res = await request(app).get('/api/facturacion/pos/destacados').set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(200);
        expect(res.body.docs[0].nombre).toBe('Ceviche');
        expect(res.body.docs[0].costo).toBeUndefined();
    });
});

describe('R5 rehash al entrar con clave legado', () => {
    test('autenticarPasswordWeb rehashea el texto legado', async () => {
        mockMozo.passwordWeb = 'legadoClaro';
        mockMozo.name = 'Caja Uno';
        mockCreados = [];
        const { autenticarPasswordWeb } = require('../../src/repository/mozos.repository');
        const ok = await autenticarPasswordWeb('Caja Uno', 'legadoClaro');
        expect(ok).toBeTruthy();
        expect(String(mockMozo.passwordWeb)).toMatch(/^scrypt\$/);
        expect(mockMozo.passwordWeb).not.toBe('legadoClaro');
    });
});

describe('R6 resumenEnCurso atascado', () => {
    test('una boleta con resumenEnCurso viejo vuelve a pendientes', async () => {
        const viejo = new Date(Date.now() - 10 * 60 * 1000);
        const docs = [{
            _id: 'b1', tipo: '03', ruc: RUC_EMISOR, estado: 'FIRMADO',
            fechaEmision: new Date(),
            envio: { resumenEnCurso: true, resumenEnCursoDesde: viejo },
        }];
        const lista = await pendientesResumen({ fecha: new Date().toISOString().slice(0, 10), ruc: RUC_EMISOR }, {
            Modelo: { find: () => ({ sort: () => ({ lean: async () => docs }) }) },
        });
        expect(lista).toHaveLength(1);
    });
});
