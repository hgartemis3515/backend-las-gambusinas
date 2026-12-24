const PDFDocument = require('pdfkit');
const Comprobante = require('../models/comprobante.model');
const Movimiento = require('../models/movimientoCajaChica.model');

const ESTADOS_CAJA = ['ACEPTADO', 'ACEPTADO_OBS', 'EMITIDO_LOCAL', 'FIRMADO', 'PENDIENTE_ENVIO', 'ENVIADO'];
const FILAS = ['facturas', 'boletas', 'notasCredito', 'notasDebito', 'notasVenta', 'abonos'];
const TIPO_FILA = { '01': 'facturas', '03': 'boletas', '07': 'notasCredito', '08': 'notasDebito', '77': 'notasVenta' };

function redondear(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
}

function errorCaja(mensaje, codigo, statusCode = 422) {
    const err = new Error(mensaje);
    err.codigo = codigo;
    err.statusCode = statusCode;
    return err;
}

function rangoFechas(query = {}) {
    const desde = query.desde ? new Date(String(query.desde).length <= 10 ? `${query.desde}T00:00:00-05:00` : query.desde) : new Date('1970-01-01');
    let hasta;
    if (query.hasta) {
        hasta = String(query.hasta).length <= 10
            ? new Date(`${query.hasta}T00:00:00-05:00`)
            : new Date(query.hasta);
        if (String(query.hasta).length <= 10) hasta = new Date(hasta.getTime());
    } else {
        hasta = new Date();
    }
    if (String(query.hasta || '').length <= 10 && query.hasta) {
        hasta = new Date(new Date(`${query.hasta}T00:00:00-05:00`).getTime() + 86400000);
    }
    return { desde, hasta };
}

function columnaMedio(medio) {
    const m = String(medio || '').toLowerCase();
    if (m === 'efectivo' || m === 'contado' || m === 'cash') return 'efectivo';
    if (m.includes('tarjeta') || m === 'niubiz' || m === 'izipay' || m === 'culqi') return 'tarjeta';
    if (m === 'yape' || m === 'plin' || m === 'transferencia') return 'transferencia';
    if (m === 'credito' || m === 'cuenta_por_cobrar') return 'cuentaPorCobrar';
    return 'efectivo';
}

function filaVacia() {
    return { efectivo: 0, tarjeta: 0, transferencia: 0, cuentaPorCobrar: 0, total: 0 };
}

function idsAnuladosPorNc01(docs) {
    const ids = new Set();
    for (const d of docs) {
        if (d.tipo === '07' && d.referencia?.motivoCodigo === '01' && !['RECHAZADO', 'DE_BAJA'].includes(d.estado)) {
            const ref = d.referencia?.comprobante;
            if (ref) ids.add(String(ref));
            if (d.referencia?.serie && d.referencia?.numero) ids.add(`${d.referencia.serie}-${d.referencia.numero}`);
        }
    }
    return ids;
}

function aplicarDoc(matriz, doc, signo) {
    const filaNombre = TIPO_FILA[doc.tipo];
    if (!filaNombre) return;
    if (doc.tipo === '07' && doc.referencia?.motivoCodigo === '01') return;
    const fila = matriz[filaNombre];
    const pendiente = Number(doc.formaPago?.montoPendiente || 0);
    const medios = Array.isArray(doc.mediosPago) ? doc.mediosPago : [];
    if (medios.length === 0) {
        const cobrado = redondear(Number(doc.totales?.importeTotal || 0) - pendiente);
        fila.efectivo = redondear(fila.efectivo + signo * cobrado);
    } else {
        for (const p of medios) {
            const col = columnaMedio(p.medio);
            fila[col] = redondear(fila[col] + signo * Number(p.monto || 0));
        }
    }
    if (pendiente > 0) fila.cuentaPorCobrar = redondear(fila.cuentaPorCobrar + signo * pendiente);
    fila.total = redondear(fila.efectivo + fila.tarjeta + fila.transferencia);
}

function monedaDe(opts = {}) {
    return opts.moneda === 'USD' ? 'USD' : 'PEN';
}

async function cargarDocs({ ruc, desde, hasta, vendedor, moneda }) {
    const filtro = { fechaEmision: { $gte: desde, $lt: hasta }, estado: { $in: ESTADOS_CAJA }, moneda: monedaDe({ moneda }) };
    if (ruc) filtro.ruc = ruc;
    if (vendedor) filtro.cajero = vendedor;
    return Comprobante.find(filtro).lean();
}

async function cargarNc01({ ruc, moneda }) {
    const filtro = {
        tipo: '07',
        'referencia.motivoCodigo': '01',
        estado: { $nin: ['RECHAZADO', 'DE_BAJA'] },
        moneda: monedaDe({ moneda }),
    };
    if (ruc) filtro.ruc = ruc;
    return Comprobante.find(filtro).lean();
}

async function matrizCaja(opts) {
    const moneda = monedaDe(opts);
    const docs = await cargarDocs({ ...opts, moneda });
    const anulados = idsAnuladosPorNc01(await cargarNc01({ ruc: opts.ruc, moneda }));
    const matriz = Object.fromEntries(FILAS.map((f) => [f, filaVacia()]));
    for (const doc of docs) {
        if (anulados.has(String(doc._id)) || anulados.has(doc.idCompleto)) continue;
        const signo = doc.tipo === '07' ? -1 : 1;
        aplicarDoc(matriz, doc, signo);
    }
    const subtotales = filaVacia();
    for (const nombre of FILAS) {
        for (const col of ['efectivo', 'tarjeta', 'transferencia', 'cuentaPorCobrar', 'total']) {
            subtotales[col] = redondear(subtotales[col] + matriz[nombre][col]);
        }
    }
    matriz.subtotales = subtotales;
    const cobrado = redondear(subtotales.efectivo + subtotales.tarjeta + subtotales.transferencia);
    return { filas: matriz, cobrado, moneda, desde: opts.desde, hasta: opts.hasta };
}

async function detalleDocumentos(opts) {
    const moneda = monedaDe(opts);
    const docs = await cargarDocs({ ...opts, moneda });
    const anulados = idsAnuladosPorNc01(await cargarNc01({ ruc: opts.ruc, moneda }));
    const medio = opts.medio;
    const tipo = opts.tipo;
    const lista = [];
    for (const doc of docs) {
        if (tipo && doc.tipo !== tipo) continue;
        if (anulados.has(String(doc._id))) continue;
        if (doc.tipo === '07' && doc.referencia?.motivoCodigo === '01') continue;
        if (medio) {
            const cols = (doc.mediosPago || []).map((p) => columnaMedio(p.medio));
            if (Number(doc.formaPago?.montoPendiente || 0) > 0) cols.push('cuentaPorCobrar');
            if (!cols.includes(medio) && !(medio === 'efectivo' && cols.length === 0)) continue;
        }
        lista.push({
            id: doc._id,
            idCompleto: doc.idCompleto,
            tipo: doc.tipo,
            fechaEmision: doc.fechaEmision,
            cliente: doc.receptor?.nombre,
            total: doc.totales?.importeTotal,
            pagado: redondear(Number(doc.totales?.importeTotal || 0) - Number(doc.formaPago?.montoPendiente || 0)),
            deuda: Number(doc.formaPago?.montoPendiente || 0),
            items: doc.items || [],
        });
    }
    return { docs: lista, total: lista.length };
}

async function listarMovimientos(opts) {
    const filtro = { activo: true, moneda: monedaDe(opts) };
    if (opts.ruc) filtro.ruc = opts.ruc;
    if (opts.vendedor) filtro.vendedor = opts.vendedor;
    if (opts.desde || opts.hasta) filtro.fecha = { $gte: opts.desde, $lt: opts.hasta };
    const docs = await Movimiento.find(filtro).sort({ fecha: -1 }).lean();
    return { docs, total: docs.length };
}

async function crearMovimiento(datos, ctx) {
    const tipo = String(datos.tipo || '').toUpperCase();
    if (tipo !== 'INGRESO' && tipo !== 'EGRESO') throw errorCaja('Tipo ingreso o egreso', 'TIPO_INVALIDO');
    const descripcion = String(datos.descripcion || '').trim();
    if (!descripcion) throw errorCaja('Indique una descripción', 'DESCRIPCION_REQUERIDA');
    const monto = Number(datos.monto);
    if (!(monto > 0)) throw errorCaja('El monto debe ser mayor que cero', 'MONTO_INVALIDO');
    const moneda = datos.moneda === 'USD' ? 'USD' : 'PEN';
    const doc = await Movimiento.create({
        ruc: ctx.ruc,
        tipo,
        descripcion,
        monto: redondear(monto),
        moneda,
        medio: datos.medio || 'efectivo',
        numeroOperacion: datos.numeroOperacion || '',
        fechaDeposito: datos.fechaDeposito || null,
        banco: datos.banco || '',
        detalle: datos.detalle || '',
        proveedor: datos.proveedor || {},
        comprobanteRef: datos.comprobanteRef || '',
        vendedor: datos.vendedor || ctx.vendedor || '',
        registradoPor: ctx.vendedor || '',
        fecha: datos.fecha ? new Date(datos.fecha) : new Date(),
        activo: true,
    });
    return doc.toObject ? doc.toObject() : doc;
}

async function bajaMovimiento(id, ruc) {
    const doc = await Movimiento.findById(id);
    if (!doc || (ruc && doc.ruc !== ruc) || doc.activo === false) throw errorCaja('Movimiento no encontrado', 'NO_ENCONTRADO', 404);
    doc.activo = false;
    await doc.save();
    return { id: doc._id, activo: false };
}

async function movimientoPorId(id, ruc) {
    const doc = await Movimiento.findById(id);
    const plano = doc && doc.lean ? await Movimiento.findById(id).lean() : doc;
    const actual = plano || doc;
    if (!actual || (ruc && actual.ruc !== ruc)) throw errorCaja('Movimiento no encontrado', 'NO_ENCONTRADO', 404);
    return actual;
}

function pdfSimple(titulo, lineas) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 40 });
        const trozos = [];
        doc.on('data', (c) => trozos.push(c));
        doc.on('end', () => resolve(Buffer.concat(trozos)));
        doc.on('error', reject);
        doc.fontSize(16).text(titulo);
        doc.moveDown();
        doc.fontSize(11);
        for (const linea of lineas) doc.text(String(linea));
        doc.end();
    });
}

async function ticketMovimiento(id, ruc) {
    const mov = await movimientoPorId(id, ruc);
    return pdfSimple('Ticket de movimiento', [
        `Tipo: ${mov.tipo}`,
        `Descripción: ${mov.descripcion}`,
        `Monto: ${mov.monto} ${mov.moneda || 'PEN'}`,
        `Medio: ${mov.medio || 'efectivo'}`,
        `Fecha: ${mov.fecha || ''}`,
    ]);
}

async function liquidacion(opts) {
    const matriz = await matrizCaja(opts);
    const movs = await listarMovimientos(opts);
    let ingresos = 0;
    let egresos = 0;
    for (const m of movs.docs) {
        if (m.tipo === 'INGRESO') ingresos += Number(m.monto || 0);
        else egresos += Number(m.monto || 0);
    }
    ingresos = redondear(ingresos);
    egresos = redondear(egresos);
    return {
        ...matriz,
        ingresos,
        egresos,
        totalEnCaja: redondear(matriz.cobrado + ingresos - egresos),
    };
}

async function pdfLiquidacion(opts) {
    const hoja = await liquidacion(opts);
    const lineas = [
        `Cobrado: ${hoja.cobrado}`,
        `Ingresos: ${hoja.ingresos}`,
        `Egresos: ${hoja.egresos}`,
        `Total en caja: ${hoja.totalEnCaja}`,
    ];
    for (const [nombre, fila] of Object.entries(hoja.filas)) {
        lineas.push(`${nombre}: efectivo ${fila.efectivo} tarjeta ${fila.tarjeta} transferencia ${fila.transferencia} CxC ${fila.cuentaPorCobrar}`);
    }
    return pdfSimple(`Hoja de liquidación ${hoja.moneda}`, lineas);
}

module.exports = {
    rangoFechas,
    matrizCaja,
    detalleDocumentos,
    listarMovimientos,
    crearMovimiento,
    bajaMovimiento,
    ticketMovimiento,
    liquidacion,
    pdfLiquidacion,
    redondear,
    ESTADOS_CAJA,
};
