const { puedeDarDeBaja, xmlBaja } = require('../../src/facturacion/services/bajaService');
const { cuerpoNota, validarMotivo } = require('../../src/facturacion/services/notaCreditoService');

const origenFactura = {
    tipo: '01',
    estado: 'ACEPTADO',
    fechaEmision: new Date(),
    porcentajeIgv: 10.5,
    preciosIncluyenIGV: true,
    items: [{
        orden: 1, codigo: 'M1', descripcion: 'Menu del dia', unidad: 'NIU', cantidad: 1,
        precioUnitario: 110.5, tipoAfectacionIgv: '10', gratuita: false,
    }],
    totales: { importeTotal: 110.5, gravadas: 100, igv: 10.5 },
    leyendas: [],
};

describe('baja de notas de factura', () => {
    test('una NC aceptada de factura entra en plazo', () => {
        expect(puedeDarDeBaja({
            tipo: '07',
            estado: 'ACEPTADO',
            fechaEmision: new Date(),
            referencia: { tipo: '01' },
            serie: 'FC01',
        })).toBe(true);
    });

    test('una boleta aceptada no usa comunicación de baja', () => {
        expect(() => puedeDarDeBaja({
            tipo: '03', estado: 'ACEPTADO', fechaEmision: new Date(), serie: 'B001',
        })).toThrow(/factura|nota/i);
    });

    test('el XML de baja de NC lleva tipo 07', () => {
        const xml = xmlBaja({
            tipo: '07',
            serie: 'FC01',
            numero: '00000003',
            emisor: { ruc: '20100000001', razonSocial: 'LOCAL SAC' },
        }, 'Error en el cliente', { id: 'RA-20261222-1', fechaReferencia: '2026-12-22', fechaGeneracion: '2026-12-22' });
        expect(xml.xml).toContain('<cbc:DocumentTypeCode>07</cbc:DocumentTypeCode>');
    });
});

describe('motivos NC 03 05 08 09', () => {
    test('03 copia el documento y no exige monto', () => {
        expect(validarMotivo('03')).toBe('03');
        const cuerpo = cuerpoNota(origenFactura, '03', { lineas: [{ orden: 1, descripcion: 'Menu corregido' }] });
        expect(cuerpo.items[0].descripcion).toBe('Menu corregido');
        expect(cuerpo.totales.importeTotal).toBe(110.5);
    });

    test('08 y 09 bajan el valor por monto', () => {
        const ocho = cuerpoNota(origenFactura, '08', { monto: 11.05 });
        const nueve = cuerpoNota(origenFactura, '09', { monto: 11.05 });
        expect(ocho.totales.importeTotal).toBe(11.05);
        expect(nueve.totales.importeTotal).toBe(11.05);
    });

    test('05 sobre boleta se rechaza', () => {
        expect(() => cuerpoNota({ ...origenFactura, tipo: '03' }, '05', { lineas: [{ orden: 1, cantidad: 1 }] }))
            .toThrow(/boleta/i);
    });
});
