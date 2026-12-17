'use strict';

const { Types } = require('mongoose');

const FAMILIAS_T2 = {
    aceites: 'Aceites',
    salsas: 'Salsas',
    harinas: 'Harinas',
    vinagres: 'Vinagres, vino y sillao',
    fideos: 'Fideos',
    limpieza: 'Limpieza',
    bolsas: 'Bolsas',
    papel: 'Servilletas y papel',
    taperes: 'Táperes',
    descartables: 'Descartables',
    otros: 'Otros'
};

const CLASES_T2 = ['ingreso', 'salida', 'conteo', 'correccion'];
const PATRON_CLAVE = /^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/;
// shortcut: las versiones cerradas (hasta) cuentan para este tope y no se purgan (~1 700 ediciones con ~300 líneas vivas); si se acerca, purgar las cerradas antes del último Saldo real de su insumo.
const MAX_LINEAS_RECETA_T2 = 2000;

function error400(mensaje) {
    return Object.assign(new Error(mensaje), { statusCode: 400 });
}

function esObjeto(valor) {
    return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function slugClave(nombre) {
    if (typeof nombre !== 'string') return '';
    const texto = nombre.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const tokens = texto.match(/[a-z0-9]+/g) || [];
    const partes = [];
    let longitud = 0;
    for (const token of tokens) {
        if (partes.length === 13) break;
        const nuevaLongitud = longitud + token.length + (partes.length ? 1 : 0);
        if (nuevaLongitud > 80) break;
        partes.push(token);
        longitud = nuevaLongitud;
    }
    return partes.join('-');
}

function stringValidado(valor, campo, maximo, { requerido = false, predeterminado = '' } = {}) {
    if (valor === undefined || valor === null) {
        if (requerido) throw error400(`${campo} es obligatorio`);
        return predeterminado;
    }
    if (typeof valor !== 'string') throw error400(`${campo} debe ser texto`);
    const texto = valor.trim();
    if (requerido && !texto) throw error400(`${campo} es obligatorio`);
    if (texto.length > maximo) throw error400(`${campo} no puede superar ${maximo} caracteres`);
    return texto;
}

function sanearProductoT2(raw) {
    if (!esObjeto(raw)) throw error400('Datos del insumo inválidos');
    const nombre = stringValidado(raw.nombre, 'El nombre', 80, { requerido: true });
    const clave = raw.clave === undefined || raw.clave === null || raw.clave === ''
        ? slugClave(nombre)
        : stringValidado(raw.clave, 'La clave', 80, { requerido: true });
    if (!PATRON_CLAVE.test(clave)) throw error400('La clave del insumo no es válida');

    const familiaRaw = raw.familia === undefined || raw.familia === null || raw.familia === ''
        ? 'otros'
        : stringValidado(raw.familia, 'La familia', 40);
    // Familias de fábrica o cualquier slug válido (permite personalizar grupos nuevos).
    const familia = Object.prototype.hasOwnProperty.call(FAMILIAS_T2, familiaRaw) || PATRON_CLAVE.test(familiaRaw)
        ? familiaRaw
        : 'otros';
    const unidad = stringValidado(raw.unidad, 'La unidad', 20, { predeterminado: 'und' }) || 'und';
    const presentacion = stringValidado(raw.presentacion, 'La presentación', 120);
    const stockMinimo = raw.stockMinimo === undefined || raw.stockMinimo === null || raw.stockMinimo === ''
        ? 0
        : raw.stockMinimo;
    if (typeof stockMinimo !== 'number' || !Number.isFinite(stockMinimo) || stockMinimo < 0) {
        throw error400('El mínimo debe ser un número finito mayor o igual a cero');
    }
    return {
        clave,
        nombre,
        familia,
        unidad,
        presentacion,
        stockMinimo,
        revisar: raw.revisar === true
    };
}

function sanearNombresTablas(raw) {
    if (!esObjeto(raw)) throw error400('Los nombres de las tablas deben ser un objeto');
    const nombre = (numero, predeterminado) => {
        const valor = raw[String(numero)];
        if (valor === undefined || valor === null) return predeterminado;
        const texto = stringValidado(valor, `El nombre de la Tabla ${numero}`, 40);
        return texto || predeterminado;
    };
    return { '1': nombre(1, 'Tabla 1'), '2': nombre(2, 'Tabla 2') };
}

function validarPlatoIdT2(platoId) {
    if (typeof platoId !== 'string' || !/^[a-f0-9]{24}$/i.test(platoId) || !Types.ObjectId.isValid(platoId)) {
        throw error400('Plato inválido');
    }
    return platoId.toLowerCase();
}

function sanearRecetasT2(lista, productosT2, vigentes = []) {
    if (!Array.isArray(lista)) throw error400('Las líneas de receta deben ser un arreglo');
    if (lista.length > MAX_LINEAS_RECETA_T2) throw error400('Demasiadas líneas de receta');
    const claves = new Set(productosT2.map(({ clave }) => clave));
    const porPlato = new Map();
    return lista.map((linea) => {
        const platoId = validarPlatoIdT2(linea?.platoId);
        const { clave, cantidad } = linea;
        if (typeof clave !== 'string' || !PATRON_CLAVE.test(clave)) {
            throw error400('Ese insumo no está en la Tabla 2');
        }
        if (typeof cantidad !== 'number' || !Number.isFinite(cantidad) || cantidad <= 0) {
            throw error400('La cantidad por plato debe ser mayor a cero');
        }
        if (cantidad > 1000) throw error400('La cantidad por plato es demasiado grande');
        const servicio = linea.servicio === 'llevar' ? 'llevar' : 'todos';
        if (!claves.has(clave) && !vigentes.some((actual) =>
            actual.platoId === platoId && actual.clave === clave && actual.cantidad === cantidad && actual.servicio === servicio
        )) {
            throw error400('Ese insumo no está en la Tabla 2');
        }
        if (!porPlato.has(platoId)) porPlato.set(platoId, new Set());
        const insumos = porPlato.get(platoId);
        const insumoServicio = `${clave}:${servicio}`;
        if (insumos.size === 50) throw error400('Demasiados insumos para un plato');
        if (insumos.has(insumoServicio)) throw error400('Ese insumo ya está en la receta de ese plato');
        insumos.add(insumoServicio);
        const plato = stringValidado(linea.plato, 'El plato', 160);
        return { platoId, plato, clave, cantidad, servicio };
    });
}

function redondear3(numero) {
    return Math.round((numero + Number.EPSILON) * 1000) / 1000;
}

function recetaAplica(linea, dia, llevar) {
    return dia >= linea.desde && (!linea.hasta || dia <= linea.hasta) && (linea.servicio === 'todos' || llevar);
}

function ventasInsumoPorDia(filasPlatos, recetas) {
    const recetasPorPlato = new Map();
    for (const linea of recetas) {
        if (!recetasPorPlato.has(linea.platoId)) recetasPorPlato.set(linea.platoId, []);
        recetasPorPlato.get(linea.platoId).push(linea);
    }
    const ventas = new Map();
    for (const { dia, plato, llevar, cantidad } of filasPlatos) {
        for (const linea of recetasPorPlato.get(String(plato)) || []) {
            if (!recetaAplica(linea, dia, llevar)) continue;
            if (!ventas.has(linea.clave)) ventas.set(linea.clave, new Map());
            const porDia = ventas.get(linea.clave);
            porDia.set(dia, (porDia.get(dia) || 0) + cantidad * linea.cantidad);
        }
    }
    for (const porDia of ventas.values()) {
        for (const [dia, venta] of porDia) porDia.set(dia, redondear3(venta));
    }
    return ventas;
}

function armarKardexT2(productos, diasManuales, ventasPorInsumo, desde, hasta) {
    const manualesPorInsumo = new Map();
    for (const manual of diasManuales) {
        if (manual.dia > hasta) continue;
        if (!manualesPorInsumo.has(manual.clave)) manualesPorInsumo.set(manual.clave, new Map());
        manualesPorInsumo.get(manual.clave).set(manual.dia, manual);
    }
    return productos.map((producto) => {
        const manuales = manualesPorInsumo.get(producto.clave) || new Map();
        const ventas = ventasPorInsumo.get(producto.clave) || new Map();
        const dias = [...new Set([...manuales.keys(), ...ventas.keys(), desde, hasta])].sort();
        let cierre = 0;
        let saldoAnterior = 0;
        let queda = 0;
        let ingreso = 0;
        let salida = 0;
        let correccion = 0;
        let venta = 0;
        let saldoReal = null;
        let diferencia = null;
        for (const dia of dias) {
            if (dia > hasta) break;
            const manual = manuales.get(dia) || {};
            const ventaDia = ventas.get(dia) || 0;
            if (dia === desde) saldoAnterior = cierre;
            queda = cierre + (manual.ingreso || 0) + (manual.correccion || 0) - (manual.salida || 0) - ventaDia;
            cierre = manual.saldoReal ?? queda;
            if (dia < desde) continue;
            ingreso += manual.ingreso || 0;
            salida += manual.salida || 0;
            correccion += manual.correccion || 0;
            venta += ventaDia;
            if (manual.saldoReal != null) {
                saldoReal = redondear3(manual.saldoReal);
                diferencia = redondear3(manual.saldoReal - queda);
            }
        }
        queda = redondear3(queda);
        return {
            ...producto,
            saldoAnterior: redondear3(saldoAnterior),
            ingreso: redondear3(ingreso),
            salida: redondear3(salida),
            correccion: redondear3(correccion),
            venta: redondear3(venta),
            ingresoTotal: redondear3(Math.max(0, saldoAnterior + ingreso)),
            queda,
            saldoReal,
            diferencia,
            conteo: saldoReal,
            bajoMinimo: producto.stockMinimo > 0 && queda < producto.stockMinimo
        };
    });
}

module.exports = {
    FAMILIAS_T2,
    CLASES_T2,
    MAX_LINEAS_RECETA_T2,
    slugClave,
    sanearProductoT2,
    sanearNombresTablas,
    validarPlatoIdT2,
    sanearRecetasT2,
    redondear3,
    recetaAplica,
    ventasInsumoPorDia,
    armarKardexT2
};
