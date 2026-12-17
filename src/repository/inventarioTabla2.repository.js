'use strict';

const mongoose = require('mongoose');
const MapaSemantico = require('../database/models/inventarioMapa.model');
const MovimientoT2 = require('../database/models/inventarioTabla2Movimiento.model');
const { CLASES_T2, slugClave, sanearProductoT2, sanearNombresTablas, armarKardexT2 } = require('../utils/inventarioTabla2');
const { SEMILLA_T2 } = require('../utils/inventarioTabla2Semilla');
const { boundsDiaOperativo, esSoloFechaYMD, ymdOperativo } = require('../utils/diaOperativoRestaurante');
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

async function asegurarCatalogoT2() {
    try {
        await MapaSemantico.updateOne(
            { clave: 't2-productos' },
            { $setOnInsert: { mapas: [] } },
            { upsert: true, setDefaultsOnInsert: true }
        );
    } catch (error) {
        if (error.code !== 11000) throw error;
        const doc = await MapaSemantico.findOne({ clave: 't2-productos' }).lean();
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
        await asegurarCatalogoT2();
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
    await asegurarCatalogoT2();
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

function rangoOperativo(desdeRaw, hastaRaw) {
    let desde = desdeRaw;
    let hasta = hastaRaw;
    if (desde === undefined && hasta === undefined) {
        desde = ymdOperativo();
        hasta = desde;
    } else if (desde === undefined) desde = hasta;
    else if (hasta === undefined) hasta = desde;
    if (!esSoloFechaYMD(desde) || !esSoloFechaYMD(hasta)) {
        throw errorHttp(400, 'Rango de fechas inválido');
    }
    desde = desde.trim();
    hasta = hasta.trim();
    const fechaValida = (valor) => {
        const [year, month, day] = valor.split('-').map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
    };
    if (!fechaValida(desde) || !fechaValida(hasta) || hasta < desde) {
        throw errorHttp(400, 'Rango de fechas inválido');
    }
    return {
        desde: boundsDiaOperativo(desde).inicio,
        hasta: boundsDiaOperativo(hasta).fin
    };
}

async function kardexT2(desdeRaw, hastaRaw) {
    const rango = rangoOperativo(desdeRaw, hastaRaw);
    const [productos, saldos, movimientos] = await Promise.all([
        leerProductosT2(),
        MovimientoT2.aggregate([
            { $match: { fecha: { $lt: rango.desde } } },
            { $sort: { clave: 1, fecha: 1, _id: 1 } },
            // shortcut: $push junta el historial previo de cada clave (~50 B por movimiento, tope 16 MB ≈ 300k por producto); si se acerca, pasar a $setWindowFields (MongoDB ≥ 5.0).
            { $group: {
                _id: '$clave',
                movimientos: {
                    $push: {
                        clase: '$clase',
                        cantidad: '$cantidad'
                    }
                }
            } },
            { $project: {
                _id: 0,
                clave: '$_id',
                saldoAnterior: {
                    $reduce: {
                        input: '$movimientos',
                        initialValue: 0,
                        in: {
                            $switch: {
                                branches: [
                                    { case: { $eq: ['$$this.clase', 'conteo'] }, then: '$$this.cantidad' },
                                    { case: { $eq: ['$$this.clase', 'ingreso'] }, then: { $add: ['$$value', '$$this.cantidad'] } },
                                    { case: { $eq: ['$$this.clase', 'salida'] }, then: { $subtract: ['$$value', '$$this.cantidad'] } },
                                    { case: { $eq: ['$$this.clase', 'correccion'] }, then: { $add: ['$$value', '$$this.cantidad'] } }
                                ],
                                default: '$$value'
                            }
                        }
                    }
                }
            } }
        ]),
        MovimientoT2.find({
            fecha: { $gte: rango.desde, $lte: rango.hasta }
        }).lean()
    ]);
    const saldosAnteriores = {};
    for (const row of saldos || []) {
        if (row && typeof row.clave === 'string') {
            saldosAnteriores[row.clave] = row.saldoAnterior;
        }
    }
    return {
        desde: rango.desde,
        hasta: rango.hasta,
        filas: armarKardexT2(productos, movimientos, rango.desde, rango.hasta, saldosAnteriores)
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

    const producto = (await leerProductosT2()).find((actual) => actual.clave === clave);
    if (!producto) throw errorHttp(400, 'Ese insumo no está en la Tabla 2');
    return MovimientoT2.create({
        clave,
        nombre: producto.nombre,
        clase: raw.clase,
        cantidad,
        motivo,
        usuario: objectIdUsuarioOrNull(usuarioId),
        fecha: new Date()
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
    kardexT2,
    listarMovimientosT2,
    crearMovimientoT2,
    anularMovimientoT2
};
