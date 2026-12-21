'use strict';

const mongoose = require('mongoose');
const { setTimeout: esperar } = require('node:timers/promises');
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
const logger = require('../utils/logger');

const NOMBRES_POR_DEFECTO = { '1': 'Tabla 1', '2': 'Tabla 2' };
const MAPA_PROVEEDORES_T2 = 't2-proveedores';
const MAPA_ESCRITURA_T2 = 't2-escritura-grupal';
const DURACION_BLOQUEO_T2 = 15_000;
const ESPERA_BLOQUEO_T2 = 5_000;

function errorHttp(statusCode, mensaje, claves) {
    return Object.assign(new Error(mensaje), { statusCode, ...(claves ? { claves } : {}) });
}

function errorEscrituraOcupadaT2() {
    return Object.assign(errorHttp(409, 'Otra carga de inventario se está guardando. Intenta de nuevo en unos segundos.'), {
        code: 'T2_ESCRITURA_OCUPADA'
    });
}

// PM2 puede ejecutar varios procesos. Mongo arbitra el bloqueo y permite recuperarlo si uno cae.
async function serializarEscrituraT2(operacion) {
    const clave = MAPA_ESCRITURA_T2;
    const plazo = performance.now() + ESPERA_BLOQUEO_T2;
    const opcionesEspera = () => {
        const timeoutMS = Math.ceil(plazo - performance.now());
        if (timeoutMS <= 0) throw errorEscrituraOcupadaT2();
        return { timeoutMS };
    };
    const token = new mongoose.Types.ObjectId().toString();
    const filtroPropio = { clave, 'vista.token': token };
    const nuevaVigencia = () => ({ token, vence: new Date(Date.now() + DURACION_BLOQUEO_T2) });
    const renovar = async () => {
        const resultado = await MapaSemantico.updateOne(
            { ...filtroPropio, 'vista.vence': { $gt: new Date() } },
            { $set: { vista: nuevaVigencia() } }
        );
        if (!resultado.matchedCount) throw errorEscrituraOcupadaT2();
    };

    try {
        await asegurarMapaT2(clave, opcionesEspera);
        for (;;) {
            const resultado = await MapaSemantico.updateOne(
                { clave, $or: [{ vista: null }, { 'vista.vence': { $lte: new Date() } }] },
                { $set: { vista: nuevaVigencia() } },
                opcionesEspera()
            );
            if (resultado.matchedCount) break;
            await esperar(Math.min(50, opcionesEspera().timeoutMS));
        }
    } catch (error) {
        if (error instanceof mongoose.mongo.MongoOperationTimeoutError) throw errorEscrituraOcupadaT2();
        throw error;
    }

    try {
        return await operacion(renovar);
    } finally {
        await MapaSemantico.updateOne(filtroPropio, { $set: { vista: null } }).catch((error) => {
            logger.error('No se pudo liberar la escritura de Tabla 2', { error: error.message });
        });
    }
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

async function asegurarMapaT2(clave, opciones) {
    try {
        await MapaSemantico.updateOne(
            { clave },
            { $setOnInsert: { mapas: [] } },
            { upsert: true, setDefaultsOnInsert: true, ...opciones?.() }
        );
    } catch (error) {
        if (error.code !== 11000) throw error;
        const doc = await MapaSemantico.findOne({ clave }, null, opciones?.()).lean();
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
    return serializarEscrituraT2(async () => {
        const resultado = await MapaSemantico.updateOne(
            { clave: 't2-productos' },
            { $pull: { mapas: { clave } } }
        );
        await MapaSemantico.updateOne(
            { clave: MAPA_PROVEEDORES_T2, 'mapas.claves': clave },
            { $pull: { 'mapas.$[].claves': clave } }
        );
        if (!resultado || resultado.modifiedCount === 0) {
            throw errorHttp(404, 'Ese insumo no está en la Tabla 2');
        }
        return leerProductosT2();
    });
}

async function leerProveedoresT2() {
    return (await leerMapa(MAPA_PROVEEDORES_T2, 'mapas')) || [];
}

async function buscarProveedorT2(id) {
    const proveedor = (await leerProveedoresT2()).find((actual) => actual.id === id);
    if (!proveedor) throw errorHttp(404, 'Ese proveedor no existe');
    return proveedor;
}

async function datosProveedorT2(raw, parcial = false) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw errorHttp(400, 'Datos del proveedor inválidos');
    }
    const datos = {};
    if (!parcial || Object.hasOwn(raw, 'nombre')) {
        const nombre = typeof raw.nombre === 'string' ? raw.nombre.trim() : '';
        if (!nombre || nombre.length > 80) {
            throw errorHttp(400, 'El nombre del proveedor debe tener entre 1 y 80 caracteres');
        }
        datos.nombre = nombre;
    }
    if (!parcial || Object.hasOwn(raw, 'claves')) {
        if (!Array.isArray(raw.claves)) throw errorHttp(400, 'Las claves del proveedor deben ser una lista');
        const claves = [...new Set(raw.claves.map(claveValidada))];
        const productos = new Set((await leerProductosT2()).map(({ clave }) => clave));
        const ausente = claves.find((clave) => !productos.has(clave));
        if (ausente) throw errorHttp(400, `El insumo ${ausente} no está en la Tabla 2`);
        datos.claves = claves;
    }
    return datos;
}

function crearProveedorT2(raw) {
    return serializarEscrituraT2(async () => {
        const proveedor = { id: new mongoose.Types.ObjectId().toString(), ...await datosProveedorT2(raw) };
        await asegurarMapaT2(MAPA_PROVEEDORES_T2);
        await MapaSemantico.updateOne({ clave: MAPA_PROVEEDORES_T2 }, { $push: { mapas: proveedor } });
        return proveedor;
    });
}

function editarProveedorT2(id, raw) {
    return serializarEscrituraT2(async () => {
        const actual = await buscarProveedorT2(id);
        const datos = await datosProveedorT2(raw, true);
        const campos = Object.entries(datos).map(([campo, valor]) => [`mapas.$.${campo}`, valor]);
        if (campos.length) {
            const resultado = await MapaSemantico.updateOne(
                { clave: MAPA_PROVEEDORES_T2, 'mapas.id': id },
                { $set: Object.fromEntries(campos) }
            );
            if (resultado.matchedCount === 0) throw errorHttp(404, 'Ese proveedor no existe');
        }
        return { ...actual, ...datos };
    });
}

function quitarProveedorT2(id) {
    return serializarEscrituraT2(async () => {
        const resultado = await MapaSemantico.updateOne(
            { clave: MAPA_PROVEEDORES_T2 },
            { $pull: { mapas: { id } } }
        );
        if (resultado.modifiedCount === 0) throw errorHttp(404, 'Ese proveedor no existe');
        return { ok: true };
    });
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

async function detalleVentasT2(inicio, fin, recetas, platoIds, limite = MAX_DETALLE_VENTAS) {
    const aplica = recetas.map(({ platoId, desde, hasta, servicio }) => ({
        plato: new mongoose.Types.ObjectId(platoId), dia: { $gte: desde, ...(hasta ? { $lte: hasta } : {}) },
        ...(servicio === 'llevar' ? { llevar: true } : {})
    }));
    const vendidas = await Comanda.aggregate([
        ...lineasVendidas(inicio, fin, platoIds, { comandaNumber: 1 }),
        { $match: { $or: aplica } },
        { $sort: { createdAt: -1, _id: -1, i: 1 } },
        { $limit: limite + 1 }
    ]);
    return vendidas.flatMap((fila) => recetas
        .filter((linea) => linea.platoId === String(fila.plato) && recetaAplica(linea, fila.dia, fila.llevar))
        .map((linea) => ({
            clave: linea.clave,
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
        detalle: detalle.slice(0, MAX_DETALLE_VENTAS).map(({ clave, ...linea }) => linea),
        manuales: manuales.slice(0, MAX_DETALLE_VENTAS),
        ...(detalle.length > MAX_DETALLE_VENTAS || manuales.length > MAX_DETALLE_VENTAS ? { truncado: true } : {})
    };
}

const MAX_DETALLE_REPORTE_T2 = 4000;

async function ventasDelDiaT2(rango, productos, recetas) {
    const claves = new Set(productos.map(({ clave }) => clave));
    const activas = recetas.filter((linea) => claves.has(linea.clave) && linea.desde <= rango.hastaYmd &&
        (!linea.hasta || linea.hasta >= rango.desdeYmd));
    const platoIds = idsPlatos(activas);
    const [diarias, detalle, salidas] = await Promise.all([
        activas.length ? platosVendidosPorDia(rango.desde, rango.hasta, platoIds) : [],
        activas.length ? detalleVentasT2(rango.desde, rango.hasta, activas, platoIds, MAX_DETALLE_REPORTE_T2) : [],
        MovimientoT2.find({ clase: 'salida', fecha: { $gte: rango.desde, $lte: rango.hasta } })
            .sort({ fecha: -1, _id: -1 }).limit(MAX_DETALLE_REPORTE_T2 + 1).lean()
    ]);
    const ventasPorInsumo = ventasInsumoPorDia(diarias, activas);
    const porClave = new Map(productos.map((producto) => [producto.clave, {
        clave: producto.clave, nombre: producto.nombre, total: 0, detalle: [], manuales: []
    }]));
    for (const linea of detalle) {
        const pack = porClave.get(linea.clave);
        if (pack) pack.detalle.push(linea);
    }
    for (const salida of salidas) {
        const pack = porClave.get(salida.clave);
        if (!pack) continue;
        pack.manuales.push({
            _id: salida._id, cantidad: salida.cantidad, motivo: salida.motivo || '', fecha: salida.fecha
        });
        pack.total += salida.cantidad;
    }
    for (const pack of porClave.values()) {
        for (const cantidad of ventasPorInsumo.get(pack.clave)?.values() || []) pack.total += cantidad;
        pack.total = redondear3(pack.total);
        pack.detalle = pack.detalle.slice(0, MAX_DETALLE_REPORTE_T2);
        pack.manuales = pack.manuales.slice(0, MAX_DETALLE_REPORTE_T2);
    }
    return {
        ventas: [...porClave.values()].filter((pack) => pack.total > 0 || pack.detalle.length || pack.manuales.length),
        truncado: detalle.length > MAX_DETALLE_REPORTE_T2 || salidas.length > MAX_DETALLE_REPORTE_T2
    };
}

async function reporteDiaT2(desdeRaw, hastaRaw) {
    const rango = rangoOperativo(desdeRaw, hastaRaw);
    const [kardex, movimientos, productos, recetas] = await Promise.all([
        kardexT2(rango.desdeYmd, rango.hastaYmd),
        listarMovimientosT2(rango.desdeYmd, rango.hastaYmd),
        leerProductosT2(),
        leerRecetasT2({ incluirHistoricas: true })
    ]);
    const ventas = await ventasDelDiaT2(rango, productos, recetas);
    return {
        desde: kardex.desde,
        hasta: kardex.hasta,
        filas: kardex.filas,
        movimientos,
        ventas: ventas.ventas,
        ...(ventas.truncado || movimientos.length >= 2000 ? { truncado: true } : {})
    };
}

async function listarMovimientosT2(desdeRaw, hastaRaw, claveRaw) {
    const rango = rangoOperativo(desdeRaw, hastaRaw);
    const filtro = { fecha: { $gte: rango.desde, $lte: rango.hasta } };
    if (claveRaw !== undefined && claveRaw !== '') filtro.clave = claveValidada(claveRaw);
    const movimientos = await MovimientoT2.find(filtro).sort({ fecha: -1, _id: -1 }).limit(2000).lean();
    return movimientos;
}

function validarCantidadMovimientoT2(cantidad, clase) {
    if (typeof cantidad !== 'number' || !Number.isFinite(cantidad)) {
        throw errorHttp(400, 'La cantidad debe ser un número finito');
    }
    if (Math.abs(cantidad) > 1000000) {
        throw errorHttp(400, 'La cantidad es demasiado grande');
    }
    if ((clase === 'ingreso' || clase === 'salida') && cantidad <= 0) {
        throw errorHttp(400, 'Ingreso y salida requieren una cantidad mayor a cero');
    }
    if (clase === 'conteo' && cantidad < 0) throw errorHttp(400, 'El conteo no puede ser negativo');
    if (clase === 'correccion' && cantidad === 0) throw errorHttp(400, 'La corrección no puede ser cero');
}

function validarMotivoMovimientoT2(raw) {
    const motivo = raw === undefined || raw === null
        ? ''
        : typeof raw === 'string' ? raw.trim() : null;
    if (motivo === null || motivo.length > 200) throw errorHttp(400, 'El motivo no puede superar 200 caracteres');
    return motivo;
}

function crearMovimientoT2(raw, usuarioId) {
    return serializarEscrituraT2((renovar) => guardarMovimientoT2(raw, usuarioId, renovar));
}

async function guardarMovimientoT2(raw, usuarioId, renovar) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw errorHttp(400, 'Datos del movimiento inválidos');
    const clave = claveValidada(raw.clave);
    if (!CLASES_T2.includes(raw.clase)) throw errorHttp(400, 'Clase de movimiento inválida');
    const cantidad = raw.cantidad;
    validarCantidadMovimientoT2(cantidad, raw.clase);
    const motivo = validarMotivoMovimientoT2(raw.motivo);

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
    await renovar();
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

function anularMovimientoT2(id) {
    return serializarEscrituraT2((renovar) => quitarMovimientoT2(id, renovar));
}

async function quitarMovimientoT2(id, renovar) {
    if (typeof id !== 'string' || !mongoose.Types.ObjectId.isValid(id)) {
        throw errorHttp(400, 'Identificador de movimiento inválido');
    }
    const movimiento = await MovimientoT2.findById(id);
    if (!movimiento) throw errorHttp(404, 'Ese movimiento no existe');
    if (movimiento.loteId) throw errorHttp(409, 'Este movimiento pertenece a un lote. Revierte el lote completo.');
    const { inicio, fin } = boundsDiaOperativo(new Date());
    const fecha = new Date(movimiento.fecha);
    if (Number.isNaN(fecha.getTime()) || fecha < inicio || fecha > fin) {
        throw errorHttp(409, 'Solo se anula lo del día de hoy');
    }
    await renovar();
    const resultado = await MovimientoT2.deleteOne({
        _id: movimiento._id,
        fecha: { $gte: inicio, $lte: fin }
    });
    if (!resultado || resultado.deletedCount !== 1) {
        throw errorHttp(409, 'El movimiento ya no está disponible para anular');
    }
    return movimiento;
}

function validarLineasLoteT2(lineas, clase) {
    if (!Array.isArray(lineas) || !lineas.length) throw errorHttp(400, 'Agrega al menos un insumo al lote');
    if (lineas.length > 150) throw errorHttp(400, 'El lote no puede superar 150 insumos');
    const claves = new Set();
    return lineas.map((linea) => {
        const clave = claveValidada(linea?.clave);
        if (claves.has(clave)) throw errorHttp(400, `La clave ${clave} está repetida en el lote`);
        if (linea.clase !== undefined && linea.clase !== clase) {
            throw errorHttp(400, 'El lote no puede mezclar ingresos y salidas');
        }
        const cantidad = linea.cantidad;
        validarCantidadMovimientoT2(cantidad, clase);
        if (redondear3(cantidad) !== cantidad) throw errorHttp(400, 'La cantidad admite hasta 3 decimales');
        claves.add(clave);
        return { clave, cantidad };
    });
}

async function clavesConConteoT2(claves, fecha) {
    const conteos = await MovimientoT2.find({ clave: { $in: claves }, clase: 'conteo', fecha }).lean();
    const contadas = new Set(conteos.map(({ clave }) => clave));
    return claves.filter((clave) => contadas.has(clave));
}

function totalesLoteT2(filas) {
    return {
        totalProductos: filas.length,
        totalUnidades: redondear3(filas.reduce((total, { cantidad }) => total + cantidad, 0))
    };
}

function crearLoteT2(raw, usuarioId, auditar) {
    return serializarEscrituraT2((renovar) => guardarLoteT2(raw, usuarioId, renovar, auditar));
}

async function guardarLoteT2(raw, usuarioId, renovar, auditar) {
    const clase = raw?.clase;
    if (clase !== 'ingreso' && clase !== 'salida') throw errorHttp(400, 'Elige ingreso o salida para el lote');
    const motivo = validarMotivoMovimientoT2(raw.motivo);
    if (!motivo) throw errorHttp(400, 'El motivo es obligatorio');
    const lineas = validarLineasLoteT2(raw.lineas, clase);
    const proveedorId = raw.proveedorId;
    if (proveedorId != null && typeof proveedorId !== 'string') throw errorHttp(400, 'Proveedor inválido');
    const [productos, proveedor] = await Promise.all([
        leerProductosT2(),
        proveedorId ? buscarProveedorT2(proveedorId) : null
    ]);
    const nombres = new Map(productos.map(({ clave, nombre }) => [clave, nombre]));
    const claves = lineas.map(({ clave }) => clave);
    const ausente = claves.find((clave) => !nombres.has(clave));
    if (ausente) throw errorHttp(400, `El insumo ${ausente} no está en la Tabla 2`);

    const fecha = new Date();
    const hoy = ymdOperativo(fecha);
    const { inicio, fin } = boundsDiaOperativo(hoy);
    const contadas = await clavesConConteoT2(claves, { $gte: inicio, $lte: fin });
    if (contadas.length) throw errorHttp(409, 'Hay insumos con conteo en el día de hoy', contadas);
    if (clase === 'salida') {
        const { filas } = await kardexT2(hoy);
        const saldos = new Map(filas.map(({ clave, queda }) => [clave, queda]));
        const excedidas = lineas.filter(({ clave, cantidad }) => cantidad > (saldos.get(clave) ?? 0));
        if (excedidas.length) {
            throw errorHttp(409, 'La cantidad supera el Queda de hoy', excedidas.map(({ clave }) => clave));
        }
    }

    const loteId = new mongoose.Types.ObjectId().toString();
    const datos = { loteId, clase, fecha, motivo, usuario: objectIdUsuarioOrNull(usuarioId) };
    if (proveedor) Object.assign(datos, { proveedorId: proveedor.id, proveedor: proveedor.nombre });
    const filas = lineas.map((linea) => ({ ...linea, ...datos, nombre: nombres.get(linea.clave) }));
    const lote = { loteId, clase, fecha, ...totalesLoteT2(filas) };
    await renovar();
    try {
        await MovimientoT2.insertMany(filas, { ordered: true });
        await auditar?.({ ...lote, motivo });
    } catch (error) {
        try {
            await MovimientoT2.deleteMany({ loteId });
        } catch (compensacion) {
            throw new AggregateError([error, compensacion], `No se pudo limpiar el lote ${loteId}: ${compensacion.message}`);
        }
        throw error;
    }
    return lote;
}

async function listarLotesT2(proveedor, limiteRaw) {
    if (proveedor !== undefined && typeof proveedor !== 'string') throw errorHttp(400, 'Proveedor inválido');
    const limite = typeof limiteRaw === 'string' && /^\d+$/.test(limiteRaw)
        ? Number(limiteRaw) : limiteRaw === undefined ? 20 : limiteRaw;
    if (!Number.isSafeInteger(limite) || limite < 1) throw errorHttp(400, 'Límite de lotes inválido');
    const filtro = { loteId: { $type: 'string' }, ...(proveedor ? { proveedorId: proveedor } : {}) };
    return MovimientoT2.aggregate([
        { $match: filtro },
        { $sort: { _id: 1 } },
        { $group: {
            _id: '$loteId', clase: { $first: '$clase' }, fecha: { $first: '$fecha' }, motivo: { $first: '$motivo' },
            proveedorId: { $first: { $ifNull: ['$proveedorId', null] } },
            proveedor: { $first: { $ifNull: ['$proveedor', null] } },
            lineas: { $push: { clave: '$clave', nombre: '$nombre', cantidad: '$cantidad' } },
            totalProductos: { $sum: 1 }, totalUnidades: { $sum: '$cantidad' }
        } },
        { $sort: { fecha: -1, _id: -1 } },
        { $limit: limite },
        { $project: {
            _id: 0, loteId: '$_id', clase: 1, fecha: 1, motivo: 1, proveedor: 1, proveedorId: 1, lineas: 1,
            totalProductos: 1, totalUnidades: { $round: ['$totalUnidades', 3] }
        } }
    ], { allowDiskUse: true });
}

function revertirLoteT2(loteId, auditar) {
    return serializarEscrituraT2(async (renovar) => {
        const filtro = { loteId };
        const filas = await MovimientoT2.find(filtro).lean();
        if (!filas.length) throw errorHttp(404, 'Ese lote no existe');
        const { clase, fecha, motivo } = filas[0];
        const inicio = boundsDiaOperativo(fecha).inicio;
        const claves = filas.map(({ clave }) => clave);
        const contadas = await clavesConConteoT2(claves, { $gte: inicio });
        if (contadas.length) throw errorHttp(409, 'Hay insumos con conteo desde el día operativo del lote', contadas);
        await renovar();
        try {
            const { deletedCount } = await MovimientoT2.deleteMany(filtro);
            if (deletedCount !== filas.length) throw new Error('El borrado del lote fue incompleto');
            await auditar?.({ loteId, clase, fecha, motivo, ...totalesLoteT2(filas) });
            return { ok: true, filas: deletedCount };
        } catch (error) {
            try {
                await MovimientoT2.bulkWrite(filas.map((fila) => ({
                    updateOne: { filter: { _id: fila._id }, update: { $setOnInsert: fila }, upsert: true }
                })), { ordered: false });
            } catch (compensacion) {
                throw new AggregateError([error, compensacion], `No se pudo restaurar el lote ${loteId}: ${compensacion.message}`);
            }
            throw error;
        }
    });
}

module.exports = {
    leerNombresTablas,
    guardarNombresTablas,
    leerProductosT2,
    agregarProductoT2,
    editarProductoT2,
    quitarProductoT2,
    leerProveedoresT2,
    crearProveedorT2,
    editarProveedorT2,
    quitarProveedorT2,
    listarLotesT2,
    crearLoteT2,
    revertirLoteT2,
    sembrarT2,
    leerRecetasT2,
    guardarRecetaPlatoT2,
    platosVendidosPorDia,
    kardexT2,
    ventasT2,
    reporteDiaT2,
    listarMovimientosT2,
    crearMovimientoT2,
    anularMovimientoT2
};
