'use strict';

const { perfilRubro } = require('./inventarioCascadaVenta');
const CLAVE_RE = /^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/;

function r3(n) {
    return Math.round((Number(n) || 0) * 1000) / 1000;
}

function textoTipo(fila) {
    const sin = fila ? r3(fila.sinTope) : 0;
    const ajuste = fila ? r3(fila.ajusteEmergencia) : 0;
    const queda = fila && fila.queda != null ? r3(fila.queda) : Math.max(0, sin);
    const faltante = Math.min(0, r3(sin + ajuste));
    if (queda > 0.0004) return { queda, texto: String(r3(queda)) };
    const falta = r3(-faltante);
    if (falta > 0.0004) return { queda: 0, texto: 'No hay stock (' + String(falta) + ')' };
    return { queda: 0, texto: '0' };
}

function tiposVisibles(opcion) {
    if (opcion && opcion.soloCocido) return ['cocido'];
    if (opcion && opcion.tieneCocido) return ['crudo', 'cocido'];
    return ['crudo'];
}

function esStockBajoNumero(queda) {
    if (queda == null) return false;
    const n = Number(queda);
    return Number.isFinite(n) && n > 0.0004 && n <= 2.0004;
}

/** Mozos: si hay cocido se usa ese saldo (pachamanca); si no, el crudo. */
function saldoParaMozos(it) {
    if (!it || it.disponible === false) return { texto: '—', queda: null, enCero: false, bajo: false };
    const partes = Array.isArray(it.partes) ? it.partes : [];
    const cocido = partes.find((p) => p && p.tipo === 'cocido');
    const crudo = partes.find((p) => p && p.tipo === 'crudo');
    const celda = cocido || crudo || { texto: it.texto != null ? String(it.texto) : '0', queda: it.queda };
    const texto = celda.texto != null ? String(celda.texto) : '0';
    const queda = celda.queda == null ? null : r3(celda.queda);
    const enCero = texto === '0' || queda === 0 || texto.indexOf('No hay stock') === 0;
    const bajo = !enCero && esStockBajoNumero(queda);
    return { texto: enCero && texto.indexOf('No hay stock') === 0 ? '0' : texto, queda, enCero, bajo };
}

function noDisponible(clave) {
    return {
        clave: clave || '',
        nombre: clave || 'Producto',
        familia: '',
        familiaId: '',
        unidad: '',
        tieneCocido: false,
        texto: 'Stock no disponible',
        queda: null,
        stockBajo: false,
        partes: [],
        disponible: false
    };
}

/**
 * Proyecta las filas del libro (columna Queda) a productos.
 * Los grupos con `suma` no entran: son agrupadores, no un saldo propio.
 */
function proyectarStock({ filas, opciones, productos, grupos, excluir }) {
    const porOpcion = {};
    (opciones || []).forEach((o) => { if (o && o.clave) porOpcion[o.clave] = o; });
    const porProducto = {};
    (productos || []).forEach((p) => { if (p && p.clave) porProducto[p.clave] = p; });
    const familiaDe = {};
    (grupos || []).forEach((g) => {
        (g.hijos || []).forEach((clave) => {
            familiaDe[clave] = { id: g.id, nombre: g.nombre };
        });
    });
    const fuera = excluir || new Set();
    const porClave = new Map();
    (filas || []).forEach((f) => {
        const clave = f && (f.rubro || f.plato);
        if (!clave || fuera.has(clave)) return;
        if (!porClave.has(clave)) porClave.set(clave, {});
        porClave.get(clave)[f.tipoProducto || 'crudo'] = f;
    });

    const items = [];
    porClave.forEach((tipos, clave) => {
        const op = porOpcion[clave] || {};
        const propio = porProducto[clave] || {};
        // El inventario guarda el arroz y la pieza de panceta solo en cocido. El crudo de esa fila queda en 0.
        const perfil = perfilRubro(clave, op);
        const muestra = perfil.soloCocido ? ['cocido'] : tiposVisibles(op);
        const desglose = muestra.length > 1;
        const partes = muestra.map((tipo) => {
            const celda = textoTipo(tipos[tipo]);
            return { tipo, texto: celda.texto, queda: celda.queda };
        });
        const base = tipos.crudo || tipos.cocido || {};
        let familia = familiaDe[clave];
        if (!familia && propio.grupo && propio.grupo !== 'suelto') {
            familia = { id: String(propio.grupo), nombre: String(propio.grupo) };
        }
        if (!familia) familia = { id: 'suelto', nombre: 'Suelto' };
        const texto = desglose
            ? partes.map((p) => (p.tipo === 'crudo' ? 'crudo ' : 'cocido ') + p.texto).join(' · ')
            : (partes[0] ? partes[0].texto : '0');
        const queda = partes.reduce((s, p) => s + (Number(p.queda) || 0), 0);
        const quedaR3 = r3(queda);
        const item = {
            clave,
            nombre: (propio.nombre || base.nombre || op.nombre || clave),
            familia: familia.nombre,
            familiaId: familia.id,
            unidad: propio.unidad || 'unid',
            tieneCocido: desglose,
            texto,
            queda: quedaR3,
            stockBajo: esStockBajoNumero(quedaR3),
            partes,
            disponible: true
        };
        const mozo = saldoParaMozos(item);
        item.textoMozo = mozo.texto;
        item.quedaMozo = mozo.queda;
        item.enCero = mozo.enCero;
        item.bajo = mozo.bajo;
        items.push(item);
    });
    items.sort((a, b) => String(a.familia).localeCompare(String(b.familia), 'es')
        || String(a.nombre).localeCompare(String(b.nombre), 'es'));
    return items;
}

function completarClaves(items, claves) {
    if (!Array.isArray(claves) || !claves.length) return items || [];
    const map = {};
    (items || []).forEach((it) => { map[it.clave] = it; });
    const vistos = new Set();
    const out = [];
    claves.forEach((raw) => {
        const clave = String(raw || '').trim().toLowerCase();
        if (!clave || vistos.has(clave)) return;
        vistos.add(clave);
        out.push(map[clave] || noDisponible(clave));
    });
    return out;
}

function familiasDe(items, grupos) {
    const map = new Map();
    // Siempre listar las familias del inventario (aunque hoy no tengan filas con stock).
    (grupos || []).forEach((g) => {
        if (!g || !g.id) return;
        map.set(g.id, { id: g.id, nombre: g.nombre || g.id });
    });
    (items || []).forEach((it) => {
        if (!it || !it.familiaId || it.disponible === false) return;
        if (!map.has(it.familiaId)) map.set(it.familiaId, { id: it.familiaId, nombre: it.familia || it.familiaId });
    });
    return Array.from(map.values()).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
}

/** Mueve productos sueltos a una familia y aplica nombres creados en cocina. */
function aplicarFamiliasStock(items, ajuste, grupos) {
    const base = new Map((grupos || []).filter((g) => g && g.id).map((g) => [g.id, g.nombre || g.id]));
    base.set('suelto', 'Suelto');
    const propias = new Map(((ajuste && ajuste.propias) || []).filter((f) => f && f.id).map((f) => [f.id, f.nombre || f.id]));
    const nombres = (ajuste && ajuste.nombres) || {};
    const miembros = (ajuste && ajuste.miembros) || {};
    const conocida = (id) => base.has(id) || propias.has(id);
    (items || []).forEach((it) => {
        if (!it || !it.clave) return;
        const destino = miembros[it.clave];
        if (destino && conocida(destino)) it.familiaId = destino;
        const id = it.familiaId || 'suelto';
        it.familia = nombres[id] || propias.get(id) || base.get(id) || it.familia || (id === 'suelto' ? 'Suelto' : id);
    });
    return items;
}

const FILA_A_CLAVE = {
    pollo_fresco: 'pollo-origen',
    pierna: 'pierna-pollo',
    pechuga: 'pechuga-pollo',
    filete: 'filete',
    octavo_pollo: 'octavo-pollo',
    arroz_con_pollo: 'arroz-pollo',
    pollo_olla: 'pollo-olla',
    caldo_pollo: 'caldo-pollo',
    filete_pollo: 'filete',
    filete_junior: 'filete',
    pollo_pachamanca: 'pachamanca-pollo',
    pollo_lena: 'pollo-lena',
    pollo_baby: 'pollo-baby',
    mix_lena_pecho: 'pollo-lena',
    sandwich: 'sandwiches',
    pierna_lena: 'pierna-lena',
    pollada: 'pollada',
    menu: 'menu',
    menu_pecho: 'menu-pecho',
    menu_pierna: 'menu-pierna',
    chi_pollo_bbq: 'chi-pollo-bbq',
    chi_pollo_acevichada: 'chi-pollo-acevichada',
    chicharron_pollo: 'chicharron-pollo',
    salt_pollo: 'salt-pollo',
    chaufa_pollo: 'chaufa-pollo',
    milanesa: 'milanesa',
    panceta: 'panceta',
    trozo_panceta: 'trozo-panceta',
    tira_panceta: 'tira-panceta',
    pieza_pescado: 'pieza-pescado',
    mariscos: 'mariscos',
    pieza_pota: 'pieza-pota',
    chicharron_chancho: 'chicharron-chancho',
    cuy: 'cuy',
    chancho_lena: 'chancho-lena',
    chancho_lena_bbq: 'chancho-lena-bbq',
    carne_bistec: 'bisteck',
    lomo_fino: 'lomo-fino',
    carne_pachamanca: 'pachamanca-res',
    cerdo_pachamanca: 'pachamanca-chancho',
    carne_guiso: 'carne-guiso',
    trucha_entera: 'trucha',
    filete_trucha: 'filete-trucha',
    carnero: 'carnero',
    yuca: 'yuca',
    frugos_15: 'frugos-1-5l',
    pizza_30: 'pizza-30x30',
    pizza_20: 'pizza-20x20',
    carnero_pachamanca: 'pachamanca-cordero',
    seco_carnero: 'seco-cordero',
    pecho_pachamanca: 'pachamanca-pollo-pecho',
    arroz: 'arroz',
    arroz_blanco: 'arroz-blanco',
    arroz_verde: 'arroz-verde',
    arroz_beata: 'arroz-beata',
    arroz_rio_lindo: 'arroz-rio-lindo',
    papas: 'papas',
    tamal_chancho: 'tamal-chancho',
    tamal_pollo: 'tamal-pollo',
    humita: 'humita',
    delicias: 'delicias',
    helados: 'helados',
    hotdog: 'hotdog',
    gaseosas: 'gaseosas',
    pato_fresco: 'pato',
    pechuga_pato: 'pechuga-pato',
    pierna_pato: 'pierna-pato'
};

function claveDeFilaInventario(id) {
    const s = String(id || '');
    if (FILA_A_CLAVE[s]) return FILA_A_CLAVE[s];
    return s.replace(/_/g, '-');
}

/** Orden de la hoja de inventario: familias como los bloques, productos como las filas. */
function ordenarStockComoHoja(items, familias, orden, grupos) {
    const lista = Array.isArray(items) ? items : [];
    const fams = Array.isArray(familias) ? familias : [];
    const marcas = Array.isArray(orden) ? orden : [];
    const posClave = new Map();
    const posFam = new Map();
    marcas.forEach((raw, i) => {
        const id = String(raw || '');
        if (id.indexOf('bloque:g-') === 0) {
            const fam = id.slice('bloque:g-'.length);
            if (!posFam.has(fam)) posFam.set(fam, i);
            if (fam === 'pachamancas' && !posFam.has('pachamanca')) posFam.set('pachamanca', i);
            return;
        }
        if (id.indexOf('bloque:') === 0) return;
        const clave = claveDeFilaInventario(id);
        if (!posClave.has(clave)) posClave.set(clave, i);
    });
    const gruposLista = Array.isArray(grupos) ? grupos : [];
    const famIndex = new Map(gruposLista.map((g, i) => [g.id, i]));
    const hijoIndex = new Map();
    gruposLista.forEach((g) => (g.hijos || []).forEach((c, i) => {
        if (!hijoIndex.has(c)) hijoIndex.set(c, i);
    }));
    const famRank = (id) => {
        if (posFam.has(id)) return posFam.get(id);
        return 100000 + (famIndex.has(id) ? famIndex.get(id) : 800);
    };
    const claveRank = (clave) => {
        if (posClave.has(clave)) return posClave.get(clave);
        return 100000 + (hijoIndex.has(clave) ? hijoIndex.get(clave) : 800);
    };
    lista.sort((a, b) => famRank(a && a.familiaId) - famRank(b && b.familiaId)
        || claveRank(a && a.clave) - claveRank(b && b.clave)
        || String(a && a.nombre).localeCompare(String(b && b.nombre), 'es'));
    fams.sort((a, b) => famRank(a && a.id) - famRank(b && b.id)
        || String(a && a.nombre).localeCompare(String(b && b.nombre), 'es'));
    return { items: lista, familias: fams };
}

function familiasAjustadas(items, grupos, ajuste) {
    const lista = familiasDe(items, grupos);
    const map = new Map(lista.map((f) => [f.id, { id: f.id, nombre: f.nombre, propia: false }]));
    ((ajuste && ajuste.propias) || []).forEach((f) => {
        if (!f || !f.id) return;
        const prev = map.get(f.id) || { id: f.id, nombre: f.nombre || f.id };
        map.set(f.id, { id: f.id, nombre: f.nombre || prev.nombre, propia: true });
    });
    const nombres = (ajuste && ajuste.nombres) || {};
    return Array.from(map.values()).map((f) => ({
        id: f.id,
        nombre: nombres[f.id] || f.nombre,
        propia: f.propia === true
    })).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
}

function claveStockValida(clave) {
    return CLAVE_RE.test(String(clave || ''));
}

/** Lista única de claves. Los repetidos no consumen el tope. */
function clavesPedido(valor, maximo) {
    if (valor == null || valor === '') return null;
    const tope = Number.isFinite(maximo) && maximo > 0 ? Math.floor(maximo) : 80;
    const vistos = new Set();
    const lista = [];
    String(valor).split(',').forEach((parte) => {
        const clave = parte.trim().toLowerCase();
        if (!clave || vistos.has(clave)) return;
        vistos.add(clave);
        if (lista.length < tope) lista.push(clave);
    });
    return lista.length ? lista : null;
}

module.exports = {
    proyectarStock,
    completarClaves,
    familiasDe,
    aplicarFamiliasStock,
    familiasAjustadas,
    ordenarStockComoHoja,
    claveStockValida,
    noDisponible,
    textoTipo,
    saldoParaMozos,
    clavesPedido
};
