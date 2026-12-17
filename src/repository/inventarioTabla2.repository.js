'use strict';

const mongoose = require('mongoose');
const MapaSemantico = require('../database/models/inventarioMapa.model');
const MovimientoT2 = require('../database/models/inventarioTabla2Movimiento.model');
const Comanda = require('../database/models/comanda.model');
const {
    CLASES_T2, MAX_LINEAS_RECETA_T2, slugClave, sanearProductoT2, sanearNombresTablas,
    validarPlatoIdT2, sanearRecetasT2, redondear3, recetaAplica, ventasInsumoPorDia, armarKardexT2
} = require('../utils/inventarioTabla2');
const { SEMILLA_T2 } = require('../utils/inventarioTabla2Semilla');
const { TZ, HORA_INICIO_CICLO, boundsDiaOperativo, esSoloFechaYMD, ymdOperativo } = require('../utils/diaOperativoRestaurante');
const { matchComandasEstadisticas } = require('../utils/estadisticasComandas');
const { objectIdUsuarioOrNull } = require('../utils/objectIdUsuario');

const NOMBRES_POR_DEFECTO = { '1': 'Tabla 1', '2': 'Tabla 2' };

function errorHttp(statusCode, mensaje) {
    return Object.assign(new Error(mensaje), { statusCode });
}

async function leerMapa(clave, campo) {
    const doc = await MapaSemantico.findOne({ clave }).lean();
    return doc && doc[campo];
}

async function guardarMapa(clave, campo, valor) {
    await MapaSemantico.findOneAndUpdate(
        { clave },
        { $set: { [campo]: valor } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
}

async function leerNombresTablas() {
    const vista = await leerMapa('tablas', 'vista');
    return sanearNombresTablas(vista && vista.nombres ? vista.nombres : NOMBRES_POR_DEFECTO);
}

async function guardarNombresTablas(raw) {
    const nombres = sanearNombresTablas(raw);
    await guardarMapa('tablas', 'vista', { nombres });
    return nombres;
}

function normalizarProductos(lista) {
    if (!Array.isArray(lista)) return [];
    const claves = new Set();
    return lista.map((item) => sanearProductoT2(item)).filter((item) => {
        if (claves.has(item.clave)) return false;
        claves.add(item.clave);
        return true;
    });
}

async function asegurarMapaT2(clave) {
    try {
        await MapaSemantico.updateOne(
            { clave },
            { $setOnInsert: { mapas: [] } },
            { upsert: true, setDefaultsOnInsert: true }
        );
    } catch (error) {
        if (error.code !== 11000) throw error;
        const doc = await MapaSemantico.findOne({ clave }).lean();
        if (!doc) throw error;
    }
}

async function leerProductosT2() {
    return normalizarProductos(await leerMapa('t2-productos', 'mapas'));
}

async function agregarProductoT2(raw) {
    const producto = sanearProductoT2(raw);
    if (Math.abs(producto.stockMinimo) > 1000000) throw errorHttp(400, 'La cantidad es demasiado grande');
    try {
        await asegurarMapaT2('t2-productos');
        const resultado = await MapaSemantico.updateOne(
            { clave: 't2-productos', 'mapas.clave': { $ne: producto.clave } },
            { $push: { mapas: producto } }
        );
        if (!resultado || resultado.matchedCount === 0) {
            throw errorHttp(409, 'Esa clave ya está en la Tabla 2');
        }
    } catch (error) {
        if (error.code === 11000) throw errorHttp(409, 'Esa clave ya está en la Tabla 2');
        throw error;
    }
    return producto;
}

function claveValidada(clave) {
    if (typeof clave !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/.test(clave)) {
        throw errorHttp(400, 'La clave del insumo no es válida');
    }
    return clave;
}

async function editarProductoT2(claveRaw, raw) {
    const clave = claveValidada(claveRaw);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw errorHttp(400, 'Datos del insumo inválidos');
    const actual = (await leerProductosT2()).find((producto) => producto.clave === clave);
    if (!actual) throw errorHttp(404, 'Ese insumo no está en la Tabla 2');
    const editables = {};
    for (const campo of ['nombre', 'familia', 'unidad', 'presentacion', 'stockMinimo']) {
        if (Object.prototype.hasOwnProperty.call(raw, campo)) editables[campo] = raw[campo];
    }
    const producto = sanearProductoT2({ ...actual, ...editables, clave, revisar: false });
    if (Object.prototype.hasOwnProperty.call(editables, 'stockMinimo') &&
        Math.abs(producto.stockMinimo) > 1000000) {
        throw errorHttp(400, 'La cantidad es demasiado grande');
    }
    const campos = {};
    for (const campo of Object.keys(editables)) campos[`mapas.$.${campo}`] = producto[campo];
    campos['mapas.$.revisar'] = false;
    const resultado = await MapaSemantico.updateOne(
        { clave: 't2-productos', 'mapas.clave': clave },
        { $set: campos }
    );
    if (!resultado || resultado.matchedCount === 0) {
        throw errorHttp(404, 'Ese insumo no está en la Tabla 2');
    }
    return producto;
}

async function quitarProductoT2(claveRaw) {
    const clave = claveValidada(claveRaw);
    const resultado = await MapaSemantico.updateOne(
        { clave: 't2-productos' },
        { $pull: { mapas: { clave } } }
    );
    if (!resultado || resultado.modifiedCount === 0) {
        throw errorHttp(404, 'Ese insumo no está en la Tabla 2');
    }
    return leerProductosT2();
}

async function sembrarT2() {
    await asegurarMapaT2('t2-productos');
    let agregados = 0;
    for (const item of SEMILLA_T2) {
        const producto = sanearProductoT2({ ...item, clave: slugClave(item.nombre) });
        const resultado = await MapaSemantico.updateOne(
            { clave: 't2-productos', 'mapas.clave': { $ne: producto.clave } },
            { $push: { mapas: producto } }
        );
        if (resultado && resultado.modifiedCount > 0) {
            agregados += 1;
        }
    }
    return agregados;
}

async function leerRecetasT2({ incluirHistoricas = false } = {}) {
    const lineas = (await leerMapa('t2-recetas', 'mapas')) || [];
    return incluirHistoricas ? lineas : lineas.filter((linea) => linea.hasta == null);
}

function lineasDeMismaReceta(input, referencia) {
    return { $filter: { input, as: 'linea', cond: { $and: [
        { $eq: ['$$linea.clave', `${referencia}.clave`] },
        { $eq: ['$$linea.servicio', `${referencia}.servicio`] },
        { $eq: ['$$linea.cantidad', `${referencia}.cantidad`] }
    ] } } };
}

async function guardarRecetaPlatoT2(raw) {
    const platoId = validarPlatoIdT2(raw?.platoId);
    if (!Array.isArray(raw.lineas)) throw errorHttp(400, 'Las líneas de receta deben ser un arreglo');
    if (raw.lineas.length > MAX_LINEAS_RECETA_T2) throw errorHttp(400, 'Demasiadas líneas de receta');
    if (raw.lineas.length > 50) throw errorHttp(400, 'Demasiados insumos para un plato');
    const lista = raw.lineas.map((linea) => ({ ...linea, platoId, plato: raw.plato }));
    const [productos, vigentes] = await Promise.all([leerProductosT2(), leerRecetasT2()]);
    const nuevas = sanearRecetasT2(lista, productos, vigentes);
    const claves = new Set(productos.map(({ clave }) => clave));
    const retiradas = nuevas.filter(({ clave }) => !claves.has(clave));
    const hoy = ymdOperativo();
    const ayer = ymdOperativo(new Date(boundsDiaOperativo(hoy).inicio.getTime() - 1));

    const clave = 't2-recetas';
    await asegurarMapaT2(clave);
    const mapas = { $ifNull: ['$mapas', []] };
    const editable = { $and: [
        { $eq: ['$$actual.platoId', platoId] },
        { $eq: [{ $ifNull: ['$$actual.hasta', null] }, null] }
    ] };
    const lineasActuales = { $filter: { input: mapas, as: 'actual', cond: editable } };
    const conservadas = { $filter: { input: mapas, as: 'actual', cond: { $not: [editable] } } };
    const cerradas = { $map: {
        input: { $filter: { input: lineasActuales, as: 'actual', cond: { $and: [
            { $lt: ['$$actual.desde', hoy] },
            { $eq: [{ $size: lineasDeMismaReceta({ $literal: nuevas }, '$$actual') }, 0] }
        ] } } },
        as: 'actual',
        in: { $mergeObjects: ['$$actual', { hasta: ayer }] }
    } };
    // El límite y la vigencia se resuelven con la versión que Mongo está actualizando.
    const nuevasConVigencia = {
        $let: {
            vars: { anteriores: lineasActuales },
            in: { $map: {
                input: { $literal: nuevas },
                as: 'nueva',
                in: { $mergeObjects: ['$$nueva', { desde: {
                    $let: {
                        vars: { previa: { $arrayElemAt: [lineasDeMismaReceta('$$anteriores', '$$nueva'), 0] } },
                        in: { $ifNull: ['$$previa.desde', hoy] }
                    }
                } }] }
            } }
        }
    };
    const anteriores = { $concatArrays: [conservadas, cerradas] };
    // Un insumo retirado solo puede conservarse si la línea sigue vigente al escribir.
    const mismoInsumoRetirado = retiradas.map(({ clave, cantidad, servicio }) => ({
        mapas: { $elemMatch: { platoId, clave, cantidad, servicio, hasta: null } }
    }));
    const resultado = await MapaSemantico.updateOne(
        {
            clave,
            $expr: { $lte: [{ $size: anteriores }, MAX_LINEAS_RECETA_T2 - nuevas.length] },
            ...(mismoInsumoRetirado.length ? { $and: mismoInsumoRetirado } : {})
        },
        [{ $set: { mapas: { $concatArrays: [anteriores, nuevasConVigencia] } } }]
    );
    if (resultado.matchedCount === 0) {
        if (retiradas.length) sanearRecetasT2(retiradas, productos, await leerRecetasT2());
        throw errorHttp(400, 'Demasiadas líneas de receta');
    }
    return leerRecetasT2();
}

function fechaYmdValida(valor) {
    if (!esSoloFechaYMD(valor)) return false;
    const [year, month, day] = valor.trim().split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function rangoOperativo(desdeRaw, hastaRaw) {
    let desde = desdeRaw;
    let hasta = hastaRaw;
    if (desde === undefined && hasta === undefined) {
        desde = ymdOperativo();
        hasta = desde;
    } else if (desde === undefined) desde = hasta;
    else if (hasta === undefined) hasta = desde;
    if (!fechaYmdValida(desde) || !fechaYmdValida(hasta)) {
        throw errorHttp(400, 'Rango de fechas inválido');
    }
    desde = desde.trim();
    hasta = hasta.trim();
    if (hasta < desde) {
        throw errorHttp(400, 'Rango de fechas inválido');
    }
    return {
        desdeYmd: desde,
        hastaYmd: hasta,
        desde: boundsDiaOperativo(desde).inicio,
        hasta: boundsDiaOperativo(hasta).fin
    };
}

function expresionDiaOperativo(fecha) {
    return { $dateToString: {
        format: '%Y-%m-%d', date: { $subtract: [fecha, HORA_INICIO_CICLO * 3600000] }, timezone: TZ
    } };
}

function sumarClase(clase) {
    return { $sum: { $cond: [{ $eq: ['$clase', clase] }, '$cantidad', 0] } };
}

function movimientosPorDia(hasta) {
    // shortcut: agrupa todo el historial; si pasa de ~200 000 filas, cortar en el último saldo real de cada insumo.
    return MovimientoT2.aggregate([
        { $match: { fecha: { $lte: hasta } } },
        { $group: {
            _id: { clave: '$clave', dia: expresionDiaOperativo('$fecha') },
            ingreso: sumarClase('ingreso'),
            correccion: sumarClase('correccion'),
            salida: sumarClase('salida'),
            // Fecha y _id ordenan los conteos incluso si el último movimiento fue de otra clase.
            ultimoConteo: { $max: { $cond: [
                { $eq: ['$clase', 'conteo'] }, { fecha: '$fecha', id: '$_id', cantidad: '$cantidad' }, null
            ] } }
        } },
        { $project: {
            _id: 0, clave: '$_id.clave', dia: '$_id.dia', ingreso: 1, correccion: 1, salida: 1,
            saldoReal: { $ifNull: ['$ultimoConteo.cantidad', null] }
        } }
    ], { allowDiskUse: true });
}

function idsPlatos(recetas) {
    return [...new Set(recetas.map(({ platoId }) => platoId))].map((id) => new mongoose.Types.ObjectId(id));
}

function cantidadPositiva(primera, alternativa) {
    return { $let: {
        vars: { cantidad: { $convert: { input: primera, to: 'double', onError: 0, onNull: 0 } } },
        in: { $cond: [{ $gt: ['$$cantidad', 0] }, '$$cantidad', alternativa] }
    } };
}

function lineasVendidas(inicio, fin, platoIds, campos = {}) {
    const platoEnReceta = { 'platos.plato': { $in: platoIds } };
    return [
        { $match: { ...matchComandasEstadisticas(inicio, fin), ...platoEnReceta } },
        { $project: {
            createdAt: 1, cantidades: 1, ...campos,
            platos: { plato: 1, cantidad: 1, eliminado: 1, anulado: 1, tipoServicio: 1 }
        } },
        { $unwind: { path: '$platos', includeArrayIndex: 'i' } },
        { $match: { ...platoEnReceta, 'platos.eliminado': { $ne: true }, 'platos.anulado': { $ne: true } } },
        { $project: {
            createdAt: 1, i: 1, ...campos,
            dia: expresionDiaOperativo('$createdAt'),
            plato: '$platos.plato',
            llevar: { $in: ['$platos.tipoServicio', ['para_llevar', 'extra_llevar']] },
            cantidad: cantidadPositiva('$platos.cantidad', cantidadPositiva({ $arrayElemAt: ['$cantidades', '$i'] }, 1))
        } }
    ];
}

async function platosVendidosPorDia(inicio, fin, platoIds) {
    return Comanda.aggregate([
        ...lineasVendidas(inicio, fin, platoIds),
        { $group: { _id: { dia: '$dia', plato: '$plato', llevar: '$llevar' }, cantidad: { $sum: '$cantidad' } } },
        { $project: { _id: 0, dia: '$_id.dia', plato: '$_id.plato', llevar: '$_id.llevar', cantidad: 1 } }
    ]);
}

function primeraFechaVentas(recetas, manuales, desde) {
    const ultimosSaldos = new Map();
    for (const { clave, dia, saldoReal } of manuales) {
        if (saldoReal != null && dia < desde && dia > (ultimosSaldos.get(clave) || '')) {
            ultimosSaldos.set(clave, dia);
        }
    }
    const cortes = new Map();
    for (const [clave, dia] of ultimosSaldos) {
        cortes.set(clave, new Date(boundsDiaOperativo(dia).fin.getTime() + 1));
    }
    const fechasReceta = new Map();
    for (const { desde: vigencia } of recetas) {
        if (!fechasReceta.has(vigencia)) fechasReceta.set(vigencia, boundsDiaOperativo(vigencia).inicio);
    }
    let inicio = Infinity;
    for (const { clave, desde: vigencia } of recetas) {
        inicio = Math.min(inicio, Math.max(fechasReceta.get(vigencia), cortes.get(clave) || 0));
    }
    return new Date(inicio);
}

async function kardexT2(desdeRaw, hastaRaw) {
    const rango = rangoOperativo(desdeRaw, hastaRaw);
    const [productos, recetas, manuales] = await Promise.all([
        leerProductosT2(),
        leerRecetasT2({ incluirHistoricas: true }),
        movimientosPorDia(rango.hasta)
    ]);
    const claves = new Set(productos.map(({ clave }) => clave));
    const activas = recetas.filter((linea) => claves.has(linea.clave) && linea.desde <= rango.hastaYmd);
    let ventas = new Map();
    if (activas.length) {
        // shortcut: sin caché por día; si F3b supera 800 ms, guardar en memoria los días anteriores a hoy con firmaHistoriaVentas
        // (updatedAt máximo + comandas dadas de baja), copiada de inventarioSalidaVentas.js.
        const inicio = primeraFechaVentas(activas, manuales, rango.desdeYmd);
        const filas = await platosVendidosPorDia(inicio, rango.hasta, idsPlatos(activas));
        ventas = ventasInsumoPorDia(filas, activas);
    }
    return {
        desde: rango.desde,
        hasta: rango.hasta,
        filas: armarKardexT2(productos, manuales, ventas, rango.desdeYmd, rango.hastaYmd)
    };
}

const MAX_DETALLE_VENTAS = 500;

async function detalleVentasT2(inicio, fin, recetas, platoIds) {
    const aplica = recetas.map(({ platoId, desde, hasta, servicio }) => ({
        plato: new mongoose.Types.ObjectId(platoId), dia: { $gte: desde, ...(hasta ? { $lte: hasta } : {}) },
        ...(servicio === 'llevar' ? { llevar: true } : {})
    }));
    const vendidas = await Comanda.aggregate([
        ...lineasVendidas(inicio, fin, platoIds, { comandaNumber: 1 }),
        { $match: { $or: aplica } },
        { $sort: { createdAt: -1, _id: -1, i: 1 } },
        { $limit: MAX_DETALLE_VENTAS + 1 }
    ]);
    return vendidas.flatMap((fila) => recetas
        .filter((linea) => linea.platoId === String(fila.plato) && recetaAplica(linea, fila.dia, fila.llevar))
        .map((linea) => ({
            comandaId: String(fila._id),
            comanda: `Comanda ${fila.comandaNumber ?? fila._id}`,
            hora: fila.createdAt,
            plato: linea.plato,
            platos: fila.cantidad,
            factor: linea.cantidad,
            cantidad: redondear3(fila.cantidad * linea.cantidad),
            llevar: fila.llevar
        })));
}

async function ventasT2(desdeRaw, hastaRaw, claveRaw) {
    const clave = claveValidada(claveRaw);
    const rango = rangoOperativo(desdeRaw, hastaRaw);
    const [productos, recetas] = await Promise.all([leerProductosT2(), leerRecetasT2({ incluirHistoricas: true })]);
    if (!productos.some((producto) => producto.clave === clave)) {
        throw errorHttp(400, 'Ese insumo no está en la Tabla 2');
    }
    const activas = recetas.filter((linea) => linea.clave === clave && linea.desde <= rango.hastaYmd &&
        (!linea.hasta || linea.hasta >= rango.desdeYmd));
    const platoIds = idsPlatos(activas);
    const [diarias, detalle, [descargas]] = await Promise.all([
        activas.length ? platosVendidosPorDia(rango.desde, rango.hasta, platoIds) : [],
        activas.length ? detalleVentasT2(rango.desde, rango.hasta, activas, platoIds) : [],
        MovimientoT2.aggregate([
            { $match: { clave, clase: 'salida', fecha: { $gte: rango.desde, $lte: rango.hasta } } },
            { $facet: {
                totales: [{ $group: { _id: null, cantidad: { $sum: '$cantidad' } } }],
                manuales: [
                    { $sort: { fecha: -1, _id: -1 } },
                    { $limit: MAX_DETALLE_VENTAS + 1 },
                    { $project: { cantidad: 1, motivo: 1, fecha: 1 } }
                ]
            } }
        ])
    ]);
    const manuales = descargas?.manuales || [];
    let total = descargas?.totales[0]?.cantidad || 0;
    for (const cantidad of ventasInsumoPorDia(diarias, activas).get(clave)?.values() || []) total += cantidad;
    return {
        total: redondear3(total),
        detalle: detalle.slice(0, MAX_DETALLE_VENTAS),
        manuales: manuales.slice(0, MAX_DETALLE_VENTAS),
        ...(detalle.length > MAX_DETALLE_VENTAS || manuales.length > MAX_DETALLE_VENTAS ? { truncado: true } : {})
    };
}

async function listarMovimientosT2(desdeRaw, hastaRaw, claveRaw) {
    const rango = rangoOperativo(desdeRaw, hastaRaw);
    const filtro = { fecha: { $gte: rango.desde, $lte: rango.hasta } };
    if (claveRaw !== undefined && claveRaw !== '') filtro.clave = claveValidada(claveRaw);
    const movimientos = await MovimientoT2.find(filtro).sort({ fecha: -1, _id: -1 }).limit(2000).lean();
    return movimientos;
}

async function crearMovimientoT2(raw, usuarioId) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw errorHttp(400, 'Datos del movimiento inválidos');
    const clave = claveValidada(raw.clave);
    if (!CLASES_T2.includes(raw.clase)) throw errorHttp(400, 'Clase de movimiento inválida');
    const cantidad = raw.cantidad;
    if (typeof cantidad !== 'number' || !Number.isFinite(cantidad)) {
        throw errorHttp(400, 'La cantidad debe ser un número finito');
    }
    if (Math.abs(cantidad) > 1000000) {
        throw errorHttp(400, 'La cantidad es demasiado grande');
    }
    if ((raw.clase === 'ingreso' || raw.clase === 'salida') && cantidad <= 0) {
        throw errorHttp(400, 'Ingreso y salida requieren una cantidad mayor a cero');
    }
    if (raw.clase === 'conteo' && cantidad < 0) throw errorHttp(400, 'El conteo no puede ser negativo');
    if (raw.clase === 'correccion' && cantidad === 0) throw errorHttp(400, 'La corrección no puede ser cero');
    const motivo = raw.motivo === undefined || raw.motivo === null
        ? ''
        : typeof raw.motivo === 'string' ? raw.motivo.trim() : null;
    if (motivo === null || motivo.length > 200) throw errorHttp(400, 'El motivo no puede superar 200 caracteres');

    let fecha = new Date();
    if (raw.dia !== undefined) {
        const hoy = ymdOperativo(fecha);
        if (raw.clase !== 'conteo' || !fechaYmdValida(raw.dia) || raw.dia.trim() > hoy) {
            throw errorHttp(400, 'Día de conteo inválido');
        }
        const dia = raw.dia.trim();
        if (dia < hoy) fecha = new Date(boundsDiaOperativo(dia).fin.getTime() - 1);
    }

    const producto = (await leerProductosT2()).find((actual) => actual.clave === clave);
    if (!producto) throw errorHttp(400, 'Ese insumo no está en la Tabla 2');
    return MovimientoT2.create({
        clave,
        nombre: producto.nombre,
        clase: raw.clase,
        cantidad,
        motivo,
        usuario: objectIdUsuarioOrNull(usuarioId),
        fecha
    });
}

async function anularMovimientoT2(id) {
    if (typeof id !== 'string' || !mongoose.Types.ObjectId.isValid(id)) {
        throw errorHttp(400, 'Identificador de movimiento inválido');
    }
    const movimiento = await MovimientoT2.findById(id);
    if (!movimiento) throw errorHttp(404, 'Ese movimiento no existe');
    const { inicio, fin } = boundsDiaOperativo(new Date());
    const fecha = new Date(movimiento.fecha);
    if (Number.isNaN(fecha.getTime()) || fecha < inicio || fecha > fin) {
        throw errorHttp(409, 'Solo se anula lo del día de hoy');
    }
    const resultado = await MovimientoT2.deleteOne({
        _id: movimiento._id,
        fecha: { $gte: inicio, $lte: fin }
    });
    if (!resultado || resultado.deletedCount !== 1) {
        throw errorHttp(409, 'El movimiento ya no está disponible para anular');
    }
    return movimiento;
}

module.exports = {
    leerNombresTablas,
    guardarNombresTablas,
    leerProductosT2,
    agregarProductoT2,
    editarProductoT2,
    quitarProductoT2,
    sembrarT2,
    leerRecetasT2,
    guardarRecetaPlatoT2,
    platosVendidosPorDia,
    kardexT2,
    ventasT2,
    listarMovimientosT2,
    crearMovimientoT2,
    anularMovimientoT2
};
