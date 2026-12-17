'use strict';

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
    const familia = Object.prototype.hasOwnProperty.call(FAMILIAS_T2, familiaRaw) ? familiaRaw : 'otros';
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

function redondear3(numero) {
    return Math.round((numero + Number.EPSILON) * 1000) / 1000;
}

function fechaMs(valor) {
    const ms = new Date(valor).getTime();
    return Number.isFinite(ms) ? ms : NaN;
}

function ordenarMovimientos(movimientos) {
    return (movimientos || []).slice().sort((a, b) => {
        const diferencia = fechaMs(a.fecha) - fechaMs(b.fecha);
        if (diferencia) return diferencia;
        return String(a._id || '').localeCompare(String(b._id || ''));
    });
}

function armarKardexT2(productos, movimientos, desde, hasta, saldosAnteriores) {
    const inicio = fechaMs(desde);
    const fin = fechaMs(hasta);
    const usaSaldoAnterior = saldosAnteriores && typeof saldosAnteriores === 'object';
    const listaOrdenada = ordenarMovimientos(movimientos).filter((movimiento) => {
        const fecha = fechaMs(movimiento.fecha);
        return Number.isFinite(fecha) && (!Number.isFinite(fin) || fecha <= fin);
    });
    return (productos || []).map((producto) => {
        let saldo = usaSaldoAnterior && Number.isFinite(Number(saldosAnteriores[producto.clave]))
            ? Number(saldosAnteriores[producto.clave])
            : 0;
        let saldoAnterior = usaSaldoAnterior ? saldo : 0;
        let ingreso = 0;
        let salida = 0;
        let correccion = 0;
        let conteo = null;
        for (const movimiento of listaOrdenada) {
            if (movimiento.clave !== producto.clave) continue;
            const fecha = fechaMs(movimiento.fecha);
            const enRango = !Number.isFinite(inicio) || fecha >= inicio;
            if (enRango) {
                if (movimiento.clase === 'ingreso') {
                    ingreso += movimiento.cantidad;
                    saldo += movimiento.cantidad;
                } else if (movimiento.clase === 'salida') {
                    salida += movimiento.cantidad;
                    saldo -= movimiento.cantidad;
                } else if (movimiento.clase === 'correccion') {
                    correccion += movimiento.cantidad;
                    saldo += movimiento.cantidad;
                } else if (movimiento.clase === 'conteo') {
                    conteo = movimiento.cantidad;
                    saldo = movimiento.cantidad;
                }
            } else if (!usaSaldoAnterior) {
                if (movimiento.clase === 'ingreso') saldo += movimiento.cantidad;
                else if (movimiento.clase === 'salida') saldo -= movimiento.cantidad;
                else if (movimiento.clase === 'correccion') saldo += movimiento.cantidad;
                else if (movimiento.clase === 'conteo') saldo = movimiento.cantidad;
                saldoAnterior = saldo;
            }
        }
        const anterior = redondear3(saldoAnterior);
        const queda = redondear3(saldo);
        const minimo = Number.isFinite(producto.stockMinimo) ? producto.stockMinimo : 0;
        return {
            ...producto,
            saldoAnterior: anterior,
            ingreso: redondear3(ingreso),
            salida: redondear3(salida),
            correccion: redondear3(correccion),
            conteo: conteo === null ? null : redondear3(conteo),
            queda,
            bajoMinimo: minimo > 0 && queda < minimo
        };
    });
}

module.exports = {
    FAMILIAS_T2,
    CLASES_T2,
    slugClave,
    sanearProductoT2,
    sanearNombresTablas,
    armarKardexT2
};
