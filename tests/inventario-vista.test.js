const MapaSemantico = require('../src/database/models/inventarioMapa.model');
const inventario = require('../src/repository/inventario.repository');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const fs = require('node:fs');
const path = require('node:path');

jest.mock('../src/utils/inventarioMapas', () => ({ clavesExtra: () => [], leerGuardados: async () => [], sanearLista: (l) => l }));
jest.mock('../src/utils/inventarioSalidaVentas', () => ({ egresosVentaHasta: async () => ({ ventas: [] }), invalidarCacheVentas: () => {} }));
jest.mock('../src/database/models/inventarioMovimiento.model', () => ({ find() {}, findById() {}, exists() {}, distinct() {}, create() {} }));
jest.mock('../src/database/models/inventarioRubro.model', () => ({ find() {}, bulkWrite: async () => ({}) }));
jest.mock('../src/database/models/plato.model', () => ({}));
jest.mock('../src/database/models/inventarioMapa.model', () => ({ findOne: jest.fn(), findOneAndUpdate: jest.fn() }));
jest.mock('../src/database/models/inventarioReporte.model', () => ({}));
jest.mock('../src/utils/logger', () => ({ error: jest.fn(), warn: jest.fn() }));

const memoria = new Map();

beforeEach(() => {
    memoria.clear();
    MapaSemantico.findOne.mockImplementation((q) => ({
        lean: async () => memoria.get(q.clave) || null
    }));
    MapaSemantico.findOneAndUpdate.mockImplementation(async (q, update) => {
        const doc = { clave: q.clave, ...(update.$set || {}) };
        memoria.set(q.clave, doc);
        return doc;
    });
});

test('la vista del inventario guarda el orden, los perfiles y los productos ocultos', async () => {
    expect(await inventario.leerVistaInventario()).toBeNull();
    const guardado = await inventario.guardarVistaInventario({
        orden: ['bloque:g-pollo', 'pierna', 'pierna', ''],
        vista: { mostrarPolloFresco: true, filasOcultas: ['filete', 'filete'] },
        perfiles: [
            { id: 'p1', nombre: 'Cierre noche', orden: ['pierna', 'pechuga'], vista: { filasOcultas: ['papas'] } },
            { id: 'malo id', nombre: 'No entra', orden: [] },
            { id: 'p1', nombre: 'Duplicado', orden: ['filete'] }
        ]
    });
    expect(guardado.orden).toEqual(['bloque:g-pollo', 'pierna']);
    expect(guardado.vista.mostrarPolloFresco).toBe(true);
    expect(guardado.vista.filasOcultas).toEqual(['filete']);
    expect(guardado.vista.mostrarSaldoYConteo).toBe(false);
    expect(guardado.vista.mostrarIngresosPlatosGrupo).toBe(false);
    expect(guardado.perfiles).toEqual([
        expect.objectContaining({ id: 'p1', nombre: 'Cierre noche', orden: ['pierna', 'pechuga'] })
    ]);
    expect(guardado.perfiles[0].vista.filasOcultas).toEqual(['papas']);
    expect(await inventario.leerVistaInventario()).toEqual(guardado);
});

test('Tabla 1 devuelve 500 genérico y conserva 400', async () => {
    const router = require('../src/controllers/inventarioController');
    const app = express();
    app.use('/api', router);
    const token = jwt.sign(
        { id: '507f1f77bcf86cd799439013', rol: 'admin', name: 'Admin' },
        process.env.JWT_SECRET || 'las-gambusinas-admin-secret-key-2024'
    );

    jest.spyOn(inventario, 'kardex')
        .mockRejectedValueOnce(Object.assign(new Error('detalle interno Tabla 1'), { statusCode: 500 }));
    let response = await request(app).get('/api/inventario/kardex')
        .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ success: false, error: 'Error de inventario' });

    jest.spyOn(inventario, 'kardex')
        .mockRejectedValueOnce(Object.assign(new Error('Rango inválido'), { statusCode: 400 }));
    response = await request(app).get('/api/inventario/kardex')
        .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ success: false, error: 'Rango inválido' });
});

test('Tabla 2 muestra por defecto los siete encabezados y los colores de la hoja', () => {
    const html = fs.readFileSync(path.join(__dirname, '../public/inventario.html'), 'utf8');
    const tabla2 = html.split('<template x-if="activeTab === \'tabla\' && tablaActiva === 2">')[1];
    const cabecera = tabla2.match(/<thead>([\s\S]*?)<\/thead>/)[1];
    const [grupos, columnas] = [...cabecera.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)];
    expect([...grupos[1].matchAll(/<th\b[^>]*>([^<]*)<\/th>/g)].map(([, texto]) => texto)).toEqual([
        '1. Apertura', '2. Entró hoy', '3. Salió hoy', '4. Saldo'
    ]);
    const visibles = [...columnas[1].matchAll(/<th\b([^>]*)>([\s\S]*?)<\/th>/g)]
        .filter(([, atributos]) => !atributos.includes('x-show='));
    expect(visibles.map(([, , texto]) => texto)).toEqual([
        'Insumo', 'Saldo ant.', 'Ingreso', 'Ingreso total', 'Descargas', 'Saldo', 'Saldo real'
    ]);
    const clases = ['sticky', 'th-cifra-blanca', 'th-cifra-oro', 'th-cifra-blanca', 'th-cifra-oro', 'th-cifra-blanca', 'th-saldo-real'];
    visibles.forEach(([, atributos], i) => {
        expect(atributos.match(/class="([^"]+)"/)[1].split(' ')).toContain(clases[i]);
    });
});

test('el reporte del día cambia entre Tabla 1 y Tabla 2 con iconos junto al período', () => {
    const html = fs.readFileSync(path.join(__dirname, '../public/inventario.html'), 'utf8');
    const appJs = fs.readFileSync(path.join(__dirname, '../public/assets/js/inventarioApp.js'), 'utf8');
    expect(html).toContain('cambiarTablaReporteDia(1)');
    expect(html).toContain('cambiarTablaReporteDia(2)');
    expect(appJs).toContain('/inventario/t2/reporte?desde=');
    expect(html).toContain('aria-label="Tabla del reporte"');
    expect(html + appJs).toContain('vistaReporteTabla2');
});

test('Tabla 2 abre kárdex, lupas, platos y descarga manual en un modal', () => {
    const html = fs.readFileSync(path.join(__dirname, '../public/inventario.html'), 'utf8');
    const tabla2 = html.split('<template x-if="activeTab === \'tabla\' && tablaActiva === 2">')[1];
    expect(tabla2).toContain('data-testid="modal-t2-detalle"');
    expect(tabla2).toContain('data-testid="modal-t2-movimiento"');
    expect(tabla2).toContain('data-testid="modal-t2-recetas"');
    expect(tabla2).toContain("abrirMovTabla2(item.insumo)");
    expect(tabla2).toContain("abrirDetalleTabla2(item.insumo, 'ingresoTotal')");
    expect(tabla2).toContain("abrirDetalleTabla2(item.insumo, 'ventas')");
    expect(tabla2).toContain("abrirDetalleTabla2(item.insumo, 'saldo')");
    expect(tabla2).toContain("iniciarEdicionMovimientoTabla2(item.insumo, 'salida')");
    expect(tabla2).toContain("iniciarEdicionMovimientoTabla2(item.insumo, 'conteo')");
    expect(tabla2).toContain('abrirRecetasDeInsumoTabla2(item.insumo)');
    expect(tabla2).not.toContain('aria-labelledby="t2-detalle-titulo">');
    const appJs = fs.readFileSync(path.join(__dirname, '../public/assets/js/inventarioApp.js'), 'utf8');
    expect(appJs).toContain("movimientos: 'Kárdex'");
    expect(appJs).toContain("ventas: 'Descargas'");
    expect(html).toContain('lineasRecetaDeInsumoTabla2');
});

test('Tabla 2 tiene botón Editar, modal de administración y pestaña de configuración', () => {
    const html = fs.readFileSync(path.join(__dirname, '../public/inventario.html'), 'utf8');
    expect(html).toContain('@click="abrirAdminTabla2()"');
    expect(html).toContain('t2Admin.abierto');
    expect(html).toContain("tabConfig = 'tabla2'");
    expect(html).toContain('opcionesTamTabla2()');
    expect(html).toContain('setColorFamiliaTabla2');
    expect(html).toContain('estiloTamTabla2()');
    expect(html).toContain('t2-modal-capa');
    expect(html).not.toContain('z-[125]');
});

test('Configuración Transformar oculta por defecto el Ingreso de los cuadros grupales de platos', () => {
    const html = fs.readFileSync(path.join(__dirname, '../public/inventario.html'), 'utf8');
    expect(html).toContain("tabConfig = 'transformar'");
    expect(html).toContain('data-testid="config-transformar"');
    expect(html).toContain('data-testid="config-ocultar-ingreso-platos"');
    expect(html).toContain(':checked="!mostrarIngresosPlatosGrupo"');
    expect(html).toContain("'ingresos-platos-grupo-ocultos': !mostrarIngresosPlatosGrupo");
    expect(html).toContain('#panel-transformar.ingresos-platos-grupo-ocultos .cuadro-grupal-pechuga .ingreso-chip');
    expect(html).toContain('#panel-transformar.ingresos-platos-grupo-ocultos .cuadro-grupal-pierna .ingreso-chip');
    expect(html).toContain('#panel-transformar.ingresos-platos-grupo-ocultos .cuadro-grupal-octavo .ingreso-chip');
    expect(html).not.toContain('ingresos-transformar-ocultos');
    expect(html).not.toContain('Ocultar ingresos de Transformar');
    expect(inventario.sanearVistaInventario({ vista: {} }).vista.mostrarIngresosPlatosGrupo).toBe(false);
    expect(inventario.sanearVistaInventario({ vista: { mostrarIngresosPlatosGrupo: true } }).vista.mostrarIngresosPlatosGrupo).toBe(true);
});
