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

function errorHttp(error, res) {
    const status = error.statusCode || 500;
    if (status >= 500) logger.error('Inventario Tabla 2', { error: error.message });
    return res.status(status).json({
        success: false,
        error: status >= 500 ? 'Error de inventario' : (error.message || 'Error de inventario')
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
