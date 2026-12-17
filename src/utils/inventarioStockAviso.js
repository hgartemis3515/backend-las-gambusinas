'use strict';

const logger = require('./logger');
const { ymdOperativo } = require('./diaOperativoRestaurante');

const EVENTO = 'inventario:stock-actualizado';
const NAMESPACES = ['/admin', '/cocina', '/mozos'];

let revision = 1;
let timer = null;
let diaVisto = '';

function revisionActual() {
    return revision;
}

function emitir(rev) {
    const io = global.io;
    if (!io || typeof io.of !== 'function') return;
    const payload = { revision: rev, en: new Date().toISOString() };
    NAMESPACES.forEach((ns) => {
        try {
            io.of(ns).emit(EVENTO, payload);
        } catch (error) {
            logger.error('No se pudo emitir inventario:stock-actualizado', { ns, error: error.message });
        }
    });
}

function marcarStock() {
    revision += 1;
    const rev = revision;
    clearTimeout(timer);
    timer = setTimeout(() => emitir(rev), 350);
    if (timer.unref) timer.unref();
    return rev;
}

function vigilarDia() {
    try { diaVisto = ymdOperativo(); } catch (error) { diaVisto = ''; }
    const reloj = setInterval(() => {
        let ahora = '';
        try { ahora = ymdOperativo(); } catch (error) { return; }
        if (!ahora) return;
        if (diaVisto && ahora !== diaVisto) marcarStock();
        diaVisto = ahora;
    }, 30000);
    if (reloj.unref) reloj.unref();
}

vigilarDia();

function avisarVisible() {
    const io = global.io;
    if (!io || typeof io.of !== 'function') return;
    const en = new Date().toISOString();
    for (const ns of ['/cocina', '/mozos']) {
        try {
            io.of(ns).emit('inventario:stock-visible', { en });
        } catch (error) {
            logger.error('No se pudo emitir inventario:stock-visible', { ns, error: error.message });
        }
    }
}

module.exports = { marcarStock, revisionActual, EVENTO, avisarVisible };
