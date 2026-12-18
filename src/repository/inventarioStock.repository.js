'use strict';

const mongoose = require('mongoose');
const logger = require('../utils/logger');
const { ymdOperativo, boundsDiaOperativo } = require('../utils/diaOperativoRestaurante');
const { KARDEX, GRUPOS } = require('../utils/inventarioRubros');
const { esRubroRetirado } = require('../../public/assets/js/inventarioRelaciones');
const { marcarStock, revisionActual } = require('../utils/inventarioStockAviso');
const {
    proyectarStock,
    completarClaves,
    aplicarFamiliasStock,
    familiasAjustadas,
    ordenarStockComoHoja,
    claveStockValida,
    clavesPedido
} = require('../utils/inventarioStockOperativo');
const inventario = require('./inventario.repository');
const MapaSemantico = require('../database/models/inventarioMapa.model');
const Plato = require('../database/models/plato.model');

const CLAVE_PANEL = 'stock-panel:';
const CLAVE_MOZOS = 'stock-mozos';
const CLAVE_COCINA = 'stock-cocina';
const CLAVE_FAMILIAS = 'stock-familias';
const CLAVE_MODAL = 'stock-modal-cocina';
const MAX_PANEL = 80;
const MAX_MOZOS = 400;
const TAMS_LETRA_MODAL = [16, 18, 22, 26, 32];
const TAMS_NUMERO_MODAL = [20, 28, 36, 48];
const CLAVE_VISIBLE = 'stock-visible';
const MAX_USUARIOS_VISIBLE = 200;
const MAX_CATALOGO_VISIBLE = 400;
const DEFAULTS_VISIBLE = {
    comandas: { activo: true, max: 20 },
    monitor: { activo: true, max: 40 },
    mozos: { activo: false, max: 12 }
};
const MAX_NUBE = 24;
const GROSORES_NUBE = [1, 2, 3, 4, 6];

let cache = null;
let inflight = null;
let cacheVisible = null;

function rangoHoy() {
    const borde = boundsDiaOperativo(ymdOperativo());
    return { desde: borde.inicio, hasta: borde.fin };
}

function excluirClaves() {
    const set = new Set();
    KARDEX.forEach((k) => { if (k && k.suma) set.add(k.clave); });
    GRUPOS.forEach((g) => { if (g && g.id) set.add(g.id); });
    return set;
}

function slugFamilia(nombre) {
    return String(nombre || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
}

function idsFamiliaBase() {
    return new Set(GRUPOS.map((g) => g.id).concat(['suelto']));
}

function ajusteFamiliasVacio() {
    return { nombres: {}, propias: [], miembros: {} };
}

async function leerAjusteFamilias() {
    const doc = await MapaSemantico.findOne({ clave: CLAVE_FAMILIAS }).select('vista').lean();
    const vista = doc && doc.vista && typeof doc.vista === 'object' ? doc.vista : {};
    const base = idsFamiliaBase();
    const propias = [];
    const vistos = new Set();
    (Array.isArray(vista.propias) ? vista.propias : []).forEach((raw) => {
        const id = slugFamilia(raw && (raw.id || raw.nombre));
        const nombre = String(raw && raw.nombre || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        if (!id || !nombre || base.has(id) || vistos.has(id)) return;
        vistos.add(id);
        propias.push({ id, nombre });
    });
    const conocidas = new Set(base);
    propias.forEach((f) => conocidas.add(f.id));
    const nombres = {};
    const srcNombres = vista.nombres && typeof vista.nombres === 'object' ? vista.nombres : {};
    Object.keys(srcNombres).forEach((id) => {
        if (!conocidas.has(id)) return;
        const nombre = String(srcNombres[id] || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        if (nombre) nombres[id] = nombre;
    });
    const miembros = {};
    const srcMiembros = vista.miembros && typeof vista.miembros === 'object' ? vista.miembros : {};
    Object.keys(srcMiembros).forEach((clave) => {
        const id = String(srcMiembros[clave] || '').trim().toLowerCase();
        if (!claveStockValida(clave) || !conocidas.has(id)) return;
        miembros[clave] = id;
    });
    return { nombres, propias, miembros };
}

async function guardarAjusteFamilias(ajuste) {
    await MapaSemantico.findOneAndUpdate(
        { clave: CLAVE_FAMILIAS },
        { $set: { vista: ajuste } },
        { upsert: true }
    );
    marcarStock();
}

async function guardarFamiliasStock(body) {
    const actual = await leerAjusteFamilias();
    const src = body || {};
    const base = idsFamiliaBase();
    if (src.crear && src.crear.nombre) {
        const nombre = String(src.crear.nombre).trim().replace(/\s+/g, ' ').slice(0, 40);
        let id = slugFamilia(nombre);
        if (!nombre || !id) {
            const err = new Error('Escribe el nombre de la categoría');
            err.statusCode = 400;
            throw err;
        }
        let n = 2;
        const ocupados = new Set(base);
        actual.propias.forEach((f) => ocupados.add(f.id));
        while (ocupados.has(id)) id = slugFamilia(nombre).slice(0, 20) + '-' + n++;
        actual.propias.push({ id, nombre });
        actual.nombres[id] = nombre;
    }
    if (src.renombrar && src.renombrar.id) {
        const id = String(src.renombrar.id).trim().toLowerCase();
        const nombre = String(src.renombrar.nombre || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        const propia = actual.propias.find((f) => f.id === id);
        const conocida = base.has(id) || propia;
        if (!conocida || !nombre) {
            const err = new Error('Esa categoría no se puede renombrar');
            err.statusCode = 400;
            throw err;
        }
        actual.nombres[id] = nombre;
        if (propia) propia.nombre = nombre;
    }
    if (src.eliminar) {
        const id = String(src.eliminar).trim().toLowerCase();
        if (base.has(id)) {
            const err = new Error('Esa categoría es del inventario. Puedes renombrarla o sacar sus productos.');
            err.statusCode = 400;
            throw err;
        }
        actual.propias = actual.propias.filter((f) => f.id !== id);
        delete actual.nombres[id];
        Object.keys(actual.miembros).forEach((clave) => {
            if (actual.miembros[clave] === id) delete actual.miembros[clave];
        });
    }
    if (src.poner && src.poner.familiaId) {
        const id = String(src.poner.familiaId).trim().toLowerCase();
        const conocida = base.has(id) || actual.propias.some((f) => f.id === id);
        if (!conocida) {
            const err = new Error('Elige una categoría que exista');
            err.statusCode = 400;
            throw err;
        }
        (Array.isArray(src.poner.claves) ? src.poner.claves : []).slice(0, 80).forEach((raw) => {
            const clave = String(raw || '').trim().toLowerCase();
            if (!claveStockValida(clave)) return;
            actual.miembros[clave] = id;
        });
    }
    await guardarAjusteFamilias(actual);
    return stockCocina();
}

async function calcular() {
    const { desde, hasta } = rangoHoy();
    const [libro, productos] = await Promise.all([
        inventario.filasCartaEn(desde, hasta),
        inventario.leerProductos().catch(() => [])
    ]);
    const fuera = excluirClaves();
    (libro.filas || []).forEach((f) => {
        const clave = f && (f.rubro || f.plato);
        if (clave && esRubroRetirado(clave)) fuera.add(clave);
    });
    const ajuste = await leerAjusteFamilias();
    const vista = await inventario.leerVistaInventario().catch(() => null);
    const orden = vista && Array.isArray(vista.orden) ? vista.orden : [];
    const items = aplicarFamiliasStock(proyectarStock({
        filas: libro.filas,
        opciones: libro.cocidoOpciones,
        productos,
        grupos: GRUPOS,
        excluir: fuera
    }), ajuste, GRUPOS);
    const familias = familiasAjustadas(items, GRUPOS, ajuste);
    const ordenado = ordenarStockComoHoja(items, familias, orden, GRUPOS);
    return {
        dia: ymdOperativo(),
        items: ordenado.items,
        familias: ordenado.familias
    };
}

async function proyeccion() {
    for (let intento = 0; intento < 4; intento++) {
        const rev = revisionActual();
        if (cache && cache.revision === rev) return cache.data;
        if (!inflight || inflight.revision !== rev) {
            const pedido = rev;
            const promise = calcular().then((data) => {
                const listo = {
                    ...data,
                    revision: pedido,
                    actualizado: new Date().toISOString()
                };
                if (revisionActual() === pedido) cache = { revision: pedido, data: listo };
                return listo;
            }).finally(() => {
                if (inflight && inflight.revision === pedido) inflight = null;
            });
            inflight = { revision: pedido, promise };
        }
        await inflight.promise;
        if (cache && cache.revision === revisionActual()) return cache.data;
    }
    const data = await calcular();
    return { ...data, revision: revisionActual(), actualizado: new Date().toISOString() };
}

function clavesDeQuery(valor, maximo = MAX_PANEL) {
    return clavesPedido(valor, maximo);
}

async function stockOperativo(clavesQuery, maximo = MAX_PANEL) {
    const base = await proyeccion();
    const claves = clavesDeQuery(clavesQuery, maximo);
    return {
        success: true,
        revision: base.revision,
        dia: base.dia,
        actualizado: base.actualizado,
        familias: base.familias,
        items: completarClaves(base.items, claves)
    };
}

function idUsuario(req) {
    let id = req.admin && (req.admin.id || req.admin._id);
    if (id && typeof id === 'object' && typeof id.toString === 'function') id = id.toString();
    id = String(id || '');
    if (!/^[a-f0-9]{24}$/i.test(id)) {
        const err = new Error('Sesión sin usuario');
        err.statusCode = 401;
        throw err;
    }
    return id;
}

function sanearOrden(lista) {
    const fuera = excluirClaves();
    const vistos = new Set();
    const out = [];
    (Array.isArray(lista) ? lista : []).forEach((raw) => {
        const clave = String(raw || '').trim().toLowerCase();
        if (!clave || !claveStockValida(clave) || fuera.has(clave) || vistos.has(clave)) return;
        vistos.add(clave);
        out.push(clave);
    });
    return out.slice(0, MAX_PANEL);
}

function ordenPedido(lista) {
    if (!Array.isArray(lista)) {
        const err = new Error('La lista de productos no es válida');
        err.statusCode = 400;
        throw err;
    }
    const fuera = excluirClaves();
    const vistos = new Set();
    const orden = [];
    lista.forEach((raw) => {
        const clave = String(raw || '').trim().toLowerCase();
        if (!clave || vistos.has(clave)) return;
        if (!claveStockValida(clave) || fuera.has(clave)) {
            const err = new Error('Hay un producto que no se puede fijar');
            err.statusCode = 400;
            throw err;
        }
        vistos.add(clave);
        orden.push(clave);
    });
    if (orden.length > MAX_PANEL) {
        const err = new Error('Se pueden fijar hasta ' + MAX_PANEL + ' productos');
        err.statusCode = 400;
        throw err;
    }
    return orden;
}

async function catalogoClaves() {
    const base = await proyeccion();
    return new Set((base.items || []).filter((it) => it.disponible !== false).map((it) => it.clave));
}

function colorPanel(valor, fallback) {
    const texto = String(valor || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(texto) ? texto.toLowerCase() : fallback;
}

function sanearEstilo(raw) {
    const src = raw || {};
    const nombre = String(src.nombre || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (nombre && !/^[a-zA-Z0-9áéíóúñüÁÉÍÓÚÑÜ .+-]+$/.test(nombre)) {
        const err = new Error('El nombre en comandas usa letras y números, hasta 40 caracteres');
        err.statusCode = 400;
        throw err;
    }
    let tamano = Number(src.tamano);
    if (!Number.isFinite(tamano)) tamano = 14;
    tamano = Math.max(12, Math.min(40, Math.round(tamano)));
    return {
        nombre,
        tipo: src.tipo === 'cocido' ? 'cocido' : (src.tipo === 'crudo' ? 'crudo' : ''),
        tamano,
        grosor: Number.isFinite(Number(src.grosor)) ? Math.max(1, Math.min(8, Math.round(Number(src.grosor)))) : 2,
        color: colorPanel(src.color, '#5eead4'),
        colorBorde: colorPanel(src.colorBorde, '#d4af37'),
        fondo: colorPanel(src.fondo, '#14141f'),
        fondoCuadro: colorPanel(src.fondoCuadro, '#14141f'),
        forma: src.forma === 'cuadrada' ? 'cuadrada' : 'circular'
    };
}

function sanearEstilos(mapa) {
    const src = mapa && typeof mapa === 'object' ? mapa : {};
    const out = {};
    Object.keys(src).forEach((raw) => {
        const clave = String(raw || '').trim().toLowerCase();
        if (!claveStockValida(clave) || out[clave]) return;
        try {
            out[clave] = sanearEstilo(src[raw]);
        } catch (error) {
            /* una entrada vieja inválida no tumba el resto */
        }
    });
    return out;
}

async function leerPreferenciaPanel(req) {
    const id = idUsuario(req);
    const doc = await MapaSemantico.findOne({ clave: CLAVE_PANEL + id }).select('vista').lean();
    const vista = doc && doc.vista && typeof doc.vista === 'object' ? doc.vista : {};
    return { success: true, orden: sanearOrden(vista.orden), estilos: sanearEstilos(vista.estilos) };
}

async function guardarPreferenciaPanel(req, body) {
    const id = idUsuario(req);
    const claveDoc = CLAVE_PANEL + id;
    const doc = await MapaSemantico.findOne({ clave: claveDoc }).select('vista').lean();
    const vista = doc && doc.vista && typeof doc.vista === 'object' ? doc.vista : {};
    const src = body || {};
    let orden = sanearOrden(vista.orden);
    const estilos = sanearEstilos(vista.estilos);
    if (Array.isArray(src.orden)) orden = ordenPedido(src.orden);
    if (src.estilo && typeof src.estilo === 'object') {
        const clave = String(src.estilo.clave || '').trim().toLowerCase();
        if (!claveStockValida(clave)) {
            const err = new Error('El producto no es válido');
            err.statusCode = 400;
            throw err;
        }
        estilos[clave] = sanearEstilo(src.estilo);
    }
    await MapaSemantico.findOneAndUpdate(
        { clave: claveDoc },
        { $set: { 'vista.orden': orden, 'vista.estilos': estilos } },
        { upsert: true }
    );
    return { success: true, orden, estilos };
}

function leerAbreviatura(valor) {
    const texto = String(valor || '').trim().replace(/\s+/g, ' ').slice(0, 12);
    if (!texto) return '';
    if (!/^[a-zA-Z0-9áéíóúñüÁÉÍÓÚÑÜ ]+$/.test(texto)) {
        const err = new Error('La abreviación usa letras y números, hasta 12 caracteres');
        err.statusCode = 400;
        throw err;
    }
    return texto;
}

function sanearVinculos(lista) {
    const vistos = new Set();
    const porPlato = {};
    const out = [];
    (Array.isArray(lista) ? lista : []).forEach((raw) => {
        const platoId = String(raw && raw.platoId || '').trim();
        const clave = String(raw && raw.clave || '').trim().toLowerCase();
        const marca = platoId + '|' + clave;
        if (!mongoose.Types.ObjectId.isValid(platoId) || !claveStockValida(clave) || vistos.has(marca)) return;
        if ((porPlato[platoId] || 0) >= 8) return;
        let abreviatura = '';
        try { abreviatura = leerAbreviatura(raw && raw.abreviatura); } catch (error) { abreviatura = ''; }
        vistos.add(marca);
        porPlato[platoId] = (porPlato[platoId] || 0) + 1;
        out.push({ platoId, clave, abreviatura });
    });
    return out.slice(0, MAX_MOZOS);
}

function estiloMozos(vista) {
    const src = vista || {};
    return {
        estilo: src.estilo === 'modal' ? 'modal' : 'inline',
        conAbreviatura: src.conAbreviatura === true,
        cero: src.cero === 'parpadeo' ? 'parpadeo' : 'rojo'
    };
}

async function leerConfigMozos() {
    const doc = await MapaSemantico.findOne({ clave: CLAVE_MOZOS }).select('vista').lean();
    const vista = doc && doc.vista && typeof doc.vista === 'object' ? doc.vista : {};
    return {
        mostrar: vista.mostrar === true,
        vinculos: sanearVinculos(vista.vinculos),
        ...estiloMozos(vista)
    };
}

async function stockMozos() {
    const cfg = await leerConfigMozos();
    if (!cfg.mostrar || !cfg.vinculos.length) {
        const base = cache && cache.data ? cache.data : null;
        return {
            success: true,
            revision: base ? base.revision : revisionActual(),
            dia: base ? base.dia : ymdOperativo(),
            actualizado: base ? base.actualizado : '',
            mostrar: cfg.mostrar,
            vinculos: cfg.vinculos,
            estilo: cfg.estilo,
            conAbreviatura: cfg.conAbreviatura,
            cero: cfg.cero,
            items: []
        };
    }
    const data = await stockOperativo(cfg.vinculos.map((v) => v.clave).join(','), MAX_MOZOS);
    return {
        success: true,
        revision: data.revision,
        dia: data.dia,
        actualizado: data.actualizado,
        mostrar: true,
        vinculos: cfg.vinculos,
        estilo: cfg.estilo,
        conAbreviatura: cfg.conAbreviatura,
        cero: cfg.cero,
        items: data.items
    };
}

async function guardarConfigMozos(body) {
    const actual = await leerConfigMozos();
    const src = body || {};
    let mostrar = actual.mostrar;
    if (typeof src.mostrar === 'boolean') mostrar = src.mostrar;
    let estilo = actual.estilo;
    if (src.estilo === 'modal' || src.estilo === 'inline') estilo = src.estilo;
    let conAbreviatura = actual.conAbreviatura === true;
    if (typeof src.conAbreviatura === 'boolean') conAbreviatura = src.conAbreviatura;
    let cero = actual.cero === 'parpadeo' ? 'parpadeo' : 'rojo';
    if (src.cero === 'rojo' || src.cero === 'parpadeo') cero = src.cero;
    let vinculos = actual.vinculos.slice();
    if (src.quitar && typeof src.quitar === 'object') {
        const platoId = String(src.quitar.platoId || '').trim();
        const clave = String(src.quitar.clave || '').trim().toLowerCase();
        vinculos = vinculos.filter((v) => !(v.platoId === platoId && (!clave || v.clave === clave)));
    } else if (src.quitar) {
        const id = String(src.quitar).trim();
        vinculos = vinculos.filter((v) => v.platoId !== id);
    }
    if (src.poner && typeof src.poner === 'object') {
        const platoId = String(src.poner.platoId || '').trim();
        const clave = String(src.poner.clave || '').trim().toLowerCase();
        const abreviatura = leerAbreviatura(src.poner.abreviatura);
        if (!mongoose.Types.ObjectId.isValid(platoId) || !claveStockValida(clave)) {
            const err = new Error('El plato o el producto no es válido');
            err.statusCode = 400;
            throw err;
        }
        const catalogo = await catalogoClaves();
        if (!catalogo.has(clave)) {
            const err = new Error('Ese producto no está en el inventario activo');
            err.statusCode = 400;
            throw err;
        }
        const existe = await Plato.exists({ _id: platoId, isActive: { $ne: false } });
        if (!existe) {
            const err = new Error('Ese plato no está en la carta');
            err.statusCode = 400;
            throw err;
        }
        const ya = vinculos.some((v) => v.platoId === platoId && v.clave === clave);
        const cuantos = vinculos.filter((v) => v.platoId === platoId).length;
        if (!ya && cuantos >= 8) {
            const err = new Error('Un plato puede mostrar hasta 8 productos');
            err.statusCode = 400;
            throw err;
        }
        vinculos = vinculos.filter((v) => !(v.platoId === platoId && v.clave === clave));
        vinculos.push({ platoId, clave, abreviatura });
    }
    vinculos = sanearVinculos(vinculos);
    await MapaSemantico.findOneAndUpdate(
        { clave: CLAVE_MOZOS },
        { $set: { vista: { mostrar, vinculos, estilo, conAbreviatura, cero } } },
        { upsert: true }
    );
    marcarStock();
    logger.info('Vínculos de stock para mozos actualizados', { mostrar, vinculos: vinculos.length, estilo });
    return { success: true, mostrar, vinculos, estilo, conAbreviatura, cero };
}

function etiquetaTipoCocina(clave, tipo) {
    if (tipo === 'cocido') return 'Cocido';
    if (/pachamanca|pollada/.test(String(clave || ''))) return 'Macerado';
    return 'Crudo';
}

function leerNombreCocina(valor) {
    const texto = String(valor || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!texto) return '';
    if (!/^[a-zA-Z0-9áéíóúñüÁÉÍÓÚÑÜ .+-]+$/.test(texto)) {
        const err = new Error('El nombre de cocina usa letras y números, hasta 40 caracteres');
        err.statusCode = 400;
        throw err;
    }
    return texto;
}

async function leerFilasCocina() {
    const doc = await MapaSemantico.findOne({ clave: CLAVE_COCINA }).select('vista').lean();
    const lista = doc && doc.vista && Array.isArray(doc.vista.filas) ? doc.vista.filas : [];
    const vistos = new Set();
    const out = [];
    lista.forEach((raw) => {
        const clave = String(raw && raw.clave || '').trim().toLowerCase();
        if (!claveStockValida(clave) || vistos.has(clave)) return;
        const tipo = raw && raw.tipo === 'crudo' ? 'crudo' : (raw && raw.tipo === 'cocido' ? 'cocido' : '');
        let abreviatura = '';
        try { abreviatura = leerNombreCocina(raw && raw.abreviatura); } catch (error) { abreviatura = ''; }
        vistos.add(clave);
        out.push({ clave, abreviatura, tipo });
    });
    return out;
}

function armarStockCocina(base, filas) {
    const porClave = {};
    (filas || []).forEach((f) => { porClave[f.clave] = f; });
    const editor = [];
    const items = [];
    (base.items || []).forEach((it) => {
        if (!it || it.disponible === false) return;
        const partes = Array.isArray(it.partes) ? it.partes : [];
        const opciones = partes
            .filter((p) => p && (p.tipo === 'crudo' || p.tipo === 'cocido'))
            .map((p) => ({ tipo: p.tipo, etiqueta: etiquetaTipoCocina(it.clave, p.tipo), texto: p.texto }));
        if (!opciones.length) opciones.push({ tipo: 'crudo', etiqueta: etiquetaTipoCocina(it.clave, 'crudo'), texto: it.texto });
        const guardada = porClave[it.clave] || {};
        let tipo = guardada.tipo;
        if (!opciones.some((o) => o.tipo === tipo)) {
            tipo = opciones.some((o) => o.tipo === 'cocido') ? 'cocido' : opciones[0].tipo;
        }
        const celda = partes.find((p) => p && p.tipo === tipo) || { texto: it.texto, queda: it.queda };
        const queda = celda.queda == null ? null : Number(celda.queda);
        const bajo = queda != null && Number.isFinite(queda) && queda > 0.0004 && queda <= 2.0004;
        const abreviatura = guardada.abreviatura || '';
        editor.push({
            clave: it.clave,
            nombre: it.nombre,
            familia: it.familia,
            familiaId: it.familiaId || '',
            unidad: it.unidad,
            abreviatura,
            tipo,
            opciones
        });
        items.push({
            ...it,
            nombre: abreviatura || it.nombre,
            texto: celda.texto != null ? String(celda.texto) : '0',
            queda,
            stockBajo: bajo,
            partes: [{ tipo, texto: celda.texto, queda }]
        });
    });
    return { editor, items };
}

function colorHexModal(valor) {
    const s = String(valor || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : '';
}

function tamModal(lista, valor, fallback) {
    const n = Number(valor);
    return lista.includes(n) ? n : fallback;
}

function modalCapaVacia() {
    return {
        tamNombre: 18,
        tamNumero: 28,
        colorLetra: '#f4f1ea',
        colorCuadro: '#14141f',
        colorNumero: '',
        columnas: 0
    };
}

function sanearCapaModal(raw, base) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const out = {};
    if (src.tamNombre != null) out.tamNombre = tamModal(TAMS_LETRA_MODAL, src.tamNombre, base.tamNombre);
    if (src.tamNumero != null) out.tamNumero = tamModal(TAMS_NUMERO_MODAL, src.tamNumero, base.tamNumero);
    if (src.colorLetra != null) out.colorLetra = colorHexModal(src.colorLetra) || base.colorLetra;
    if (src.colorCuadro != null) out.colorCuadro = colorHexModal(src.colorCuadro) || base.colorCuadro;
    if (src.colorNumero != null) out.colorNumero = colorHexModal(src.colorNumero);
    if (src.columnas != null) {
        const n = Number(src.columnas);
        out.columnas = n === 2 || n === 3 || n === 4 ? n : 0;
    }
    return out;
}

function sanearNubeModal(raw) {
    const vistos = new Set();
    const out = [];
    (Array.isArray(raw) ? raw : []).forEach((item) => {
        const clave = String(item || '').trim().toLowerCase();
        if (!claveStockValida(clave) || vistos.has(clave) || out.length >= MAX_NUBE) return;
        vistos.add(clave);
        out.push(clave);
    });
    return out;
}

function tamNubeNumeroModal(valor) {
    const n = Number(valor);
    if (n === 0) return 14;
    if (n === 1) return 18;
    if (n === 2) return 26;
    if (!Number.isFinite(n)) return 18;
    return Math.min(40, Math.max(12, Math.round(n)));
}

function sanearNubeEstiloModal(raw) {
    const base = {
        tam: 18,
        grosor: 2,
        colorFondo: '#facc15',
        colorBorde: '#1a1200',
        colorLetra: '#1a1200'
    };
    const src = raw && typeof raw === 'object' ? raw : {};
    base.tam = tamNubeNumeroModal(src.tam == null ? base.tam : src.tam);
    const grosor = Number(src.grosor);
    base.grosor = GROSORES_NUBE.includes(grosor) ? grosor : 2;
    base.colorFondo = colorHexModal(src.colorFondo) || base.colorFondo;
    base.colorBorde = colorHexModal(src.colorBorde) || base.colorBorde;
    base.colorLetra = colorHexModal(src.colorLetra) || base.colorLetra;
    return base;
}

function sanearVistaModal(raw) {
    const base = {
        orden: [],
        ocultos: [],
        modal: modalCapaVacia(),
        cuadros: {},
        nube: [],
        nubeEstilo: sanearNubeEstiloModal(null)
    };
    const src = raw && typeof raw === 'object' ? raw : {};
    base.orden = (Array.isArray(src.orden) ? src.orden : []).map(String).filter((c) => claveStockValida(c)).slice(0, MAX_MOZOS);
    base.ocultos = (Array.isArray(src.ocultos) ? src.ocultos : []).map(String).filter((c) => claveStockValida(c)).slice(0, MAX_MOZOS);
    base.modal = { ...base.modal, ...sanearCapaModal(src.modal, base.modal) };
    const cuadros = {};
    const srcCuadros = src.cuadros && typeof src.cuadros === 'object' ? src.cuadros : {};
    Object.keys(srcCuadros).slice(0, MAX_MOZOS).forEach((clave) => {
        if (!claveStockValida(clave)) return;
        const capa = sanearCapaModal(srcCuadros[clave], base.modal);
        if (Object.keys(capa).length) cuadros[clave] = capa;
    });
    base.cuadros = cuadros;
    base.nube = sanearNubeModal(src.nube);
    base.nubeEstilo = sanearNubeEstiloModal(src.nubeEstilo);
    return base;
}

async function leerVistaModal() {
    const doc = await MapaSemantico.findOne({ clave: CLAVE_MODAL }).select('vista').lean();
    if (!doc || doc.vista == null) return null;
    return sanearVistaModal(doc.vista);
}

async function stockCocina() {
    const [base, filas, modal] = await Promise.all([
        stockOperativo(null),
        leerFilasCocina(),
        leerVistaModal()
    ]);
    const vista = armarStockCocina(base, filas);
    return {
        success: true,
        revision: base.revision,
        dia: base.dia,
        actualizado: base.actualizado,
        familias: base.familias,
        items: vista.items,
        filas: vista.editor,
        modal: modal || sanearVistaModal({}),
        modalGuardado: !!modal
    };
}

async function guardarVistaModal(body) {
    const limpia = sanearVistaModal(body || {});
    await MapaSemantico.findOneAndUpdate(
        { clave: CLAVE_MODAL },
        { $set: { vista: limpia } },
        { upsert: true }
    );
    marcarStock();
    logger.info('Vista del modal Stock de cocina actualizada', {
        orden: limpia.orden.length,
        ocultos: limpia.ocultos.length,
        cuadros: Object.keys(limpia.cuadros).length,
        nube: limpia.nube.length
    });
    return stockCocina();
}

async function guardarFilaCocina(body) {
    const src = body || {};
    const clave = String(src.clave || '').trim().toLowerCase();
    if (!claveStockValida(clave)) {
        const err = new Error('El producto no es válido');
        err.statusCode = 400;
        throw err;
    }
    const catalogo = await catalogoClaves();
    if (!catalogo.has(clave)) {
        const err = new Error('Ese producto no está en el inventario activo');
        err.statusCode = 400;
        throw err;
    }
    const abreviatura = leerNombreCocina(src.abreviatura);
    const tipo = src.tipo === 'crudo' ? 'crudo' : 'cocido';
    const filas = (await leerFilasCocina()).filter((f) => f.clave !== clave);
    filas.push({ clave, abreviatura, tipo });
    await MapaSemantico.findOneAndUpdate(
        { clave: CLAVE_COCINA },
        { $set: { vista: { filas } } },
        { upsert: true }
    );
    marcarStock();
    logger.info('Stock de cocina actualizado', { clave, tipo });
    return stockCocina();
}

function errorStock(statusCode, mensaje) {
    return Object.assign(new Error(mensaje), { statusCode });
}

function validarSuperficie(superficie) {
    if (typeof superficie !== 'string' || !Object.hasOwn(DEFAULTS_VISIBLE, superficie)) {
        throw errorStock(400, 'La superficie no es válida');
    }
}

async function cargarStockVisible() {
    const doc = await MapaSemantico.findOne({ clave: CLAVE_VISIBLE }).select('vista').lean();
    const vista = doc?.vista || {};
    const superficies = Object.fromEntries(Object.entries(DEFAULTS_VISIBLE).map(([superficie, defecto]) => {
        const datos = vista[superficie] || {};
        return [superficie, {
            activo: datos.activo ?? defecto.activo,
            max: datos.max ?? defecto.max,
            usuarios: datos.usuarios || []
        }];
    }));
    return { success: true, ...superficies, catalogo: vista.catalogo || [] };
}

function leerStockVisible() {
    if (!cacheVisible) {
        const lectura = cargarStockVisible().catch((error) => {
            if (cacheVisible === lectura) cacheVisible = null;
            throw error;
        });
        cacheVisible = lectura;
    }
    return cacheVisible;
}

function listaClavesPedida(lista, max, mensajeMax) {
    const mensaje = 'Hay un producto que no se puede elegir';
    if (!Array.isArray(lista)) throw errorStock(400, mensaje);
    if (lista.length > max) throw errorStock(400, mensajeMax);
    const claves = lista.map((valor) => {
        const clave = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
        if (!claveStockValida(clave)) throw errorStock(400, mensaje);
        return clave;
    });
    return [...new Set(claves)];
}

async function validarCatalogo(claves, permitido = []) {
    if (!claves.length) return;
    const activos = await catalogoClaves();
    const catalogo = new Set(permitido);
    if (claves.some((clave) => !activos.has(clave) || (catalogo.size && !catalogo.has(clave)))) {
        throw errorStock(400, 'Hay un producto que no se puede elegir');
    }
}

async function guardarStockVisible(body) {
    const { superficie, activo, max, usuarios, catalogo } = body || {};
    const cambios = {};
    if (catalogo !== undefined && superficie === undefined) {
        const claves = listaClavesPedida(catalogo, MAX_CATALOGO_VISIBLE, 'Hay un producto que no se puede elegir');
        await validarCatalogo(claves);
        cambios['vista.catalogo'] = claves;
    } else {
        validarSuperficie(superficie);
        if (catalogo !== undefined) throw errorStock(400, 'Hay un producto que no se puede elegir');
        if (activo !== undefined) {
            if (typeof activo !== 'boolean') throw errorStock(400, 'El valor de Mostrar no es válido');
            cambios[`vista.${superficie}.activo`] = activo;
        }
        if (max !== undefined) {
            if (!Number.isInteger(max) || max < 1 || max > 40) {
                throw errorStock(400, 'El máximo va de 1 a 40');
            }
            cambios[`vista.${superficie}.max`] = max;
        }
        if (usuarios !== undefined) {
            if (!Array.isArray(usuarios) || usuarios.length > MAX_USUARIOS_VISIBLE
                || usuarios.some((id) => typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id))) {
                throw errorStock(400, 'Hay un usuario que no es válido');
            }
            cambios[`vista.${superficie}.usuarios`] = [...new Set(usuarios.map((id) => id.toLowerCase()))];
        }
    }
    if (Object.keys(cambios).length) {
        await MapaSemantico.findOneAndUpdate({ clave: CLAVE_VISIBLE }, { $set: cambios }, { upsert: true });
        cacheVisible = null;
    }
    return leerStockVisible();
}

async function accesoStockPersonal(req, superficie) {
    const id = idUsuario(req);
    validarSuperficie(superficie);
    const visible = await leerStockVisible();
    const { activo, max, usuarios } = visible[superficie];
    const asignado = activo && (!usuarios.length || usuarios.includes(id.toLowerCase()));
    const habilitado = asignado && (superficie === 'mozos' || await req.puedeVerStockPersonal());
    return { id, habilitado, max, catalogo: visible.catalogo };
}

async function stockMio(req, superficie) {
    const { id, habilitado, max, catalogo } = await accesoStockPersonal(req, superficie);
    const respuesta = { success: true, superficie, habilitado, max, claves: [], items: [] };
    if (!habilitado) {
        return { ...respuesta, familias: [], revision: revisionActual(), dia: ymdOperativo(), actualizado: '' };
    }

    let claves = [];
    if (superficie !== 'monitor') {
        const doc = await MapaSemantico.findOne({ clave: CLAVE_PANEL + id }).select('vista').lean();
        const permitidas = new Set(catalogo);
        claves = sanearOrden(doc?.vista?.mio)
            .filter((clave) => !permitidas.size || permitidas.has(clave))
            .slice(0, max);
    }
    const datos = superficie === 'mozos' ? await stockOperativo(null) : await stockCocina();
    const { familias, revision, dia, actualizado } = datos;
    const items = claves.length ? completarClaves(datos.items, claves) : [];
    const resultado = { ...respuesta, claves, items, familias, revision, dia, actualizado };
    if (req.query?.catalogo === '1') {
        const permitidas = new Set(catalogo);
        resultado.catalogo = (datos.filas || datos.items)
            .filter((it) => it.disponible !== false && (!permitidas.size || permitidas.has(it.clave)))
            .map(({ clave, nombre, familia, familiaId, unidad }) => ({ clave, nombre, familia, familiaId, unidad }));
    }
    return resultado;
}

async function guardarStockMio(req, body) {
    const { superficie, claves: lista } = body || {};
    const { id, habilitado, max, catalogo } = await accesoStockPersonal(req, superficie);
    if (!habilitado) throw errorStock(403, 'El stock personal no está habilitado');
    const claves = listaClavesPedida(lista, max, `Puedes elegir hasta ${max} productos`);
    await validarCatalogo(claves, catalogo);
    await MapaSemantico.findOneAndUpdate(
        { clave: CLAVE_PANEL + id },
        { $set: { 'vista.mio': claves } },
        { upsert: true }
    );
    return { success: true, claves };
}

module.exports = {
    stockOperativo,
    leerPreferenciaPanel,
    guardarPreferenciaPanel,
    stockMozos,
    guardarConfigMozos,
    stockCocina,
    guardarFilaCocina,
    guardarFamiliasStock,
    guardarVistaModal,
    leerStockVisible,
    guardarStockVisible,
    stockMio,
    guardarStockMio
};
