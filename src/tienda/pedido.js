/**
 * Reglas de un pedido de productos de la tienda.
 * La carta no entra aquí. El monto sale del precio guardado, en céntimos.
 */

const { aCentimos, dividirRedondeo } = require('../facturacion/utils/dinero');
const { validarCliente, ErrorCliente } = require('../facturacion/services/validacionCliente');
const { TIPO_DOCUMENTO } = require('../facturacion/constants/catalogosSunat');

const MIN_CENTIMOS = 100;
const MAX_CENTIMOS = 9999900;
const TASAS_BOLETA = [10.5, 18];
const TASAS_FACTURA = [10, 10.5, 18];

function textoSinControl(valor, etiqueta) {
    const s = String(valor ?? '');
    if (/[\u0000-\u001F]/.test(s)) {
        throw new ErrorCliente(`${etiqueta} no admite saltos de línea`, 'TEXTO_CONTROL');
    }
    return s.trim();
}

function descripcionCargo(lineas) {
    const nombres = lineas.map((l) => l.nombre).join(', ');
    let texto = `SAN BENITO ${nombres}`.replace(/\s+/g, ' ').trim();
    if (texto.length < 5) texto = 'SAN BENITO productos';
    return texto.slice(0, 80);
}

function correoValido(email) {
    const s = String(email || '').trim();
    return s.length >= 5 && s.length <= 50 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

/**
 * @param {{ productos: object[], items: object[], cliente: object, comprobante: string, tasaIgv: number, limiteBoletaAnonima?: number }} datos
 */
function armarVenta(datos) {
    const items = datos.items;
    if (!Array.isArray(items) || items.length === 0) {
        throw new ErrorCliente('El pedido no tiene productos', 'PEDIDO_VACIO');
    }
    const map = new Map((datos.productos || []).map((p) => [String(p._id), p]));
    const lineas = [];
    for (const item of items) {
        const producto = map.get(String(item.productoId));
        if (!producto || producto.activo === false) {
            throw new ErrorCliente('Hay un producto que no está a la venta', 'PRODUCTO_INVALIDO');
        }
        const cantidad = Number(item.cantidad);
        if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 99) {
            throw new ErrorCliente('La cantidad debe ser un entero de 1 a 99', 'CANTIDAD_INVALIDA');
        }
        const unitario = aCentimos(producto.precio);
        if (unitario < 1) throw new ErrorCliente('Precio de producto inválido', 'PRECIO_INVALIDO');
        lineas.push({
            productoId: producto._id,
            nombre: textoSinControl(producto.nombre, 'El nombre').slice(0, 250),
            cantidad,
            precioCentimos: unitario,
            afectacion: '10',
            unidad: 'NIU',
        });
    }
    const totalCentimos = lineas.reduce((suma, linea) => suma + linea.precioCentimos * linea.cantidad, 0);
    if (totalCentimos < MIN_CENTIMOS || totalCentimos > MAX_CENTIMOS) {
        throw new ErrorCliente('El monto debe estar entre S/ 1.00 y S/ 99,999.00', 'MONTO_CULQI');
    }
    const tipo = datos.comprobante === TIPO_DOCUMENTO.FACTURA ? TIPO_DOCUMENTO.FACTURA : TIPO_DOCUMENTO.BOLETA;
    const tasa = Number(datos.tasaIgv);
    const tasas = tipo === TIPO_DOCUMENTO.FACTURA ? TASAS_FACTURA : TASAS_BOLETA;
    if (!tasas.includes(tasa)) {
        throw new ErrorCliente(`La tasa de IGV ${tasa} no es válida para este comprobante`, 'TASA_IGV');
    }
    const receptor = validarCliente(tipo, datos.cliente, (totalCentimos / 100).toFixed(2), {
        limiteBoletaAnonima: datos.limiteBoletaAnonima,
    });
    if (!correoValido(datos.cliente && datos.cliente.email)) {
        throw new ErrorCliente('El correo debe tener entre 5 y 50 caracteres', 'CORREO_INVALIDO');
    }
    receptor.email = String(datos.cliente.email).trim();
    const tasaMiles = Math.round(tasa * 10);
    const baseCentimos = dividirRedondeo(totalCentimos * 1000, 1000 + tasaMiles);
    return {
        lineas,
        totalCentimos,
        baseCentimos,
        igvCentimos: totalCentimos - baseCentimos,
        tasaIgv: tasa,
        receptor,
        tipo,
        descripcionCargo: descripcionCargo(lineas),
        moneda: 'PEN',
    };
}

module.exports = {
    armarVenta,
    descripcionCargo,
    correoValido,
    textoSinControl,
    MIN_CENTIMOS,
    MAX_CENTIMOS,
    ErrorCliente,
};
