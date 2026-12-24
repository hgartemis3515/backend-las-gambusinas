const Comprobante = require('../models/comprobante.model');
const ProductoCaja = require('../models/productoCaja.model');
const { ESTADOS_CAJA, rangoFechas, redondear } = require('./cajaChicaService');
const { libroExcel } = require('./archivosCaja');

function signo(tipo) {
    return tipo === '07' ? -1 : 1;
}

async function docsPeriodo({ ruc, desde, hasta, vendedor, moneda }) {
    const filtro = { fechaEmision: { $gte: desde, $lt: hasta }, estado: { $in: ESTADOS_CAJA } };
    if (ruc) filtro.ruc = ruc;
    if (vendedor) filtro.cajero = vendedor;
    if (moneda) filtro.moneda = moneda;
    return Comprobante.find(filtro).lean();
}

function diasInclusivos(desde, hasta) {
    const ms = Math.max(1, new Date(hasta) - new Date(desde));
    return Math.max(1, Math.round(ms / 86400000));
}

async function topClientes(opts) {
    const docs = await docsPeriodo(opts);
    const mapa = new Map();
    for (const d of docs) {
        const numDoc = d.receptor?.numDoc || '-';
        const actual = mapa.get(numDoc) || {
            numDoc, nombre: d.receptor?.nombre || '', total: 0, documentos: 0,
            facturas: 0, boletas: 0, notasCredito: 0, notasDebito: 0,
        };
        const s = signo(d.tipo);
        const total = Number(d.totales?.importeTotal || 0);
        actual.total = redondear(actual.total + s * total);
        actual.documentos += 1;
        if (d.tipo === '01') actual.facturas = redondear(actual.facturas + total);
        if (d.tipo === '03') actual.boletas = redondear(actual.boletas + total);
        if (d.tipo === '07') actual.notasCredito = redondear(actual.notasCredito + total);
        if (d.tipo === '08') actual.notasDebito = redondear(actual.notasDebito + total);
        mapa.set(numDoc, actual);
    }
    const dias = diasInclusivos(opts.desde, opts.hasta);
    let lista = [...mapa.values()].sort((a, b) => b.total - a.total);
    const tope = Number(opts.top) || 100;
    lista = lista.slice(0, tope).map((f) => ({
        ...f,
        promedioDiarioMonto: redondear(f.total / dias),
        promedioDiarioDocs: redondear(f.documentos / dias),
    }));
    return { docs: lista, total: lista.length };
}

async function detalleCliente(numDoc, opts) {
    const docs = (await docsPeriodo(opts)).filter((d) => (d.receptor?.numDoc || '-') === String(numDoc));
    return {
        cliente: { numDoc, nombre: docs[0]?.receptor?.nombre || '' },
        docs: docs.map((d) => ({
            idCompleto: d.idCompleto, tipo: d.tipo, fechaEmision: d.fechaEmision,
            total: d.totales?.importeTotal, items: d.items || [],
        })),
    };
}

async function topColaboradores(opts) {
    const docs = await docsPeriodo(opts);
    const mapa = new Map();
    for (const d of docs) {
        const vendedor = d.cajero || '—';
        const actual = mapa.get(vendedor) || { vendedor, total: 0, documentos: 0, clientesSet: new Set() };
        actual.total = redondear(actual.total + signo(d.tipo) * Number(d.totales?.importeTotal || 0));
        actual.documentos += 1;
        actual.clientesSet.add(d.receptor?.numDoc || '-');
        mapa.set(vendedor, actual);
    }
    const dias = diasInclusivos(opts.desde, opts.hasta);
    const tope = Number(opts.top) || 100;
    const lista = [...mapa.values()]
        .map((f) => ({
            vendedor: f.vendedor,
            total: f.total,
            documentos: f.documentos,
            clientes: f.clientesSet.size,
            promedioDiarioMonto: redondear(f.total / dias),
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, tope);
    return { docs: lista, total: lista.length };
}

async function detalleColaborador(vendedor, opts) {
    const docs = (await docsPeriodo({ ...opts, vendedor })).filter((d) => (d.cajero || '—') === String(vendedor));
    return {
        vendedor,
        docs: docs.map((d) => ({
            idCompleto: d.idCompleto, tipo: d.tipo, cliente: d.receptor?.nombre,
            total: d.totales?.importeTotal, items: d.items || [],
        })),
    };
}

async function masVendidos(opts) {
    const docs = await docsPeriodo(opts);
    const productos = await ProductoCaja.find(opts.ruc ? { ruc: opts.ruc } : {}).lean();
    const costoPorCodigo = new Map(productos.map((p) => [p.codigo, Number(p.costo || 0)]));
    const mapa = new Map();
    for (const d of docs) {
        const s = signo(d.tipo);
        for (const item of d.items || []) {
            const codigo = item.codigo || item.descripcion;
            const actual = mapa.get(codigo) || {
                codigo, nombre: item.descripcion, unidad: item.unidad || 'NIU', cantidad: 0, importe: 0,
            };
            actual.cantidad = redondear(actual.cantidad + s * Number(item.cantidad || 0));
            const bruto = Number(item.precioTotal || 0);
            const desc = Number(item.descuentoGlobalProrrateado || 0);
            actual.importe = redondear(actual.importe + s * (bruto - desc));
            mapa.set(codigo, actual);
        }
    }
    const verCosto = opts.verCosto !== false;
    const lista = [...mapa.values()]
        .map((f) => {
            const costoUnit = costoPorCodigo.get(f.codigo) || 0;
            const costo = verCosto ? redondear(costoUnit * f.cantidad) : null;
            const utilidad = verCosto ? redondear(f.importe - costo) : null;
            const precioPromedio = f.cantidad ? redondear(f.importe / f.cantidad) : 0;
            return { ...f, precioPromedio, costo, utilidad };
        })
        .sort((a, b) => b.importe - a.importe);
    const venta = redondear(lista.reduce((s, f) => s + f.importe, 0));
    const costo = verCosto ? redondear(lista.reduce((s, f) => s + (f.costo || 0), 0)) : null;
    const utilidad = verCosto ? redondear(venta - costo) : null;
    return { docs: lista, totales: { venta, costo, utilidad } };
}

async function excelRanking(tipo, opts) {
    if (tipo === 'clientes') {
        const { docs } = await topClientes(opts);
        return libroExcel('top-clientes', ['numDoc', 'nombre', 'total', 'documentos'], docs.map((d) => [d.numDoc, d.nombre, d.total, d.documentos]));
    }
    if (tipo === 'colaboradores') {
        const { docs } = await topColaboradores(opts);
        return libroExcel('top-colaboradores', ['vendedor', 'total', 'documentos', 'clientes'], docs.map((d) => [d.vendedor, d.total, d.documentos, d.clientes]));
    }
    const { docs } = await masVendidos(opts);
    return libroExcel('mas-vendidos', ['codigo', 'nombre', 'cantidad', 'importe', 'costo', 'utilidad'], docs.map((d) => [d.codigo, d.nombre, d.cantidad, d.importe, d.costo, d.utilidad]));
}

module.exports = {
    rangoFechas,
    topClientes,
    detalleCliente,
    topColaboradores,
    detalleColaborador,
    masVendidos,
    excelRanking,
};
