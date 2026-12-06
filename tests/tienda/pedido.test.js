const { armarVenta, ErrorCliente } = require('../../src/tienda/pedido');

const producto = { _id: 'abc', nombre: 'Miel de eucalipto', precio: 28, activo: true };

test('arma el pedido en céntimos con IGV 10.5 y boleta anónima', () => {
    const venta = armarVenta({
        productos: [producto],
        items: [{ productoId: 'abc', cantidad: 2 }],
        cliente: { email: 'ana@correo.pe' },
        comprobante: '03',
        tasaIgv: 10.5,
        limiteBoletaAnonima: 700,
    });
    expect(venta.totalCentimos).toBe(5600);
    expect(venta.baseCentimos + venta.igvCentimos).toBe(5600);
    expect(venta.descripcionCargo.length).toBeLessThanOrEqual(80);
    expect(venta.receptor.tipoDoc).toBe('0');
});

test('desde S/ 700.01 la boleta exige documento', () => {
    expect(() => armarVenta({
        productos: [{ ...producto, precio: 701 }],
        items: [{ productoId: 'abc', cantidad: 1 }],
        cliente: { email: 'ana@correo.pe' },
        comprobante: '03',
        tasaIgv: 10.5,
    })).toThrow(ErrorCliente);
});

test('rechaza un plato que no es producto', () => {
    expect(() => armarVenta({
        productos: [],
        items: [{ productoId: 'plato', cantidad: 1 }],
        cliente: { email: 'ana@correo.pe' },
        comprobante: '03',
        tasaIgv: 10.5,
    })).toThrow(/no está a la venta/);
});

test('el monto menor a S/ 1 no entra a Culqi', () => {
    expect(() => armarVenta({
        productos: [{ ...producto, precio: 0.5 }],
        items: [{ productoId: 'abc', cantidad: 1 }],
        cliente: { email: 'ana@correo.pe' },
        comprobante: '03',
        tasaIgv: 10.5,
    })).toThrow(/S\/ 1\.00/);
});
