const express = require('express');
const router = express.Router();
const { adminAuth, checkPermission } = require('../middleware/adminAuth');
const inventario = require('../repository/inventario.repository');
const stockOp = require('../repository/inventarioStock.repository');
const { authMozoOpcional } = require('../middleware/authMozoOpcional');
const AuditoriaAcciones = require('../database/models/auditoriaAcciones.model');
const { objectIdUsuarioOrNull } = require('../utils/objectIdUsuario');
const logger = require('../utils/logger');
const { avisarVisible } = require('../utils/inventarioStockAviso');

const ACCION_INVENTARIO = {
    regulacion: 'INVENTARIO_CORRECCION',
    inventario: 'INVENTARIO_CONTEO',
    ingreso: 'INVENTARIO_INGRESO',
    egreso: 'INVENTARIO_EGRESO'
};

function notaUsuarioIngreso(motivo) {
    const texto = String(motivo || '');
    const marca = ' · Motivo: ';
    const corte = texto.indexOf(marca);
    return corte === -1 ? '' : texto.slice(corte + marca.length).trim();
}

function modoEdicionStock(doc, extra) {
    const pedido = extra && extra.modoEdicion;
    if (pedido === 'apertura' || pedido === 'stock') return pedido;
    const motivo = String(doc && doc.motivo || '');
    if (motivo.indexOf('Ajuste de stock ') === 0) return 'stock';
    if (motivo.indexOf('Ajuste apertura · Editar stock') === 0) return 'apertura';
    return '';
}

function resumenEdicionStock(doc, extra, modo) {
    const que = modo === 'stock' ? 'stock restante' : 'stock anterior';
    const origen = extra && extra.origenEdicion === 'tabla' ? 'Tabla' : (extra && extra.origenEdicion === 'transformar' ? 'Transformar' : '');
    const n = Number(doc.cantidad);
    const variacion = Number.isFinite(n) ? (n > 0 ? '+' : '') + n : doc.cantidad;
    const base = 'Editó ' + que + ' · ' + (doc.nombre || 'Producto') + ' · ' + (doc.tipoProducto || '') + ' · ' + variacion;
    return origen ? base + ' · ' + origen : base;
}

function resumenMovimiento(doc) {
    const nombre = doc.nombre || 'Producto';
    const tipo = doc.tipoProducto || '';
    const n = Number(doc.cantidad);
    const cant = Number.isFinite(n) ? n : doc.cantidad;
    if (doc.clase === 'regulacion') {
        const signo = Number.isFinite(n) && n > 0 ? '+' : '';
        return nombre + ' · ' + tipo + ' · corrección ' + signo + cant;
    }
    if (doc.clase === 'inventario') return nombre + ' · ' + tipo + ' · inventario ' + cant;
    if (doc.clase === 'egreso') {
        const nota = String(doc.motivo || '');
        if (nota.indexOf('Venta manual') === 0) return nombre + ' · venta manual · ' + tipo + ' · ' + cant;
        return nombre + ' · ' + tipo + ' · salida ' + cant;
    }
    const base = nombre + ' · ' + tipo + ' · ingreso ' + cant;
    const nota = notaUsuarioIngreso(doc.motivo);
    return nota ? base + ' · ' + nota : base;
}

async function auditarMovimiento(req, doc, extra) {
    const edicion = modoEdicionStock(doc, extra);
    const accion = edicion ? 'INVENTARIO_EDICION_STOCK' : ACCION_INVENTARIO[doc && doc.clase];
    if (!accion || !doc) return;
    try {
        const admin = req.admin || {};
        const dato = {
            producto: doc.nombre,
            tipoProducto: doc.tipoProducto,
            clase: doc.clase,
            cantidad: doc.cantidad,
            rubro: doc.rubro || '',
            fecha: doc.fecha,
            motivo: doc.motivo || '',
            modoEdicion: edicion || undefined,
            origenEdicion: extra && extra.origenEdicion || undefined
        };
        await AuditoriaAcciones.create({
            accion,
            entidadId: doc._id,
            entidadTipo: 'inventario',
            usuario: objectIdUsuarioOrNull(admin.id),
            usuarioNombre: admin.name || null,
            motivo: doc.motivo || null,
            ip: req.ip || null,
            datosDespues: dato,
            metadata: { ...dato, resumen: edicion ? resumenEdicionStock(doc, extra, edicion) : resumenMovimiento(doc) }
        });
    } catch (error) {
        logger.warn('No se registró auditoría de inventario', { error: error.message });
    }
}

async function auditarPuestaEnCero(req, data) {
    try {
        const admin = req.admin || {};
        const n = data.puestos || 0;
        await AuditoriaAcciones.create({
            accion: 'INVENTARIO_PUESTA_EN_CERO',
            entidadTipo: 'inventario',
            usuario: objectIdUsuarioOrNull(admin.id),
            usuarioNombre: admin.name || null,
            motivo: 'Puesta en cero',
            ip: req.ip || null,
            datosDespues: { puestos: n },
            metadata: {
                resumen: 'Inventario en 0 · ' + n + (n === 1 ? ' conteo' : ' conteos'),
                puestos: n
            }
        });
    } catch (error) {
        logger.warn('No se registró auditoría al poner el inventario en cero', { error: error.message });
    }
}

async function auditarVentaManualAnulada(req, data) {
    try {
        const admin = req.admin || {};
        const lista = (data.movimientos || []).map((m) => ({
            producto: m.nombre,
            rubro: m.rubro || '',
            tipoProducto: m.tipoProducto,
            cantidad: m.cantidad,
            motivo: m.motivo,
            lote: m.lote || ''
        }));
        const n = data.eliminados || 0;
        await AuditoriaAcciones.create({
            accion: 'INVENTARIO_VENTA_MANUAL_ANULADA',
            entidadTipo: 'inventario',
            usuario: objectIdUsuarioOrNull(admin.id),
            usuarioNombre: admin.name || null,
            motivo: data.sectorRestaurado ? 'Revirtió una descarga de ' + data.sectorRestaurado : 'Eliminó una venta manual',
            ip: req.ip || null,
            datosAntes: { eliminados: n, movimientos: lista },
            metadata: {
                resumen: data.sectorRestaurado
                    ? 'Descarga revertida · ' + data.sectorRestaurado
                    : 'Venta manual eliminada · ' + n + (n === 1 ? ' movimiento' : ' movimientos'),
                eliminados: n,
                sectorRestaurado: data.sectorRestaurado || '',
                movimientos: lista
            }
        });
    } catch (error) {
        logger.warn('No se registró auditoría al eliminar la venta manual', { error: error.message });
    }
}

async function auditarDiaBorrado(req, data) {
    try {
        const admin = req.admin || {};
        const lista = (data.movimientos || []).map((m) => ({
            producto: m.nombre,
            rubro: m.rubro || '',
            tipoProducto: m.tipoProducto,
            clase: m.clase,
            cantidad: m.cantidad,
            motivo: m.motivo
        }));
        const n = data.eliminados || 0;
        await AuditoriaAcciones.create({
            accion: 'INVENTARIO_DIA_BORRADO',
            entidadTipo: 'inventario',
            usuario: objectIdUsuarioOrNull(admin.id),
            usuarioNombre: admin.name || null,
            motivo: 'Eliminó los números del inventario',
            ip: req.ip || null,
            datosAntes: { eliminados: n, movimientos: lista },
            metadata: {
                resumen: 'Inventario · ' + n + (n === 1 ? ' movimiento borrado' : ' movimientos borrados'),
                eliminados: n,
                movimientos: lista
            }
        });
    } catch (error) {
        logger.warn('No se registró auditoría al borrar el inventario de hoy', { error: error.message });
    }
}

function puedeLeerAlertas(req) {
    const rol = req.admin && req.admin.rol;
    if (rol === 'admin' || rol === 'supervisor' || rol === 'cocinero') return true;
    const permisos = (req.admin && req.admin.permisos) || [];
    return permisos.includes('ver-inventario')
        || permisos.includes('ver-comandas-cocina')
        || permisos.includes('ver-cocina-completo')
        || permisos.includes('ver-cocina-personalizado');
}

async function puedeVerStock(req, res, next) {
    if (puedeLeerAlertas(req)) return next();
    try {
        const rolesRepository = require('../repository/roles.repository');
        const id = req.admin && req.admin.id;
        if (id && (
            await rolesRepository.tienePermiso(id, 'ver-inventario')
            || await rolesRepository.tienePermiso(id, 'ver-comandas-cocina')
            || await rolesRepository.tienePermiso(id, 'ver-cocina-completo')
        )) return next();
    } catch (error) {
        logger.warn('No se pudo verificar el permiso de stock', { error: error.message });
    }
    return res.status(403).json({ success: false, error: 'No tiene permiso para ver el stock' });
}

function exigirSesion(req, res, next) {
    authMozoOpcional(req, res, () => {
        if (!req.usuario || !req.usuario._id) {
            return res.status(401).json({ success: false, error: 'Token no proporcionado' });
        }
        return next();
    });
}

function sesionStock(req, res, next) {
    return adminAuth(req, res, () => {
        // Usa el mismo permiso de cocina; la denegación se devuelve como habilitado:false.
        req.puedeVerStockPersonal = () => new Promise((resolve, reject) => {
            const respuesta = { status: () => ({ json: () => resolve(false) }) };
            puedeVerStock(req, respuesta, () => resolve(true)).catch(reject);
        });
        return next();
    });
}

function errorHttp(error, res) {
    const status = error.statusCode || 500;
    if (status >= 500) logger.error('Inventario', { error: error.message });
    return res.status(status).json({
        success: false,
        error: status >= 500 ? 'Error de inventario' : (error.message || 'Error de inventario')
    });
}

router.get('/inventario/kardex', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = req.query.carta === '1'
            ? await inventario.kardexCarta(req.query.desde, req.query.hasta, req.query.ciclo, req.query.turno)
            : await inventario.kardex(req.query.desde, req.query.hasta, req.query.ciclo);
        res.json({ success: true, ...data });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/descuadres/omitidos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const { desde, hasta, ciclo, turno } = req.query;
        await inventario.omitirDescuadre(desde, hasta, ciclo, req.body?.aviso, turno);
        res.json({ success: true });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/movimientos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const movimientos = await inventario.listarMovimientos(req.query);
        res.json({ success: true, movimientos });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.post('/inventario/movimientos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const doc = await inventario.crearMovimiento(req.body || {}, req.admin && req.admin.id);
        await auditarMovimiento(req, doc, req.body || {});
        res.status(201).json({ success: true, movimiento: doc });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.post('/inventario/movimientos/lote', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const body = req.body || {};
        const movimientos = await inventario.crearMovimientosLote(body.movimientos, req.admin && req.admin.id, body.loteId);
        for (let i = 0; i < movimientos.length; i++) {
            await auditarMovimiento(req, movimientos[i], (body.movimientos && body.movimientos[i]) || {});
        }
        res.status(201).json({ success: true, movimientos });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.post('/inventario/poner-en-cero', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await inventario.ponerEnCero(req.admin && req.admin.id);
        await auditarPuestaEnCero(req, data);
        res.json({ success: true, puestos: data.puestos });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.post('/inventario/pases/revertir', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const movimiento = await inventario.revertirPase(req.body?.id, req.admin?.id);
        await auditarMovimiento(req, movimiento);
        res.status(201).json({ success: true, movimiento });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.post('/inventario/venta-manual/eliminar', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await inventario.eliminarVentaManual(req.body || {});
        await auditarVentaManualAnulada(req, data);
        res.json({ success: true, eliminados: data.eliminados, sectorRestaurado: data.sectorRestaurado });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.delete('/inventario/hoy', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await inventario.eliminarHoy();
        await auditarDiaBorrado(req, data);
        res.json({ success: true, eliminados: data.eliminados });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/alertas', adminAuth, async (req, res) => {
    try {
        if (!puedeLeerAlertas(req)) {
            return res.status(403).json({ success: false, error: 'No tiene permiso: ver-inventario' });
        }
        const alertas = await inventario.alertasActuales();
        res.json({ success: true, alertas });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/mapas', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const mapas = await inventario.leerMapas();
        res.json({ success: true, mapas });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/relaciones', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await inventario.leerRelaciones();
        res.json({ success: true, manuales: data.manuales, quitadas: data.quitadas });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/bloqueo', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await inventario.leerBloqueo();
        res.json({ success: true, ...data });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/bloqueo', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await inventario.guardarBloqueo(req.body || {});
        res.json({ success: true, ...data });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/relaciones', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await inventario.guardarRelaciones(req.body || {});
        res.json({ success: true, manuales: data.manuales, quitadas: data.quitadas });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/productos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const productos = await inventario.leerProductos();
        res.json({ success: true, productos });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/productos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const productos = await inventario.guardarProductos((req.body && req.body.productos) || []);
        res.json({ success: true, productos });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/mapas', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const mapas = await inventario.guardarMapas((req.body && req.body.mapas) || null);
        res.json({ success: true, mapas });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/vista', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const guardado = await inventario.leerVistaInventario();
        res.json({ success: true, guardado });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/vista', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const guardado = await inventario.guardarVistaInventario(req.body || {});
        res.json({ success: true, guardado });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/stock', adminAuth, puedeVerStock, async (req, res) => {
    try {
        res.json(await stockOp.stockOperativo(req.query.claves));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/stock-panel', adminAuth, puedeVerStock, async (req, res) => {
    try {
        res.json(await stockOp.leerPreferenciaPanel(req));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/stock-panel', adminAuth, puedeVerStock, async (req, res) => {
    try {
        res.json(await stockOp.guardarPreferenciaPanel(req, req.body || {}));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/stock-mozos', exigirSesion, async (req, res) => {
    try {
        res.json(await stockOp.stockMozos());
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/stock-mozos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        res.json(await stockOp.guardarConfigMozos(req.body || {}));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/stock-familias', adminAuth, puedeVerStock, async (req, res) => {
    try {
        res.json(await stockOp.guardarFamiliasStock(req.body || {}));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/stock-modal', adminAuth, puedeVerStock, async (req, res) => {
    try {
        res.json(await stockOp.guardarVistaModal(req.body || {}));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/stock-cocina', adminAuth, puedeVerStock, async (req, res) => {
    try {
        res.json(await stockOp.stockCocina());
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/stock-cocina', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        res.json(await stockOp.guardarFilaCocina(req.body || {}));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/stock-visible', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        res.json(await stockOp.leerStockVisible());
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/stock-visible', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await stockOp.guardarStockVisible(req.body || {});
        avisarVisible();
        res.json(data);
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/stock-mio', sesionStock, async (req, res) => {
    try {
        res.json(await stockOp.stockMio(req, req.query.superficie));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/stock-mio', sesionStock, async (req, res) => {
    try {
        res.json(await stockOp.guardarStockMio(req, req.body || {}));
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/rubros/:clave', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const data = await inventario.guardarUmbralRubro(req.params.clave, req.body || {});
        res.json({ success: true, ...data });
    } catch (error) {
        errorHttp(error, res);
    }
});

module.exports = router;
