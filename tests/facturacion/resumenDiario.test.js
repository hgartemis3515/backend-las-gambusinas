const { calcular } = require('../../src/facturacion/services/motorTributario');
const { lineaDesdeComprobante, xmlResumen } = require('../../src/facturacion/services/resumenDiario');
const { validarAntesDeEnviar } = require('../../src/facturacion/services/validarXmlSalon');

const resumen = {
    id: 'RC-20261217-12345',
    fechaReferencia: '2026-12-17',
    fechaGeneracion: '2026-12-17',
    emisor: { ruc: '20131312955', razonSocial: 'EMISOR DEMO' },
};

const lineaGravada = lineaDesdeComprobante({
    tipo: '03', serie: 'B001', numero: 12345678, porcentajeIgv: 10.5,
    totales: { importeTotal: 22.10, gravadas: 20, igv: 2.10 },
});
const xmlLineaGravada = [
    '<sac:SummaryDocumentsLine>',
    '<cbc:LineID>1</cbc:LineID><cbc:DocumentTypeCode>03</cbc:DocumentTypeCode><cbc:ID>B001-12345678</cbc:ID>',
    '<cac:Status><cbc:ConditionCode>1</cbc:ConditionCode></cac:Status>',
    '<sac:TotalAmount currencyID="PEN">22.10</sac:TotalAmount>',
    '<sac:BillingPayment><cbc:PaidAmount currencyID="PEN">20.00</cbc:PaidAmount><cbc:InstructionID>01</cbc:InstructionID></sac:BillingPayment>',
    '<cac:TaxTotal><cbc:TaxAmount currencyID="PEN">2.10</cbc:TaxAmount>',
    '<cac:TaxSubtotal><cbc:TaxableAmount currencyID="PEN">20.00</cbc:TaxableAmount><cbc:TaxAmount currencyID="PEN">2.10</cbc:TaxAmount>',
    '<cac:TaxCategory><cbc:Percent>10.50</cbc:Percent><cac:TaxScheme><cbc:ID>1000</cbc:ID><cbc:Name>IGV</cbc:Name>',
    '<cbc:TaxTypeCode>VAT</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>',
    '</cac:TaxTotal></sac:SummaryDocumentsLine>',
].join('');

function extraerLineas(xml) {
    return xml.match(/<sac:SummaryDocumentsLine>[\s\S]*?<\/sac:SummaryDocumentsLine>/g);
}

test('conserva el XML exacto de una línea sin operaciones gratuitas', () => {
    const xml = xmlResumen({ ...resumen, lineas: [lineaGravada] });
    expect(extraerLineas(xml)).toEqual([xmlLineaGravada]);
});

test('serializa la base, el IGV gratuito y la tasa del motor en el tributo 9996', () => {
    const { totales, porcentajeIgv } = calcular({
        tipoComprobante: '03',
        items: [{ descripcion: 'Cortesía de la casa', cantidad: 1, precioUnitario: 10, cortesia: true }],
        config: { tasaIgv: 10.5, preciosIncluyenIGV: true },
    });
    const lineaCortesia = lineaDesdeComprobante({
        tipo: '03', serie: 'B001', numero: 12345679, porcentajeIgv, totales,
    });
    const [gravada, cortesia] = extraerLineas(xmlResumen({ ...resumen, lineas: [lineaGravada, lineaCortesia] }));

    expect(gravada).toBe(xmlLineaGravada);
    expect(cortesia).toContain('<sac:TotalAmount currencyID="PEN">0.00</sac:TotalAmount>');
    expect(cortesia).toContain('<sac:BillingPayment><cbc:PaidAmount currencyID="PEN">0.00</cbc:PaidAmount><cbc:InstructionID>01</cbc:InstructionID></sac:BillingPayment>');
    expect(cortesia).not.toContain('<cbc:InstructionID>05</cbc:InstructionID>');
    expect(cortesia).toContain('<cac:TaxTotal><cbc:TaxAmount currencyID="PEN">0.00</cbc:TaxAmount>');
    expect(cortesia).toContain([
        '<cac:TaxSubtotal><cbc:TaxableAmount currencyID="PEN">9.05</cbc:TaxableAmount><cbc:TaxAmount currencyID="PEN">0.95</cbc:TaxAmount>',
        '<cac:TaxCategory><cbc:Percent>10.50</cbc:Percent><cac:TaxScheme><cbc:ID>9996</cbc:ID><cbc:Name>GRA</cbc:Name>',
        '<cbc:TaxTypeCode>FRE</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>',
    ].join(''));
});

test.each([
    [undefined, 1.52],
    [0, 0],
])('usa el IGV gratuito guardado (%s) o recalcula el faltante', (igvGratuitas, esperado) => {
    const linea = lineaDesdeComprobante({
        tipo: '03', serie: 'B001', numero: 12345679, porcentajeIgv: 18,
        totales: { importeTotal: 0, gratuitas: 8.47, igvGratuitas },
    });
    expect(linea.igvGratuitas).toBe(esperado);
});

test('valida la tasa y el cálculo del subtotal 9996 sin confundirlo con el 1000', () => {
    const linea = lineaDesdeComprobante({
        tipo: '03', serie: 'B001', numero: 12345679, porcentajeIgv: 10.5,
        totales: { importeTotal: 0, gratuitas: 9.05, igvGratuitas: 0.95 },
    });
    const xml = xmlResumen({ ...resumen, lineas: [linea] });
    expect(validarAntesDeEnviar(xml)).toEqual({ documento: 'SummaryDocuments', id: resumen.id });

    const sinTasaGratuita = xml.replace(
        '<cbc:Percent>10.50</cbc:Percent><cac:TaxScheme><cbc:ID>9996</cbc:ID>',
        '<cac:TaxScheme><cbc:ID>9996</cbc:ID>',
    );
    expect(() => validarAntesDeEnviar(sinTasaGratuita)).toThrow(/^2992 /);
    expect(() => validarAntesDeEnviar(xml.replace('>0.95</cbc:TaxAmount>', '>0.00</cbc:TaxAmount>')))
        .toThrow(/^2344 /);
});
