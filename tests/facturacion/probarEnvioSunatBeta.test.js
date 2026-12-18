const fs = require('fs');
const { randomInt } = require('crypto');
const SunatDirecto = require('../../src/facturacion/providers/sunatDirecto');
const { firmarXml } = require('../../src/facturacion/services/firmaService');
const { cuerpoNota } = require('../../src/facturacion/services/notaCreditoService');
const { guardarCdr } = require('../../src/facturacion/services/persistenciaCdr');
const { lineaDesdeComprobante, xmlResumen } = require('../../src/facturacion/services/resumenDiario');
const { validarAntesDeEnviar } = require('../../src/facturacion/services/validarXmlSalon');
const { main } = require('../../scripts/probarEnvioSunatBeta');

jest.mock('dotenv', () => ({ config: jest.fn() }));
jest.mock('crypto', () => ({ ...jest.requireActual('crypto'), randomInt: jest.fn() }));
jest.mock('../../src/facturacion/providers/sunatDirecto');
jest.mock('../../src/facturacion/services/firmaService');
jest.mock('../../src/facturacion/services/emisionService', () => ({ firmarLocal: jest.fn() }));
jest.mock('../../src/facturacion/services/persistenciaCdr', () => ({
    guardarCdr: jest.fn(),
    guardarXmlLote: jest.fn(),
}));

const cdrOk = { codigo: '0', descripcion: 'Aceptado', cdrBase64: 'Y2Ry' };
const proveedor = {
    sendBill: jest.fn(),
    enviarResumenFirmado: jest.fn(),
    consultarTicket: jest.fn(),
    comunicarBaja: jest.fn(),
};

const env = process.env;
beforeEach(() => {
    jest.resetAllMocks();
    process.env = { ...env, SUNAT_AMBIENTE: 'beta', CERT_PATH: 'demo.pfx' };
    delete process.env.SUNAT_BILL_SERVICE_URL;
    randomInt.mockImplementation((min) => min);
    SunatDirecto.mockImplementation(() => proveedor);
    firmarXml.mockImplementation((xml) => ({ xml }));
    guardarCdr.mockImplementation((doc) => `${doc.idCompleto}-cdr.xml`);
    proveedor.sendBill.mockResolvedValue(cdrOk);
    proveedor.enviarResumenFirmado.mockImplementation(async (nombre, xml) => {
        validarAntesDeEnviar(xml, { nombre });
        return { ticket: '123' };
    });
    proveedor.post = jest.fn();
    proveedor.consultarTicket.mockResolvedValue(cdrOk);
    proveedor.comunicarBaja.mockResolvedValue({ ticket: '124' });
    jest.spyOn(fs, 'mkdirSync').mockImplementation(() => {});
    jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
    process.env = env;
    jest.restoreAllMocks();
});

test.each([
    [{ SUNAT_AMBIENTE: 'produccion' }, []],
    [{ SUNAT_AMBIENTE: 'produccion' }, ['--pendientes']],
    [{ SUNAT_AMBIENTE: undefined }, ['--pendientes']],
    [{ SUNAT_BILL_SERVICE_URL: 'https://e-factura.sunat.gob.pe/x' }, []],
    [{ SUNAT_BILL_SERVICE_URL: 'https://e-factura.sunat.gob.pe/x' }, ['--pendientes']],
])('bloquea el ambiente antes de crear el proveedor o firmar %p con args %p', async (variables, args) => {
    Object.assign(process.env, variables);
    await expect(main(args)).rejects.toThrow('Este script solo envía al beta de SUNAT');
    expect(SunatDirecto).not.toHaveBeenCalled();
    expect(firmarXml).not.toHaveBeenCalled();
});

test('con la ruta básica sortea correlativos altos para documentos y lotes', async () => {
    await main([]);

    expect(randomInt).toHaveBeenNthCalledWith(1, 10000000, 99999999);
    expect(randomInt).toHaveBeenNthCalledWith(2, 10000, 99999);
    expect(proveedor.sendBill.mock.calls[0][0]).toMatch(/-01-F001-10000001$/);
    expect(proveedor.enviarResumenFirmado.mock.calls[0][0]).toMatch(/-RC-\d{8}-10001$/);
    expect(proveedor.comunicarBaja.mock.calls[0][0].nombre).toMatch(/-RA-\d{8}-10003$/);
});

test.each(['01', '02', '06'])('la nota completa %s de una boleta de cortesía conserva el subtotal 9996', (motivo) => {
    const origen = {
        tipo: '03', serie: 'B001', numero: 12345678, porcentajeIgv: 10.5,
        totales: { importeTotal: 0, gratuitas: 9.05, igvGratuitas: 0.95 },
    };
    const nota = {
        ...cuerpoNota(origen, motivo, {}),
        tipo: '07', serie: 'BC01', numero: 12345679, porcentajeIgv: origen.porcentajeIgv,
        referencia: origen,
    };
    const xml = xmlResumen({
        id: 'RC-20261217-12345', fechaReferencia: '2026-12-17', fechaGeneracion: '2026-12-17',
        emisor: { ruc: '20131312955', razonSocial: 'EMISOR DEMO' },
        lineas: [lineaDesdeComprobante(nota)],
    });
    expect(xml).toContain('<cbc:DocumentTypeCode>07</cbc:DocumentTypeCode><cbc:ID>BC01-12345679</cbc:ID>');
    expect(xml).toContain('<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>B001-12345678</cbc:ID>');
    expect(xml).toContain('<cbc:Percent>10.50</cbc:Percent><cac:TaxScheme><cbc:ID>9996</cbc:ID>');
    expect(validarAntesDeEnviar(xml).documento).toBe('SummaryDocuments');
});

test('envía solo los casos pendientes y deja cada CDR en la tabla', async () => {
    await main(['--pendientes']);

    const facturas = proveedor.sendBill.mock.calls;
    expect(facturas).toHaveLength(9);
    const motivos = ['02', '04', '06', '07'];
    motivos.forEach((motivo, i) => {
        const idOrigen = facturas[2 * i][0].match(/F001-\d+$/)[0];
        const [nombre, xml] = facturas[2 * i + 1];
        expect(nombre).toMatch(/-07-FC01-[1-9]\d{7}$/);
        expect(xml).toContain(`<cbc:ResponseCode>${motivo}</cbc:ResponseCode>`);
        expect(xml).toContain(`<cbc:ID>${idOrigen}</cbc:ID>`);
    });
    expect(new Set(facturas.filter((_, i) => i < 8 && i % 2 === 0).map(([nombre]) => nombre)).size).toBe(4);
    expect(facturas[3][1]).toContain('Descuento global');
    expect(facturas[7][1].match(/<cac:CreditNoteLine>/g)).toHaveLength(1);
    expect(facturas[8][0]).toMatch(/-01-F001-[1-9]\d{7}$/);

    const resumenes = proveedor.enviarResumenFirmado.mock.calls.map(([, xml]) => xml);
    expect(resumenes).toHaveLength(5);
    expect(resumenes[0]).toContain('<cbc:ID>9996</cbc:ID>');
    expect(resumenes[0]).toContain('<cbc:PaidAmount currencyID="PEN">0.00</cbc:PaidAmount>');
    expect(resumenes[0].match(/<sac:SummaryDocumentsLine>/g)).toHaveLength(2);
    expect(resumenes[1]).toContain('<cbc:ID>BC01-');
    expect(resumenes[1]).toContain(resumenes[0].match(/B001-\d+/)[0]);
    expect(resumenes[1]).toContain('<cbc:ID>9996</cbc:ID>');
    expect(resumenes[3]).toContain('<cbc:ID>BC01-');
    expect(resumenes[3]).toContain(resumenes[2].match(/B001-\d+/)[0]);
    expect(resumenes[4].match(/<cbc:ID>0001-[1-9]\d{7}<\/cbc:ID>/g)).toHaveLength(2);
    expect(proveedor.consultarTicket).toHaveBeenCalledTimes(5);

    const [, tabla] = fs.writeFileSync.mock.calls.filter(([ruta]) => ruta.endsWith('evidencia.json')).pop();
    const { resultados } = JSON.parse(tabla);
    expect(resultados).toHaveLength(14);
    expect(resultados.every((fila) => fila.flujo && fila.id && fila.codigo === '0' && fila.cdrRuta)).toBe(true);
});

test('si el origen falla conserva su CDR y no envía la nota dependiente', async () => {
    proveedor.sendBill.mockResolvedValueOnce({ ...cdrOk, codigo: '2335', descripcion: 'Rechazado' });
    await expect(main(['--pendientes', '--solo=nc-factura-04'])).rejects.toThrow('2335');
    expect(proveedor.sendBill).toHaveBeenCalledTimes(1);
    expect(proveedor.enviarResumenFirmado).not.toHaveBeenCalled();
    const [, tabla] = fs.writeFileSync.mock.calls.find(([ruta]) => ruta.endsWith('evidencia.json'));
    expect(JSON.parse(tabla).resultados).toEqual([
        expect.objectContaining({ flujo: 'nc-factura-04-origen', codigo: '2335', descripcion: 'Rechazado' }),
    ]);
});
