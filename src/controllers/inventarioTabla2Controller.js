'use strict';

const express = require('express');
const router = express.Router();
const { adminAuth, checkPermission } = require('../middleware/adminAuth');
const inventario = require('../repository/inventarioTabla2.repository');
const MovimientoT2 = require('../database/models/inventarioTabla2Movimiento.model');
const AuditoriaAcciones = require('../database/models/auditoriaAcciones.model');
const { objectIdUsuarioOrNull } = require('../utils/objectIdUsuario');
const logger = require('../utils/logger');

const ACCIONES_T2 = {
    ingreso: 'INVENTARIO_INGRESO',
    salida: 'INVENTARIO_EGRESO',
    conteo: 'INVENTARIO_CONTEO',
    correccion: 'INVENTARIO_CORRECCION'
};

function errorHttp(error, res, grupal = false) {
    const status = error.statusCode || 500;
    if (status >= 500) logger.error('Inventario Tabla 2', { error: error.message });
    return res.status(status).json({
        ...(!grupal && error.code !== 'T2_ESCRITURA_OCUPADA' ? { success: false } : {}),
        error: status >= 500 ? 'Error de inventario' : (error.message || 'Error de inventario'),
        ...(grupal && status === 409 && error.claves ? { claves: error.claves } : {})
    });
}

async function auditar(req, movimiento, anulado = false) {
    try {
        const admin = req.admin || {};
        const dato = {
            tabla: 2,
            clave: movimiento.clave,
            producto: movimiento.nombre,
            clase: movimiento.clase,
            cantidad: movimiento.cantidad,
            fecha: movimiento.fecha,
            motivo: movimiento.motivo || '',
            anulado
        };
        const tipo = movimiento.clase === 'salida' ? 'salida' : movimiento.clase;
        await AuditoriaAcciones.create({
            accion: anulado ? 'INVENTARIO_CORRECCION' : ACCIONES_T2[tipo],
            entidadId: movimiento._id,
            entidadTipo: 'inventario',
            usuario: objectIdUsuarioOrNull(admin.id),
            usuarioNombre: admin.name || null,
            motivo: movimiento.motivo || null,
            ip: req.ip || null,
            datosDespues: dato,
            metadata: {
                ...dato,
                anulado,
                resumen: anulado
                    ? `Tabla 2 · ${movimiento.nombre} · anulación de ${movimiento.clase} ${movimiento.cantidad}`
                    : `Tabla 2 · ${movimiento.nombre} · ${movimiento.clase} ${movimiento.cantidad}`
            }
        });
    } catch (error) {
        throw error;
    }
}

async function auditarLote(req, lote, anulado = false) {
    const admin = req.admin || {};
    const dato = { tabla: 2, ...lote, anulado };
    const accion = anulado ? 'INVENTARIO_CORRECCION' : ACCIONES_T2[lote.clase];
    const operacion = anulado ? `reversión de ${lote.clase}` : lote.clase;
    try {
        await AuditoriaAcciones.create({
            accion,
            entidadId: lote.loteId,
            entidadTipo: 'inventario',
            usuario: objectIdUsuarioOrNull(admin.id),
            usuarioNombre: admin.name || null,
            motivo: lote.motivo || null,
            ip: req.ip || null,
            datosDespues: dato,
            metadata: { ...dato, resumen: `Tabla 2 · Lote · ${operacion} · ${lote.totalProductos} productos · ${lote.totalUnidades} unidades` }
        });
    } catch (error) {
        logger.error('No se registró auditoría de lote de Tabla 2', { loteId: lote.loteId, error: error.message });
        throw new Error('Error de inventario', { cause: error });
    }
}

router.get('/inventario/tablas', adminAuth, checkPermission('ver-inventario'), async (_req, res) => {
    try {
        res.json({ success: true, nombres: await inventario.leerNombresTablas() });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/tablas', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        res.json({ success: true, nombres: await inventario.guardarNombresTablas(req.body && req.body.nombres) });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/t2/productos', adminAuth, checkPermission('ver-inventario'), async (_req, res) => {
    try {
        res.json({ success: true, productos: await inventario.leerProductosT2() });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.post('/inventario/t2/productos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const producto = await inventario.agregarProductoT2(req.body || {});
        const productos = await inventario.leerProductosT2();
        res.status(201).json({ success: true, producto, productos });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/t2/productos/:clave', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const producto = await inventario.editarProductoT2(req.params.clave, req.body || {});
        const productos = await inventario.leerProductosT2();
        res.json({ success: true, producto, productos });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.delete('/inventario/t2/productos/:clave', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const productos = await inventario.quitarProductoT2(req.params.clave);
        res.json({ success: true, productos });
    } catch (error) {
        errorHttp(error, res);
    }
});

function rutaGrupal(metodo, ruta, handler, status = 200) {
    router[metodo](`/inventario/t2/${ruta}`, adminAuth, checkPermission('ver-inventario'), async (req, res) => {
        try {
            res.status(status).json(await handler(req));
        } catch (error) {
            errorHttp(error, res, true);
        }
    });
}

rutaGrupal('get', 'proveedores', () => inventario.leerProveedoresT2());
rutaGrupal('post', 'proveedores', (req) => inventario.crearProveedorT2(req.body), 201);
rutaGrupal('put', 'proveedores/:id', (req) => inventario.editarProveedorT2(req.params.id, req.body));
rutaGrupal('delete', 'proveedores/:id', (req) => inventario.quitarProveedorT2(req.params.id));
rutaGrupal('get', 'lotes', (req) => inventario.listarLotesT2(req.query.proveedor, req.query.limite));
rutaGrupal('post', 'lotes', (req) => inventario.crearLoteT2(req.body, req.admin.id, (lote) => auditarLote(req, lote)), 201);
rutaGrupal('delete', 'lotes/:loteId', (req) => inventario.revertirLoteT2(req.params.loteId, (lote) => auditarLote(req, lote, true)));

router.post('/inventario/t2/semilla', adminAuth, checkPermission('ver-inventario'), async (_req, res) => {
    try {
        const agregados = await inventario.sembrarT2();
        res.json({ success: true, agregados, productos: await inventario.leerProductosT2() });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/t2/kardex', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        res.json({ success: true, ...await inventario.kardexT2(req.query.desde, req.query.hasta) });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/t2/recetas', adminAuth, checkPermission('ver-inventario'), async (_req, res) => {
    try {
        res.json({ success: true, recetas: await inventario.leerRecetasT2() });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.put('/inventario/t2/recetas', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        res.json({ success: true, recetas: await inventario.guardarRecetaPlatoT2(req.body) });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/t2/ventas', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        res.json({ success: true, ...await inventario.ventasT2(req.query.desde, req.query.hasta, req.query.clave) });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/t2/reporte', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        res.json({ success: true, ...await inventario.reporteDiaT2(req.query.desde, req.query.hasta) });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.get('/inventario/t2/movimientos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const movimientos = await inventario.listarMovimientosT2(req.query.desde, req.query.hasta, req.query.clave);
        res.json({ success: true, movimientos });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.post('/inventario/t2/movimientos', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const movimiento = await inventario.crearMovimientoT2(req.body || {}, req.admin && req.admin.id);
        try {
            await auditar(req, movimiento);
        } catch (auditError) {
            try {
                await MovimientoT2.deleteOne({ _id: movimiento._id });
            } catch (compensationError) {
                logger.error('No se pudo compensar la alta de Tabla 2', { error: compensationError.message });
            }
            logger.error('No se registró auditoría de alta de Tabla 2', { error: auditError.message });
            return errorHttp(Object.assign(new Error('Error de inventario'), { statusCode: 500 }), res);
        }
        res.status(201).json({ success: true, movimiento });
    } catch (error) {
        errorHttp(error, res);
    }
});

router.delete('/inventario/t2/movimientos/:id', adminAuth, checkPermission('ver-inventario'), async (req, res) => {
    try {
        const movimiento = await inventario.anularMovimientoT2(req.params.id);
        try {
            await auditar(req, movimiento, true);
        } catch (auditError) {
            try {
                const restaurado = movimiento && typeof movimiento.toObject === 'function'
                    ? movimiento.toObject()
                    : { ...movimiento };
                await MovimientoT2.create(restaurado);
            } catch (compensationError) {
                logger.error('No se pudo compensar la anulación de Tabla 2', { error: compensationError.message });
            }
            logger.error('No se registró auditoría de anulación de Tabla 2', { error: auditError.message });
            return errorHttp(Object.assign(new Error('Error de inventario'), { statusCode: 500 }), res);
        }
        res.json({ success: true });
    } catch (error) {
        errorHttp(error, res);
    }
});

module.exports = router;
