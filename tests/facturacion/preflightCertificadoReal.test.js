const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const forge = require('node-forge');
const { evaluarPreflight } = require('../../scripts/preflightCertificadoReal');
const { URL_PRODUCCION } = require('../../src/facturacion/services/configuracionFiscal');

const RUC = '20131312955';
const AHORA = new Date('2026-12-17T12:00:00Z');
const CLAVE = 'clave-de-prueba';
let carpeta;
let emisor;
let titular;

beforeAll(() => {
    carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'preflight-cert-'));
    emisor = forge.pki.rsa.generateKeyPair(1024);
    titular = forge.pki.rsa.generateKeyPair(1024);
});

afterAll(() => fs.rmSync(carpeta, { recursive: true, force: true }));

function entorno({ autofirmado = false, ruc = RUC, vence = '2027-12-17' } = {}) {
    const sujeto = [{ name: 'commonName', value: `Restaurante ${ruc}` }];
    const cert = forge.pki.createCertificate();
    cert.publicKey = titular.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date('2026-01-01');
    cert.validity.notAfter = new Date(vence);
    cert.setSubject(sujeto);
    cert.setIssuer(autofirmado ? sujeto : [{ name: 'commonName', value: 'Emisor de prueba' }]);
    cert.sign(autofirmado ? titular.privateKey : emisor.privateKey, forge.md.sha256.create());
    const pfx = forge.pkcs12.toPkcs12Asn1(titular.privateKey, cert, CLAVE);
    const ruta = path.join(carpeta, 'certificado.pfx');
    fs.writeFileSync(ruta, forge.asn1.toDer(pfx).getBytes(), 'binary');
    return {
        CERT_PATH: ruta,
        CERT_PASSWORD: CLAVE,
        SUNAT_RUC: RUC,
        SUNAT_AMBIENTE: 'produccion',
        SUNAT_BILL_SERVICE_URL: URL_PRODUCCION,
        SUNAT_SOL_USUARIO: 'EMISOR',
        SUNAT_SOL_CLAVE: 'clave-sol-de-prueba',
        FACTURACION_PADRON_URL: 'https://padron.example',
        FACTURACION_PROVEEDOR: 'sunat',
    };
}

function ejecutar(env, opciones = {}, dependencias = {}) {
    return evaluarPreflight({ env, ahora: AHORA, ...opciones }, {
        consultarPadron: async () => ({ encontrado: true, estado: 'ACTIVO', condicion: 'HABIDO' }),
        ...dependencias,
    });
}

test('un PFX autofirmado marca FALTA y bloquea el chequeo', async () => {
    const resultado = await ejecutar(entorno({ autofirmado: true }));
    expect(resultado.codigoSalida).toBe(1);
    expect(resultado.lineas).toContainEqual(expect.objectContaining({ punto: 'Certificado', estado: 'FALTA', detalle: expect.stringContaining('certificado de prueba') }));
});

test('un certificado vigente sin RUC verificable marca FALTA', async () => {
    const resultado = await ejecutar(entorno({ ruc: '' }));
    expect(resultado.codigoSalida).toBe(1);
    expect(resultado.lineas).toContainEqual(expect.objectContaining({ punto: 'Certificado', estado: 'FALTA', detalle: expect.stringContaining('RUC del certificado') }));
});

test('advierte con menos de 30 días de vigencia sin bloquear', async () => {
    const resultado = await ejecutar(entorno({ vence: '2026-12-31' }));
    expect(resultado.codigoSalida).toBe(0);
    expect(resultado.lineas).toContainEqual(expect.objectContaining({ punto: 'Certificado', estado: 'OK', detalle: expect.stringContaining('vence en menos de 30 días') }));
});

test('MODDATOS marca FALTA sin exponer el usuario ni la clave', async () => {
    const env = { ...entorno(), SUNAT_SOL_USUARIO: 'ModDatos' };
    const resultado = await ejecutar(env);
    expect(resultado.codigoSalida).toBe(1);
    expect(resultado.lineas).toContainEqual(expect.objectContaining({ estado: 'FALTA', detalle: expect.stringContaining('SUNAT_SOL_USUARIO') }));
    expect(JSON.stringify(resultado)).not.toMatch(/ModDatos|clave-sol-de-prueba|padron\.example/);
});

test('ambiente beta marca FALTA incluso si la URL apunta a producción', async () => {
    const resultado = await ejecutar({ ...entorno(), SUNAT_AMBIENTE: 'beta' });
    expect(resultado.codigoSalida).toBe(1);
    expect(resultado.lineas).toContainEqual(expect.objectContaining({ punto: 'Destino de producción', estado: 'FALTA' }));
});

test('el proveedor mock marca FALTA aunque el ambiente y la URL sean de producción', async () => {
    const resultado = await ejecutar({ ...entorno(), FACTURACION_PROVEEDOR: 'mock' });
    expect(resultado.codigoSalida).toBe(1);
    expect(resultado.lineas).toContainEqual(expect.objectContaining({ punto: 'Destino de producción', estado: 'FALTA' }));
});

test('el padrón debe confirmar expresamente que el RUC está activo y habido', async () => {
    const resultado = await ejecutar(entorno(), {}, {
        consultarPadron: async () => ({ encontrado: true, estado: null, condicion: 'NO HABIDO', validacionPadron: 'ok' }),
    });
    expect(resultado.codigoSalida).toBe(1);
    expect(resultado.lineas).toEqual(expect.arrayContaining([
        expect.objectContaining({ punto: 'RUC activo (2010)', estado: 'FALTA' }),
        expect.objectContaining({ punto: 'RUC habido (2011)', estado: 'FALTA' }),
    ]));
});

test('las comprobaciones en verde y las confirmaciones manuales dan código 0', async () => {
    const resultado = await ejecutar(entorno(), {}, {
        leerSeries: async () => { throw new Error('No debe leer la base'); },
    });
    expect(resultado.codigoSalida).toBe(0);
    expect(resultado.lineas.filter((linea) => linea.estado === 'MANUAL')).toHaveLength(6);
    expect(resultado.lineas).toContainEqual(expect.objectContaining({ punto: 'Series F001, B001, FC01 y BC01', estado: 'MANUAL' }));
});

test('con series informa el próximo correlativo y bloquea si ya se usó', async () => {
    const resultado = await ejecutar({ ...entorno(), DBLOCAL: 'mongodb://aislado.example/caja' }, { conSeries: true }, {
        leerSeries: async () => [
            { tipo: '01', serie: 'F001', activa: true, ultimoNumero: 0 },
            { tipo: '03', serie: 'B001', activa: true, ultimoNumero: 5 },
            { tipo: '07', serie: 'FC01', activa: true, ultimoNumero: 0 },
            { tipo: '07', serie: 'BC01', activa: true, ultimoNumero: 0 },
        ],
    });
    expect(resultado.codigoSalida).toBe(1);
    expect(resultado.lineas).toEqual(expect.arrayContaining([
        expect.objectContaining({ punto: 'Serie F001', estado: 'OK', detalle: expect.stringContaining('00000001') }),
        expect.objectContaining({ punto: 'Serie B001', estado: 'FALTA', detalle: expect.stringContaining('00000006') }),
    ]));
});
