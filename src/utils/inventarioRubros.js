'use strict';

const { armarKardex } = require('./inventarioKardex');
const { tipoProductoDe } = require('./inventarioCascadaVenta');
const { esRubroRetirado } = require('../../public/assets/js/inventarioRelaciones');

/** Productos de la tabla Kardex. `suma` arma la fila con esas piezas. */
const KARDEX = [
    { clave: 'pollo-origen', nombre: 'Pollo fresco' },
    { clave: 'pierna-pollo', nombre: 'Pierna' },
    { clave: 'pechuga-pollo', nombre: 'Pecho de Pollo' },
    { clave: 'pescado-origen', nombre: 'Pescado' },
    { clave: 'filete', nombre: 'Filete Pollo Crudo' },
    { clave: 'octavo-pollo', nombre: 'Octavo de pollo' },
    { clave: 'caldo-pollo', nombre: 'Caldo de pollo' },
    { clave: 'chicharron-pollo', nombre: 'Chicharrón de pollo' },
    { clave: 'pachamanca', nombre: 'Pachamanca', suma: ['pachamanca-pollo', 'pachamanca-chancho', 'pachamanca-res', 'pachamanca-cordero'] },
    { clave: 'lomo-fino', nombre: 'Lomo Fino' },
    { clave: 'trucha', nombre: 'Trucha entera' },
    { clave: 'bisteck', nombre: 'Carne Bistec' },
    { clave: 'filete-trucha', nombre: 'Filete de trucha' },
    { clave: 'ceviche', nombre: 'Ceviche' },
    { clave: 'chicharron-pescado', nombre: 'Chicharrón de pescado' },
    { clave: 'pescado-frito', nombre: 'Pescado frito' },
    { clave: 'yuca', nombre: 'Yuca' },
    { clave: 'pato', nombre: 'Pato fresco' },
    { clave: 'pechuga-pato', nombre: 'Pecho de Pato' },
    { clave: 'pierna-pato', nombre: 'Pierna de pato' },
    { clave: 'seco-res', nombre: 'Seco de res' },
    { clave: 'cuy', nombre: 'Cuy' },
    { clave: 'chicharron-chancho', nombre: 'Chicharrón de chancho' },
    { clave: 'pollada', nombre: 'Pollada' },
    { clave: 'seco-cordero', nombre: 'Seco de carnero' },
    { clave: 'panceta', nombre: 'Panceta' },
    { clave: 'trozo-panceta', nombre: 'Pieza de panceta' },
    { clave: 'tira-panceta', nombre: 'Tira de panceta' },
    { clave: 'pieza-pescado', nombre: 'Pieza de pescado' },
    { clave: 'mariscos', nombre: 'Mariscos' },
    { clave: 'pieza-pota', nombre: 'Pieza de pota' },
    { clave: 'cuy', nombre: 'Cuy' },
    { clave: 'carne-guiso', nombre: 'Seco de Res' },
    { clave: 'pollo-lena', nombre: 'Pecho a la Leña' },
    { clave: 'pollo-baby', nombre: 'Pollo Baby' },
    { clave: 'pierna-lena', nombre: 'Pierna a la leña' },
    { clave: 'chancho-lena', nombre: 'Chancho a la leña' },
    { clave: 'chancho-lena-bbq', nombre: 'Chancho a la leña BBQ' },
    { clave: 'humita', nombre: 'Humita' },
    { clave: 'tamal-chancho', nombre: 'Tamal de chancho' },
    { clave: 'tamal-pollo', nombre: 'Tamal de pollo' },
    { clave: 'papas', nombre: 'Papas' },
    { clave: 'delicias', nombre: 'Delicias' },
    { clave: 'helados', nombre: 'Helados' },
    { clave: 'hotdog', nombre: 'Hotdog' },
    { clave: 'frugos-1-5l', nombre: 'Frugos 1.5L' },
    { clave: 'pizza-30x30', nombre: 'Pizza grande 30x30' },
    { clave: 'pizza-20x20', nombre: 'Pizza 20x20' },
    { clave: 'gaseosas', nombre: 'Gaseosas' },
    { clave: 'evento-pollo', nombre: 'Pollo Evento' },
    { clave: 'evento-carne', nombre: 'Carne Evento' },
    { clave: 'evento-arroz', nombre: 'Arroz Evento' },
    { clave: 'evento-papa', nombre: 'Papa Evento' },
    { clave: 'arroz', nombre: 'Arroz crudo' },
    { clave: 'arroz-blanco', nombre: 'Arroz blanco' },
    { clave: 'arroz-verde', nombre: 'Arroz verde + Pato' },
    { clave: 'arroz-beata', nombre: 'Arroz Beata' },
    { clave: 'patasca', nombre: 'Patasca' },
    { clave: 'salt-bistec', nombre: 'Salt de bistec' },
    { clave: 'salt-pollo', nombre: 'Salt de pollo' },
    { clave: 'chaufa-pollo', nombre: 'Chaufa de pollo' },
    { clave: 'chaufa-bistec', nombre: 'Chaufa de bistec' },
    { clave: 'milanesa', nombre: 'Milanesa' },
    { clave: 'milanesa-junior', nombre: 'Milanesa junior' },
    { clave: 'filete-junior', nombre: 'Filete junior' },
    { clave: 'chi-pollo-bbq', nombre: 'Chi. pollo a la BBQ' },
    { clave: 'chi-pollo-acevichada', nombre: 'Chi. pollo acevichada' },
    { clave: 'pachamanca-1s', nombre: 'Pachamanca 1S' },
    { clave: 'pachamanca-2s', nombre: 'Pachamanca 2S' },
    { clave: 'pachamanca-3s', nombre: 'Pachamanca 3S' },
    { clave: 'pachamanca-4s', nombre: 'Pachamanca 4S' },
    { clave: 'chicha-trucha', nombre: 'Chicha de trucha' },
    { clave: 'ceviche-trucha', nombre: 'Ceviche de trucha' },
    { clave: 'duo-marino', nombre: 'Duo marino' },
    { clave: 'duo-truchero', nombre: 'Duo truchero' },
    { clave: 'chicha-pescado', nombre: 'Chicha de pescado' },
    { clave: 'jalea-pescado', nombre: 'Jalea de pescado' },
    { clave: 'chicha-pota', nombre: 'Chicha de pota' },
    { clave: 'mix-lena', nombre: 'Mix leña' },
    { clave: 'arroz-pollo', nombre: 'Arroz con pollo' },
    { clave: 'pollo-olla', nombre: 'Pollo a la olla' }
];

const PIEZAS = [
    { clave: 'pachamanca-pollo', nombre: 'Pollo pachamanca pierna' },
    { clave: 'pachamanca-pollo-pecho', nombre: 'Pecho pachamanca' },
    { clave: 'pachamanca-chancho', nombre: 'Cerdo pachamanca' },
    { clave: 'pachamanca-res', nombre: 'Carne Pachamanca' },
    { clave: 'pachamanca-cordero', nombre: 'Carnero pachamanca' },
    { clave: 'presas-arroz-pollo', nombre: 'Presas de arroz con pollo' },
    { clave: 'presas-pollo-olla', nombre: 'Presas de pollo a la olla' },
    { clave: 'pollo-origen', nombre: 'Pollo fresco' },
    { clave: 'pescado-origen', nombre: 'Pescado' },
    { clave: 'bubu', nombre: 'Bubu' },
    { clave: 'sr-juan', nombre: 'Sr Juan' },
    { clave: 'pachamanca-dist', nombre: 'Pachamanca' },
    { clave: 'menu', nombre: 'Menú' },
    { clave: 'menu-pecho', nombre: 'Menú pecho' },
    { clave: 'menu-pierna', nombre: 'Menú pierna' },
    { clave: 'sandwiches', nombre: 'Sandwiches' },
    { clave: 'beata', nombre: 'Beata' },
    { clave: 'evento', nombre: 'Evento' },
    { clave: 'tollo-origen', nombre: 'Pescado Tollo' },
    { clave: 'perico-origen', nombre: 'Pescado Perico o ojo de uva' }
];

/** Familias alineadas con inventario.html → familiasTabla (filtros de stock cocina/mozos). */
const GRUPOS = [
    {
        id: 'pollo',
        nombre: 'Pollo',
        hijos: [
            'pollo-origen', 'pierna-pollo', 'pechuga-pollo', 'filete', 'filete-pollo', 'filete-junior',
            'octavo-pollo', 'caldo-pollo', 'pollada', 'pollo-lena', 'pierna-lena', 'pollo-baby',
            'menu', 'menu-pecho', 'menu-pierna', 'sandwiches', 'milanesa', 'milanesa-junior',
            'chi-pollo-bbq', 'chi-pollo-acevichada', 'chicharron-pollo', 'salt-pollo', 'chaufa-pollo',
            'arroz-pollo', 'pollo-olla', 'presas-arroz-pollo', 'presas-pollo-olla'
        ]
    },
    {
        id: 'pato',
        nombre: 'Pato',
        hijos: ['pato', 'pechuga-pato', 'pierna-pato']
    },
    {
        id: 'panceta',
        nombre: 'Panceta',
        panceta: true,
        hijos: [
            'panceta', 'tira-panceta', 'trozo-panceta', 'chicharron-chancho',
            'chancho-lena', 'chancho-lena-bbq', 'mix-lena'
        ]
    },
    {
        id: 'carnes',
        nombre: 'Carnes',
        hijos: ['bisteck', 'lomo-fino', 'carne-guiso', 'salt-bistec', 'chaufa-bistec', 'cuy']
    },
    {
        id: 'pescados',
        nombre: 'Pescados',
        hijos: [
            'pescado-origen', 'pieza-pescado', 'mariscos', 'pieza-pota', 'trucha', 'filete-trucha',
            'ceviche', 'chicharron-pescado', 'pescado-frito', 'chicha-trucha', 'ceviche-trucha',
            'duo-marino', 'duo-truchero', 'chicha-pescado', 'jalea-pescado', 'chicha-pota',
            'tollo-origen', 'perico-origen'
        ]
    },
    {
        id: 'carnero',
        nombre: 'Carnero',
        hijos: ['seco-cordero']
    },
    {
        id: 'arroz',
        nombre: 'Arroces',
        hijos: ['arroz', 'arroz-blanco', 'arroz-verde', 'arroz-beata', 'arroz-rio-lindo']
    },
    {
        id: 'bebidas',
        nombre: 'Bebidas',
        hijos: ['gaseosas', 'frugos-1-5l']
    },
    {
        id: 'pachamanca',
        nombre: 'Pachamanca',
        hijos: [
            'pachamanca-pollo', 'pachamanca-pollo-pecho', 'pachamanca-chancho',
            'pachamanca-res', 'pachamanca-cordero', 'humita'
        ]
    }
];

const EN_GRUPO = new Set(GRUPOS.flatMap((g) => g.hijos).concat(['pachamanca']));

function nombreDe(clave) {
    const k = KARDEX.find((x) => x.clave === clave);
    if (k && !k.suma) return k.nombre;
    const p = PIEZAS.find((x) => x.clave === clave);
    if (p) return p.nombre;
    const directo = KARDEX.find((x) => x.clave === clave);
    return directo ? directo.nombre : '';
}

function clavesGuardables() {
    const map = new Map();
    KARDEX.forEach((k) => { if (!k.suma) map.set(k.clave, k.nombre); });
    PIEZAS.forEach((p) => map.set(p.clave, p.nombre));
    return Array.from(map, ([clave, nombre]) => ({ clave, nombre }));
}

function claveDe(clave) {
    return clavesGuardables().find((c) => c.clave === clave) || null;
}

function filasDeRubros(movimientos, desde, hasta, umbralPorClave, extras) {
    const defs = clavesGuardables();
    const ya = new Set(defs.map((d) => d.clave));
    (extras || []).forEach((e) => {
        if (!e || !e.clave || ya.has(e.clave) || esRubroRetirado(e.clave)) return;
        ya.add(e.clave);
        defs.push({ clave: e.clave, nombre: e.nombre || e.clave });
    });
    (movimientos || []).forEach((m) => {
        const clave = m && m.rubro;
        if (!clave || ya.has(clave) || esRubroRetirado(clave)) return;
        if (!/^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/.test(String(clave)) || String(clave).length > 80) return;
        ya.add(clave);
        defs.push({ clave: clave, nombre: m.nombre || clave });
    });
    const platos = defs.map((d) => ({
        _id: d.clave,
        id: 0,
        nombre: d.nombre,
        isActive: true,
        alertaCritica: (umbralPorClave && umbralPorClave[d.clave]) || { crudo: 0, cocido: 0 }
    }));
    const movs = (movimientos || []).map((m) => ({
        plato: m.rubro,
        tipoProducto: tipoProductoDe(m.rubro, m.tipoProducto),
        clase: m.clase,
        cantidad: m.cantidad,
        fecha: m.fecha,
        motivo: m.motivo
    }));
    return armarKardex(platos, movs, desde, hasta).map((f) => ({ ...f, rubro: f.plato }));
}

function ceroFila(clave, tipo, nombre) {
    return {
        rubro: clave,
        nombre: nombre || nombreDe(clave),
        tipoProducto: tipo,
        saldoInicial: 0,
        ingresos: 0,
        total: 0,
        egreso: 0,
        saldoFinal: 0,
        regulacion: 0,
        baja: 0,
        conteo: null,
        tieneConteo: false,
        umbral: 0,
        critico: false
    };
}

function sumarFilas(filas) {
    const base = {
        saldoInicial: 0, ingresos: 0, total: 0, egreso: 0, saldoFinal: 0, regulacion: 0, baja: 0
    };
    (filas || []).forEach((f) => {
        Object.keys(base).forEach((k) => { base[k] += Number(f[k]) || 0; });
    });
    return base;
}

function sueltos() {
    return KARDEX.filter((k) => !k.suma && !EN_GRUPO.has(k.clave));
}

function carta() {
    return {
        kardex: KARDEX.map((k) => ({ clave: k.clave, nombre: k.nombre, suma: k.suma || null })),
        grupos: GRUPOS.map((g) => ({
            id: g.id,
            nombre: g.nombre,
            panceta: g.panceta === true,
            hijos: g.hijos.map((clave) => ({ clave, nombre: nombreDe(clave) }))
        })),
        sueltos: sueltos().map((k) => ({ clave: k.clave, nombre: k.nombre })),
        opciones: clavesGuardables()
    };
}

module.exports = {
    KARDEX,
    GRUPOS,
    claveDe,
    clavesGuardables,
    esRubroRetirado,
    filasDeRubros,
    ceroFila,
    sumarFilas,
    carta
};
