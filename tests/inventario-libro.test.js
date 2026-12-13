const { armarLibro, invalidarCorteOperativo } = require('../src/utils/inventarioLibro');
const { boundsDiaOperativo } = require('../src/utils/diaOperativoRestaurante');
const { repartirDetalle, registrosDeVenta, perfilRubro } = require('../src/utils/inventarioCascadaVenta');

const hora = (ymd, h) => `${ymd}T${h}:00-05:00`;
const mov = (rubro, clase, cantidad, fecha, motivo, tipoProducto = 'crudo') => ({
    rubro, clase, cantidad, fecha, tipoProducto, motivo: motivo || (clase === 'ingreso' ? 'Ingreso crudo' : clase)
});
const venta = (rubro, cantidad, fecha, nombre) => ({ rubro, cantidad, fecha, nombre: nombre || rubro, motivo: 'Venta (reportes)', detalle: [] });

function dia(ymd, movimientos, ventas, extra) {
    const b = boundsDiaOperativo(ymd);
    return armarLibro({ movimientos, ventas: ventas || [], desde: b.inicio, hasta: b.fin, ...(extra || {}) });
}

function fila(libro, rubro, tipo = 'crudo') {
    return libro.filas.find((f) => f.rubro === rubro && f.tipoProducto === tipo);
}

test('Sandwich arrastra el stock al cocido y descuenta ahí las comandas y ventas manuales', () => {
    const rubro = 'sandwiches';
    const movs = [
        mov(rubro, 'inventario', 0, hora('2026-11-10', '09:00'), 'Puesta en cero'),
        mov(rubro, 'inventario', 0, hora('2026-11-10', '09:00'), 'Puesta en cero', 'cocido'),
        mov(rubro, 'ingreso', 6, hora('2026-11-10', '10:00')),
        mov(rubro, 'ingreso', 4, hora('2026-11-10', '10:01'), 'Ingreso cocido', 'cocido'),
        { ...mov(rubro, 'ingreso', 2, hora('2026-11-10', '11:00'), 'Pasa de crudo Sandwich', 'cocido'), paseTipo: true },
        mov(rubro, 'ingreso', 5, hora('2026-11-11', '10:00'), 'Ingreso independiente cocido', 'cocido'),
        mov(rubro, 'egreso', 2, hora('2026-11-11', '14:00'), 'Venta manual', 'cocido')
    ];
    const libro = dia('2026-11-11', movs, [venta(rubro, 3, hora('2026-11-11', '13:00'))], {
        opciones: { [rubro]: { tieneCocido: true, reservaClave: 'pechuga-pollo' } }
    });
    expect(fila(libro, rubro)).toMatchObject({ saldoInicial: 0, ingresoBruto: 0, venta: 0, queda: 0 });
    expect(fila(libro, rubro, 'cocido')).toMatchObject({ saldoInicial: 10, ingresoBruto: 5, venta: 3, egreso: 2, queda: 10 });
    expect(libro.ventas).toEqual([expect.objectContaining({ rubro, tipoProducto: 'cocido', cantidad: 3 })]);
});

test.each(['arroz-pollo', 'caldo-pollo', 'pollo-olla'])('%s unifica los tipos, conserva los cortes y descuenta ambas ventas en cocido', (rubro) => {
    const ymd = '2026-11-10';
    const movs = [
        mov(rubro, 'ingreso', 7, hora(ymd, '09:00'), 'Sale de Octavo de pollo · pecho'),
        mov(rubro, 'ingreso', 6, hora(ymd, '09:01'), 'Sale de Octavo de pollo · pierna', 'cocido'),
        { ...mov(rubro, 'ingreso', 2, hora(ymd, '10:00'), 'Pasa de crudo Plato · pecho', 'cocido'), paseTipo: true },
        mov(rubro, 'egreso', 1, hora(ymd, '13:00'), 'Venta manual · pierna', 'cocido')
    ];
    const libro = dia(ymd, movs, [venta(rubro, 3, hora(ymd, '12:00'))]);
    expect(fila(libro, rubro)).toMatchObject({ venta: 0, ingresoBruto: 0, queda: 0 });
    expect(fila(libro, rubro, 'cocido')).toMatchObject({ ingresoBruto: 13, venta: 3, egreso: 1, queda: 9, pechoOctavo: 6.25 });
    expect(libro.ventas).toEqual([expect.objectContaining({ rubro, tipoProducto: 'cocido', cantidad: 3 })]);

    const separado = dia(ymd, movs, [venta(rubro, 3, hora(ymd, '12:00'))], {
        opciones: { [rubro]: { soloCocido: false } }
    });
    expect(fila(separado, rubro)).toMatchObject({ ingresoBruto: 5, venta: 0, queda: 5, pechoOctavo: 5 });
    expect(fila(separado, rubro, 'cocido')).toMatchObject({ ingresoBruto: 8, venta: 3, egreso: 1, queda: 4 });
});

test('un conteo anterior corrige su tipo y un conteo unificado reemplaza todo el saldo', () => {
    const rubro = 'caldo-pollo';
    const ymd = '2026-11-10';
    const anteriores = [
        mov(rubro, 'ingreso', 8, hora(ymd, '09:00')),
        mov(rubro, 'ingreso', 5, hora(ymd, '09:01'), 'Ingreso cocido', 'cocido'),
        { ...mov(rubro, 'ingreso', 2, hora(ymd, '10:00'), 'Pasa de crudo Caldo de pollo', 'cocido'), paseTipo: true },
        mov(rubro, 'inventario', 3, hora(ymd, '11:00'), 'Conteo crudo'),
        mov(rubro, 'inventario', 4, hora(ymd, '12:00'), 'Conteo cocido', 'cocido')
    ];
    const unificado = { ...mov(rubro, 'inventario', 5, hora(ymd, '13:00'), 'Conteo cocido', 'cocido'), conteoUnificado: true };
    expect(fila(dia(ymd, anteriores), rubro, 'cocido')).toMatchObject({ conteo: 7, queda: 7 });
    expect(fila(dia(ymd, [...anteriores, unificado]), rubro, 'cocido')).toMatchObject({ conteo: 5, queda: 5 });
    const separado = dia(ymd, [...anteriores, unificado], [], { opciones: { [rubro]: { soloCocido: false } } });
    expect(fila(separado, rubro)).toMatchObject({ queda: 0 });
    expect(fila(separado, rubro, 'cocido')).toMatchObject({ conteo: 5, queda: 5 });
});

test('separar y reunificar después del cierre conserva lo vendido en modo unificado', () => {
    const rubro = 'arroz-pollo';
    const ymd = '2026-11-10';
    const siguiente = '2026-11-11';
    const movs = [
        mov(rubro, 'ingreso', 6, hora(ymd, '09:00'), 'Sale de Octavo de pollo · pecho'),
        mov(rubro, 'ingreso', 4, hora(ymd, '09:00'), 'Sale de Octavo de pollo · pierna', 'cocido')
    ];
    const ventas = [venta(rubro, 8, hora(ymd, '12:00'))];
    const separado = { fecha: hora(siguiente, '10:00'), soloCocido: false };
    const reunificado = { fecha: hora(siguiente, '13:00'), soloCocido: true };
    const conModo = (soloCocido, cambiosSoloCocido) => dia(siguiente, movs, ventas, {
        opciones: { [rubro]: { soloCocido, cambiosSoloCocido } }
    });

    expect(fila(conModo(true, []), rubro, 'cocido')).toMatchObject({ saldoInicial: 2, queda: 2, pechoOctavo: 2 });
    const libroSeparado = conModo(false, [separado]);
    expect(fila(libroSeparado, rubro, 'crudo')).toMatchObject({ saldoInicial: 2, queda: 2, pechoOctavo: 2 });
    expect(fila(libroSeparado, rubro, 'cocido')).toMatchObject({ queda: 0 });
    expect(fila(conModo(true, [separado, reunificado]), rubro, 'cocido')).toMatchObject({ saldoInicial: 2, queda: 2 });
});

test('la devolución unificada de un pase registrado en crudo conserva el cocido previo', () => {
    const rubro = 'pollo-olla';
    const ymd = '2026-11-10';
    const alDia = dia(ymd, [
        mov(rubro, 'ingreso', 5, hora(ymd, '09:00'), 'Ingreso independiente cocido · pecho', 'cocido'),
        mov(rubro, 'ingreso', 4, hora(ymd, '10:00'), 'Sale de Octavo de pollo · pecho'),
        mov(rubro, 'ingreso', -2, hora(ymd, '11:00'), 'Sale de Octavo de pollo · pecho', 'cocido')
    ], [], { opciones: { [rubro]: {
        soloCocido: false, cambiosSoloCocido: [{ fecha: hora(ymd, '12:00'), soloCocido: false }]
    } } });
    expect(fila(alDia, rubro, 'crudo')).toMatchObject({ ingresoBruto: 2, queda: 2, pechoOctavo: 2 });
    expect(fila(alDia, rubro, 'cocido')).toMatchObject({ ingresoBruto: 5, queda: 5, pechoOctavo: 5 });
});

test('el saldo anterior de hoy es lo que quedó ayer', () => {
    const movs = [mov('bisteck', 'ingreso', 10, hora('2026-11-10', '10:00'))];
    const ventas = [venta('bisteck', 3, hora('2026-11-10', '13:00'))];
    const ayer = fila(dia('2026-11-10', movs, ventas), 'bisteck');
    const hoy = fila(dia('2026-11-11', movs, ventas), 'bisteck');
    expect(ayer).toMatchObject({ saldoInicial: 0, ingresoBruto: 10, total: 10, venta: 3, queda: 7 });
    expect(hoy).toMatchObject({ saldoInicial: 7, cierreAnterior: 7, ajusteApertura: 0, queda: 7 });
});

test('el saldo real no mueve el queda de hoy y abre el día siguiente', () => {
    const { ymdOperativo } = require('../src/utils/diaOperativoRestaurante');
    const hoy = ymdOperativo();
    const manana = ymdOperativo(new Date(boundsDiaOperativo(hoy).fin.getTime() + 1000));
    const movs = [
        mov('helados', 'ingreso', 12, hora(hoy, '09:00')),
        mov('helados', 'inventario', 8, hora(hoy, '22:00'), 'Saldo real crudo')
    ];
    const ventas = [
        venta('helados', 5, hora(hoy, '13:00'), 'Helado de fresa'),
        venta('helados', 1, hora(hoy, '23:00'), 'Helado de vainilla')
    ];
    expect(fila(dia(hoy, movs, ventas), 'helados')).toMatchObject({
        saldoInicial: 0, ingresoBruto: 12, venta: 6, queda: 6, sinTope: 6, saldoReal: 8, tieneSaldoReal: true
    });
    expect(fila(dia(manana, movs, ventas), 'helados')).toMatchObject({ saldoInicial: 8, venta: 0, queda: 8 });
});

test('la venta del 29 de noviembre sin stock no se arrastra al día siguiente', () => {
    jest.useFakeTimers({ now: new Date('2026-11-30T12:00:00-05:00') });
    try {
        const hoy = '2026-11-30';
        const ayer = '2026-11-29';
        const movs = [mov('helados', 'ingreso', 12, hora(hoy, '09:00'))];
        const ventas = [
            venta('helados', 2, hora(ayer, '12:00'), 'Helado de lúcuma'),
            venta('helados', 5, hora(hoy, '13:00'), 'Helado de fresa')
        ];
        expect(fila(dia(ayer, movs, ventas), 'helados')).toMatchObject({ saldoInicial: 0, venta: 2, sinTope: -2 });
        expect(fila(dia(hoy, movs, ventas), 'helados')).toMatchObject({
            saldoInicial: 0, ingresoBruto: 12, total: 12, venta: 5, sinTope: 7, queda: 7, deudaPlatos: []
        });
        expect(fila(dia('2026-11-11', [
            mov('helados', 'ingreso', 12, hora('2026-11-11', '09:00'))
        ], [venta('helados', 2, hora('2026-11-10', '12:00'), 'Helado de lúcuma')]), 'helados').saldoInicial).toBe(0);
    } finally {
        jest.useRealTimers();
    }
});

test.each([0, null])('Noche abre con el cierre de Día, con Saldo real %s', (declarado) => {
    const ymd = '2026-12-08';
    const rubro = 'arroz-blanco';
    const corte = new Date(hora(ymd, '16:00'));
    const movs = [
        mov(rubro, 'ingreso', 32, hora(ymd, '11:00'), 'Sale de Arroz crudo', 'cocido'),
        mov(rubro, 'ingreso', 16, hora(ymd, '18:00'), 'Sale de Arroz crudo', 'cocido')
    ];
    if (declarado !== null) movs.push(mov(rubro, 'inventario', declarado, new Date(+corte - 1), 'Saldo real cocido', 'cocido'));
    const ventas = [venta(rubro, 12, hora(ymd, '12:00')), venta(rubro, 4, corte)];
    const opts = { cortesTurno: [corte] };
    const diaTurno = dia(ymd, movs, ventas, { ...opts, hasta: new Date(+corte - 1) });
    const noche = dia(ymd, movs, ventas, { ...opts, desde: corte });
    const hoy = dia(ymd, movs, ventas, opts);
    const manana = dia('2026-12-09', movs, ventas, opts);
    expect(fila(diaTurno, rubro, 'cocido')).toMatchObject({ ingresos: 32, venta: 12, queda: 20, saldoReal: declarado });
    expect(fila(noche, rubro, 'cocido')).toMatchObject({ saldoInicial: declarado ?? 20, ingresos: 16, venta: 4, queda: declarado === null ? 32 : 12 });
    expect(noche.ventas.map((v) => v.cantidad)).toEqual([4]);
    expect(fila(hoy, rubro, 'cocido')).toMatchObject({ ingresos: 48, venta: 16, queda: declarado === null ? 32 : 12 });
    expect(fila(manana, rubro, 'cocido').saldoInicial).toBe(declarado === null ? 32 : 12);
});

test('el último Saldo real con la misma fecha efectiva se decide por el orden de guardado', () => {
    const ymd = '2026-12-08';
    const corte = new Date(hora(ymd, '16:00'));
    const fecha = new Date(+corte - 1);
    const sr = (n, _id) => ({ ...mov('arroz-blanco', 'inventario', n, fecha, 'Saldo real cocido', 'cocido'), _id });
    const movimientos = [sr(48, '693637a10000000000000002'), sr(0, '693637a00000000000000001')];
    for (const movs of [movimientos, movimientos.slice().reverse()]) {
        const noche = dia(ymd, movs, [], { cortesTurno: [corte], desde: corte });
        expect(fila(noche, 'arroz-blanco', 'cocido').saldoInicial).toBe(48);
    }
});

test('la noche sigue mostrando las comandas del Debes después del cierre de turno', () => {
    const ymd = '2026-12-12';
    const corte = new Date(hora(ymd, '18:00'));
    const ventaCmd = (cant, h, nro, id) => ({
        rubro: 'gaseosa-inca-kola-300ml',
        cantidad: cant,
        fecha: hora(ymd, h),
        nombre: 'Inca Kola 300ml',
        motivo: 'Venta (reportes)',
        detalle: [{ nombre: 'Inca Kola 300ml', cantidad: cant, comanda: 'Comanda ' + nro, comandaId: id, hora: hora(ymd, h) }]
    });
    const libro = armarLibro({
        movimientos: [],
        ventas: [ventaCmd(10, '12:10', 3, 'c3'), ventaCmd(15, '14:40', 8, 'c8')],
        desde: corte,
        hasta: boundsDiaOperativo(ymd).fin,
        cortesTurno: [corte]
    });
    const row = fila(libro, 'gaseosa-inca-kola-300ml');
    expect(row.saldoInicial).toBe(-25);
    expect(row.deudaPlatos).toEqual([
        expect.objectContaining({ comanda: 'Comanda 3', comandaId: 'c3', cantidad: 10 }),
        expect.objectContaining({ comanda: 'Comanda 8', comandaId: 'c8', cantidad: 15 })
    ]);
});

test('el cierre de turno no inventa ajuste: las ventas restan aunque el pase crudo→cocido sea después', () => {
    // Caso real pachamanca: cocido en 0, se vende, cierra caja, y recién después pasa de crudo.
    // El +ajuste automático del cierre cancelaba la venta sin movimiento humano en el kardex.
    const ymd = '2026-12-09';
    const rubro = 'pachamanca-res';
    const corte = new Date(hora(ymd, '18:00'));
    const movs = [
        mov(rubro, 'ingreso', 25, hora(ymd, '05:00'), 'Ingreso crudo', 'crudo'),
        {
            ...mov(rubro, 'ingreso', 15, hora(ymd, '18:30'), 'Pasa de crudo Carne Pachamanca', 'cocido'),
            paseTipo: true
        }
    ];
    const ventas = [venta(rubro, 9, hora(ymd, '14:00'), 'Carne Pachamanca')];
    const libro = dia(ymd, movs, ventas, {
        cortesTurno: [corte],
        opciones: { [rubro]: { tieneCocido: true } }
    });
    const cocido = fila(libro, rubro, 'cocido');
    expect(cocido).toMatchObject({ venta: 9, ajuste: 0, regulacion: 0 });
    expect(cocido.queda).toBe(6);
    expect(cocido.sinTope).toBe(6);
});

test('un faltante no se arrastra aunque hayan pasado varios días', () => {
    // Antes solo se miraba un día atrás: el 12 abría con 10, pero el 13 volvía a perder el faltante viejo.
    const movs = [
        mov('delicias', 'ingreso', 5, hora('2026-11-10', '10:00')),
        mov('delicias', 'ingreso', 10, hora('2026-11-12', '10:00'))
    ];
    const ventas = [venta('delicias', 8, hora('2026-11-10', '13:00')), venta('delicias', 3, hora('2026-11-13', '13:00'))];
    expect(fila(dia('2026-11-10', movs, ventas), 'delicias')).toMatchObject({ queda: 0, sinTope: -3 });
    expect(fila(dia('2026-11-11', movs, ventas), 'delicias')).toMatchObject({ saldoInicial: 0, queda: 0 });
    expect(fila(dia('2026-11-12', movs, ventas), 'delicias')).toMatchObject({ saldoInicial: 0, total: 10, queda: 10 });
    expect(fila(dia('2026-11-13', movs, ventas), 'delicias')).toMatchObject({ saldoInicial: 10, venta: 3, queda: 7 });
    expect(fila(dia('2026-11-14', movs, ventas), 'delicias')).toMatchObject({ saldoInicial: 7, queda: 7 });
});

test('ingreso total es saldo anterior más ingreso; la corrección solo mueve Queda', () => {
    const movs = [
        mov('lomo-fino', 'ingreso', 4, hora('2026-11-10', '10:00')),
        mov('lomo-fino', 'ingreso', 6, hora('2026-11-11', '10:00')),
        mov('lomo-fino', 'regulacion', -2, hora('2026-11-11', '12:00'), 'Ajuste de stock')
    ];
    const f = fila(dia('2026-11-11', movs), 'lomo-fino');
    expect(f).toMatchObject({ saldoInicial: 4, ingresoBruto: 6, total: 10, regulacion: -2, queda: 8 });
});

test('después de un conteo, lo que se vende sigue restando', () => {
    const movs = [
        mov('cuy', 'ingreso', 20, hora('2026-11-10', '09:00')),
        mov('cuy', 'inventario', 12, hora('2026-11-10', '15:00'), 'Conteo crudo')
    ];
    const ventas = [venta('cuy', 2, hora('2026-11-10', '12:00')), venta('cuy', 3, hora('2026-11-10', '18:00'))];
    const f = fila(dia('2026-11-10', movs, ventas), 'cuy');
    expect(f).toMatchObject({ conteo: 12, tieneConteo: true, difConteo: -6, ajuste: -6, venta: 5, queda: 9 });
    expect(fila(dia('2026-11-11', movs, ventas), 'cuy').saldoInicial).toBe(9);
});

test('una puesta en cero deja el stock en 0 y no se ve como conteo', () => {
    const movs = [
        mov('yuca', 'ingreso', 9, hora('2026-11-10', '09:00')),
        mov('yuca', 'inventario', 0, hora('2026-11-10', '20:00'), 'Puesta en cero')
    ];
    expect(fila(dia('2026-11-10', movs), 'yuca')).toMatchObject({ queda: 0, tieneConteo: false, conteo: null });
});

test('la fórmula de cada fila llega exactamente a Queda', () => {
    const movs = [
        mov('pechuga-pollo', 'ingreso', 30, hora('2026-11-10', '09:00')),
        mov('pechuga-pollo', 'ingreso', -10, hora('2026-11-10', '10:00'), 'Pasa a Filete de pollo'),
        mov('filete', 'ingreso', 10, hora('2026-11-10', '10:00'), 'Sale de Pecho de Pollo'),
        mov('pechuga-pollo', 'egreso', 2, hora('2026-11-10', '11:00'), 'Venta manual'),
        mov('pechuga-pollo', 'regulacion', 1, hora('2026-11-10', '12:00'), 'Ajuste de stock')
    ];
    const f = fila(dia('2026-11-10', movs, [venta('filete', 4, hora('2026-11-10', '13:00'))]), 'pechuga-pollo');
    expect(f).toMatchObject({ ingresoBruto: 30, transformacion: 10, egreso: 2, regulacion: 1, queda: 19 });
    expect(f.saldoInicial + f.ingresoBruto - f.egreso - f.venta + f.cubierta - f.transformacion + f.regulacion + f.ajuste).toBe(f.sinTope);
});

test('la descarga a personal, beata, evento y rio lindo no entra al ingreso', () => {
    const ymd = '2026-11-24';
    const movs = [
        mov('octavo-pollo', 'ingreso', 10, hora(ymd, '08:00'), 'Ingreso inicial · pecho'),
        mov('octavo-pollo', 'ingreso', 4, hora(ymd, '08:30'), 'Ingreso independiente crudo · pecho'),
        mov('octavo-pollo', 'ingreso', 26, hora(ymd, '09:00'), 'Ingreso independiente crudo · Sector Personal · pecho'),
        mov('octavo-pollo', 'regulacion', -26, hora(ymd, '09:00'), 'Separado · Personal · pecho'),
        mov('octavo-pollo', 'ingreso', 20, hora(ymd, '10:00'), 'Ingreso independiente crudo · Sector Beata · pierna'),
        mov('octavo-pollo', 'regulacion', -20, hora(ymd, '10:00'), 'Separado · Beata · pierna'),
        mov('octavo-pollo', 'ingreso', 30, hora(ymd, '11:00'), 'Ingreso independiente crudo · Sector Evento · pecho'),
        mov('octavo-pollo', 'regulacion', -30, hora(ymd, '11:00'), 'Separado · Evento · pecho'),
        mov('octavo-pollo', 'ingreso', 50, hora(ymd, '12:00'), 'Ingreso independiente crudo · Sector Rio Lindo · pierna'),
        mov('octavo-pollo', 'regulacion', -50, hora(ymd, '12:00'), 'Separado · Rio Lindo · pierna')
    ];
    const f = fila(dia(ymd, movs), 'octavo-pollo');
    expect(f).toMatchObject({ ingresoBruto: 14, regulacion: 0, queda: 14, sinTope: 14 });
    expect(f.saldoInicial + f.ingresoBruto - f.egreso - f.venta + f.cubierta - f.transformacion + f.regulacion + f.ajuste).toBe(f.sinTope);
});

test('en un rango de varios días la fórmula también cierra, con el faltante como ajuste', () => {
    const movs = [mov('trucha', 'ingreso', 2, hora('2026-11-10', '09:00')), mov('trucha', 'ingreso', 5, hora('2026-11-11', '09:00'))];
    const ventas = [venta('trucha', 4, hora('2026-11-10', '12:00'))];
    const libro = armarLibro({
        movimientos: movs,
        ventas,
        desde: boundsDiaOperativo('2026-11-10').inicio,
        hasta: boundsDiaOperativo('2026-11-11').fin
    });
    const f = fila(libro, 'trucha');
    expect(f).toMatchObject({ saldoInicial: 0, ingresoBruto: 7, venta: 4, ajuste: 2, queda: 5 });
    expect(f.saldoInicial + f.ingresoBruto - f.venta + f.ajuste).toBe(f.queda);
});

test('un ajuste de apertura se ve en el saldo anterior y dice cuánto quedó ayer', () => {
    const movs = [
        mov('helados', 'ingreso', 8, hora('2026-11-10', '09:00')),
        mov('helados', 'ingreso', -3, hora('2026-11-11', '10:00'), 'Ajuste apertura')
    ];
    expect(fila(dia('2026-11-11', movs), 'helados')).toMatchObject({ cierreAnterior: 8, ajusteApertura: -3, saldoInicial: 5, queda: 5 });
});

test('un «Saldo anterior» antiguo que tapaba un negativo no crea stock', () => {
    const movs = [
        mov('hotdog', 'ingreso', 2, hora('2026-11-10', '09:00')),
        mov('hotdog', 'ingreso', 6, hora('2026-11-12', '03:59'), 'Saldo anterior')
    ];
    const ventas = [venta('hotdog', 8, hora('2026-11-10', '12:00'))];
    expect(fila(dia('2026-11-11', movs, ventas), 'hotdog').queda).toBe(0);
    expect(fila(dia('2026-11-12', movs, ventas), 'hotdog')).toMatchObject({ saldoInicial: 0, queda: 0 });
});

test('un ajuste de apertura nuevo sí suma aunque antes haya faltado stock', () => {
    const movs = [
        mov('hotdog', 'ingreso', 1, hora('2026-11-10', '09:00')),
        mov('hotdog', 'ingreso', 4, hora('2026-11-12', '04:00'), 'Ajuste apertura')
    ];
    const ventas = [venta('hotdog', 3, hora('2026-11-10', '12:00'))];
    expect(fila(dia('2026-11-12', movs, ventas), 'hotdog')).toMatchObject({ saldoInicial: 4, ajusteApertura: 4, queda: 4 });
});

test('un producto sin cocido tiene un solo stock aunque lleguen movimientos de cocido', () => {
    const movs = [
        mov('chicharron-chancho', 'ingreso', 5, hora('2026-11-10', '09:00')),
        mov('chicharron-chancho', 'ingreso', 2, hora('2026-11-10', '10:00'), 'Ingreso cocido', 'cocido')
    ];
    expect(perfilRubro('chicharron-chancho')).toEqual({ tieneCocido: false, soloCocido: false });
    const libro = dia('2026-11-10', movs, [venta('chicharron-chancho', 1, hora('2026-11-10', '12:00'))]);
    expect(fila(libro, 'chicharron-chancho', 'crudo')).toMatchObject({ ingresoBruto: 7, venta: 1, queda: 6 });
    expect(fila(libro, 'chicharron-chancho', 'cocido')).toMatchObject({ ingresoBruto: 0, queda: 0 });
});

test('la venta de pollada baja solo el macerado y no parte el plato', () => {
    const op = { pollada: { tieneCocido: true, reservaClave: '' } };
    const movs = [
        mov('pollada', 'ingreso', 1, hora('2026-11-10', '09:00'), 'Ingreso cocido', 'cocido'),
        mov('pollada', 'ingreso', 5, hora('2026-11-10', '09:00'))
    ];
    const v = {
        ...venta('pollada', 2, hora('2026-11-10', '12:00'), 'Pollada'),
        detalle: [{ nombre: 'Pollada', cantidad: 2, platos: 2, factor: 1, comanda: 'Comanda 42', comandaId: 'c42' }]
    };
    const libro = dia('2026-11-10', movs, [v], { opciones: op });
    expect(fila(libro, 'pollada', 'cocido')).toMatchObject({ venta: 0, queda: 1 });
    expect(fila(libro, 'pollada', 'crudo')).toMatchObject({ venta: 2, queda: 3 });
    expect(libro.ventas.map((x) => x.detalle.reduce((a, d) => a + d.platos, 0))).toEqual([2]);
});

test('una venta con dos platos partida en dos no repite el primero', () => {
    const detalle = [
        { nombre: 'Plato A', cantidad: 1, platos: 1, factor: 1 },
        { nombre: 'Plato B', cantidad: 1, platos: 1, factor: 1 }
    ];
    const [uno, dos] = repartirDetalle(detalle, [1, 1]);
    expect(uno.map((d) => d.nombre)).toEqual(['Plato A']);
    expect(dos.map((d) => d.nombre)).toEqual(['Plato B']);
    const recs = registrosDeVenta(
        { rubro: 'x', nombre: 'x', cantidad: 2, fecha: hora('2026-11-10', '12:00'), detalle },
        { tieneCocido: true },
        [{ rubro: 'x', tipo: 'cocido', cantidad: 1 }, { rubro: 'x', tipo: 'crudo', cantidad: 1 }]
    );
    expect(recs.map((r) => r.detalle[0].nombre)).toEqual(['Plato A', 'Plato B']);
});

test('filete de la carta y filete junior restan el filete crudo', () => {
    const movs = [mov('filete', 'ingreso', 10, hora('2026-11-10', '09:00'))];
    const ventas = [
        venta('filete-pollo', 2, hora('2026-11-10', '12:00'), 'Filete de pollo'),
        venta('filete-junior', 0.5, hora('2026-11-10', '12:30'), 'Filete junior')
    ];
    expect(fila(dia('2026-11-10', movs, ventas), 'filete')).toMatchObject({ queda: 7.5 });
});

test('la alerta usa lo que queda de verdad', () => {
    const movs = [mov('cuy', 'ingreso', 6, hora('2026-11-10', '09:00'))];
    const b = boundsDiaOperativo('2026-11-10');
    const libro = armarLibro({
        movimientos: movs,
        ventas: [venta('cuy', 4, hora('2026-11-10', '12:00'))],
        umbrales: { cuy: { crudo: 2, cocido: 0 } },
        desde: b.fin,
        hasta: b.fin
    });
    expect(fila(libro, 'cuy')).toMatchObject({ queda: 2, umbral: 2, critico: true });
});

test('el kardex de un día pasado no cambia con lo que pasó después', () => {
    const movs = [mov('cuy', 'ingreso', 6, hora('2026-11-10', '09:00')), mov('cuy', 'ingreso', 50, hora('2026-11-12', '09:00'))];
    expect(fila(dia('2026-11-10', movs), 'cuy').queda).toBe(6);
});

describe('cortes del octavo de pollo', () => {
    const marcas = [
        mov('octavo-pollo', 'ingreso', 30, hora('2026-11-10', '10:00'), 'Viene de Pecho de Pollo · pecho'),
        mov('octavo-pollo', 'ingreso', 100, hora('2026-11-10', '10:01'), 'Viene de Pierna de Pollo · pierna'),
        mov('octavo-pollo', 'egreso', 40, hora('2026-11-10', '12:00'), 'Venta manual · pierna')
    ];

    test('el saldo anterior de cada corte es lo que quedó ayer', () => {
        const ayer = fila(dia('2026-11-10', marcas), 'octavo-pollo');
        expect(ayer.cortes).toEqual({ inicial: { pierna: 0, pecho: 0 }, queda: { pierna: 60, pecho: 30 } });
        const hoy = fila(dia('2026-11-11', marcas), 'octavo-pollo');
        expect(hoy.saldoInicial).toBe(90);
        expect(hoy.cortes).toEqual({ inicial: { pierna: 60, pecho: 30 }, queda: { pierna: 60, pecho: 30 } });
    });

    test('la nota de reparto no duplica los cortes ni cambia el saldo', () => {
        const notas = [
            mov('octavo-pollo', 'ingreso', 30, hora('2026-11-11', '04:00'), 'Saldo anterior · pecho'),
            mov('octavo-pollo', 'ingreso', 60, hora('2026-11-11', '04:00'), 'Saldo anterior · pierna'),
            mov('octavo-pollo', 'ingreso', -90, hora('2026-11-11', '04:00'), 'Saldo anterior · sin separar')
        ];
        const hoy = fila(dia('2026-11-11', marcas.concat(notas)), 'octavo-pollo');
        expect(hoy).toMatchObject({ saldoInicial: 90, ajusteApertura: 0, queda: 90 });
        expect(hoy.cortes.inicial).toEqual({ pierna: 60, pecho: 30 });
    });

    test('la nota de reparto no se pierde aunque haya un faltante antiguo', () => {
        const movs = [
            mov('octavo-pollo', 'egreso', 5, hora('2026-11-09', '12:00'), 'Venta manual'),
            ...marcas,
            mov('octavo-pollo', 'ingreso', 30, hora('2026-11-11', '04:00'), 'Saldo anterior · pecho'),
            mov('octavo-pollo', 'ingreso', 60, hora('2026-11-11', '04:00'), 'Saldo anterior · pierna'),
            mov('octavo-pollo', 'ingreso', -90, hora('2026-11-11', '04:00'), 'Saldo anterior · sin separar')
        ];
        expect(fila(dia('2026-11-11', movs), 'octavo-pollo').queda).toBe(90);
    });

    test('los cortes no superan lo que de verdad quedó al cerrar', () => {
        const hoy = fila(dia('2026-11-11', marcas, [venta('octavo-pollo', 45, hora('2026-11-10', '13:00'))]), 'octavo-pollo');
        expect(hoy.saldoInicial).toBe(45);
        expect(hoy.cortes.inicial).toEqual({ pierna: 30, pecho: 15 });
    });

    test('la descarga con motivo conserva el corte al cerrar y al abrir el día siguiente', () => {
        const rubro = 'octavo-pollo';
        const ayer = '2026-11-30';
        const movimientos = [
            mov(rubro, 'ingreso', 130, hora(ayer, '10:00'), 'Ingreso independiente crudo · pierna'),
            mov(rubro, 'ingreso', 30, hora(ayer, '10:01'), 'Ingreso independiente crudo · pecho'),
            mov(rubro, 'regulacion', -100, hora(ayer, '11:00'), 'Separado · Beata · pierna'),
            mov(rubro, 'regulacion', -30, hora(ayer, '11:01'), 'Separado · Beata · pecho'),
            mov(rubro, 'ingreso', -20, hora(ayer, '12:00'), 'Ingreso independiente crudo · pierna · Motivo: ajuste · pecho'),
            mov(rubro, 'regulacion', 30, hora(ayer, '19:46'), 'Separado · Beata · pecho'),
            mov(rubro, 'egreso', 30, hora(ayer, '19:46'), 'Venta manual · Beata · Motivo: Descarga arroz con pollo · pecho'),
            mov(rubro, 'regulacion', 100, hora(ayer, '19:46'), 'Separado · Beata · pierna'),
            mov(rubro, 'egreso', 100, hora(ayer, '19:46'), 'Venta manual · Beata · Motivo: Descarga arroz con pollo · pierna')
        ];

        expect(fila(dia(ayer, movimientos), rubro)).toMatchObject({
            queda: 10, egreso: 130, cortes: { queda: { pierna: 10, pecho: 0 } }
        });
        expect(fila(dia('2026-12-01', movimientos), rubro)).toMatchObject({
            saldoInicial: 10, queda: 10, cortes: { inicial: { pierna: 10, pecho: 0 }, queda: { pierna: 10, pecho: 0 } }
        });
    });

    test('solo el octavo lleva cortes', () => {
        expect(fila(dia('2026-11-11', marcas), 'bisteck').cortes).toBeUndefined();
    });
});

test('el recálculo de hoy reutiliza el corte y deja el mismo libro', () => {
    const { ymdOperativo, boundsDiaOperativo } = require('../src/utils/diaOperativoRestaurante');
    const hoy = ymdOperativo();
    const ayer = ymdOperativo(new Date(boundsDiaOperativo(hoy).inicio.getTime() - 1000));
    const manana = ymdOperativo(new Date(boundsDiaOperativo(hoy).fin.getTime() + 1000));
    const movs = [
        mov('pechuga-pollo', 'ingreso', 10, hora(ayer, '10:00')),
        mov('pechuga-pollo', 'egreso', 4, hora(hoy, '12:00'), 'Venta manual'),
        mov('pechuga-pollo', 'ingreso', 2, hora(hoy, '15:00'))
    ];
    const ventas = [venta('pechuga-pollo', 1, hora(hoy, '13:00'), 'Pechuga')];
    invalidarCorteOperativo();
    const pleno = dia(hoy, movs, ventas);
    const conCorte = dia(hoy, movs, ventas);
    expect(conCorte.filas).toEqual(pleno.filas);
    expect(conCorte.ventas).toEqual(pleno.ventas);
    const ayerSolo = dia(ayer, [movs[0]], []);
    expect(fila(ayerSolo, 'pechuga-pollo')).toMatchObject({ ingresoBruto: 10, queda: 10 });
    invalidarCorteOperativo();
    const mananaPlena = dia(manana, movs, ventas);
    dia(hoy, movs, ventas);
    expect(dia(manana, movs, ventas).filas).toEqual(mananaPlena.filas);
    const b = boundsDiaOperativo(hoy);
    const desdeNoche = new Date(hoy + 'T18:00:00-05:00');
    invalidarCorteOperativo();
    const noche = armarLibro({ movimientos: movs, ventas, desde: desdeNoche, hasta: b.fin });
    expect(armarLibro({ movimientos: movs, ventas, desde: desdeNoche, hasta: b.fin }).filas).toEqual(noche.filas);
});
