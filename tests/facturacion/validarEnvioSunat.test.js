const fs = require('fs');
const os = require('os');
const path = require('path');
const forge = require('node-forge');
const { construir, nombreArchivo } = require('../../src/facturacion/services/ublBuilder');
const { xmlResumen } = require('../../src/facturacion/services/resumenDiario');
const { validarAntesDeEnviar, ErrorValidacionSunat } = require('../../src/facturacion/services/validarXmlSalon');
const { revisarCertificadoComercial } = require('../../src/facturacion/services/certificadoComercial');
const { cerrarTicketsContingencia } = require('../../src/facturacion/services/contingenciaSunat');

const boleta = {
    ruc: '20131312955',
    tipo: '03',
    serie: 'B001',
    numero: '8',
    fechaEmision: new Date('2026-11-07T15:00:00-05:00'),
    tipoOperacion: '0101',
    moneda: 'PEN',
    porcentajeIgv: 10.5,
    emisor: { ruc: '20131312955', razonSocial: 'LAS GAMBUSINAS SAC', direccion: 'Lima', ubigeo: '150101', codigoEstablecimiento: '0000' },
    receptor: { tipoDoc: '0', numDoc: '-', nombre: 'CLIENTES VARIOS', direccion: '' },
    items: [{
        orden: 1, descripcion: 'Ceviche', unidad: 'NIU', cantidad: 1, tipoAfectacionIgv: '10', gratuita: false,
        valorUnitario: 9, precioUnitario: 10, baseImponible: 9, igv: 1, valorVenta: 9,
    }],
    totales: { gravadas: 9, exoneradas: 0, inafectas: 0, gratuitas: 0, igv: 1, valorVenta: 9, importeTotal: 10 },
    leyendas: [],
    formaPago: { tipo: 'Contado', montoPendiente: 0, cuotas: [] },
    mediosPago: [],
};

function pem(sujeto, emisor, vence = null) {
    const caKeys = forge.pki.rsa.generateKeyPair(1024);
    const ca = forge.pki.createCertificate();
    ca.publicKey = caKeys.publicKey;
    ca.serialNumber = '01';
    ca.validity.notBefore = new Date('2020-01-01');
    ca.validity.notAfter = new Date('2030-01-01');
    ca.setSubject(emisor);
    ca.setIssuer(emisor);
    ca.sign(caKeys.privateKey, forge.md.sha256.create());
    const keys = forge.pki.rsa.generateKeyPair(1024);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '02';
    cert.validity.notBefore = new Date('2020-01-01');
    cert.validity.notAfter = vence || new Date('2030-01-01');
    cert.setSubject(sujeto);
    cert.setIssuer(emisor);
    cert.sign(caKeys.privateKey, forge.md.sha256.create());
    return forge.pki.privateKeyToPem(keys.privateKey) + forge.pki.certificateToPem(cert);
}

describe('validación local antes de SUNAT', () => {
    test('la boleta del salón pasa y un XML vacío no', () => {
        const xml = construir(boleta);
        expect(validarAntesDeEnviar(xml, { nombre: nombreArchivo(boleta) }).documento).toBe('Invoice');
        expect(() => validarAntesDeEnviar('<raiz/>')).toThrow(ErrorValidacionSunat);
        expect(() => validarAntesDeEnviar(xml.replace('Ceviche', ''), { nombre: nombreArchivo(boleta) })).toThrow(/2026/);
        expect(() => validarAntesDeEnviar(xml, { nombre: '20000000001-03-B001-00000008' })).toThrow(/1034/);
    });

    test('el resumen RC exige el nombre RUC-ID', () => {
        const xml = xmlResumen({
            id: 'RC-20261107-1',
            fechaReferencia: '2026-11-07',
            fechaGeneracion: '2026-11-07',
            emisor: { ruc: '20131312955', razonSocial: 'LAS GAMBUSINAS SAC' },
            lineas: [{ tipo: '03', serie: 'B001', numero: 8, importeTotal: 10, gravadas: 9, igv: 1, porcentajeIgv: 10.5, receptor: { tipoDoc: '0', numDoc: '-' } }],
        });
        expect(validarAntesDeEnviar(xml, { nombre: '20131312955-RC-20261107-1' }).id).toBe('RC-20261107-1');
        expect(() => validarAntesDeEnviar(xml, { nombre: 'mal-nombre' })).toThrow(/0151/);
    });

    test('producción sin firma se rechaza', () => {
        const xml = construir(boleta);
        expect(() => validarAntesDeEnviar(xml, { nombre: nombreArchivo(boleta), produccion: true })).toThrow(/2335/);
    });
});

describe('certificado comercial', () => {
    test('un autofirmado de prueba no habilita producción', () => {
        const ruta = path.join(os.tmpdir(), `demo-${process.pid}.pem`);
        const attrs = [{ name: 'commonName', value: 'DEMO' }];
        fs.writeFileSync(ruta, pem(attrs, attrs));
        const revision = revisarCertificadoComercial({ ruta, rucEsperado: '20131312955' });
        expect(revision.comercial).toBe(false);
        expect(revision.faltan).toContain('certificado de prueba');
    });

    test('un certificado emitido por otra entidad y vigente sí es comercial', () => {
        const ruta = path.join(os.tmpdir(), `iofe-${process.pid}.pem`);
        fs.writeFileSync(ruta, pem(
            [{ name: 'commonName', value: 'LAS GAMBUSINAS' }, { name: 'serialNumber', value: '20131312955' }],
            [{ name: 'commonName', value: 'IOFE DE PRUEBA' }],
        ));
        const revision = revisarCertificadoComercial({ ruta, rucEsperado: '20131312955', ahora: new Date('2026-06-01') });
        expect(revision.comercial).toBe(true);
        expect(revision.ruc).toBe('20131312955');
    });

    test('un certificado vencido no sirve', () => {
        const ruta = path.join(os.tmpdir(), `vencido-${process.pid}.pem`);
        fs.writeFileSync(ruta, pem(
            [{ name: 'commonName', value: 'LAS GAMBUSINAS' }],
            [{ name: 'commonName', value: 'IOFE DE PRUEBA' }],
            new Date('2024-01-01'),
        ));
        const revision = revisarCertificadoComercial({ ruta, ahora: new Date('2026-06-01') });
        expect(revision.faltan).toContain('certificado vencido');
    });
});

describe('talonario', () => {
    test('un ticket aceptado pasa el talonario a informado', async () => {
        const docs = [{ _id: 'a', estado: 'ENVIADO', ticketSunat: 'T-1' }];
        const updates = [];
        await cerrarTicketsContingencia({
            Modelo: {
                find: async () => docs,
                updateMany: async (filtro, update) => { updates.push({ filtro, update }); },
            },
            consultarTicket: async () => ({ codigo: '0', descripcion: 'ok' }),
        });
        expect(updates[0].update.$set.estado).toBe('INFORMADO_RESUMEN');
    });
});
