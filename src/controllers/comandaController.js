const express = require('express');

const router = express.Router();

const mongoose = require('mongoose');

const { 
  listarComanda, 
  agregarComanda, 
  moverComandasAMesa,
  eliminarComanda, 
  eliminarLogicamente,
  anularTicketsPendientesComanda,
  editarConAuditoria,
  actualizarComanda, 
  cambiarStatusComanda, 
  cambiarEstadoComanda, 
  listarComandaPorFechaEntregado, 
  listarComandaPorFecha, 
  cambiarEstadoPlato, 
  separarCantidadLineaPlato,
  revertirStatusComanda,
  getComandasParaPagar,
  getComandasPagadasPorMesa,
  getComandasCicloParaPagos,
  getComandasActivasPorMesa,
  calcularTotalPendienteMesa,
  recalcularEstadoMesa,
  recalcularEstadoComandaPorPlatos,
  actualizarComandaSiTodosEntregados,
  ensurePlatosPopulated,
  marcarPlatoComoEntregado,
  anularPlato,
  anularComandaCompleta,
  aplicarDescuento,
  enrichComandasMozoNombre
} = require('../repository/comanda.repository');
const { cargarListaCocinaCompartida } = require('../utils/cocinaListaEnCurso');
const { listarBouchersActivosPorMesa } = require('../repository/boucher.repository');
const { obtenerCicloServicioMesa } = require('../services/mesaCicloServicio.service');

const { objectIdUsuarioOrNull } = require('../utils/objectIdUsuario');
const {
    comandaParaLlevarAntesDePagar,
    mozosBloqueanEliminarParaLlevarSinPago,
    MENSAJE: MENSAJE_PARA_LLEVAR_SIN_PAGO,
} = require('../utils/paraLlevarSinPago');
const { registrarAuditoria } = require('../middleware/auditoria');
const HistorialComandas = require('../database/models/historialComandas.model');
const comandaModel = require('../database/models/comanda.model');
const logger = require('../utils/logger');
const { handleError, createErrorResponse } = require('../utils/errorHandler');
const {
    validarEdicionMozoPermitida,
    validarActualizacionComandaMozo,
    resolverIndicesPlatosEliminados,
    responderBloqueoCocina
} = require('../utils/reglasComandaTomadaCocina');
const { buildAutocierreGuarnicionesSet } = require('../utils/autocerrarGuarniciones');
const { destinosCambioEstadoPlato, pasosCadenaEntregaAbsoluta } = require('../utils/cadenaEntregaPlato');
const { bumpRevisionTicketOnDoc } = require('../utils/revisionTicket');
const { planBajaLinea, mapaCantidadesAEliminar, platoSigueEnComanda, seleccionVaciaLaComanda, historialCuentaComoEliminacion, unidadesEliminadasHistorial } = require('../utils/bajaCantidadPlato');
const { ticketAnulacionPayload } = require('../utils/comandasNumbers');
const { rechazarSiMozoTocaReserva } = require('../utils/reservaSoloAdmin');
const { datosTicketVivos, registrarParejaBaja, registrarLetraRestantes, bajaPlatoLetrasActiva, esComandaParaLlevar, firmaTicketEdicion } = require('../utils/historialLetrasTicket');
const { obtenerMinutosEntregaAutomaticaMozos, marcarEntregaAutomaticaPorTimer } = require('../utils/entregaAutomaticaMozos');
const { resolverTomadoEnAlFinalizar } = require('../utils/tiemposPrepPlato');
const { getComandasParaPagoAdelantado, mesaIdEsValido } = require('../repository/ticketPagoAdelantado.repository');
const { adminAuth, checkPermission } = require('../middleware/adminAuth');
const {
    opcionesCambioEstadoRespuestaRapida,
    avisarDespuesDeResponder
} = require('../utils/entregaRespuestaRapida');

// Autenticación JWT para endpoints legacy que aún no usan adminAuth
const jwtLib = require('jsonwebtoken');
const { exigirJwtSecret } = require('../utils/jwtSecret');
const JWT_SECRET_LEGACY = exigirJwtSecret();

// Determina si el solicitante (según token JWT del header Authorization) tiene
// privilegios de supervisor en cocina (rol supervisor/admin o permisos
// 'utilidad-supervisor'/'editar-mozos'). Devuelve false si no hay token válido.
const esSupervisorCocinaDesdeToken = (req) => {
    try {
        const authHeader = req.headers?.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
        const decoded = jwtLib.verify(authHeader.substring(7), JWT_SECRET_LEGACY);
        if (!decoded) return false;
        if (decoded.rol === 'supervisor' || decoded.rol === 'admin') return true;
        const permisos = decoded.permisos || [];
        return permisos.includes('utilidad-supervisor') || permisos.includes('editar-mozos');
    } catch (e) {
        return false;
    }
};

async function esEntregarEnteroAbsolutoActivo(req) {
    // El KDS solo manda el flag cuando la marca de Configuración → Cocina está activa (default ON).
    // Requiere permiso de rol entregar-plato-entero-kds (admin siempre; supervisor lo tiene por defecto).
    if (req.body?.entregarEnteroAbsoluto !== true) return false;
    return tienePermisoDesdeToken(req, 'entregar-plato-entero-kds');
}

// Verifica si el solicitante (según token JWT del header Authorization) tiene un
// permiso específico. admin tiene todos los permisos. Devuelve false si no hay
// token válido o si el permiso no está presente.
const tienePermisoDesdeToken = (req, permiso) => {
    try {
        const authHeader = req.headers?.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
        const decoded = jwtLib.verify(authHeader.substring(7), JWT_SECRET_LEGACY);
        if (!decoded) return false;
        if (decoded.rol === 'admin') return true;
        const permisos = decoded.permisos || [];
        return permisos.includes(permiso);
    } catch (e) {
        return false;
    }
};

// Igual que el JWT, pero si el permiso se otorgó después del login consulta la BD.
const asegurarPermisoCocina = async (req, permiso) => {
    if (tienePermisoDesdeToken(req, permiso)) return true;
    try {
        const decoded = decodeJwtDashboard(req);
        if (!decoded?.id) return false;
        if (decoded.rol === 'admin') return true;
        const rolesRepository = require('../repository/roles.repository');
        const mozo = await rolesRepository.obtenerMozoConRol(decoded.id);
        if (!mozo) return false;
        if (mozo.rol === 'admin') return true;
        return (mozo.permisosEfectivos || []).includes(permiso);
    } catch (e) {
        return false;
    }
};

/** Comandas.html: el rol vigente en BD, no el JWT viejo. Admin siempre puede. */
async function puedeEliminarComandaDashboard(req) {
    const decoded = decodeJwtDashboard(req);
    if (!decoded) return false;
    if (decoded.rol === 'admin') return true;
    try {
        const rolesRepository = require('../repository/roles.repository');
        const mozo = decoded.id ? await rolesRepository.obtenerMozoConRol(decoded.id) : null;
        if (mozo?.rol === 'admin') return true;
        if (mozo) return (mozo.permisosEfectivos || []).includes('eliminar-comandas-cocina');
    } catch (e) { /* respaldo al token */ }
    return (decoded.permisos || []).includes('eliminar-comandas-cocina');
}

function decodeJwtDashboard(req) {
    if (req.admin) return req.admin;
    try {
        const authHeader = req.headers?.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
        return jwtLib.verify(authHeader.substring(7), JWT_SECRET_LEGACY);
    } catch (e) {
        return null;
    }
}

/** Actor para auditoría: JWT del dashboard, nunca el string "admin" como ObjectId. */
function resolverActorAuditoria(req) {
    const decoded = decodeJwtDashboard(req);
    const usuario = objectIdUsuarioOrNull(decoded?.id || decoded?._id || decoded?.usuarioId)
        || objectIdUsuarioOrNull(req.userId)
        || objectIdUsuarioOrNull(req.body?.usuarioId)
        || objectIdUsuarioOrNull(req.body?.mozoId)
        || objectIdUsuarioOrNull(req.headers['x-user-id']);
    const usuarioNombre = decoded?.nombre || decoded?.name || decoded?.usuario
        || (typeof req.body?.usuarioNombre === 'string' && req.body.usuarioNombre.trim())
        || null;
    return { usuario, usuarioNombre };
}

function resumenPlatosEliminados(snapshot) {
    let totalEliminado = 0;
    const platosEliminados = [];
    if (snapshot?.platos && Array.isArray(snapshot.platos)) {
        snapshot.platos.forEach((platoItem, index) => {
            if (platoItem.eliminado) return;
            const plato = platoItem.plato || platoItem;
            const cantidad = snapshot.cantidades?.[index] || 1;
            const precio = plato?.precio || 0;
            const subtotal = precio * cantidad;
            totalEliminado += subtotal;
            platosEliminados.push({
                nombre: plato?.nombre || 'Plato desconocido',
                cantidad,
                precio,
                subtotal,
                tipoServicio: platoItem.tipoServicio || 'mesa'
            });
        });
    }
    return { totalEliminado, platosEliminados };
}

/** Dashboard / admin: pueden editar o eliminar aunque cocina ya tomó la comanda. Mozos no. */
const resolverForzarAdmin = (req) => {
    if (req.body?.forzarAdmin === true) return true;
    const source = String(req.body?.sourceApp || req.headers['x-source-app'] || '').toLowerCase();
    if (source === 'dashboard' || source === 'admin') return true;
    try {
        const authHeader = req.headers?.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
        const decoded = jwtLib.verify(authHeader.substring(7), JWT_SECRET_LEGACY);
        return decoded?.rol === 'admin';
    } catch (e) {
        return false;
    }
};

router.get('/comanda', async (req, res) => {
    try {
        const incluirPagadas =
            req.query.incluirPagadas === 'true' ||
            req.query.incluirPagadas === '1' ||
            req.query.panelAdmin === 'true';
        const incluirEliminadas =
            req.query.incluirEliminadas === 'true' ||
            req.query.incluirEliminadas === '1';
        const opts = {};
        if (req.query.cambioG === '1' || req.query.cambioG === 'true') opts.cambioG = true;
        const mozoQ = req.query.mozoId || req.query.mozo;
        if (mozoQ) opts.mozoId = mozoQ;
        if (req.query.desde && req.query.hasta) {
            opts.desde = req.query.desde;
            opts.hasta = req.query.hasta;
        }
        const data = await listarComanda(incluirEliminadas, true, incluirPagadas, opts);
        // Asegurar que siempre retornamos un array
        if (!Array.isArray(data)) {
            logger.warn('listarComanda no retornó un array', { type: typeof data, data });
            res.json([]);
        } else {
            res.json(data);
        }
    } catch (error) {
        logger.error('Error en GET /api/comanda', {
            message: error.message,
            stack: error.stack
        });
        handleError(error, res, logger);
    }
});

router.get('/comanda/fecha/:fecha', async (req, res) => {
    const { fecha } = req.params;
    try {
        const data = await listarComandaPorFecha (fecha);
        res.json(data);
    } catch (error) {
        logger.error('Error al obtener comandas por fecha', {
            fecha,
            error: error.message,
            stack: error.stack
        });
        handleError(error, res, logger);
    }
});

router.get('/comanda/fechastatus/:fecha', async (req, res) => {
    const { fecha } = req.params;
    try {
        const data = await listarComandaPorFechaEntregado(fecha);
        res.json(data);
    } catch (error) {
        logger.error('Error al obtener comandas por fecha y status', {
            fecha,
            error: error.message,
            stack: error.stack
        });
        handleError(error, res, logger);
    }
});

// ==================== FASE A1: ENDPOINT OPTIMIZADO PARA COCINA ====================
/**
 * GET /api/comanda/cocina/:fecha
 * Endpoint ultra-optimizado para app de cocina
 * - Usa índice compuesto idx_comanda_cocina_fecha
 * - Retorna solo campos necesarios para tablero Kanban
 * - Usa lean() y proyecciones
 * - Incluye tiempo de respuesta para monitoreo
 */
router.get('/comanda/cocina/:fecha', async (req, res) => {
    const { fecha } = req.params;
    const startTime = Date.now();
    
    try {
        // Usar la función optimizada con proyección.
        // Si varias pantallas piden la misma lista al mismo tiempo, comparten esa lectura.
        const incluirEntregadas = ['1', 'true', 'si'].includes(String(req.query.incluirEntregadas || '').toLowerCase());
        const { data, json } = await cargarListaCocinaCompartida(fecha, incluirEntregadas);
        
        const elapsedMs = Date.now() - startTime;
        
        // Log para monitoreo de rendimiento
        logger.info('[FASE A1] Endpoint cocina optimizado', {
            fecha,
            cantidadComandas: data.length,
            tiempoRespuestaMs: elapsedMs
        });
        
        // Añadir header con tiempo de respuesta para monitoreo
        res.set('X-Response-Time', `${elapsedMs}ms`);
        res.set('Content-Type', 'application/json; charset=utf-8');
        res.send(json);
    } catch (error) {
        logger.error('Error en endpoint cocina optimizado', {
            fecha,
            error: error.message,
            stack: error.stack
        });
        handleError(error, res, logger);
    }
});

// ==================== FIN FASE A1 ====================

/**
 * GET /comanda/comandas-para-pago-adelantado/:mesaId
 * Obtener comandas y platos elegibles para Pago Adelantado (PPA) de una mesa.
 * Ruta registrada ANTES de /comanda/:id para evitar conflictos de matching.
 */
router.get('/comanda/comandas-para-pago-adelantado/:mesaId', async (req, res) => {
  try {
    const { mesaId } = req.params;
    let comandaIds = null;
    const comandaIdsParam = req.query.comandaIds;
    if (comandaIdsParam) {
      const idsRaw = Array.isArray(comandaIdsParam) ? comandaIdsParam : comandaIdsParam.split(',');
      comandaIds = idsRaw.map(id => id.trim()).filter(Boolean);
    }

    const mesaOk = mesaIdEsValido(mesaId);
    if (!mesaOk && !(comandaIds && comandaIds.length)) {
      return res.status(400).json({ success: false, error: 'mesaId inválido' });
    }

    const comandas = await getComandasParaPagoAdelantado(mesaOk ? mesaId : null, comandaIds);
    await enrichComandasMozoNombre(comandas);
    const comandasPPA = (comandas || []).filter((c) => (c.platosElegiblesPPA || []).length > 0);

    res.json({
      success: true,
      mesaId: mesaOk ? mesaId : null,
      comandas: comandasPPA,
      cantidad: comandasPPA.length,
    });
  } catch (error) {
    logger.error('Error en GET /comanda/comandas-para-pago-adelantado/:mesaId', {
      mesaId: req.params.mesaId,
      error: error.message,
      stack: error.stack,
    });
    res.status(error.statusCode || 500).json({ success: false, error: error.message });
  }
});

/**
 * Rutas /comanda/mesa/:mesaId/* ANTES de /comanda/:id (evita conflictos de matching).
 */
router.get('/comanda/mesa/:mesaId/activas', async (req, res) => {
    try {
        const { mesaId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(mesaId) || String(mesaId).length !== 24) {
            return res.status(400).json({ success: false, error: 'mesaId inválido' });
        }
        console.log(`📥 [GET /comanda/mesa/${mesaId}/activas] Buscando comandas activas`);
        const comandas = await getComandasActivasPorMesa(mesaId);
        await enrichComandasMozoNombre(comandas);
        const ciclo = await obtenerCicloServicioMesa(mesaId);
        console.log(`✅ [GET /comanda/mesa/${mesaId}/activas] Encontradas ${comandas.length} comandas`);
        res.json({
            success: true,
            mesaId,
            pedidoId: ciclo.pedidoId,
            cicloTipo: ciclo.tipo,
            comandas,
            cantidad: comandas.length,
        });
    } catch (error) {
        logger.error('Error en GET /comanda/mesa/:mesaId/activas', {
            mesaId: req.params.mesaId,
            error: error.message,
        });
        handleError(error, res, logger);
    }
});

router.get('/comanda/mesa/:mesaId/bouchers-parciales', async (req, res) => {
    try {
        const { mesaId } = req.params;
        const comandaIds = req.query.comandaIds
            ? String(req.query.comandaIds).split(',').map((s) => s.trim()).filter(Boolean)
            : undefined;
        console.log(`📥 [GET /comanda/mesa/${mesaId}/bouchers-parciales]`);
        const ciclo = await obtenerCicloServicioMesa(mesaId);
        const bouchers = await listarBouchersActivosPorMesa(mesaId, { comandaIds });
        res.json({
            success: true,
            mesaId,
            pedidoId: ciclo.pedidoId,
            cicloTipo: ciclo.tipo,
            cantidad: bouchers.length,
            bouchers,
        });
    } catch (error) {
        logger.error('Error en GET /comanda/mesa/:mesaId/bouchers-parciales', {
            mesaId: req.params.mesaId,
            error: error.message,
        });
        handleError(error, res, logger);
    }
});

router.get('/comanda/mesa/:mesaId/pagadas', async (req, res) => {
    try {
        const { mesaId } = req.params;
        console.log(`📥 [GET /comanda/mesa/${mesaId}/pagadas] Buscando comandas pagadas`);
        const ciclo = await obtenerCicloServicioMesa(mesaId);
        const comandas = await getComandasPagadasPorMesa(mesaId);
        await enrichComandasMozoNombre(comandas);
        res.json({
            success: true,
            mesaId,
            pedidoId: ciclo.pedidoId,
            cicloTipo: ciclo.tipo,
            comandas,
            cantidad: comandas.length,
        });
    } catch (error) {
        logger.error('Error en GET /comanda/mesa/:mesaId/pagadas', {
            mesaId: req.params.mesaId,
            error: error.message,
        });
        handleError(error, res, logger);
    }
});

router.get('/comanda/mesa/:mesaId/para-pagos', async (req, res) => {
    try {
        const { mesaId } = req.params;
        const comandaIdsParam = req.query.comandaIds;
        const comandaIds = comandaIdsParam
            ? String(comandaIdsParam).split(',').map((s) => s.trim()).filter(Boolean)
            : null;
        const ciclo = await obtenerCicloServicioMesa(mesaId);
        const comandas = await getComandasCicloParaPagos(mesaId, comandaIds);
        await enrichComandasMozoNombre(comandas);
        res.json({
            success: true,
            mesaId,
            pedidoId: ciclo.pedidoId,
            cicloTipo: ciclo.tipo,
            comandas,
            cantidad: comandas.length,
        });
    } catch (error) {
        logger.error('Error en GET /comanda/mesa/:mesaId/para-pagos', {
            mesaId: req.params.mesaId,
            error: error.message,
        });
        handleError(error, res, logger);
    }
});

// ==================== F3: HISTORIAL DE COCINA ====================
/**
 * GET /api/comanda/historial-cocina?fecha=YYYY-MM-DD&fechaHasta=&mozoId=&cocineroId=&progreso=&mesa=&q=
 * Devuelve comandas del rango con ≥ 1 plato en `salio` | `entregado` | `pagado`
 * (incluye parciales y comandas ya cerradas/pagadas).
 * NO exige IsActive=true (las pagadas suelen quedar inactivas).
 */
router.get('/comanda/historial-cocina', async (req, res) => {
    const startTime = Date.now();
    try {
        const moment = require('moment-timezone');
        const fecha = req.query.fecha || moment.tz("America/Lima").format("YYYY-MM-DD");
        const fechaHasta = req.query.fechaHasta || fecha;
        const { mozoId, cocineroId, progreso, mesa, q } = req.query;

        const fechaInicio = moment.tz(fecha, "YYYY-MM-DD", "America/Lima").startOf('day').toDate();
        const fechaFin = moment.tz(fechaHasta, "YYYY-MM-DD", "America/Lima").endOf('day').toDate();

        const estadosPlatoHistorial = ['salio', 'entregado', 'pagado'];
        const statusComandaHistorial = ['salio', 'entregado', 'pagado', 'completado'];

        // Incluye activas e inactivas (pagadas); excluye eliminadas/canceladas
        const filtro = {
            createdAt: { $gte: fechaInicio, $lte: fechaFin },
            eliminada: { $ne: true },
            status: { $nin: ['cancelado'] },
            $or: [
                { 'platos.estado': { $in: estadosPlatoHistorial } },
                { status: { $in: statusComandaHistorial } },
            ],
        };
        if (mozoId) filtro['mozos'] = mozoId;
        if (mesa) {
            // mesa puede ser ObjectId o número de mesa
            const mesaNum = Number(mesa);
            if (!Number.isNaN(mesaNum) && String(mesa).trim() !== '') {
                filtro.$and = (filtro.$and || []).concat([{
                    $or: [
                        { mesaNumero: mesaNum },
                        { mesaNumero: String(mesaNum) },
                    ]
                }]);
            } else {
                filtro['mesas'] = mesa;
            }
        }

        let data = await comandaModel
            .find(filtro)
            .select({
                _id: 1,
                comandaNumber: 1,
                numeroComandaDia: 1,
                revisionTicket: 1,
                clienteNombre: 1,
                clienteNombreParaLlevar: 1,
                status: 1,
                createdAt: 1,
                updatedAt: 1,
                observaciones: 1,
                cantidades: 1,
                IsActive: 1,
                mozoNombre: 1,
                mesaNumero: 1,
                mozos: 1,
                mesas: 1,
                platos: 1,
            })
            .populate({ path: 'mozos', select: 'name DNI colorPerfil colorLetraPerfil', options: { lean: true } })
            .populate({ path: 'mesas', select: 'nummesa estado area nombreCombinado', options: { lean: true } })
            .populate({ path: 'platos.plato', select: 'nombre precio codigo nombreCocina', options: { lean: true } })
            .sort({ createdAt: -1 })
            .lean();

        // Filtro cocinero (en memoria)
        if (cocineroId) {
            data = data.filter(c => (c.platos || []).some(p =>
                !p.eliminado && !p.anulado &&
                String(p.procesadoPor?.cocineroId || p.procesandoPor?.cocineroId || '') === String(cocineroId)
            ));
        }

        // Clasificar progreso; excluir full-pendientes (sin platos salio/entregado/pagado
        // y sin status de comanda cerrado)
        data = data.map(c => {
            const platosActivos = (c.platos || []).filter(p => !p.eliminado && !p.anulado);
            const entregados = platosActivos.filter(p =>
                estadosPlatoHistorial.includes(String(p.estado || '').toLowerCase())
            );
            const pendientes = platosActivos.filter(p =>
                !estadosPlatoHistorial.includes(String(p.estado || '').toLowerCase())
            );
            const status = String(c.status || '').toLowerCase();
            const elegiblePorStatus = statusComandaHistorial.includes(status);
            const nDia = Number(c.numeroComandaDia);
            const numeroDia = Number.isFinite(nDia) && c.numeroComandaDia != null && c.numeroComandaDia !== ''
                ? nDia
                : null;
            const { comandaNumber, ...sinHistorico } = c;
            return {
                ...sinHistorico,
                orden: numeroDia,
                numeroOrden: numeroDia,
                numeroComandaDia: numeroDia,
                _entregadosCount: entregados.length,
                _pendientesCount: pendientes.length,
                _totalActivos: platosActivos.length,
                _elegible: entregados.length > 0 || elegiblePorStatus,
            };
        }).filter(c => c._elegible);

        if (progreso === 'parcial') {
            data = data.filter(c => c._entregadosCount > 0 && c._pendientesCount > 0);
        } else if (progreso === 'finalizada') {
            data = data.filter(c =>
                (c._entregadosCount > 0 && c._pendientesCount === 0) ||
                statusComandaHistorial.includes(String(c.status || '').toLowerCase())
            );
        }

        if (q) {
            const ql = String(q).toLowerCase();
            data = data.filter(c => {
                const orden = String(c.numeroComandaDia ?? c.orden ?? '').toLowerCase();
                const mesaStr = String(c.mesaNumero || c.mesas?.nummesa || '').toLowerCase();
                const mozo = String(c.mozoNombre || c.mozos?.name || '').toLowerCase();
                const matchPlato = (c.platos || []).some(p => {
                    const np = String(p.plato?.nombre || p.nombre || '').toLowerCase();
                    return np.includes(ql);
                });
                return orden.includes(ql) || mesaStr.includes(ql) || mozo.includes(ql) || matchPlato;
            });
        }

        const elapsedMs = Date.now() - startTime;
        logger.info('[F3] /historial-cocina', {
            fecha, fechaHasta, progreso, resultados: data.length, tiempoRespuestaMs: elapsedMs
        });
        res.set('X-Response-Time', `${elapsedMs}ms`);
        res.json(data);
    } catch (error) {
        logger.error('Error en /historial-cocina', {
            error: error.message, stack: error.stack
        });
        handleError(error, res, logger);
    }
});

// GET /api/comanda/:id/historial-letras — fotos para reimprimir #1, #1b, #1c…
router.get('/comanda/:id/historial-letras', async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'ID de comanda inválido' });
    }
    try {
        const doc = await comandaModel.findById(id)
            .select('revisionTicket numeroComandaDia comandaNumber historialLetrasTicket')
            .lean();
        if (!doc) return res.status(404).json({ message: 'Comanda no encontrada' });
        const letras = (doc.historialLetrasTicket || [])
            .slice()
            .sort((a, b) => (Number(a.revision) || 0) - (Number(b.revision) || 0))
            .map((h) => ({
                revision: Number(h.revision) || 0,
                tipo: h.tipo,
                letrero: h.letrero,
                sinTotal: h.sinTotal === true,
                total: h.total == null ? null : Number(h.total),
                creadoAt: h.creadoAt || null,
                usuarioNombre: h.usuarioNombre || null,
                motivo: h.motivo || null,
                datos: h.datos || null,
            }));
        return res.json({
            comandaId: String(doc._id),
            revisionTicket: Number(doc.revisionTicket) || 0,
            letras,
        });
    } catch (error) {
        handleError(error, res, logger);
    }
});

// GET /api/comanda/:id - Obtener comanda por ID
router.get('/comanda/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const mongoose = require('mongoose');
        
        // Validar que el ID sea un ObjectId válido
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de comanda inválido' });
        }
        
        const comanda = await comandaModel
            .findById(id)
            .populate('mozos', 'name DNI colorPerfil colorLetraPerfil')
            .populate('mesas', 'nummesa estado area nombreCombinado')
            .populate('cliente', 'nombre dni telefono tipo')
            .populate('platos.plato', 'nombre precio categoria codigo nombreCocina')
            .populate('eliminadaPor', 'name')
            .populate('descuentoAplicadoPor', 'name')
            .populate('platos.eliminadoPor', 'name')
            .populate('historialPlatos.usuario', 'name')
            .populate({
                path: 'origenReserva',
                select: 'fechaReserva fechaCocina creadoEn clienteNombre clienteTelefono numPersonas tiempoEspera estado metodoPago notas pagoAdelantado cocineroEncargado',
                populate: { path: 'cocineroEncargado', select: 'name alias' },
            })
            .lean();
        
        if (!comanda) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }
        
        // Asegurar que los platos estén populados
        const comandasConPlatos = await ensurePlatosPopulated([comanda]);
        const detalle = comandasConPlatos[0] || comanda;
        const { adjuntarCobradoYAdelanto } = require('../utils/cobradoVisibleComanda');
        await adjuntarCobradoYAdelanto([detalle]);
        
        res.json(detalle);
    } catch (error) {
        logger.error('Error al obtener comanda por ID', {
            id,
            error: error.message,
            stack: error.stack
        });
        handleError(error, res, logger);
    }
});

router.post('/comanda', async (req, res) => {
    try {
        // Extraer información de auditoría desde headers o body
        const deviceId = req.body.deviceId || req.headers['x-device-id'] || null;
        const sourceApp = req.body.sourceApp || req.headers['x-source-app'] || 'api';
        
        // Agregar campos de auditoría al body si no están presentes
        if (!req.body.deviceId && deviceId) {
            req.body.deviceId = deviceId;
        }
        if (!req.body.sourceApp && sourceApp) {
            req.body.sourceApp = sourceApp;
        }
        if (!req.body.createdBy && req.body.mozos) {
            req.body.createdBy = req.body.mozos;
        }
        const { identidadDesdeReq } = require('../utils/mesaEspecial');
        const actorMesa = identidadDesdeReq(req);
        if (actorMesa?.rol) req.body.rolActorJwt = actorMesa.rol;
        if (actorMesa?.id) req.body.operadorId = actorMesa.id;

        const data = await agregarComanda(req.body);
        res.json(data);
        logger.info('Comanda creada exitosamente', {
            comandaId: data.comanda?._id,
            comandaNumber: data.comanda?.comandaNumber,
            sourceApp
        });
        
        // Auto-asignar ANTES de nueva-comanda para que el KDS y Ver Cocina
        // reciban procesandoPor en el primer snapshot (si se emite vacío, la vista
        // de cocineros filtra el plato y las tablas quedan sin tomar).
        const debeAutoAsignar = !!(data.comanda && data.comanda.platos && data.comanda.platos.length > 0
            && data.comanda.programadaPorReserva !== true);
        if (debeAutoAsignar) {
            const asignacionAutomaticaService = require('../services/asignacionAutomaticaService');
            const comandaCreadaId = data.comanda._id;
            const comandaCreadaNum = data.comanda.comandaNumber;
            setImmediate(async () => {
                try {
                    const Comanda = mongoose.model('Comanda');
                    const comandaPop = await Comanda.findById(comandaCreadaId)
                        .populate('platos.plato', 'id categoria tipo tipos nombre codigo complementosUnidosAlPlato complementos')
                        .lean();
                    if (!comandaPop) {
                        logger.warn('Auto-asignación: comanda no encontrada al recargar', { comandaId: comandaCreadaId });
                    } else {
                    const resultado = await asignacionAutomaticaService.asignarPlatosNuevos(comandaPop);
                    logger.info('Auto-asignación post-create', {
                        comandaId: comandaCreadaId?.toString(),
                        comandaNumber: comandaCreadaNum,
                        platosTotales: comandaPop.platos?.length || 0,
                        asignados: resultado.asignados,
                        noAsignados: resultado.noAsignados,
                        motivo: resultado.motivo || null
                    });
                    if (resultado.asignados > 0 && global.emitRendimientoCocineroActualizado) {
                        global.emitRendimientoCocineroActualizado({ tipo: 'comanda_creada', comandaId: comandaCreadaId?.toString() });
                    }

                    // PLAN GUARNICIONES_SEPARADAS v1.1: tras asignar platos principales,
                    // asignar guarniciones (complementos) a otros cocineros. No bloqueante.
                    try {
                        const asignacionGuarnicionesService = require('../services/asignacionAutomaticaGuarnicionesService');
                        // Recargar la comanda para ver los procesandoPor recién escritos por el motor de platos.
                        const comandaPostPlatos = await Comanda.findById(comandaCreadaId)
                            .populate('platos.plato', 'id categoria tipo tipos nombre codigo complementosUnidosAlPlato complementos')
                            .lean();
                        if (comandaPostPlatos) {
                            const resG = await asignacionGuarnicionesService.asignarGuarnicionesNuevas(comandaPostPlatos);
                            logger.info('Auto-asignación guarniciones post-create', {
                                comandaId: comandaCreadaId?.toString(),
                                comandaNumber: comandaCreadaNum,
                                asignados: resG.asignados,
                                noAsignados: resG.noAsignados,
                                motivo: resG.motivo || null
                            });
                            if (resG.asignados > 0 && global.emitRendimientoCocineroActualizado) {
                                global.emitRendimientoCocineroActualizado({ tipo: 'guarniciones_asignadas', comandaId: comandaCreadaId?.toString() });
                            }
                        }
                    } catch (eG) {
                        logger.warn('Auto-asignación de guarniciones post-create falló (no crítico)', {
                            comandaId: comandaCreadaId, error: eG.message
                        });
                    }
                    }
                } catch (e) {
                    logger.warn('Auto-asignación post-create falló (no crítico)', {
                        comandaId: comandaCreadaId,
                        error: e.message,
                        stack: e.stack
                    });
                }
                if (global.emitNuevaComanda && data.comanda) {
                    try {
                        const ComandaEmit = mongoose.model('Comanda');
                        const paraCocina = await ComandaEmit.findById(comandaCreadaId)
                            .populate('mozos')
                            .populate({ path: 'mesas', populate: { path: 'area' } })
                            .populate('cliente')
                            .populate({ path: 'platos.plato', model: 'platos' })
                            .lean();
                        await global.emitNuevaComanda(paraCocina || data.comanda, { yaPopulada: !!paraCocina });
                    } catch (eEmit) {
                        logger.warn('emitNuevaComanda post-asignación falló', {
                            comandaId: comandaCreadaId, error: eEmit.message
                        });
                    }
                }
            });
        } else if (global.emitNuevaComanda && data.comanda) {
            await global.emitNuevaComanda(data.comanda);
        }
    } catch (error) {
        logger.error('Error al crear comanda', {
            error: error.message,
            stack: error.stack,
            body: req.body
        });
        handleError(error, res, logger);
    }
});

/**
 * POST /api/comanda/desde-dashboard
 * Crear comanda desde el dashboard (comandas.html) con opción de omitir pago.
 * Requiere permiso 'crear-comandas-dashboard'. Para activar omitirPago:true requiere
 * además 'omitir-pago-comandas-dashboard' (admin bypass en checkPermission).
 * Reutiliza agregarComanda (mismo pipeline de cocina/sockets que App Mozos).
 */
router.post('/comanda/desde-dashboard', adminAuth, checkPermission('crear-comandas-dashboard'), async (req, res) => {
    try {
        const {
            areaId,
            mesas,
            mozos,
            platos,
            cantidades,
            observaciones,
            omitirPago = false,
            motivoOmitirPago,
            referenciaExterna,
            tipoServicioPorPlato,
            maximaPrioridad = false,
            prioridadOrden,
            omitirOrdenEntrega = false,
            clienteNombre,
            clienteDni,
            clienteTelefono
        } = req.body;

        const usuarioDashboardId = req.admin?.id || null;

        // ===== Validaciones =====
        if (!areaId) {
            return res.status(400).json({ error: 'Debe seleccionar un área' });
        }
        if (!mesas) {
            return res.status(400).json({ error: 'Debe seleccionar una mesa' });
        }
        if (!mozos) {
            return res.status(400).json({ error: 'Debe seleccionar un mozo para retirar el plato' });
        }
        if (!platos || !Array.isArray(platos) || platos.length === 0) {
            return res.status(400).json({ error: 'Debe agregar al menos un plato' });
        }
        if (!cantidades || !Array.isArray(cantidades) || cantidades.length !== platos.length) {
            return res.status(400).json({ error: 'Las cantidades deben coincidir con los platos' });
        }

        // Validar área de la mesa
        const mesasModel = mongoose.model('mesas');
        const mesaDoc = await mesasModel.findById(mesas).select('nummesa area').lean();
        if (!mesaDoc) {
            return res.status(404).json({ error: 'Mesa no encontrada' });
        }
        const mesaAreaId = mesaDoc.area?._id ? String(mesaDoc.area._id) : (mesaDoc.area ? String(mesaDoc.area) : null);
        if (!mesaAreaId || mesaAreaId !== String(areaId)) {
            return res.status(400).json({ error: 'La mesa no pertenece al área seleccionada' });
        }

        // Validar mozo activo
        const mozosModel = mongoose.model('mozos');
        const mozoDoc = await mozosModel.findById(mozos).select('name isActive rol').lean();
        if (!mozoDoc) {
            return res.status(404).json({ error: 'Mozo no encontrado' });
        }
        if (mozoDoc.isActive === false) {
            return res.status(400).json({ error: 'El mozo seleccionado no está activo' });
        }

        // Permiso extra para omitir pago
        let omitirPagoFinal = false;
        if (omitirPago === true) {
            const permisosCaller = req.admin?.permisos || [];
            const esAdmin = req.admin?.rol === 'admin';
            if (!esAdmin && !permisosCaller.includes('omitir-pago-comandas-dashboard')) {
                return res.status(403).json({ error: 'No tiene permiso para omitir pago en comandas' });
            }
            omitirPagoFinal = true;
        }

        // Normalizar platos al formato que espera agregarComanda
        // MEJORA: propagar complementosSeleccionados y notaEspecial (v3.0), alineado a App Mozos.
        // El backend (agregarComanda) revalida/enriquece precios de complementos; aquí solo pasamos el snapshot.
        const platosNormalizados = platos.map((p, i) => {
            const platoRef = p.plato || p.platoId || p._id;
            const ts = Array.isArray(tipoServicioPorPlato) ? tipoServicioPorPlato[i] : (p.tipoServicio || 'mesa');
            return {
                plato: platoRef,
                platoId: p.platoId || null,
                estado: 'en_espera',
                tipoServicio: ts === 'para_llevar' || ts === 'extra_llevar' ? ts : 'mesa',
                complementosSeleccionados: Array.isArray(p.complementosSeleccionados) ? p.complementosSeleccionados : [],
                notaEspecial: typeof p.notaEspecial === 'string' ? p.notaEspecial : ''
            };
        });

        const momentTz = require('moment-timezone');
        const ahora = momentTz.tz("America/Lima").toDate();

        // Prioridad KDS: mismo criterio que App Cocina (prioridadOrden = Date.now())
        let prioridadFinal = 0;
        if (maximaPrioridad === true || prioridadOrden) {
            const n = Number(prioridadOrden);
            prioridadFinal = Number.isFinite(n) && n > 0 ? n : Date.now();
        }

        // Cliente opcional (nombre / dni / teléfono)
        let clienteId = null;
        let clienteNombreFinal = null;
        const nombreTrim = typeof clienteNombre === 'string' ? clienteNombre.trim() : '';
        const dniTrim = typeof clienteDni === 'string' ? clienteDni.trim() : '';
        const telTrim = typeof clienteTelefono === 'string' ? clienteTelefono.trim() : '';
        if (nombreTrim || dniTrim || telTrim) {
            try {
                const Cliente = mongoose.model('Cliente');
                let clienteDoc = null;
                if (dniTrim) {
                    clienteDoc = await Cliente.findOne({ dni: dniTrim });
                }
                if (clienteDoc) {
                    if (nombreTrim) clienteDoc.nombre = nombreTrim;
                    if (telTrim) clienteDoc.telefono = telTrim;
                    await clienteDoc.save();
                } else {
                    const createData = {
                        tipo: 'registrado',
                        nombre: nombreTrim || (dniTrim ? `Cliente ${dniTrim}` : 'Cliente dashboard'),
                        telefono: telTrim || null
                    };
                    if (dniTrim) createData.dni = dniTrim;
                    clienteDoc = await Cliente.create(createData);
                }
                clienteId = clienteDoc._id;
                clienteNombreFinal = clienteDoc.nombre || nombreTrim || null;
            } catch (cliErr) {
                logger.warn('No se pudo resolver cliente en desde-dashboard (no crítico)', { error: cliErr.message });
                clienteNombreFinal = nombreTrim || null;
            }
        }

        // ===== Construir payload para agregarComanda =====
        const payload = {
            mozos,
            mesas,
            platos: platosNormalizados,
            cantidades,
            observaciones: observaciones || '',
            status: 'en_espera',
            IsActive: true,
            prioridadOrden: prioridadFinal,
            // Campos nuevos
            origenCreacion: 'dashboard',
            createdByDashboard: usuarioDashboardId,
            sourceApp: 'dashboard',
            deviceId: req.headers['x-device-id'] || null,
            omitirOrdenEntrega: omitirOrdenEntrega === true
        };

        if (clienteId) {
            payload.cliente = clienteId;
        }
        if (clienteNombreFinal) {
            payload.clienteNombre = clienteNombreFinal;
        }

        if (omitirPagoFinal) {
            payload.omitirPago = true;
            payload.pagoOmitido = {
                motivo: motivoOmitirPago || 'Omitir pago (creado desde dashboard)',
                referenciaExterna: referenciaExterna || null,
                usuarioId: usuarioDashboardId,
                fechaActivacion: ahora,
                aplicado: false
            };
        }

        // ===== Delegar al repositorio (mismo pipeline que App Mozos) =====
        const { identidadDesdeReq } = require('../utils/mesaEspecial');
        const actorMesa = identidadDesdeReq(req);
        if (actorMesa?.rol) payload.rolActorJwt = actorMesa.rol;
        if (actorMesa?.id) payload.operadorId = actorMesa.id;
        const data = await agregarComanda(payload);

        // ===== Auditoría: creación desde dashboard =====
        try {
            const AuditoriaAcciones = mongoose.model('AuditoriaAcciones');
            await AuditoriaAcciones.create({
                accion: 'comanda_creada',
                entidadId: data.comanda?._id,
                entidadTipo: 'comanda',
                usuario: usuarioDashboardId,
                motivo: omitirPagoFinal ? 'Comanda creada desde dashboard con omitir pago' : 'Comanda creada desde dashboard',
                datosDespues: {
                    comandaNumber: data.comanda?.comandaNumber,
                    mesa: mesas,
                    mozo: mozos,
                    origenCreacion: 'dashboard',
                    omitirPago: omitirPagoFinal,
                    omitirOrdenEntrega: omitirOrdenEntrega === true
                },
                metadata: {
                    sourceApp: 'dashboard',
                    areaId,
                    omitirPago: omitirPagoFinal,
                    omitirOrdenEntrega: omitirOrdenEntrega === true,
                    referenciaExterna: referenciaExterna || null
                }
            });

            if (omitirPagoFinal) {
                await AuditoriaAcciones.create({
                    accion: 'COMANDA_OMITIR_PAGO_ACTIVADO',
                    entidadId: data.comanda?._id,
                    entidadTipo: 'comanda',
                    usuario: usuarioDashboardId,
                    motivo: motivoOmitirPago || 'Omitir pago activado al crear desde dashboard',
                    datosDespues: { omitirPago: true, pagoOmitido: payload.pagoOmitido },
                    metadata: {
                        comandaNumber: data.comanda?.comandaNumber,
                        referenciaExterna: referenciaExterna || null,
                        sourceApp: 'dashboard'
                    }
                });
            }
        } catch (auditErr) {
            logger.warn('Auditoría de creación dashboard falló (no crítico)', { error: auditErr.message });
        }

        // ===== Socket.io + auto-asignación (mismo flujo que POST /comanda) =====
        const debeAutoAsignarDash = !!(data.comanda && data.comanda.platos && data.comanda.platos.length > 0
            && data.comanda.programadaPorReserva !== true);
        if (debeAutoAsignarDash) {
            const asignacionAutomaticaService = require('../services/asignacionAutomaticaService');
            const comandaCreadaId = data.comanda._id;
            const comandaCreadaNum = data.comanda.comandaNumber;
            setImmediate(async () => {
                try {
                    const Comanda = mongoose.model('Comanda');
                    const comandaPop = await Comanda.findById(comandaCreadaId)
                        .populate('platos.plato', 'id categoria tipo tipos nombre codigo complementosUnidosAlPlato complementos')
                        .lean();
                    if (!comandaPop) {
                        logger.warn('Auto-asignación: comanda no encontrada al recargar (dashboard)', { comandaId: comandaCreadaId });
                    } else {
                    const resultado = await asignacionAutomaticaService.asignarPlatosNuevos(comandaPop);
                    logger.info('Auto-asignación post-create (dashboard)', {
                        comandaId: comandaCreadaId?.toString(),
                        comandaNumber: comandaCreadaNum,
                        asignados: resultado.asignados,
                        noAsignados: resultado.noAsignados
                    });
                    if (resultado.asignados > 0 && global.emitRendimientoCocineroActualizado) {
                        global.emitRendimientoCocineroActualizado({ tipo: 'comanda_creada', comandaId: comandaCreadaId?.toString() });
                    }

                    try {
                        const asignacionGuarnicionesService = require('../services/asignacionAutomaticaGuarnicionesService');
                        const comandaPostPlatos = await Comanda.findById(comandaCreadaId)
                            .populate('platos.plato', 'id categoria tipo tipos nombre codigo complementosUnidosAlPlato complementos')
                            .lean();
                        if (comandaPostPlatos) {
                            const resG = await asignacionGuarnicionesService.asignarGuarnicionesNuevas(comandaPostPlatos);
                            logger.info('Auto-asignación guarniciones post-create (dashboard)', {
                                comandaId: comandaCreadaId?.toString(),
                                asignados: resG.asignados, noAsignados: resG.noAsignados
                            });
                        }
                    } catch (eG) {
                        logger.warn('Auto-asignación guarniciones (dashboard) falló (no crítico)', { error: eG.message });
                    }
                    }
                } catch (e) {
                    logger.warn('Auto-asignación post-create (dashboard) falló (no crítico)', { error: e.message });
                }
                if (global.emitNuevaComanda && data.comanda) {
                    try {
                        await global.emitNuevaComanda(data.comanda);
                    } catch (eEmit) {
                        logger.warn('emitNuevaComanda post-asignación (dashboard) falló', { error: eEmit.message });
                    }
                }
                if (global.emitComandaActualizada) {
                    try {
                        await global.emitComandaActualizada(comandaCreadaId);
                    } catch (eEmit) {
                        logger.warn('emitComandaActualizada post-asignación (dashboard) falló', {
                            comandaId: comandaCreadaId, error: eEmit.message
                        });
                    }
                }
            });
        } else if (global.emitNuevaComanda && data.comanda) {
            try {
                await global.emitNuevaComanda(data.comanda);
            } catch (e) {
                logger.warn('emitNuevaComanda falló (no crítico)', { error: e.message });
            }
        }

        logger.info('Comanda creada desde dashboard', {
            comandaId: data.comanda?._id,
            comandaNumber: data.comanda?.comandaNumber,
            omitirPago: omitirPagoFinal,
            usuarioDashboard: usuarioDashboardId
        });

        res.status(201).json(data);
    } catch (error) {
        logger.error('Error al crear comanda desde dashboard', {
            error: error.message,
            stack: error.stack,
            body: req.body
        });
        handleError(error, res, logger);
    }
});

/**
 * ❌ DELETE → ✅ SOFT DELETE con auditoría
 * Endpoint reemplazado por PUT /comanda/:id/eliminar
 * Mantenido por compatibilidad pero ahora usa soft-delete
 */
router.delete('/comanda/:id', async (req, res) => {
    const { id } = req.params;
    const motivo = req.body?.motivo || 'Eliminación desde endpoint DELETE (legacy)';
    const actor = resolverActorAuditoria(req);
    let usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;
    
    try {
        // Obtener snapshot antes de eliminar con datos completos
        const snapshotAntes = await comandaModel.findById(id)
            .populate('platos.plato')
            .populate('mesas')
            .populate('mozos')
            .lean();
        
        if (!snapshotAntes) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        if (rechazarSiMozoTocaReserva(req, res, snapshotAntes, resolverForzarAdmin)) return;

        const validacionTomada = await validarEdicionMozoPermitida(snapshotAntes, {
            forzarAdmin: resolverForzarAdmin(req),
            verificarComandaCompleta: true
        });
        if (!validacionTomada.permitido) {
            return responderBloqueoCocina(res, validacionTomada);
        }
        
        // Si no hay usuarioId en el request, obtenerlo de la comanda (mozo que creó la comanda)
        if (!usuarioId && snapshotAntes.mozos) {
            usuarioId = snapshotAntes.mozos._id || snapshotAntes.mozos;
            console.log('✅ [DELETE /comanda/:id] UsuarioId obtenido de comanda.mozos:', usuarioId);
        }
        
        // Calcular total eliminado y platos eliminados
        let totalEliminado = 0;
        const platosEliminados = [];
        
        if (snapshotAntes.platos && Array.isArray(snapshotAntes.platos)) {
            snapshotAntes.platos.forEach((platoItem, index) => {
                if (!platoItem.eliminado) {
                    const plato = platoItem.plato || platoItem;
                    const cantidad = snapshotAntes.cantidades?.[index] || 1;
                    const precio = plato?.precio || 0;
                    const subtotal = precio * cantidad;
                    totalEliminado += subtotal;
                    
                    platosEliminados.push({
                        nombre: plato?.nombre || 'Plato desconocido',
                        cantidad: cantidad,
                        precio: precio,
                        subtotal: subtotal,
                        tipoServicio: platoItem.tipoServicio || 'mesa'
                    });
                }
            });
        }
        
        const deletedComanda = await eliminarLogicamente(id, usuarioId, motivo);
        
        // ✅ La función eliminarLogicamente ya recalcula el estado de la mesa automáticamente
        // No necesitamos hacerlo aquí porque ya se hace en el repository
        
        if (deletedComanda) {
            // Registrar auditoría con datos completos
            req.auditoria = {
                accion: 'ELIMINAR_COMANDA_INDIVIDUAL',
                entidadId: id,
                entidadTipo: 'comanda',
                usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
                mesaId: snapshotAntes.mesas?._id || snapshotAntes.mesas,
                comandaId: id,
                motivo: motivo.trim(),
                platosEliminados: platosEliminados,
                totalEliminado: totalEliminado,
                comandaNumber: snapshotAntes.comandaNumber,
                ip: req.ip,
                deviceId: req.headers['device-id'] || req.headers['x-device-id']
            };
            
            // Guardar datos adicionales en metadata para consultas
            const metadataAdicional = {
                comandaNumber: snapshotAntes.comandaNumber,
                mesaId: snapshotAntes.mesas?._id || snapshotAntes.mesas,
                mesaNum: snapshotAntes.mesas?.nummesa || null,
                platosEliminados: platosEliminados,
                totalEliminado: totalEliminado,
                cantidadPlatos: platosEliminados.length
            };
            
            req.auditoria.metadata = { ...req.auditoria.metadata, ...metadataAdicional };
            
            await registrarAuditoria(req, snapshotAntes, deletedComanda, motivo);
            
            res.json({ 
                message: 'Comanda archivada con auditoría (soft-delete)',
                comanda: deletedComanda,
                totalEliminado: totalEliminado,
                platosEliminados: platosEliminados.length
            });
            
            if (global.emitComandaEliminada) {
                await global.emitComandaEliminada(id);
            }
        } else {
            res.status(404).json({ message: 'Comanda no encontrada' });
        }
    } catch (error) {
        console.error(error.message);
        const statusCode = error.statusCode || 500;
        res.status(statusCode).json({ message: error.message || 'Error al eliminar la comanda' });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Soft-delete con motivo obligatorio
 */
router.put('/comanda/:id/eliminar', async (req, res) => {
    const { id } = req.params;
    const { motivo } = req.body;
    const actor = resolverActorAuditoria(req);
    let usuarioId = actor.usuario;

    // Validar que el motivo sea obligatorio
    if (!motivo || motivo.trim() === '') {
        return res.status(400).json({ 
            message: 'El motivo de eliminación es obligatorio' 
        });
    }
    
    try {
        const snapshotAntes = await comandaModel.findById(id)
            .populate('platos.plato')
            .populate('mesas')
            .populate('mozos')
            .lean();
        if (!snapshotAntes) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        if (rechazarSiMozoTocaReserva(req, res, snapshotAntes, resolverForzarAdmin)) return;

        const sourceEliminar = String(req.body?.sourceApp || req.headers['x-source-app'] || '').toLowerCase();
        if ((sourceEliminar === 'dashboard' || req.body?.forzarAdmin === true)
            && !(await puedeEliminarComandaDashboard(req))) {
            return res.status(403).json({ message: 'No tiene permiso para eliminar la comanda.' });
        }

        if (!usuarioId && snapshotAntes.mozos) {
            usuarioId = objectIdUsuarioOrNull(snapshotAntes.mozos._id || snapshotAntes.mozos);
        }

        if (!resolverForzarAdmin(req)
            && await mozosBloqueanEliminarParaLlevarSinPago()
            && comandaParaLlevarAntesDePagar(snapshotAntes)) {
            return res.status(403).json({ message: MENSAJE_PARA_LLEVAR_SIN_PAGO });
        }

        const validacionTomada = await validarEdicionMozoPermitida(snapshotAntes, {
            forzarAdmin: resolverForzarAdmin(req),
            verificarComandaCompleta: true
        });
        if (!validacionTomada.permitido) {
            return responderBloqueoCocina(res, validacionTomada);
        }

        const { totalEliminado, platosEliminados } = resumenPlatosEliminados(snapshotAntes);
        const comanda = await eliminarLogicamente(id, usuarioId, motivo.trim());

        req.auditoria = {
            accion: 'ELIMINAR_COMANDA_INDIVIDUAL',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: snapshotAntes.mesas?._id || snapshotAntes.mesas,
            comandaId: id,
            motivo: motivo.trim(),
            platosEliminados,
            totalEliminado,
            comandaNumber: snapshotAntes.comandaNumber,
            ip: req.ip || req.headers['x-forwarded-for'] || null,
            deviceId: req.headers['device-id'] || req.headers['x-device-id'],
            metadata: {
                comandaNumber: snapshotAntes.comandaNumber,
                mesaId: snapshotAntes.mesas?._id || snapshotAntes.mesas,
                mesaNum: snapshotAntes.mesas?.nummesa || null,
                platosEliminados,
                totalEliminado,
                cantidadPlatos: platosEliminados.length,
                tipoEliminacion: 'comanda_individual',
                estadoComanda: snapshotAntes.status,
                origen: 'comandas.html'
            }
        };
        await registrarAuditoria(req, snapshotAntes, comanda, motivo.trim());

        if (global.emitComandaEliminada) {
            await global.emitComandaEliminada(id);
        }

        res.json({
            message: 'Comanda archivada con auditoría',
            comanda,
            ticketAnulacion: ticketAnulacionPayload(comanda, {
              usuario: actor.usuarioNombre,
              motivo: motivo.trim(),
              hora: comanda.fechaEliminacion,
            }),
            totalEliminado,
            platosEliminados: platosEliminados.length
        });
    } catch (error) {
        console.error('❌ Error al eliminar comanda:', error.message);
        const statusCode = error.statusCode || 500;
        res.status(statusCode).json({ message: error.message || 'Error al eliminar la comanda' });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Eliminar última comanda con auditoría completa
 * DELETE /comanda/:id/ultima
 */
router.delete('/comanda/:id/ultima', async (req, res) => {
    const { id } = req.params;
    const { motivo } = req.body;
    const actor = resolverActorAuditoria(req);
    let usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;
    
    // Validar que el motivo sea obligatorio
    if (!motivo || motivo.trim() === '') {
        return res.status(400).json({ 
            message: 'El motivo de eliminación es obligatorio' 
        });
    }
    
    try {
        // Obtener snapshot antes de eliminar
        const snapshotAntes = await comandaModel.findById(id)
            .populate('platos.plato')
            .populate('mesas')
            .populate('mozos')
            .lean();
        
        if (!snapshotAntes) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        if (rechazarSiMozoTocaReserva(req, res, snapshotAntes, resolverForzarAdmin)) return;
        
        // Si no hay usuarioId en el request, obtenerlo de la comanda (mozo que creó la comanda)
        if (!usuarioId && snapshotAntes.mozos) {
            usuarioId = snapshotAntes.mozos._id || snapshotAntes.mozos;
            console.log('✅ [DELETE /comanda/:id/ultima] UsuarioId obtenido de comanda.mozos:', usuarioId);
        }
        
        // Calcular total eliminado
        let totalEliminado = 0;
        const platosEliminados = [];
        
        if (snapshotAntes.platos && Array.isArray(snapshotAntes.platos)) {
            snapshotAntes.platos.forEach((platoItem, index) => {
                if (!platoItem.eliminado) {
                    const plato = platoItem.plato || platoItem;
                    const cantidad = snapshotAntes.cantidades?.[index] || 1;
                    const precio = plato?.precio || 0;
                    const subtotal = precio * cantidad;
                    totalEliminado += subtotal;
                    
                    platosEliminados.push({
                        nombre: plato?.nombre || 'Plato desconocido',
                        cantidad: cantidad,
                        precio: precio,
                        subtotal: subtotal,
                        tipoServicio: platoItem.tipoServicio || 'mesa'
                    });
                }
            });
        }
        
        // Eliminar comanda
        const comanda = await eliminarLogicamente(id, usuarioId, motivo);
        
        // Registrar auditoría específica con metadata completa
        req.auditoria = {
            accion: 'ELIMINAR_ULTIMA_COMANDA',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: snapshotAntes.mesas?._id || snapshotAntes.mesas,
            comandaId: id,
            motivo: motivo.trim(),
            platosEliminados: platosEliminados,
            totalEliminado: totalEliminado,
            comandaNumber: snapshotAntes.comandaNumber,
            ip: req.ip,
            deviceId: req.headers['device-id'] || req.headers['x-device-id']
        };
        
        // Guardar datos adicionales en metadata para consultas desde auditoriaController
        const metadataAdicional = {
            comandaNumber: snapshotAntes.comandaNumber,
            mesaId: snapshotAntes.mesas?._id || snapshotAntes.mesas,
            mesaNum: snapshotAntes.mesas?.nummesa || null,
            platosEliminados: platosEliminados,
            totalEliminado: totalEliminado,
            cantidadPlatos: platosEliminados.length,
            tipoEliminacion: 'ultima_comanda'
        };
        
        req.auditoria.metadata = { ...req.auditoria.metadata, ...metadataAdicional };
        
        await registrarAuditoria(req, snapshotAntes, comanda, motivo);
        
        // Emitir evento Socket.io de comanda eliminada a todos los namespaces
        if (global.emitComandaEliminada) {
            await global.emitComandaEliminada(id);
        }
        
        res.json({ 
            message: 'Última comanda eliminada con auditoría completa',
            comanda: comanda,
            ticketAnulacion: ticketAnulacionPayload(comanda, {
              usuario: actor.usuarioNombre,
              motivo: motivo.trim(),
              hora: comanda.fechaEliminacion,
            }),
            totalEliminado: totalEliminado,
            platosEliminados: platosEliminados.length
        });
    } catch (error) {
        console.error('❌ Error al eliminar última comanda:', error.message);
        const statusCode = error.statusCode || 500;
        res.status(statusCode).json({ message: error.message || 'Error al eliminar la última comanda' });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Eliminar comanda individual con auditoría completa (desde modal)
 * DELETE /comanda/:id/individual
 */
router.delete('/comanda/:id/individual', async (req, res) => {
    const { id } = req.params;
    const { motivo } = req.body;
    const actor = resolverActorAuditoria(req);
    let usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;
    
    // Validar que el motivo sea obligatorio
    if (!motivo || motivo.trim() === '') {
        return res.status(400).json({ 
            message: 'El motivo de eliminación es obligatorio' 
        });
    }
    
    try {
        // Obtener snapshot antes de eliminar con datos completos
        const snapshotAntes = await comandaModel.findById(id)
            .populate('platos.plato')
            .populate('mesas')
            .populate('mozos')
            .lean();
        
        if (!snapshotAntes) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        if (rechazarSiMozoTocaReserva(req, res, snapshotAntes, resolverForzarAdmin)) return;
        
        // Si no hay usuarioId en el request, obtenerlo de la comanda (mozo que creó la comanda)
        if (!usuarioId && snapshotAntes.mozos) {
            usuarioId = snapshotAntes.mozos._id || snapshotAntes.mozos;
            console.log('✅ [DELETE /comanda/:id/individual] UsuarioId obtenido de comanda.mozos:', usuarioId);
        }
        
        // Calcular total eliminado y platos eliminados
        let totalEliminado = 0;
        const platosEliminados = [];
        
        if (snapshotAntes.platos && Array.isArray(snapshotAntes.platos)) {
            snapshotAntes.platos.forEach((platoItem, index) => {
                if (!platoItem.eliminado) {
                    const plato = platoItem.plato || platoItem;
                    const cantidad = snapshotAntes.cantidades?.[index] || 1;
                    const precio = plato?.precio || 0;
                    const subtotal = precio * cantidad;
                    totalEliminado += subtotal;
                    
                    platosEliminados.push({
                        nombre: plato?.nombre || 'Plato desconocido',
                        cantidad: cantidad,
                        precio: precio,
                        subtotal: subtotal,
                        tipoServicio: platoItem.tipoServicio || 'mesa'
                    });
                }
            });
        }
        
        // Eliminar comanda
        const comanda = await eliminarLogicamente(id, usuarioId, motivo);
        
        // Registrar auditoría específica con metadata completa
        req.auditoria = {
            accion: 'ELIMINAR_COMANDA_INDIVIDUAL',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: snapshotAntes.mesas?._id || snapshotAntes.mesas,
            comandaId: id,
            motivo: motivo.trim(),
            platosEliminados: platosEliminados,
            totalEliminado: totalEliminado,
            comandaNumber: snapshotAntes.comandaNumber,
            ip: req.ip,
            deviceId: req.headers['device-id'] || req.headers['x-device-id']
        };
        
        // Guardar datos adicionales en metadata para consultas desde auditoriaController
        const metadataAdicional = {
            comandaNumber: snapshotAntes.comandaNumber,
            mesaId: snapshotAntes.mesas?._id || snapshotAntes.mesas,
            mesaNum: snapshotAntes.mesas?.nummesa || null,
            platosEliminados: platosEliminados,
            totalEliminado: totalEliminado,
            cantidadPlatos: platosEliminados.length,
            tipoEliminacion: 'comanda_individual',
            estadoComanda: snapshotAntes.status
        };
        
        req.auditoria.metadata = { ...req.auditoria.metadata, ...metadataAdicional };
        
        await registrarAuditoria(req, snapshotAntes, comanda, motivo);
        
        // Emitir evento Socket.io de comanda eliminada a todos los namespaces
        if (global.emitComandaEliminada) {
            await global.emitComandaEliminada(id);
        }
        
        res.json({ 
            message: 'Comanda eliminada con auditoría completa',
            comanda: comanda,
            ticketAnulacion: ticketAnulacionPayload(comanda, {
              usuario: actor.usuarioNombre,
              motivo: motivo.trim(),
              hora: comanda.fechaEliminacion,
            }),
            totalEliminado: totalEliminado,
            platosEliminados: platosEliminados.length
        });
    } catch (error) {
        console.error('❌ Error al eliminar comanda individual:', error.message);
        const statusCode = error.statusCode || 500;
        res.status(statusCode).json({ message: error.message || 'Error al eliminar la comanda' });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Eliminar todas las comandas de una mesa con auditoría completa
 * DELETE /comanda/mesa/:mesaId/todas
 */
router.delete('/comanda/mesa/:mesaId/todas', async (req, res) => {
    const { mesaId } = req.params;
    const { motivo } = req.body;
    const actor = resolverActorAuditoria(req);
    let usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;
    
    // Validar que el motivo sea obligatorio
    if (!motivo || motivo.trim() === '') {
        return res.status(400).json({ 
            message: 'El motivo de eliminación es obligatorio' 
        });
    }
    
    try {
        // Obtener todas las comandas activas de la mesa
        const comandas = await comandaModel.find({
            mesas: mesaId,
            IsActive: true,
            status: { $nin: ['pagado', 'completado'] }
        })
        .populate('platos.plato')
        .populate('mesas')
        .populate('mozos')
        .lean();
        
        if (!comandas || comandas.length === 0) {
            return res.status(404).json({ message: 'No hay comandas activas para eliminar en esta mesa' });
        }

        if (rechazarSiMozoTocaReserva(req, res, comandas, resolverForzarAdmin)) return;
        
        // Si no hay usuarioId en el request, obtenerlo de la primera comanda (mozo que creó la comanda)
        if (!usuarioId && comandas.length > 0 && comandas[0].mozos) {
            usuarioId = comandas[0].mozos._id || comandas[0].mozos;
            console.log('✅ [DELETE /comanda/mesa/:mesaId/todas] UsuarioId obtenido de primera comanda.mozos:', usuarioId);
        }
        
        // Calcular totales y preparar datos de auditoría
        let totalGeneralEliminado = 0;
        const comandasEliminadas = [];
        const platosEliminados = [];
        
        comandas.forEach(comanda => {
            let totalComanda = 0;
            const platosComanda = [];
            
            if (comanda.platos && Array.isArray(comanda.platos)) {
                comanda.platos.forEach((platoItem, index) => {
                    if (!platoItem.eliminado) {
                        const plato = platoItem.plato || platoItem;
                        const cantidad = comanda.cantidades?.[index] || 1;
                        const precio = plato?.precio || 0;
                        const subtotal = precio * cantidad;
                        totalComanda += subtotal;
                        
                        platosComanda.push({
                            nombre: plato?.nombre || 'Plato desconocido',
                            cantidad: cantidad,
                            precio: precio,
                            subtotal: subtotal
                        });
                        
                        platosEliminados.push({
                            comandaId: comanda._id,
                            comandaNumber: comanda.comandaNumber,
                            nombre: plato?.nombre || 'Plato desconocido',
                            cantidad: cantidad,
                            precio: precio,
                            subtotal: subtotal,
                            tipoServicio: platoItem.tipoServicio || 'mesa'
                        });
                    }
                });
            }
            
            totalGeneralEliminado += totalComanda;
            
            comandasEliminadas.push({
                comandaId: comanda._id,
                comandaNumber: comanda.comandaNumber,
                total: totalComanda,
                platos: platosComanda
            });
        });
        
        // Eliminar todas las comandas
        const eliminaciones = comandas.map(comanda => 
            eliminarLogicamente(comanda._id.toString(), usuarioId, motivo)
        );
        
        const comandasEliminadasResult = await Promise.all(eliminaciones);
        
        // ✅ RECALCULAR ESTADO DE LA MESA después de eliminar todas las comandas
        // (cada eliminarLogicamente ya recalcula, pero hacemos una llamada final para asegurar que quede en "libre")
        try {
          await recalcularEstadoMesa(mesaId);
          console.log(`✅ Estado de mesa ${mesaId} recalculado después de eliminar todas las comandas - Debe estar en "libre"`);
        } catch (error) {
          console.error(`⚠️ Error al recalcular estado de mesa después de eliminar todas las comandas:`, error.message);
          // No lanzar error para no interrumpir el flujo principal
        }
        
        // Registrar auditoría específica con metadata completa
        const mesaNum = comandas[0]?.mesas?.nummesa || null;
        req.auditoria = {
            accion: 'ELIMINAR_TODAS_COMANDAS',
            entidadId: mesaId,
            entidadTipo: 'mesa',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: mesaId,
            comandasIds: comandas.map(c => c._id.toString()),
            motivo: motivo.trim(),
            comandasEliminadas: comandasEliminadas,
            platosEliminados: platosEliminados,
            totalEliminado: totalGeneralEliminado,
            cantidadComandas: comandas.length,
            ip: req.ip,
            deviceId: req.headers['device-id'] || req.headers['x-device-id']
        };
        
        // Guardar datos adicionales en metadata para consultas desde auditoriaController
        const metadataAdicional = {
            mesaId: mesaId,
            mesaNum: mesaNum,
            comandasIds: comandas.map(c => c._id.toString()),
            comandasNumbers: comandas.map(c => c.comandaNumber),
            comandasEliminadas: comandasEliminadas,
            platosEliminados: platosEliminados,
            totalEliminado: totalGeneralEliminado,
            cantidadComandas: comandas.length,
            cantidadPlatos: platosEliminados.length,
            tipoEliminacion: 'todas_comandas'
        };
        
        req.auditoria.metadata = { ...req.auditoria.metadata, ...metadataAdicional };
        
        // Registrar auditoría usando la primera comanda como snapshot
        await registrarAuditoria(req, comandas[0], { eliminadas: comandasEliminadasResult }, motivo);
        
        // Emitir eventos Socket.io a mozos (room por mesa)
        if (global.io) {
            global.io.to(`mesa-${mesaId}`).emit('comandas-eliminadas', {
                mesaId: mesaId,
                cantidad: comandas.length
            });
        }
        
        // ✅ Emitir eventos de eliminación a app de cocina para cada comanda eliminada
        comandas.forEach(comanda => {
            if (global.emitComandaEliminada) {
                global.emitComandaEliminada(comanda._id.toString());
            }
        });
        
        res.json({ 
            message: `Todas las comandas de la mesa eliminadas con auditoría completa`,
            cantidadComandas: comandas.length,
            totalEliminado: totalGeneralEliminado,
            comandasEliminadas: comandasEliminadas.map(c => ({
                comandaNumber: c.comandaNumber,
                total: c.total,
                platos: c.platos.length
            }))
        });
    } catch (error) {
        console.error('❌ Error al eliminar todas las comandas:', error.message);
        const statusCode = error.statusCode || 500;
        res.status(statusCode).json({ message: error.message || 'Error al eliminar todas las comandas' });
    }
});

/**
 * 🔥 NUEVO ENDPOINT: Eliminar plato individual (marcar como eliminado)
 * Solo permite eliminar si la comanda está en estado "pedido" (status: "en_espera")
 */
router.put('/comanda/:id/eliminar-plato/:platoIndex', async (req, res) => {
    const { id, platoIndex } = req.params;
    const { razon } = req.body;
    const actor = resolverActorAuditoria(req);
    const usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;
    
    // Debounce map para evitar duplicados
    const debounceKey = `eliminar_${id}_${platoIndex}`;
    if (global.debounceMap && global.debounceMap.has(debounceKey)) {
        return res.status(429).json({ message: 'Procesando eliminación, por favor espere...' });
    }
    if (!global.debounceMap) global.debounceMap = new Map();
    global.debounceMap.set(debounceKey, true);
    setTimeout(() => global.debounceMap.delete(debounceKey), 500);
    
    try {
        // 1. Validar comanda existe y estado "pedido" (en_espera)
        const comanda = await comandaModel.findById(id)
            .populate('platos.plato')
            .populate('mesas');
        
        if (!comanda) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        if (rechazarSiMozoTocaReserva(req, res, comanda, resolverForzarAdmin)) return;

        const validacionTomada = await validarEdicionMozoPermitida(comanda, {
            forzarAdmin: resolverForzarAdmin(req),
            indicesPlatos: [parseInt(platoIndex, 10)],
            verificarComandaCompleta: true
        });
        if (!validacionTomada.permitido) {
            return responderBloqueoCocina(res, validacionTomada);
        }
        
        // Validar que la comanda esté en estado editable (en_espera = pedido)
        if (comanda.status !== 'en_espera') {
            return res.status(400).json({ 
                message: `No se puede eliminar platos. La comanda está en estado "${comanda.status}" y solo se pueden eliminar platos cuando está en estado "en_espera" (pedido).` 
            });
        }
        
        // 2. Validar índice de plato
        const index = parseInt(platoIndex);
        if (isNaN(index) || index < 0 || index >= comanda.platos.length) {
            return res.status(400).json({ message: 'Índice de plato inválido' });
        }
        
        const plato = comanda.platos[index];
        if (!plato) {
            return res.status(404).json({ message: 'Plato no encontrado en la comanda' });
        }
        
        // Validar que el plato no esté ya eliminado
        if (plato.eliminado) {
            return res.status(400).json({ message: 'Este plato ya fue eliminado' });
        }
        
        // 3. Marcar plato como ELIMINADO (soft delete) y guardar estado para posible eliminación automática de comanda
        const datosAntes = datosTicketVivos(comanda);
        const estadoPlato = (plato.estado || '').toLowerCase();
        plato.eliminado = true;
        plato.eliminadoPor = usuarioId;
        plato.eliminadoPorNombre = actor.usuarioNombre || null;
        plato.eliminadoAt = new Date();
        plato.eliminadoRazon = razon || 'Eliminado por mozo';
        plato.estadoAlEliminar = plato.estado || null;
        plato.generoDesperdicio = estadoPlato === 'recoger';
        
        // 4. Registrar en historialPlatos
        if (!comanda.historialPlatos) {
            comanda.historialPlatos = [];
        }
        
        const platoModel = require('../database/models/plato.model');
        let nombrePlato = 'Plato desconocido';
        if (plato.plato) {
            if (typeof plato.plato === 'object' && plato.plato.nombre) {
                nombrePlato = plato.plato.nombre;
            } else {
                const platoCompleto = await platoModel.findById(plato.plato._id || plato.plato);
                if (platoCompleto) {
                    nombrePlato = platoCompleto.nombre;
                } else if (plato.platoId) {
                    const platoPorId = await platoModel.findOne({ id: plato.platoId });
                    if (platoPorId) {
                        nombrePlato = platoPorId.nombre;
                    }
                }
            }
        } else if (plato.platoId) {
            const platoPorId = await platoModel.findOne({ id: plato.platoId });
            if (platoPorId) {
                nombrePlato = platoPorId.nombre;
            }
        }
        
        comanda.historialPlatos.push({
            platoId: plato.platoId,
            lineaIndex: index,
            nombreOriginal: nombrePlato,
            cantidadOriginal: comanda.cantidades[index] || 1,
            cantidadFinal: 0,
            cantidadEliminada: comanda.cantidades[index] || 1,
            estado: 'eliminado',
            timestamp: new Date(),
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            motivo: razon || 'Plato eliminado de comanda'
        });
        
        // 5. Recalcular total comanda (solo platos activos) - si existe campo total
        // Nota: El total se calcula en el frontend, pero aquí podemos actualizar si existe
        
        comanda.version = (comanda.version || 1) + 1;
        const quedanTrasPlato = comanda.platos.some((p) => platoSigueEnComanda(p));
        let ticketsBaja = null;
        if (quedanTrasPlato && await bajaPlatoLetrasActiva()) {
            ticketsBaja = registrarParejaBaja(comanda, {
                datosAntes,
                usuario: actor.usuarioNombre,
                motivo: razon || 'Plato eliminado de comanda',
            });
        } else {
            bumpRevisionTicketOnDoc(comanda);
        }
        await comanda.save();

        try {
            const { sincronizarDescuentoTicketsComanda } = require('../utils/descuentoTicketsComanda');
            await sincronizarDescuentoTicketsComanda(comanda);
        } catch (syncErr) {
            logger.warn('[ELIMINAR PLATO] No se pudo sincronizar tickets/bouchers', { error: syncErr.message });
        }

        const activosTrasBorrar = comanda.platos.filter((p) => platoSigueEnComanda(p));
        if (activosTrasBorrar.length > 0) {
            await actualizarComandaSiTodosEntregados(id);
        } else {
            comanda.IsActive = false;
            comanda.eliminada = true;
            comanda.status = 'cancelado';
            comanda.fechaEliminacion = new Date();
            comanda.motivoEliminacion = razon || 'Eliminación automática: no quedó ningún plato';
            comanda.eliminadaPor = usuarioId;
            comanda.eliminadaPorNombre = actor.usuarioNombre || null;
            await comanda.save();
            try {
                const { desactivarBouchersDeComanda } = require('../repository/boucher.repository');
                await desactivarBouchersDeComanda(id);
            } catch (boucherErr) {
                console.warn('[ELIMINAR PLATO] Error archivando bouchers:', boucherErr.message);
            }
            try {
                await anularTicketsPendientesComanda(id, comanda.motivoEliminacion, {
                    comandaNumber: comanda.comandaNumber
                });
            } catch (ticketErr) {
                console.warn('[ELIMINAR PLATO] No se pudieron anular tickets de la comanda:', ticketErr.message);
            }
            const mesaId = comanda.mesas?._id || comanda.mesas;
            if (mesaId) {
                try {
                    await recalcularEstadoMesa(mesaId);
                } catch (err) {
                    console.warn('[ELIMINAR PLATO] Error recalculando mesa:', err.message);
                }
            }
            if (global.emitComandaEliminada) {
                await global.emitComandaEliminada(id);
            }
            console.log(`Comanda #${comanda.comandaNumber} eliminada porque no quedó ningún plato, sin importar el estado.`);
        }
        
        // 6. Obtener comanda completa con populate para emitir
        const comandaCompleta = await comandaModel.findById(id)
            .populate({
                path: "mozos",
            })
            .populate({
                path: "mesas",
                populate: {
                    path: "area"
                }
            })
            .populate({
                path: "cliente"
            })
            .populate({
                path: "platos.plato",
                model: "platos"
            });
        
        // 7. Calcular auditoría (activos vs eliminados)
        const platosActivos = comandaCompleta.platos.filter(p => !p.eliminado).length;
        const platosEliminados = comandaCompleta.platos.filter(p => p.eliminado).length;
        
        // 8. BROADCAST a COCINA y MOZOS (solo comanda actualizada)
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(comandaCompleta._id);
        }
        
        // También emitir directamente con información de auditoría
        if (global.io) {
            const cocinaNamespace = global.io.of('/cocina');
            const mozosNamespace = global.io.of('/mozos');
            const fecha = require('moment-timezone')(comandaCompleta.createdAt).tz("America/Lima").format('YYYY-MM-DD');
            const roomName = `fecha-${fecha}`;
            const timestamp = require('moment-timezone')().tz('America/Lima').toISOString();
            
            const eventData = {
                comandaId: comandaCompleta._id,
                comanda: comandaCompleta,
                platoEliminado: {
                    index: index,
                    platoId: plato.platoId,
                    nombre: nombrePlato,
                    razon: razon || 'Eliminado por mozo',
                    eliminadoAt: plato.eliminadoAt
                },
                auditoria: {
                    activos: platosActivos,
                    eliminados: platosEliminados
                },
                socketId: 'server',
                timestamp: timestamp
            };
            
            // Emitir a cocina (room por fecha)
            cocinaNamespace.to(roomName).emit('comanda:plato-eliminado', eventData);
            
            // Emitir a mozos (todos)
            mozosNamespace.emit('comanda:plato-eliminado', eventData);
            
            // También emitir comanda-actualizada para sincronización completa
            cocinaNamespace.to(roomName).emit('comanda-actualizada', {
                comandaId: comandaCompleta._id,
                comanda: comandaCompleta,
                platosEliminados: comandaCompleta.historialPlatos?.filter(h => h.estado === 'eliminado') || [],
                auditoria: {
                    activos: platosActivos,
                    eliminados: platosEliminados
                },
                socketId: 'server',
                timestamp: timestamp
            });
            
            mozosNamespace.emit('comanda-actualizada', {
                comandaId: comandaCompleta._id,
                comanda: comandaCompleta,
                platosEliminados: comandaCompleta.historialPlatos?.filter(h => h.estado === 'eliminado') || [],
                auditoria: {
                    activos: platosActivos,
                    eliminados: platosEliminados
                },
                socketId: 'server',
                timestamp: timestamp
            });
        }
        
        // 9. Registrar auditoría
        req.auditoria = {
            accion: 'plato_eliminado',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            ip: req.ip,
            deviceId: req.headers['device-id'] || req.headers['x-device-id']
        };
        
        const snapshotAntes = {
            platos: [{
                platoId: plato.platoId,
                nombre: nombrePlato,
                cantidad: comanda.cantidades[index] || 1,
                estado: plato.estado,
                eliminado: false
            }]
        };
        
        const snapshotDespues = {
            platos: [{
                platoId: plato.platoId,
                nombre: nombrePlato,
                cantidad: comanda.cantidades[index] || 1,
                estado: plato.estado,
                eliminado: true,
                eliminadoRazon: razon || 'Eliminado por mozo',
                eliminadoAt: plato.eliminadoAt
            }]
        };
        
        await registrarAuditoria(req, snapshotAntes, snapshotDespues, razon || 'Plato eliminado');
        
        console.log(`✅ Plato eliminado de comanda #${comandaCompleta.comandaNumber}: ${nombrePlato} (Index: ${index})`);
        
        res.json({
            message: 'Plato marcado como eliminado',
            comanda: comandaCompleta,
            ticketsBaja: ticketsBaja || null,
            platoEliminado: {
                index: index,
                nombre: nombrePlato,
                razon: razon || 'Eliminado por mozo'
            },
            auditoria: {
                activos: platosActivos,
                eliminados: platosEliminados
            }
        });
        
    } catch (error) {
        console.error('❌ Error al eliminar plato:', error);
        res.status(500).json({ 
            message: 'Error al eliminar plato', 
            error: error.message 
        });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Editar platos con auditoría completa
 */
router.put('/comanda/:id/editar-platos', async (req, res) => {
    const { id } = req.params;
    const { platosNuevos, platosEliminados, motivo } = req.body;
    const actor = resolverActorAuditoria(req);
    const usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;
    
    try {
        // Obtener snapshot antes de editar (con platos populados)
        const snapshotAntesRaw = await comandaModel.findById(id)
            .populate('platos.plato');
        if (!snapshotAntesRaw) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        if (rechazarSiMozoTocaReserva(req, res, snapshotAntesRaw, resolverForzarAdmin)) return;

        const forzarAdmin = resolverForzarAdmin(req);
        const validacionComanda = await validarEdicionMozoPermitida(snapshotAntesRaw, { forzarAdmin });
        if (!validacionComanda.permitido) {
            return responderBloqueoCocina(res, validacionComanda);
        }

        const indicesEliminados = resolverIndicesPlatosEliminados(snapshotAntesRaw, platosEliminados);
        if (indicesEliminados.length > 0) {
            const validacionPlatos = await validarEdicionMozoPermitida(snapshotAntesRaw, {
                forzarAdmin,
                indicesPlatos: indicesEliminados
            });
            if (!validacionPlatos.permitido) {
                return responderBloqueoCocina(res, validacionPlatos);
            }
        }
        
        // Crear snapshot manual con nombres explícitos para auditoría
        const platoModel = require('../database/models/plato.model');
        const snapshotAntes = {
            _id: snapshotAntesRaw._id,
            comandaNumber: snapshotAntesRaw.comandaNumber,
            status: snapshotAntesRaw.status,
            platos: await Promise.all(snapshotAntesRaw.platos.map(async (p, idx) => {
                let nombrePlato = 'Plato desconocido';
                let precioPlato = 0;
                
                if (p.plato) {
                    if (typeof p.plato === 'object' && p.plato.nombre) {
                        nombrePlato = p.plato.nombre;
                        precioPlato = p.plato.precio || 0;
                    } else if (p.plato._id || p.plato) {
                        const platoCompleto = await platoModel.findById(p.plato._id || p.plato);
                        if (platoCompleto) {
                            nombrePlato = platoCompleto.nombre;
                            precioPlato = platoCompleto.precio || 0;
                        }
                    }
                } else if (p.platoId) {
                    // Buscar por platoId numérico
                    const platoCompleto = await platoModel.findOne({ id: p.platoId });
                    if (platoCompleto) {
                        nombrePlato = platoCompleto.nombre;
                        precioPlato = platoCompleto.precio || 0;
                    }
                }
                
                return {
                    platoId: p.platoId,
                    plato: p.plato?._id || p.plato,
                    nombre: nombrePlato,
                    precio: precioPlato,
                    cantidad: snapshotAntesRaw.cantidades?.[idx] || 1,
                    estado: p.estado,
                    tipoServicio: p.tipoServicio || 'mesa'
                };
            })),
            cantidades: [...(snapshotAntesRaw.cantidades || [])],
            observaciones: snapshotAntesRaw.observaciones
        };
        
        const comanda = await editarConAuditoria(
            id, 
            platosNuevos || [], 
            platosEliminados || [], 
            usuarioId,
            motivo || 'Edición de platos'
        );
        
        // Obtener comanda completa con populate para historial y auditoría
        // IMPORTANTE: Recargar desde BD para asegurar que tenemos la versión actualizada
        const comandaConPlatosRaw = await comandaModel.findById(id)
            .populate('platos.plato');
        
        console.log(`📋 Comanda actualizada - Platos en BD: ${comandaConPlatosRaw.platos.length}`);
        
        // Crear snapshot después con nombres explícitos para auditoría
        const comandaConPlatos = {
            _id: comandaConPlatosRaw._id,
            comandaNumber: comandaConPlatosRaw.comandaNumber,
            status: comandaConPlatosRaw.status,
            platos: await Promise.all(comandaConPlatosRaw.platos.map(async (p, idx) => {
                let nombrePlato = 'Plato desconocido';
                let precioPlato = 0;
                
                if (p.plato) {
                    if (typeof p.plato === 'object' && p.plato.nombre) {
                        nombrePlato = p.plato.nombre;
                        precioPlato = p.plato.precio || 0;
                    } else if (p.plato._id || p.plato) {
                        const platoCompleto = await platoModel.findById(p.plato._id || p.plato);
                        if (platoCompleto) {
                            nombrePlato = platoCompleto.nombre;
                            precioPlato = platoCompleto.precio || 0;
                        }
                    }
                } else if (p.platoId) {
                    // Buscar por platoId numérico
                    const platoCompleto = await platoModel.findOne({ id: p.platoId });
                    if (platoCompleto) {
                        nombrePlato = platoCompleto.nombre;
                        precioPlato = platoCompleto.precio || 0;
                    }
                }
                
                return {
                    platoId: p.platoId,
                    plato: p.plato?._id || p.plato,
                    nombre: nombrePlato,
                    precio: precioPlato,
                    cantidad: comandaConPlatosRaw.cantidades?.[idx] || 1,
                    estado: p.estado,
                    tipoServicio: p.tipoServicio || 'mesa'
                };
            })),
            cantidades: [...(comandaConPlatosRaw.cantidades || [])],
            observaciones: comandaConPlatosRaw.observaciones,
            historialPlatos: comandaConPlatosRaw.historialPlatos || []
        };
        
        // Guardar versión completa en historial
        await HistorialComandas.create({
            comandaId: id,
            version: comanda.version,
            status: comanda.status,
            platos: comandaConPlatos.platos.map((p, idx) => {
                let nombrePlato = 'Plato desconocido';
                let precioPlato = 0;
                
                if (p.plato) {
                    if (typeof p.plato === 'object' && p.plato.nombre) {
                        nombrePlato = p.plato.nombre;
                        precioPlato = p.plato.precio || 0;
                    }
                }
                
                return {
                    plato: p.plato?._id || p.plato,
                    platoId: p.platoId,
                    estado: p.estado,
                    cantidad: comandaConPlatos.cantidades[idx] || 1,
                    nombre: nombrePlato,
                    precio: precioPlato
                };
            }),
            cantidades: comandaConPlatos.cantidades,
            observaciones: comandaConPlatos.observaciones,
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            accion: 'editada',
            motivo: motivo || 'Edición de platos'
        });
        
        // Registrar auditoría (usar comanda con platos populados)
        req.auditoria = {
            accion: 'comanda_editada',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            ip: req.ip,
            deviceId: req.headers['device-id'] || req.headers['x-device-id']
        };
        await registrarAuditoria(req, snapshotAntes, comandaConPlatos, motivo);
        
        // Obtener comanda completa con populate para emitir
        const comandaCompletaRaw = await comandaModel.findById(id)
            .populate({
                path: "mozos",
            })
            .populate({
                path: "mesas",
                populate: {
                    path: "area"
                }
            })
            .populate({
                path: "cliente"
            })
            .populate({
                path: "platos.plato",
                model: "platos"
            });
        
        // Asegurar que los nombres estén en historialPlatos
        if (comandaCompletaRaw.historialPlatos && comandaCompletaRaw.historialPlatos.length > 0) {
            for (let i = 0; i < comandaCompletaRaw.historialPlatos.length; i++) {
                const h = comandaCompletaRaw.historialPlatos[i];
                if (!h.nombreOriginal || h.nombreOriginal === 'Plato desconocido' || h.nombreOriginal === 'Sin nombre') {
                    // Buscar el plato por platoId
                    const plato = await platoModel.findOne({ id: h.platoId });
                    if (plato) {
                        comandaCompletaRaw.historialPlatos[i].nombreOriginal = plato.nombre;
                    }
                }
            }
        }
        
        // Usar comanda completa populada para emitir
        const comandaCompleta = comandaCompletaRaw;
        
        // Emitir evento Socket.io a cocina y mozos
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(comandaCompleta._id);
        }
        
        // También emitir directamente a los namespaces si están disponibles
        if (global.io) {
            const cocinaNamespace = global.io.of('/cocina');
            const mozosNamespace = global.io.of('/mozos');
            const fechaActual = new Date().toISOString().split('T')[0];
            const roomName = `fecha-${fechaActual}`;
            
            // Obtener platos eliminados del historial con nombres correctos
            const platosEliminadosHistorial = [];
            if (comandaCompleta.historialPlatos && comandaCompleta.historialPlatos.length > 0) {
                for (const h of comandaCompleta.historialPlatos) {
                    if (historialCuentaComoEliminacion(h)) {
                        let nombrePlato = h.nombreOriginal;
                        // Si no tiene nombre, buscarlo
                        if (!nombrePlato || nombrePlato === 'Plato desconocido' || nombrePlato === 'Sin nombre') {
                            const plato = await platoModel.findOne({ id: h.platoId });
                            if (plato) {
                                nombrePlato = plato.nombre;
                            }
                        }
                        platosEliminadosHistorial.push({
                            ...h,
                            nombreOriginal: nombrePlato,
                            cantidad: unidadesEliminadasHistorial(h)
                        });
                    }
                }
            }
            
            // Emitir a cocina (room por fecha) - Incluir información de platos eliminados
            cocinaNamespace.to(roomName).emit('comanda-actualizada', {
                comanda: comandaCompleta,
                platosEliminados: platosEliminadosHistorial,
                socketId: 'server',
                timestamp: new Date().toISOString()
            });
            
            // Emitir a mozos (todos) - Incluir información de platos eliminados
            mozosNamespace.emit('comanda-actualizada', {
                comanda: comandaCompleta,
                platosEliminados: platosEliminadosHistorial,
                socketId: 'server',
                timestamp: new Date().toISOString()
            });
            
            console.log(`📤 [AUDITORÍA] Evento comanda-actualizada emitido para comanda ${id} (platos editados)`);
        }

        const { programarAsignacionAutomaticaTrasLiberarPlatos } = require('../services/asignacionPostLiberacionService');
        programarAsignacionAutomaticaTrasLiberarPlatos(id, { origen: 'editar_platos_app' });
        
        res.json(comandaCompleta);
    } catch (error) {
        console.error('❌ Error al editar platos:', error.message);
        const statusCode = error.statusCode || 400;
        res.status(statusCode).json({ message: error.message || 'Error al editar la comanda' });
    }
});

router.put('/comanda/mover-mesa', async (req, res) => {
    try {
        const { comandaIds, mesaDestinoId } = req.body || {};
        const resultado = await moverComandasAMesa(comandaIds, mesaDestinoId);
        res.json({ success: true, ...resultado });
    } catch (error) {
        const statusCode = error.statusCode || 500;
        logger.error('Error al mover comandas de mesa', { error: error.message });
        res.status(statusCode).json({ success: false, message: error.message });
    }
});

router.put("/comanda/:id", async (req, res) => {
    const { id } = req.params;
    const newData = req.body;
    try {
      const comandaAntes = await comandaModel.findById(id)
        .populate('platos.plato')
        .populate('mozos')
        .populate('mesas');
      if (!comandaAntes) {
        return res.status(404).json({ message: 'Comanda no encontrada' });
      }

      const validacionTomada = await validarActualizacionComandaMozo(
        comandaAntes,
        newData,
        resolverForzarAdmin(req)
      );
      if (!validacionTomada.permitido) {
        return responderBloqueoCocina(res, validacionTomada);
      }

      const editaParaLlevar = Array.isArray(newData.platos) && esComandaParaLlevar(comandaAntes);
      const datosAntes = editaParaLlevar ? datosTicketVivos(comandaAntes) : null;
      const firmaAntes = editaParaLlevar ? firmaTicketEdicion(comandaAntes) : '';

      const updatedComanda = await actualizarComanda(id, newData);
      let docRespuesta = updatedComanda;
      let ticketEdicion = null;
      if (editaParaLlevar) {
        const fresco = await comandaModel.findById(id)
          .populate('platos.plato')
          .populate('mozos')
          .populate('mesas');
        const firmaAhora = fresco ? firmaTicketEdicion(fresco) : firmaAntes;
        if (fresco && firmaAntes !== firmaAhora) {
          const actor = resolverActorAuditoria(req);
          ticketEdicion = registrarLetraRestantes(fresco, {
            datosAntes,
            usuario: actor.usuarioNombre,
            motivo: 'Edición de comanda para llevar',
          });
          await fresco.save();
          docRespuesta = fresco;
        }
      }
      if (Array.isArray(newData.cantidades)) {
        try {
          const { sincronizarDescuentoTicketsComanda } = require('../utils/descuentoTicketsComanda');
          await sincronizarDescuentoTicketsComanda(docRespuesta);
        } catch (syncErr) {
          logger.warn('[PUT comanda] No se pudo sincronizar cantidades a tickets', { error: syncErr.message });
        }
      }
      const payload = typeof docRespuesta.toObject === 'function' ? docRespuesta.toObject() : docRespuesta;
      if (ticketEdicion) {
        payload.ticketEdicion = {
          letrero: ticketEdicion.letrero,
          revision: ticketEdicion.revision,
          datos: ticketEdicion.datos,
        };
      }
      res.json(payload);
      console.log("Comanda actualizada exitosamente");
      
      // Emitir evento Socket.io de comanda actualizada
      if (global.emitComandaActualizada) {
        await global.emitComandaActualizada(id);
      }
      if (Array.isArray(newData.platos) && newData.platos.length > 0) {
        const { programarAsignacionAutomaticaTrasLiberarPlatos } = require('../services/asignacionPostLiberacionService');
        programarAsignacionAutomaticaTrasLiberarPlatos(id, { origen: 'put_comanda_app' });
      }
    } catch (error) {
      console.error(error.message);
      res.status(400).json({ message: error.message });
    }
  });

router.put('/comanda/:id/status', async (req, res) => {
    const { id } = req.params;
    const { nuevoStatus, motivo } = req.body;
    const actor = resolverActorAuditoria(req);
    
    // Extraer información del usuario y dispositivo desde headers o body
    const usuarioId = req.body.usuarioId || req.headers['x-user-id'] || null;
    const deviceId = req.body.deviceId || req.headers['x-device-id'] || null;
    const sourceApp = req.body.sourceApp || req.headers['x-source-app'] || 'api';
    
    try {
        // Obtener estado anterior para auditoría
        const comandaAntes = await comandaModel.findById(id);
        const estadoAnterior = comandaAntes?.status || 'en_espera';
        
        const options = {
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            deviceId,
            sourceApp,
            motivo
        };
        
        const updatedComanda = await cambiarStatusComanda(id, nuevoStatus, options);
        res.json(updatedComanda);
        logger.info("Estado de la comanda actualizado exitosamente", {
            comandaId: id,
            nuevoStatus,
            usuarioId,
            sourceApp
        });
        
        // Registrar auditoría si es una reversión (vuelve a en_espera desde recoger/entregado)
        if (nuevoStatus === 'en_espera' && (estadoAnterior === 'recoger' || estadoAnterior === 'entregado')) {
            req.auditoria = {
                accion: 'reversion_comanda',
                entidadId: id,
                entidadTipo: 'comanda',
                usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
                ip: req.ip,
                motivo: motivo || 'Reversión de comanda'
            };
            
            const snapshotAntes = {
                comandaNumber: comandaAntes?.comandaNumber,
                estado: estadoAnterior
            };
            
            const snapshotDespues = {
                comandaNumber: comandaAntes?.comandaNumber,
                estado: nuevoStatus
            };
            
            await registrarAuditoria(req, snapshotAntes, snapshotDespues, motivo || 'Reversión de comanda');
            console.log('✅ Auditoría de reversión de comanda registrada');
        }
        
        // Emitir evento Socket.io de comanda actualizada
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }
    } catch (error) {
        handleError(error, res, logger);
    }
});

router.put('/comanda/:id/estado', async (req, res) => {
    const { id } = req.params;
    const { nuevoEstado } = req.body;

    try {
        const updatedComanda = await cambiarEstadoComanda(id, nuevoEstado);
        res.json(updatedComanda);
        console.log("Estado de la comanda actualizado exitosamente");
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }
    } catch (error) {
        console.error(error.message);
        res.status(400).json({ message: error.message });
    }
});

// v5.5: PUT /api/comanda/:id/prioridad - Actualizar prioridad de comanda
router.put('/comanda/:id/prioridad', async (req, res) => {
    const { id } = req.params;
    const { prioridadOrden } = req.body;

    try {
        if (!(await asegurarPermisoCocina(req, 'ver-boton-prioridad-kds'))) {
            logger.warn('Permiso denegado para cambiar prioridad', { id });
            return res.status(403).json({ message: 'No tiene permiso para cambiar la prioridad de la comanda' });
        }

        const mongoose = require('mongoose');
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de comanda inválido' });
        }

        const comanda = await comandaModel.findByIdAndUpdate(
            id,
            { prioridadOrden: prioridadOrden || 0, updatedAt: new Date() },
            { new: true }
        )
        .populate('mozos', 'name DNI colorPerfil colorLetraPerfil')
        .populate('mesas', 'nummesa estado area nombreCombinado')
        .populate('platos.plato', 'nombre precio categoria codigo nombreCocina')
        .lean();

        if (!comanda) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        // Emitir evento Socket.io para que cocina actualice en tiempo real
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }

        res.json(comanda);
        logger.info(`Prioridad de comanda ${id} actualizada a ${prioridadOrden}`);
    } catch (error) {
        logger.error('Error al actualizar prioridad', { error: error.message, id });
        handleError(error, res, logger);
    }
});

router.put('/comanda/platos/estado-lote', async (req, res) => {
    const lineas = Array.isArray(req.body?.lineas) ? req.body.lineas : [];
    if (!lineas.length) {
        return res.status(400).json({ error: 'Sin líneas para actualizar' });
    }
    const absolutoBody = req.body?.entregarEnteroAbsoluto === true;
    const minutosDelayEntrega = await obtenerMinutosEntregaAutomaticaMozos();
    const resultados = [];
    const comandasTocadas = new Set();
    for (const linea of lineas) {
        const id = linea?.comandaId;
        const platoId = linea?.platoId;
        const nuevoEstado = linea?.nuevoEstado || 'recoger';
        if (!id || !platoId) {
            resultados.push({ comandaId: id, platoId, exito: false, error: 'Falta comanda o plato' });
            continue;
        }
        try {
            const comandaAntes = await comandaModel.findById(id);
            if (!comandaAntes) {
                resultados.push({ comandaId: id, platoId, exito: false, error: 'Comanda no encontrada' });
                continue;
            }
            const idxLinea = Number(linea.platoIndex);
            const porIndice = Number.isInteger(idxLinea) && idxLinea >= 0
                ? comandaAntes.platos?.[idxLinea]
                : null;
            const platoAntes = (porIndice && (
                porIndice._id?.toString() === String(platoId)
                || porIndice.platoId?.toString() === String(platoId)
            ))
                ? porIndice
                : comandaAntes.platos?.find((p) => (
                    p._id?.toString() === String(platoId)
                    || p.platoId?.toString() === String(platoId)
                    || p.plato?.toString() === String(platoId)
                ));
            if (!platoAntes) {
                resultados.push({ comandaId: id, platoId, exito: false, error: 'Plato no encontrado' });
                continue;
            }
            let platoIdEfectivo = String(platoAntes._id || platoId);
            let platoIndexEfectivo = Number.isInteger(idxLinea) ? idxLinea : comandaAntes.platos.indexOf(platoAntes);
            if (linea.cantidadEntregar != null && linea.cantidadEntregar !== '') {
                const sep = await separarCantidadLineaPlato(id, platoIdEfectivo, linea.cantidadEntregar);
                if (sep.didSplit) {
                    platoIdEfectivo = String(sep.platoEntregarId);
                    platoIndexEfectivo = sep.indexEntregar;
                }
            }
            const pideEntero = absolutoBody || linea.entregarEnteroAbsoluto === true;
            const absoluto = pideEntero && await asegurarPermisoCocina(req, 'entregar-plato-entero-kds');
            const estadoActual = platoAntes.estado || 'en_espera';
            const destinos = absoluto
                ? pasosCadenaEntregaAbsoluta(estadoActual, 1)
                : destinosCambioEstadoPlato(estadoActual, nuevoEstado, false, minutosDelayEntrega);
            if (destinos.includes('recoger') || nuevoEstado === 'recoger') {
                try {
                    const ConfiguracionSistema = mongoose.model('ConfiguracionSistema');
                    const cfg = await ConfiguracionSistema.findById('configuracion_unica').lean();
                    if (cfg?.cocina?.permitirGuarnicionesSeparadas !== false) {
                        const platoIdx = comandaAntes.platos.findIndex((p) => p._id?.toString() === platoAntes._id?.toString());
                        if (platoIdx >= 0) {
                            const autoSet = buildAutocierreGuarnicionesSet(platoAntes, platoIdx, new Date());
                            if (Object.keys(autoSet).length > 0) {
                                await comandaModel.updateOne({ _id: id }, { $set: autoSet });
                            }
                        }
                    }
                } catch (errG) {
                    console.warn('[estado-lote] Auto-cierre de guarniciones falló', errG.message);
                }
            }
            let estadoFinal = platoAntes.estado || 'en_espera';
            for (const dest of destinos) {
                await cambiarEstadoPlato(id, platoIdEfectivo, dest, opcionesCambioEstadoRespuestaRapida({
                    platoIndex: platoIndexEfectivo,
                }));
                estadoFinal = dest;
            }
            if (estadoFinal === 'entregado') {
                try {
                    const actor = resolverActorAuditoria(req);
                    const usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.body?.cocineroId || req.headers['x-user-id'] || null;
                    if (usuarioId) {
                        const proy = await comandaModel.findById(id).select('platos').lean();
                        const idxE = proy?.platos?.findIndex((p) => (
                            p._id?.toString() === String(platoIdEfectivo)
                            || p.platoId?.toString() === String(platoIdEfectivo)
                            || p.plato?.toString() === String(platoIdEfectivo)
                        )) ?? -1;
                        if (idxE !== -1) {
                            const mozosRepository = require('../repository/mozos.repository');
                            const mozoInfo = await mozosRepository.obtenerMozosPorId(usuarioId);
                            const nombreMozo = mozoInfo?.name || mozoInfo?.nombres || comandaAntes?.mozoNombre || 'Mozo';
                            await comandaModel.updateOne({ _id: id }, {
                                $set: {
                                    [`platos.${idxE}.entregadoPor`]: {
                                        mozoId: usuarioId,
                                        nombre: nombreMozo,
                                        rol: (mozoInfo?.rol) || 'mozos',
                                        timestamp: new Date()
                                    }
                                }
                            });
                        }
                    }
                } catch (eEntrega) {
                    console.warn('[estado-lote] No se pudo persistir entregadoPor:', eEntrega.message);
                }
            }
            comandasTocadas.add(String(id));
            resultados.push({
                comandaId: id,
                platoId: platoIdEfectivo,
                platoIndex: linea.platoIndex,
                exito: true,
                nuevoEstado: estadoFinal,
                nombre: platoAntes?.nombre || platoAntes?.plato?.nombre || 'Plato'
            });
        } catch (error) {
            resultados.push({ comandaId: id, platoId, platoIndex: linea.platoIndex, exito: false, error: error.message });
        }
    }
    res.json({ success: true, resultados });
    const idsAviso = [...comandasTocadas];
    avisarDespuesDeResponder(async () => {
        for (const id of idsAviso) {
            if (global.emitComandaActualizada) {
                try {
                    await global.emitComandaActualizada(id);
                } catch (e) {
                    logger.warn('estado-lote: no se pudo avisar la comanda', { comandaId: id, error: e.message });
                }
            }
        }
    });
});

router.put('/comanda/:id/plato/:platoId/cliente-nombre', async (req, res) => {
    try {
        const { id, platoId } = req.params;
        const nombre = typeof req.body?.clienteNombreLinea === 'string'
            ? req.body.clienteNombreLinea.trim().slice(0, 60)
            : '';
        const comanda = await mongoose.model('Comanda').findById(id);
        if (!comanda || comanda.eliminada === true) {
            return res.status(404).json({ success: false, message: 'Comanda no encontrada' });
        }
        const est = String(comanda.status || '').toLowerCase();
        if (est === 'pagado' || est === 'cancelado') {
            return res.status(400).json({ success: false, message: 'Esta comanda ya no se edita' });
        }
        const plato = (comanda.platos || []).find((p) => p && String(p._id) === String(platoId));
        if (!plato) return res.status(404).json({ success: false, message: 'Plato no encontrado' });
        plato.clienteNombreLinea = nombre || null;
        comanda.markModified('platos');
        await comanda.save();
        res.json({ success: true, clienteNombreLinea: plato.clienteNombreLinea });
    } catch (error) {
        logger.error('Error al guardar nombre de cliente del plato', { error: error.message });
        res.status(500).json({ success: false, message: error.message });
    }
});

router.put('/comanda/:id/plato/:platoId/estado', async (req, res) => {
    const { id, platoId } = req.params;
    const { nuevoEstado, motivo, cocineroId, entregarEnteroAbsoluto, cantidadEntregar, entregaAutomatica } = req.body;
    const actor = resolverActorAuditoria(req);
    const usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;

    // Validar que nuevoEstado sea válido
    const estadosValidos = ['recoger', 'salio', 'entregado', 'en_espera', 'pedido'];
    if (!nuevoEstado || !estadosValidos.includes(nuevoEstado)) {
        return res.status(400).json({ 
            error: `Estado inválido. Debe ser uno de: ${estadosValidos.join(', ')}`,
            recibido: nuevoEstado
        });
    }

    try {
        console.log(`🔄 [PUT /plato/:platoId/estado] Comanda ${id}, Plato ${platoId}, Nuevo estado: ${nuevoEstado}`);
        
        // Obtener estado anterior para auditoría
        let comandaAntes = await comandaModel.findById(id);
        if (!comandaAntes) {
            return res.status(404).json({ error: 'Comanda no encontrada', comandaId: id });
        }
        
        // Buscar plato para obtener estado anterior (usar misma lógica que el repository)
        let platoAntes = comandaAntes.platos?.find(p => {
            return (p._id?.toString() === platoId.toString()) ||
                   (p.platoId?.toString() === platoId.toString()) ||
                   (p.plato?.toString() === platoId.toString());
        });
        
        if (!platoAntes) {
            console.error(`❌ [PUT /plato/:platoId/estado] Plato ${platoId} no encontrado en comanda ${id}`);
            console.error(`   Platos disponibles:`, comandaAntes.platos?.map(p => ({
                _id: p._id?.toString(),
                platoId: p.platoId,
                estado: p.estado
            })));
            return res.status(404).json({ 
                error: 'Plato no encontrado en la comanda',
                platoId: platoId,
                comandaId: id
            });
        }
        
        const estadoAnterior = platoAntes.estado || 'en_espera';
        const absoluto = await esEntregarEnteroAbsolutoActivo(req);
        const minutosDelayEntrega = await obtenerMinutosEntregaAutomaticaMozos();

        let platoIdEfectivo = platoId;
        if (cantidadEntregar != null && cantidadEntregar !== '') {
            try {
                const sep = await separarCantidadLineaPlato(id, platoId, cantidadEntregar);
                if (sep.didSplit) {
                    platoIdEfectivo = sep.platoEntregarId;
                    comandaAntes = sep.comanda;
                    platoAntes = sep.comanda.platos[sep.indexEntregar];
                }
            } catch (errSep) {
                const code = errSep.status || 400;
                return res.status(code).json({
                    error: errSep.message || 'No se pudo separar la cantidad',
                    comandaId: id,
                    platoId
                });
            }
        }

        // SALIO: Bloquear transición directa recoger → entregado
        // El flujo correcto es recoger → salio (cocina) → entregado (mozo)
        // Excepción: atajo absoluto (config cocina) recorre recoger → salio → entregado.
        if (!absoluto && estadoAnterior === 'recoger' && nuevoEstado === 'entregado') {
            return res.status(400).json({
                error: 'Transición bloqueada: no se puede pasar de "recoger" a "entregado" directamente. El plato debe pasar por "salio" primero (cocina confirma salida del pass).',
                estadoActual: estadoAnterior,
                nuevoEstado: nuevoEstado,
                flujoCorrecto: 'recoger → salio (cocina) → entregado (mozo)'
            });
        }

        // v7.2: VALIDACION MULTI-COCINERO
        // Si el plato esta siendo procesado por un cocinero, validar que sea el mismo quien finaliza
        // EXCEPCIÓN: supervisor/admin, o atajo "Entregar plato entero" absoluto (reservas auto-asignadas).
        if (nuevoEstado === 'recoger' && platoAntes.procesandoPor?.cocineroId) {
            const cocineroQueTomo = platoAntes.procesandoPor.cocineroId.toString();
            const cocineroQueFinaliza = (cocineroId || usuarioId)?.toString();
            
            if (cocineroQueFinaliza && cocineroQueTomo !== cocineroQueFinaliza) {
                if (!absoluto && !esSupervisorCocinaDesdeToken(req)) {
                    console.warn(`⚠️ [PUT /plato/:platoId/estado] Conflicto: Plato tomado por ${cocineroQueTomo}, intenta finalizar ${cocineroQueFinaliza}`);
                    return res.status(403).json({
                        success: false,
                        error: 'Solo el cocinero que tomó el plato puede finalizarlo',
                        tomadoPor: {
                            cocineroId: cocineroQueTomo,
                            nombre: platoAntes.procesandoPor.nombre,
                            alias: platoAntes.procesandoPor.alias
                        }
                    });
                }
                console.info(`👨‍🍳 [PUT /plato/:platoId/estado] ${absoluto ? 'Entregar entero absoluto' : 'Supervisor'} finalizando plato de otro cocinero. Tomado por ${cocineroQueTomo}, finaliza ${cocineroQueFinaliza}`);
            }
        }

        // PLAN AGRUPACION_GUARNICIONES_AUTOCIERRE §3.1: al pasar a recoger,
        // auto-cerrar TODAS las guarniciones de ese plato (asignadas o no).
        const destinos = destinosCambioEstadoPlato(estadoAnterior, nuevoEstado, absoluto, minutosDelayEntrega);
        const pasaPorRecoger = nuevoEstado === 'recoger' || destinos.includes('recoger');
        if (pasaPorRecoger) {
            try {
                const Comanda = mongoose.model('Comanda');
                const ConfiguracionSistema = mongoose.model('ConfiguracionSistema') || require('../database/models/configuracionSistema.model');
                const cfg = await ConfiguracionSistema.findById('configuracion_unica').lean();
                const permitirGuarniciones = cfg?.cocina?.permitirGuarnicionesSeparadas !== false;
                if (permitirGuarniciones) {
                    const platoIdx = comandaAntes.platos.findIndex(p => {
                        const pId = p._id?.toString() || p.plato?._id?.toString();
                        return pId === platoIdEfectivo.toString();
                    });
                    if (platoIdx >= 0) {
                        const autoAhora = new Date();
                        const autoSet = buildAutocierreGuarnicionesSet(platoAntes, platoIdx, autoAhora);
                        if (Object.keys(autoSet).length > 0) {
                            await Comanda.updateOne({ _id: id }, { $set: autoSet });
                        }
                    }
                }
            } catch (errG) {
                console.warn('[PUT /plato/:platoId/estado] Auto-cierre de guarniciones falló (no crítico)', errG.message);
            }
        }

        if (!destinos.length) {
            return res.json({
                success: true,
                message: 'El plato ya está entregado',
                platoId,
                estadoAnterior,
                nuevoEstado: estadoAnterior,
                comandaStatus: comandaAntes.status,
                comanda: comandaAntes
            });
        }
        let updatedComanda = comandaAntes;
        let estadoFinal = estadoAnterior;
        for (const dest of destinos) {
            updatedComanda = await cambiarEstadoPlato(
                id,
                platoIdEfectivo,
                dest,
                opcionesCambioEstadoRespuestaRapida()
            );
            estadoFinal = dest;
        }

        // v7.3: Atribución de procesadoPor al cocinero que TOMÓ el plato (no al supervisor que finaliza)
        if (pasaPorRecoger && platoAntes.procesandoPor?.cocineroId) {
            const cocineroQueTomo = platoAntes.procesandoPor.cocineroId;
            const cocineroQueFinaliza = (cocineroId || usuarioId)?.toString();
            const supervisorOverride = cocineroQueFinaliza && cocineroQueTomo.toString() !== cocineroQueFinaliza;

            // PRESERVAR el timestamp en que el cocinero TOMÓ el plato (procesandoPor.timestamp)
            // antes de limpiarlo. Lo guardamos en procesadoPor.tomadoEn para no perderlo.
            const tomadoEnTimestamp = resolverTomadoEnAlFinalizar(platoAntes);
            const momento = new Date();
            const proy = await comandaModel.findById(id).select('platos').lean();
            const idx = proy.platos.findIndex(p => {
                return (p._id?.toString() === platoIdEfectivo.toString()) ||
                       (p.platoId?.toString() === platoIdEfectivo.toString()) ||
                       (p.plato?.toString() === platoIdEfectivo.toString());
            });
            if (idx !== -1) {
                const setFields = {
                    [`platos.${idx}.procesadoPor`]: {
                        cocineroId: cocineroQueTomo,
                        nombre: platoAntes.procesandoPor.nombre,
                        alias: platoAntes.procesandoPor.alias,
                        pronombre: platoAntes.procesandoPor.pronombre || '',
                        // timestamp = momento de FINALIZACIÓN (cuando se marcó listo).
                        timestamp: momento,
                        tomadoEn: tomadoEnTimestamp
                    },
                    [`platos.${idx}.procesandoPor`]: {
                        cocineroId: null,
                        nombre: null,
                        alias: null,
                        timestamp: null
                    }
                };
                if (supervisorOverride) {
                    setFields[`platos.${idx}.finalizadoPor`] = {
                        usuarioId: cocineroQueFinaliza,
                        nombre: platoAntes?.procesandoPor?.nombre || 'Supervisor',
                        rol: 'supervisor',
                        timestamp: momento
                    };
                }
                await comandaModel.updateOne({ _id: id }, { $set: setFields });

                // Incrementar contador acumulado al cocinero ATRIBUIDO
                try {
                    const cocinerosRepository = require('../repository/cocineros.repository');
                    cocinerosRepository.incrementarPlatosPreparados(cocineroQueTomo, 1);
                } catch (e) { /* no bloquea */ }
            }
        }
        
        // v7.5: Persistir entregadoPor cuando el mozo confirma la entrega del plato al comensal.
        // Fallback para resolver el nombre del mozo desde la BD en caso de que el token solo traiga el id.
        if (estadoFinal === 'entregado' && (usuarioId || entregaAutomatica === true)) {
            try {
                const momentoEntrega = new Date();
                const proy = await comandaModel.findById(id).select('platos').lean();
                const idxE = proy?.platos?.findIndex(p => {
                    return (p._id?.toString() === platoIdEfectivo.toString()) ||
                           (p.platoId?.toString() === platoIdEfectivo.toString()) ||
                           (p.plato?.toString() === platoIdEfectivo.toString());
                }) ?? -1;
                if (idxE !== -1) {
                    const setEntrega = {};
                    if (usuarioId) {
                        const mozosRepository = require('../repository/mozos.repository');
                        const mozoInfo = await mozosRepository.obtenerMozosPorId(usuarioId);
                        const nombreMozo = mozoInfo?.name || mozoInfo?.nombres || comandaAntes?.mozoNombre || 'Mozo';
                        setEntrega[`platos.${idxE}.entregadoPor`] = {
                            mozoId: usuarioId,
                            nombre: nombreMozo,
                            rol: (mozoInfo?.rol) || 'mozos',
                            timestamp: momentoEntrega
                        };
                    }
                    if (marcarEntregaAutomaticaPorTimer(minutosDelayEntrega, entregaAutomatica === true)) {
                        setEntrega[`platos.${idxE}.entregaAutomatica`] = true;
                    }
                    if (Object.keys(setEntrega).length) {
                        await comandaModel.updateOne({ _id: id }, { $set: setEntrega });
                    }
                }
            } catch (e) {
                console.warn(`⚠️ [PUT /plato/:platoId/estado] No se pudo persistir entregadoPor: ${e.message}`);
            }
        }

        try {
            updatedComanda = await comandaModel
                .findById(id)
                .populate('mozos')
                .populate({
                    path: 'mesas',
                    populate: { path: 'area' }
                })
                .populate('cliente')
                .populate({
                    path: 'platos.plato',
                    model: 'platos'
                });
        } catch (populateRespuesta) {
            console.warn('[PUT /plato/:platoId/estado] Se responde sin populate:', populateRespuesta.message);
        }

        console.log(`✅ [PUT /plato/:platoId/estado] Estado actualizado: ${estadoAnterior} → ${estadoFinal}${absoluto ? ' (entero absoluto)' : ''}`);
        res.json({ 
            success: true, 
            message: 'Estado del plato actualizado exitosamente',
            platoId: platoIdEfectivo,
            estadoAnterior: estadoAnterior,
            nuevoEstado: estadoFinal,
            comandaStatus: updatedComanda.status,
            comanda: updatedComanda
        });

        const estadoAnteriorComanda = comandaAntes?.status || null;
        const estadoNuevoComanda = updatedComanda?.status || null;
        avisarDespuesDeResponder(async () => {
            // Reversión cocina: recoger / salio / entregado → pedido (o en_espera)
            const esReversionCocina = (nuevoEstado === 'en_espera' || nuevoEstado === 'pedido')
                && ['recoger', 'salio', 'entregado'].includes(estadoAnterior);
            if (esReversionCocina) {
                req.auditoria = {
                    accion: 'reversion_plato',
                    entidadId: id,
                    entidadTipo: 'comanda',
                    usuario: usuarioId,
                usuarioNombre: actor.usuarioNombre,
                    ip: req.ip,
                    motivo: motivo || 'Reversión de plato a pedido'
                };
                
                const snapshotAntes = {
                    platoId: platoId,
                    nombre: platoAntes?.plato?.nombre || platoAntes?.nombre || 'Plato',
                    estado: estadoAnterior
                };
                
                const snapshotDespues = {
                    platoId: platoId,
                    nombre: platoAntes?.plato?.nombre || platoAntes?.nombre || 'Plato',
                    estado: nuevoEstado
                };
                
                await registrarAuditoria(req, snapshotAntes, snapshotDespues, motivo || 'Reversión de plato a pedido');
                console.log('✅ Auditoría de reversión registrada');
            }
            
            if (global.emitPlatoActualizado) {
                await global.emitPlatoActualizado(id, platoIdEfectivo, estadoFinal, { skipPush: true });
            }
            
            if (global.emitComandaActualizada) {
                await global.emitComandaActualizada(id, estadoAnteriorComanda, estadoNuevoComanda);
            }

            if (global.emitRendimientoCocineroActualizado) {
                global.emitRendimientoCocineroActualizado({
                    tipo: destinos.includes('recoger') ? 'plato_finalizado' : 'plato_actualizado',
                    comandaId: id,
                    platoId
                });
            }

            if (global.emitRendimientoMozoActualizado) {
                global.emitRendimientoMozoActualizado({
                    tipo: estadoFinal === 'entregado' ? 'plato_entregado'
                        : estadoFinal === 'salio' ? 'plato_salio'
                        : 'plato_actualizado',
                    mozoId: usuarioId,
                    comandaId: id,
                    platoId,
                    nuevoEstado: estadoFinal
                });
            }
        });
    } catch (error) {
        console.error('❌ [PUT /plato/:platoId/estado] Error:', error.message);
        
        // Determinar código de estado HTTP apropiado
        let statusCode = 400;
        if (error.message.includes('no encontrada') || error.message.includes('no encontrado')) {
            statusCode = 404;
        }
        
        res.status(statusCode).json({ 
            error: error.message,
            platoId: platoId,
            comandaId: id
        });
    }
});

/**
 * PUT /comanda/:id/actualizar-estados-platos
 * Actualiza los estados de múltiples platos en una comanda (para edición admin)
 */
router.put('/comanda/:id/actualizar-estados-platos', async (req, res) => {
    const { id } = req.params;
    const { platos } = req.body; // Array de { index, estado }
    const usuarioId = req.userId || req.body?.usuarioId || req.headers['x-user-id'] || 'admin';

    if (!platos || !Array.isArray(platos) || platos.length === 0) {
        return res.status(400).json({ message: 'No hay platos para actualizar' });
    }

    try {
        const comanda = await comandaModel.findById(id);
        if (!comanda) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        const cambiosRealizados = [];
        const errores = [];

        platos.forEach(item => {
            const index = parseInt(item.index);
            const nuevoEstado = item.estado;

            if (isNaN(index) || index < 0 || index >= comanda.platos.length) {
                errores.push(`Índice ${index} inválido`);
                return;
            }

            const platoItem = comanda.platos[index];
            if (platoItem.eliminado) {
                errores.push(`Plato en índice ${index} está eliminado`);
                return;
            }

            // Actualizar estado del plato
            const estadoAnterior = platoItem.estado;
            platoItem.estado = nuevoEstado;
            cambiosRealizados.push({
                index,
                estadoAnterior,
                nuevoEstado
            });
        });

        if (errores.length > 0) {
            return res.status(400).json({ 
                message: 'Algunos platos no pudieron ser actualizados',
                detalles: errores
            });
        }

        comanda.markModified('platos');
        comanda.version = (comanda.version || 1) + 1;
        await comanda.save();

        const resultadoRecalculo = await recalcularEstadoComandaPorPlatos(id);

        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }

        logger.info('Estados de platos actualizados', {
            comandaId: id,
            cambios: cambiosRealizados.length,
            usuarioId
        });

        res.json({
            success: true,
            comanda,
            cambios: cambiosRealizados,
            recalculo: resultadoRecalculo
        });

    } catch (error) {
        logger.error('Error al actualizar estados de platos', {
            comandaId: id,
            error: error.message
        });
        res.status(500).json({ message: error.message });
    }
});

/**
 * PUT /comanda/:id/actualizar-tipo-servicio-platos
 * Actualiza mesa | para_llevar en líneas de comanda (edición admin).
 * Propaga a tickets / TPA / boucher y emite comanda-actualizada (KDS + Ver cocina).
 */
router.put('/comanda/:id/actualizar-tipo-servicio-platos', async (req, res) => {
    const { id } = req.params;
    const { platos } = req.body;

    if (!platos || !Array.isArray(platos) || platos.length === 0) {
        return res.status(400).json({ message: 'No hay platos para actualizar' });
    }

    try {
        const comanda = await comandaModel.findById(id);
        if (!comanda) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        const { normTipoServicio, sincronizarTipoServicioSnapshots } = require('../utils/sincronizarTipoServicioSnapshots');
        const cambiosAplicados = [];
        const errores = [];

        platos.forEach((item) => {
            let index = parseInt(item.index, 10);
            if ((isNaN(index) || index < 0 || index >= comanda.platos.length) && item.lineaId) {
                index = comanda.platos.findIndex((p) => p && String(p._id) === String(item.lineaId));
            }
            if (isNaN(index) || index < 0 || index >= comanda.platos.length) {
                errores.push(`Índice ${item.index} inválido`);
                return;
            }
            const platoItem = comanda.platos[index];
            if (!platoItem || platoItem.eliminado) {
                errores.push(`Plato en índice ${index} está eliminado`);
                return;
            }
            const tipoServicio = normTipoServicio(item.tipoServicio);
            if (normTipoServicio(platoItem.tipoServicio) === tipoServicio) return;
            const anterior = normTipoServicio(platoItem.tipoServicio);
            platoItem.tipoServicio = tipoServicio;
            const platoRef = platoItem.plato && platoItem.plato._id ? platoItem.plato._id : platoItem.plato;
            cambiosAplicados.push({
                index,
                tipoServicio,
                tipoAnterior: anterior,
                lineaId: platoItem._id,
                platoId: platoItem.platoId,
                plato: platoRef,
            });
        });

        if (errores.length > 0) {
            return res.status(400).json({
                message: 'Algunos platos no pudieron ser actualizados',
                detalles: errores,
            });
        }

        if (cambiosAplicados.length === 0) {
            return res.json({
                success: true,
                ok: true,
                cambios: [],
                version: comanda.version || 1,
                message: 'Sin cambios de tipo de servicio',
            });
        }

        comanda.markModified('platos');
        comanda.version = (comanda.version || 1) + 1;
        await comanda.save();

        let snapshots = { tickets: 0, tpas: 0, bouchers: 0 };
        try {
            snapshots = await sincronizarTipoServicioSnapshots(comanda._id, cambiosAplicados);
        } catch (syncErr) {
            logger.warn('No se pudieron sincronizar snapshots de tipoServicio', {
                comandaId: id,
                error: syncErr.message,
            });
        }

        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }

        logger.info('Tipo de servicio de platos actualizado', {
            comandaId: id,
            cambios: cambiosAplicados.length,
            snapshots,
        });

        res.json({
            success: true,
            ok: true,
            cambios: cambiosAplicados,
            snapshots,
            version: comanda.version,
        });
    } catch (error) {
        logger.error('Error al actualizar tipo de servicio de platos', {
            comandaId: id,
            error: error.message,
        });
        res.status(500).json({ message: error.message });
    }
});

// Nuevo endpoint: Marcar plato como entregado (solo desde estado "recoger")
router.put('/comanda/:comandaId/plato/:platoId/entregar', async (req, res) => {
    const { comandaId, platoId } = req.params;
    
    try {
        const comandaActualizada = await marcarPlatoComoEntregado(comandaId, platoId);
        res.json({ success: true, comanda: comandaActualizada });
        logger.info('Plato marcado como entregado', { comandaId, platoId });
    } catch (error) {
        logger.error('Error al marcar plato como entregado', {
            comandaId,
            platoId,
            error: error.message
        });
        res.status(400).json({ error: error.message });
    }
});

// SALIO: Endpoint dedicado para que cocina confirme salida del pass
// PUT /api/comanda/:comandaId/plato/:platoId/salir-cocina
// Body: { cocineroId }
// Cambia estado del plato de recoger → salio
router.put('/comanda/:comandaId/plato/:platoId/salir-cocina', async (req, res) => {
    const { comandaId, platoId } = req.params;
    const { cocineroId } = req.body;
    const usuarioId = req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;

    try {
        logger.info(`🔄 [PUT /salir-cocina] Comanda ${comandaId}, Plato ${platoId}, Cocinero: ${cocineroId || usuarioId}`);

        // Obtener comanda para validar estado anterior
        const comandaAntes = await comandaModel.findById(comandaId);
        if (!comandaAntes) {
            return res.status(404).json({ error: 'Comanda no encontrada', comandaId });
        }

        // Buscar plato para validar estado
        const platoAntes = comandaAntes.platos?.find(p => {
            return (p._id?.toString() === platoId.toString()) ||
                   (p.platoId?.toString() === platoId.toString()) ||
                   (p.plato?.toString() === platoId.toString());
        });

        if (!platoAntes) {
            return res.status(404).json({
                error: 'Plato no encontrado en la comanda',
                platoId,
                comandaId
            });
        }

        const estadoAnterior = platoAntes.estado || 'pedido';

        // Validar que el plato esté en estado recoger
        if (estadoAnterior !== 'recoger') {
            return res.status(400).json({
                error: `El plato debe estar en estado "recoger" para salir de cocina. Estado actual: "${estadoAnterior}"`,
                estadoActual: estadoAnterior,
                estadoRequerido: 'recoger'
            });
        }

        const minutosDelayEntrega = await obtenerMinutosEntregaAutomaticaMozos();

        // recoger → salio; si delay es 0, encadena a entregado (comportamiento anterior)
        let updatedComanda = await cambiarEstadoPlato(comandaId, platoId, 'salio');
        let estadoFinal = 'salio';
        if (minutosDelayEntrega <= 0) {
            updatedComanda = await cambiarEstadoPlato(comandaId, platoId, 'entregado');
            estadoFinal = 'entregado';
        }

        logger.info(`✅ [PUT /salir-cocina] Plato ${platoId}: ${estadoAnterior} → ${estadoFinal}`);

        // Setear tiempos.salio en el plato
        const platoIndex = comandaAntes.platos.findIndex(p => {
            return (p._id?.toString() === platoId.toString()) ||
                   (p.platoId?.toString() === platoId.toString()) ||
                   (p.plato?.toString() === platoId.toString());
        });
        if (platoIndex !== -1) {
            const ahora = new Date();
            const setTiempos = { [`platos.${platoIndex}.tiempos.salio`]: ahora };
            if (estadoFinal === 'entregado') {
                setTiempos[`platos.${platoIndex}.tiempos.entregado`] = ahora;
            }
            await comandaModel.updateOne({ _id: comandaId }, { $set: setTiempos });
        }

        // Emitir evento Socket.io
        if (global.emitPlatoActualizado) {
            await global.emitPlatoActualizado(comandaId, platoId, estadoFinal, { skipPush: false });
        }

        // También emitir comanda actualizada
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(comandaId, estadoAnterior, updatedComanda?.status || estadoFinal);
        }

        // Emitir a dashboard de rendimiento mozos
        if (global.emitRendimientoMozoActualizado) {
            const mozoTitularId = comandaAntes?.mozos?._id || comandaAntes?.mozos;
            global.emitRendimientoMozoActualizado({
                tipo: estadoFinal === 'entregado' ? 'plato_entregado' : 'plato_salio',
                mozoId: mozoTitularId,
                comandaId,
                platoId,
                nuevoEstado: estadoFinal
            });
        }

        // Notificación push: "Plato salió de cocina"
        try {
            const comandaPopulated = await comandaModel.findById(comandaId)
                .populate('mozos')
                .populate({ path: 'mesas', populate: { path: 'area' } })
                .populate({ path: 'platos.plato', model: 'platos' });

            if (comandaPopulated) {
                const { notifyPlatoSalioCocina } = require('../services/pushNotifications');
                const nombrePlato = platoAntes.plato?.nombre || platoAntes.nombreOriginal || 'Plato';
                const mesaNumero = comandaPopulated.mesas?.nummesa ?? comandaPopulated.mesas?.numero ?? '?';
                await notifyPlatoSalioCocina(comandaPopulated, {
                    platoId,
                    nombre: nombrePlato,
                    nuevoEstado: 'salio'
                });
            }
        } catch (pushErr) {
            logger.warn('[push] Error notificación plato salió de cocina', { error: pushErr.message });
        }

        res.json({
            success: true,
            message: estadoFinal === 'entregado'
                ? 'Plato salió de cocina y quedó entregado'
                : 'Plato salió de cocina',
            platoId,
            estadoAnterior,
            nuevoEstado: estadoFinal,
            comandaStatus: updatedComanda.status,
            comanda: updatedComanda
        });

    } catch (error) {
        logger.error('❌ [PUT /salir-cocina] Error:', error.message);
        let statusCode = 400;
        if (error.message.includes('no encontrada') || error.message.includes('no encontrado')) {
            statusCode = 404;
        }
        res.status(statusCode).json({
            error: error.message,
            platoId,
            comandaId
        });
    }
});

router.put('/comanda/:id/revertir/:nuevoStatus', async (req, res) => {
    const { id, nuevoStatus } = req.params;
    // Obtener usuarioId del request (puede venir de req.user si hay autenticación)
    const usuarioId = req.userId || req.body.usuarioId || 'sistema';
    
    try {
        const result = await revertirStatusComanda(id, nuevoStatus, usuarioId);
        res.json(result);
        console.log(`✅ Comanda ${id} revertida exitosamente a "${nuevoStatus}" - Mesa ${result.mesa?.nummesa || 'N/A'} → ${result.mesa?.estado || 'N/A'}`);
    } catch (error) {
        console.error('❌ Error al revertir comanda:', error.message);
        res.status(400).json({ error: error.message });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Obtener comandas listas para pagar de una mesa
 * GET /comanda/comandas-para-pagar/:mesaId
 * Filtra solo comandas activas con status 'preparado', 'recoger' o 'entregado' y platos no eliminados
 */
router.get('/comanda/comandas-para-pagar/:mesaId', async (req, res) => {
  try {
    const { mesaId } = req.params;
    const comandaIdsParam = req.query.comandaIds;
    const comandaIds = comandaIdsParam
      ? comandaIdsParam.split(',').map(id => id.trim()).filter(Boolean)
      : null;
    const incluirPagados =
      req.query.incluirPagados === 'true' ||
      req.query.incluirPagados === '1';

    if (incluirPagados) {
      const ciclo = await obtenerCicloServicioMesa(mesaId);
      const comandas = await getComandasCicloParaPagos(mesaId, comandaIds);
      await enrichComandasMozoNombre(comandas);
      const totalPendiente = await calcularTotalPendienteMesa(mesaId);
      const mesaInfo = comandas[0]?.mesas || null;
      return res.json({
        success: true,
        mesaId,
        pedidoId: ciclo.pedidoId,
        cicloTipo: ciclo.tipo,
        mesa: {
          _id: mesaId,
          nummesa: mesaInfo?.nummesa || null,
        },
        comandas,
        totalPendiente,
        cantidadComandas: comandas.length,
      });
    }

    const comandas = await getComandasParaPagar(mesaId, comandaIds);
    
    const totalPendiente = await calcularTotalPendienteMesa(mesaId);

    // Obtener información de la mesa desde la primera comanda
    const mesaInfo = comandas[0]?.mesas || null;

    res.json({
      mesa: { 
        _id: mesaId, 
        nummesa: mesaInfo?.nummesa || null 
      },
      comandas,
      totalPendiente,
      cantidadComandas: comandas.length
    });
  } catch (error) {
    logger.error('Error en GET /comanda/comandas-para-pagar/:mesaId', {
      mesaId: req.params.mesaId,
      error: error.message,
      stack: error.stack
    });
    handleError(error, res, logger);
  }
});

/**
 * PUT eliminar-platos: soft-delete. Permitir pedido/en_espera/recoger. RECHAZAR entregado.
 * PUT /comanda/:id/eliminar-platos
 * Permite eliminar múltiples platos de una comanda que estén en estado "entregado" o "recoger"
 */
router.put('/comanda/:id/eliminar-platos', async (req, res) => {
    const { id } = req.params;
    const { platosAEliminar, motivo, mozoId, forzarAdmin } = req.body;
    const sourceApp = String(req.body.sourceApp || req.headers['x-source-app'] || '').toLowerCase();
    const actor = resolverActorAuditoria(req);
    const usuarioId = actor.usuario || req.userId || mozoId || req.body?.usuarioId || req.headers['x-user-id'] || null;

    // Validaciones
    if (!platosAEliminar || !Array.isArray(platosAEliminar) || platosAEliminar.length === 0) {
        return res.status(400).json({ message: 'Debe seleccionar al menos un plato para eliminar' });
    }

    if (!motivo || motivo.trim().length < 2) {
        return res.status(400).json({ message: 'El motivo de eliminación es obligatorio (mínimo 2 caracteres)' });
    }
    
    try {
        // 1. Obtener comanda para validación (con lean para lectura rápida)
        const comandaCheck = await comandaModel.findById(id)
            .populate('platos.plato')
            .populate('mesas')
            .populate('mozos')
            .lean();
        
        if (!comandaCheck) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        if (rechazarSiMozoTocaReserva(req, res, comandaCheck, resolverForzarAdmin)) return;

        if (!resolverForzarAdmin(req)
            && await mozosBloqueanEliminarParaLlevarSinPago()
            && comandaParaLlevarAntesDePagar(comandaCheck)) {
            return res.status(403).json({ message: MENSAJE_PARA_LLEVAR_SIN_PAGO });
        }

        const indicesValidosPre = platosAEliminar
            .map((idx) => parseInt(idx, 10))
            .filter((index) => !Number.isNaN(index) && index >= 0 && index < comandaCheck.platos.length);

        // Cocina con permiso puede anular platos ya tomados; mozos siguen bloqueados.
        if (sourceApp !== 'cocina') {
            const validacionTomada = await validarEdicionMozoPermitida(comandaCheck, {
                forzarAdmin: forzarAdmin === true || resolverForzarAdmin(req),
                indicesPlatos: indicesValidosPre,
                verificarComandaCompleta: true
            });
            if (!validacionTomada.permitido) {
                return responderBloqueoCocina(res, validacionTomada);
            }
        }
        
        // 2. Validar que los índices sean válidos
        const indicesValidos = platosAEliminar.filter(idx => {
            const index = parseInt(idx);
            return !isNaN(index) && index >= 0 && index < comandaCheck.platos.length;
        });
        
        if (indicesValidos.length === 0) {
            return res.status(400).json({ message: 'Índices de platos inválidos' });
        }

        const indicesNumEliminar = indicesValidos.map((idx) => parseInt(idx, 10)).filter((n) => !Number.isNaN(n));
        const qtyAEliminar = mapaCantidadesAEliminar(req.body);
        const planDeIndice = (index) => planBajaLinea({
            cantidadLinea: comandaCheck.cantidades?.[index] || 1,
            cantidadQuitar: qtyAEliminar.has(index) ? qtyAEliminar.get(index) : null,
        });
        // Permiso de cocina: "eliminar comanda" solo si esta acción no dejaría ningún plato, en cualquier estado.
        const eliminaComanda = seleccionVaciaLaComanda(
            comandaCheck.platos,
            indicesNumEliminar,
            (index) => planDeIndice(index).bajaTotal
        );

        if (sourceApp === 'cocina') {
            if (eliminaComanda) {
                if (!(await asegurarPermisoCocina(req, 'eliminar-comandas-cocina'))) {
                    return res.status(403).json({
                        message: 'No tiene permiso para eliminar la comanda. Seleccione menos platos o pida el permiso Eliminar comanda.'
                    });
                }
            } else if (!(await asegurarPermisoCocina(req, 'eliminar-platos-cocina'))) {
                return res.status(403).json({ message: 'No tiene permiso para eliminar platos desde cocina' });
            }
        }
        
        // Validación: RECHAZAR solo platos en "entregado". Permitir pedido, en_espera, recoger.
        // Si forzarAdmin es true, permitir eliminar platos entregados (para panel admin).
        // Índices ya eliminados/anulados se omiten (el panel manda todas las filas tachadas,
        // incluidas las que ya estaban eliminadas al abrir el modal).
        const platosInvalidos = [];
        const platosEntregadosAEliminar = [];
        const indicesYaEliminados = [];
        const indicesAProcesar = [];
        indicesValidos.forEach(idx => {
            const index = parseInt(idx);
            const platoItem = comandaCheck.platos[index];
            if (!platoItem) {
                platosInvalidos.push(`Índice ${index} no existe`);
            } else if (platoItem.eliminado || platoItem.anulado) {
                indicesYaEliminados.push(index);
            } else {
                const estado = (platoItem.estado || '').toLowerCase();
                if (estado === 'entregado') {
                    if (forzarAdmin) {
                        // Admin puede eliminar platos entregados, lo registramos para auditoría
                        platosEntregadosAEliminar.push(index);
                        indicesAProcesar.push(index);
                    } else {
                        platosInvalidos.push('No se puede eliminar este plato porque ya fue entregado al cliente. Para devoluciones use el flujo de reembolsos.');
                    }
                } else {
                    indicesAProcesar.push(index);
                }
            }
        });
        if (platosInvalidos.length > 0) {
            return res.status(400).json({ 
                message: 'Algunos platos no pueden ser eliminados',
                detalles: platosInvalidos
            });
        }
        if (indicesAProcesar.length === 0) {
            return res.json({
                message: indicesYaEliminados.length
                    ? 'Los platos ya estaban eliminados'
                    : 'No hay platos nuevos para eliminar',
                platosEliminados: [],
                yaEliminados: indicesYaEliminados,
                comandaEliminadaCompleta: false,
                platosRestantes: (comandaCheck.platos || []).filter((p) => p && p.eliminado !== true && p.anulado !== true).length
            });
        }
        
        // 4. Obtener snapshot antes de eliminar para auditoría y calcular total
        const platoModel = require('../database/models/plato.model');
        const platosEliminadosData = [];
        let totalEliminado = 0;
        
        indicesAProcesar.forEach(idx => {
            const index = parseInt(idx, 10);
            const platoItem = comandaCheck.platos[index];
            const plato = platoItem.plato || platoItem;
            const plan = planDeIndice(index);
            const precio = plato?.precio || 0;
            const subtotal = precio * plan.quitar;
            totalEliminado += subtotal;
            
            platosEliminadosData.push({
                index: index,
                platoId: platoItem.platoId,
                nombre: plato?.nombre || 'Plato desconocido',
                cantidad: plan.quitar,
                cantidadOriginal: plan.total,
                cantidadFinal: plan.restante,
                bajaTotal: plan.bajaTotal,
                precioUnit: precio,
                subtotal: subtotal,
                estado: platoItem.estado
            });
        });
        
        // Enriquecer platosEliminadosData para auditoría y desperdicio
        platosEliminadosData.forEach(platoData => {
            platoData.eliminadoPor = usuarioId;
            platoData.eliminadoAt = new Date();
            platoData.razon = motivo.trim();
            const estadoLower = (platoData.estado || '').toLowerCase();
            platoData.generoDesperdicio = estadoLower === 'recoger' || estadoLower === 'entregado';
        });
        
        const comandaActualizar = await comandaModel.findById(id);
        if (!comandaActualizar) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }
        const idAntes = comandaActualizar._id.toString();
        const ahora = new Date();
        await comandaActualizar.populate([
            { path: 'platos.plato' },
            { path: 'mozos' },
            { path: 'mesas' },
        ]);
        const datosAntes = datosTicketVivos(comandaActualizar);
        
        // Línea completa: soft-delete. Cantidad menor: queda el resto y se reimprime el ticket.
        indicesAProcesar.forEach(idx => {
            const index = parseInt(idx, 10);
            const platoItem = comandaActualizar.platos[index];
            const info = platosEliminadosData.find((p) => p.index === index);
            if (!platoItem || platoItem.eliminado || platoItem.anulado || !info) return;
            if (!info.bajaTotal) {
                comandaActualizar.cantidades[index] = info.cantidadFinal;
                return;
            }
            const estado = (platoItem.estado || '').toLowerCase();
            platoItem.eliminado = true;
            platoItem.eliminadoPor = usuarioId;
            platoItem.eliminadoPorNombre = actor.usuarioNombre || null;
            platoItem.eliminadoAt = ahora;
            platoItem.eliminadoRazon = motivo.trim();
            platoItem.estadoAlEliminar = platoItem.estado || null;
            platoItem.generoDesperdicio = estado === 'recoger' || estado === 'entregado';
        });
        comandaActualizar.markModified('cantidades');

        if (!Array.isArray(comandaActualizar.historialPlatos)) {
            comandaActualizar.historialPlatos = [];
        }
        platosEliminadosData.forEach(platoData => {
            const original = platoData.cantidadOriginal ?? platoData.cantidad;
            const final = platoData.bajaTotal ? 0 : platoData.cantidadFinal;
            const quitadas = platoData.cantidad;
            const detalleBaja = platoData.bajaTotal
                ? `Se eliminaron ${quitadas} ${platoData.nombre}.`
                : `Se eliminaron ${quitadas} ${platoData.nombre} (había ${original}, quedan ${final}).`;
            comandaActualizar.historialPlatos.push({
                platoId: platoData.platoId,
                lineaIndex: platoData.index,
                nombreOriginal: platoData.nombre,
                cantidadOriginal: original,
                cantidadFinal: final,
                cantidadEliminada: quitadas,
                estado: 'eliminado',
                timestamp: ahora,
                usuario: usuarioId,
                usuarioNombre: actor.usuarioNombre,
                motivo: `${detalleBaja} ${motivo.trim()}`
            });
        });
        
        // La comanda se cancela solo si, ya aplicado el cambio, no queda ningún plato (cualquier estado).
        const eliminaComandaCompleta = !(comandaActualizar.platos || []).some((p) => platoSigueEnComanda(p));
        const todosEliminadosEranPedido = !platosEliminadosData.some(p => p.generoDesperdicio);
        
        if (eliminaComandaCompleta) {
            comandaActualizar.IsActive = false;
            comandaActualizar.eliminada = true;
            comandaActualizar.status = 'cancelado';
            comandaActualizar.fechaEliminacion = ahora;
            comandaActualizar.motivoEliminacion = motivo.trim();
            comandaActualizar.eliminadaPor = usuarioId;
            comandaActualizar.eliminadaPorNombre = actor.usuarioNombre || null;
            if (todosEliminadosEranPedido) {
                console.log(`Comanda #${comandaActualizar.comandaNumber} eliminada porque no quedó ningún plato.`);
            }
        }
        
        const mesaId = comandaActualizar.mesas?._id || comandaActualizar.mesas;
        
        comandaActualizar.version = (comandaActualizar.version || 1) + 1;
        const quedanPlatos = (comandaActualizar.platos || []).some((p) => platoSigueEnComanda(p));
        let ticketsBaja = null;
        if (!eliminaComandaCompleta && quedanPlatos && await bajaPlatoLetrasActiva()) {
            ticketsBaja = registrarParejaBaja(comandaActualizar, {
                datosAntes,
                usuario: actor.usuarioNombre,
                motivo: motivo.trim(),
            });
        } else {
            bumpRevisionTicketOnDoc(comandaActualizar);
        }
        await comandaActualizar.save();

        if (eliminaComandaCompleta) {
            try {
                const { desactivarBouchersDeComanda } = require('../repository/boucher.repository');
                await desactivarBouchersDeComanda(id);
            } catch (boucherErr) {
                logger.warn('[ELIMINAR PLATOS] Error archivando bouchers', { error: boucherErr.message });
            }
            try {
                await anularTicketsPendientesComanda(id, motivo.trim(), {
                    comandaNumber: comandaActualizar.comandaNumber
                });
            } catch (ticketErr) {
                logger.warn('[ELIMINAR PLATOS] No se pudieron anular tickets de la comanda', { error: ticketErr.message });
            }
        } else {
            try {
                const { sincronizarDescuentoTicketsComanda } = require('../utils/descuentoTicketsComanda');
                await sincronizarDescuentoTicketsComanda(comandaActualizar);
            } catch (syncErr) {
                logger.warn('[ELIMINAR PLATOS] No se pudo sincronizar tickets/bouchers', { error: syncErr.message });
            }
        }
        
        if (eliminaComandaCompleta && mesaId) {
            try {
                await recalcularEstadoMesa(mesaId);
                console.log(`[ELIMINAR PLATOS] Estado de mesa ${mesaId} recalculado tras eliminación automática de comanda.`);
            } catch (err) {
                console.warn('[ELIMINAR PLATOS] Error recalculando estado de mesa:', err.message);
            }
        }
        
        if (!eliminaComandaCompleta) {
            await recalcularEstadoComandaPorPlatos(id);
        }
        
        const idDespues = comandaActualizar._id.toString();
        console.log(`[ELIMINAR PLATOS] ID después de save: ${idDespues}`);
        
        if (idAntes !== idDespues) {
            console.error(`❌ [ELIMINAR PLATOS] ERROR CRÍTICO: ID cambió después de save!`);
            console.error(`   Antes: ${idAntes}`);
            console.error(`   Después: ${idDespues}`);
            // No lanzar error, pero registrar para debugging
            // El ID no debería cambiar nunca en MongoDB
        } else {
            console.log(`✅ [ELIMINAR PLATOS] ID verificado correctamente (no cambió)`);
        }
        
        // 9. Obtener comanda completa actualizada para respuesta
        const comandaCompleta = await comandaModel.findById(id)
            .populate({
                path: "mozos",
            })
            .populate({
                path: "mesas",
                populate: {
                    path: "area"
                }
            })
            .populate({
                path: "cliente"
            })
            .populate({
                path: "platos.plato",
                model: "platos"
            });
        
        // 10. Determinar acción de auditoría según el estado de los platos eliminados
        const estadosPlatosEliminados = indicesAProcesar.map(idx => {
            const index = parseInt(idx, 10);
            const platoItem = comandaCheck.platos[index];
            return platoItem?.estado?.toLowerCase() || "";
        });
        const tieneRecoger = estadosPlatosEliminados.some(e => e === "recoger");
        const accionAuditoria = tieneRecoger ? 'ELIMINAR_PLATO_RECOGER' : 'ELIMINAR_PLATO_COMANDA';
        
        // 11. Registrar auditoría
        req.auditoria = {
            accion: accionAuditoria,
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: comandaCheck.mesas?._id || comandaCheck.mesas,
            comandaId: id,
            motivo: motivo.trim(),
            platosEliminados: platosEliminadosData,
            totalEliminado: totalEliminado,
            comandaNumber: comandaCheck.comandaNumber,
            ip: req.ip,
            deviceId: req.headers['device-id'] || req.headers['x-device-id']
        };
        
        const metadataAdicional = {
            comandaNumber: comandaCheck.comandaNumber,
            mesaId: comandaCheck.mesas?._id || comandaCheck.mesas,
            mesaNum: comandaCheck.mesas?.nummesa || null,
            platosEliminados: platosEliminadosData,
            totalEliminado: totalEliminado,
            cantidadPlatos: platosEliminadosData.length,
            sourceApp: sourceApp || 'api'
        };
        
        req.auditoria.metadata = { ...req.auditoria.metadata, ...metadataAdicional };
        
        const snapshotAntes = {
            platos: indicesAProcesar.map(idx => {
                const index = parseInt(idx, 10);
                const platoItem = comandaCheck.platos[index];
                const plato = platoItem.plato || platoItem;
                return {
                    index: index,
                    nombre: plato?.nombre || 'Plato desconocido',
                    cantidad: comandaCheck.cantidades?.[index] || 1,
                    estado: platoItem.estado,
                    eliminado: false
                };
            })
        };
        
        const snapshotDespues = {
            platos: indicesAProcesar.map(idx => {
                const index = parseInt(idx, 10);
                const platoItem = comandaCheck.platos[index];
                const plato = platoItem.plato || platoItem;
                const info = platosEliminadosData.find((p) => p.index === index);
                const bajaTotal = info ? info.bajaTotal !== false : true;
                return {
                    index: index,
                    nombre: plato?.nombre || 'Plato desconocido',
                    cantidad: bajaTotal ? 0 : (info?.cantidadFinal ?? 0),
                    cantidadEliminada: info?.cantidad ?? 0,
                    cantidadOriginal: info?.cantidadOriginal ?? null,
                    estado: platoItem.estado,
                    eliminado: true,
                    bajaParcial: !bajaTotal,
                    eliminadoRazon: motivo.trim(),
                    eliminadoAt: new Date()
                };
            })
        };

        const detalleEliminacion = platosEliminadosData.map((p) => (
            p.bajaTotal
                ? `Se eliminaron ${p.cantidad} ${p.nombre}`
                : `Se eliminaron ${p.cantidad} ${p.nombre} (había ${p.cantidadOriginal}, quedan ${p.cantidadFinal})`
        )).join('. ');
        const motivoAuditoria = `${detalleEliminacion}. Motivo: ${motivo.trim()}`;
        
        // Registrar auditoría (registrarAuditoria ya guarda en auditoriaAcciones, no duplicar)
        // La baja parcial (5 → 3) también es eliminación de platos: cantidad = unidades quitadas.
        req.auditoria.platosEliminados = platosEliminadosData;
        req.auditoria.totalEliminado = totalEliminado;
        req.auditoria.cantidadPlatos = platosEliminadosData.reduce((s, p) => s + (Number(p.cantidad) || 0), 0);
        req.auditoria.motivo = motivoAuditoria;
        metadataAdicional.cantidadPlatos = req.auditoria.cantidadPlatos;
        metadataAdicional.motivo = motivoAuditoria;
        metadataAdicional.bajaParcial = platosEliminadosData.some((p) => p.bajaTotal === false);
        req.auditoria.metadata = { ...req.auditoria.metadata, ...metadataAdicional };
        
        await registrarAuditoria(req, snapshotAntes, snapshotDespues, motivoAuditoria);
        
        // 12. Emitir eventos Socket.io
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(comandaCompleta._id);
        }
        
        if (global.io) {
            const cocinaNamespace = global.io.of('/cocina');
            const mozosNamespace = global.io.of('/mozos');
            const fecha = require('moment-timezone')(comandaCompleta.createdAt).tz("America/Lima").format('YYYY-MM-DD');
            const roomName = `fecha-${fecha}`;
            const timestamp = require('moment-timezone')().tz('America/Lima').toISOString();
            
            const eventData = {
                comandaId: comandaCompleta._id,
                comanda: comandaCompleta,
                platosEliminados: platosEliminadosData,
                motivo: motivo.trim(),
                mozoId: usuarioId,
                socketId: 'server',
                timestamp: timestamp
            };
            
            cocinaNamespace.to(roomName).emit('plato-actualizado', eventData);
            cocinaNamespace.to(roomName).emit('comanda-actualizada', eventData);
            mozosNamespace.emit('plato-actualizado', eventData);
            mozosNamespace.emit('comanda-actualizada', eventData);
            
            // Notificación urgente a cocina cuando se eliminaron platos ya listos (recoger) para que detengan preparación
            const platosConDesperdicio = platosEliminadosData.filter(p => p.generoDesperdicio);
            if (platosConDesperdicio.length > 0) {
                cocinaNamespace.to(roomName).emit('plato-cancelado-urgente', {
                    comandaId: comandaCompleta._id,
                    comandaNumber: comandaCompleta.comandaNumber,
                    platos: platosConDesperdicio.map(p => ({ nombre: p.nombre, motivo: motivo.trim() })),
                    motivo: motivo.trim(),
                    timestamp,
                    urgencia: true
                });
            }
        }
        
        if (eliminaComandaCompleta && global.emitComandaEliminada) {
            await global.emitComandaEliminada(id);
        }
        
        console.log(`✅ Platos eliminados (soft) de comanda #${comandaCompleta.comandaNumber}: ${indicesAProcesar.length} plato(s)`);
        console.log(`[ELIMINAR PLATOS] Response preparado:`, {
            comandaId: comandaCompleta._id.toString(),
            mismoID: idAntes === comandaCompleta._id.toString(),
            comandaEliminadaCompleta: eliminaComandaCompleta,
            platosEliminados: indicesAProcesar.length,
            yaEliminados: indicesYaEliminados.length,
            platosRestantes: comandaCompleta.platos.length
        });
        
        const platosRestantesCount = (comandaCompleta.platos || []).filter(p => p.eliminado !== true).length;
        res.json({
            message: 'Platos eliminados exitosamente',
            comanda: comandaCompleta,
            platosEliminados: platosEliminadosData,
            totalEliminado: totalEliminado,
            comandaEliminadaCompleta: eliminaComandaCompleta || false,
            ticketsBaja: ticketsBaja || null,
            ...(eliminaComandaCompleta ? {
              ticketAnulacion: ticketAnulacionPayload(comandaCompleta, {
                usuario: actor.usuarioNombre,
                motivo: motivo.trim(),
                hora: comandaCompleta.fechaEliminacion,
              }),
            } : {}),
            platosRestantes: platosRestantesCount,
            idVerificado: idAntes === comandaCompleta._id.toString()
        });
        
    } catch (error) {
        console.error('❌ Error al eliminar platos de comanda:', error);
        logger.error('Error en PUT /comanda/:id/eliminar-platos', {
            id,
            error: error.message,
            stack: error.stack
        });
        handleError(error, res, logger);
    }
});

/**
 * ✅ NUEVO ENDPOINT: Anular plato individual desde cocina
 * PUT /api/comanda/:id/anular-plato/:platoIndex
 */
router.put('/comanda/:id/anular-plato/:platoIndex', async (req, res) => {
    const { id, platoIndex } = req.params;
    const { motivo, observaciones, forzarAdmin } = req.body;
    const actor = resolverActorAuditoria(req);
    const usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;
    const sourceApp = req.body.sourceApp || req.headers['x-source-app'] || 'cocina';
    const deviceId = req.body.deviceId || req.headers['x-device-id'] || null;

    // Validar que el motivo sea obligatorio
    if (!motivo || motivo.trim() === '') {
        return res.status(400).json({ 
            message: 'El motivo de anulación es obligatorio' 
        });
    }

    // Motivos válidos
    const motivosValidos = ['producto_roto', 'insumo_agotado', 'error_preparacion', 'cliente_cancelo', 'otro'];
    if (!motivosValidos.includes(motivo)) {
        return res.status(400).json({ 
            message: `Motivo inválido. Debe ser uno de: ${motivosValidos.join(', ')}` 
        });
    }

    try {
        const resultado = await anularPlato(
            id, 
            platoIndex, 
            motivo, 
            observaciones || '', 
            usuarioId, 
            sourceApp,
            actor.usuarioNombre || ''
        );

        // Registrar auditoría
        req.auditoria = {
            accion: 'PLATO_ANULADO_COCINA',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: resultado.comanda.mesas?._id || resultado.comanda.mesas,
            comandaId: id,
            motivo: motivo + (observaciones ? ` - ${observaciones}` : ''),
            platoAnulado: resultado.platoAnulado,
            comandaNumber: resultado.comanda.comandaNumber,
            ip: req.ip,
            deviceId: deviceId,
            metadata: {
                tipoAnulacion: motivo,
                estadoAlAnular: resultado.platoAnulado.estadoAlAnular,
                sourceApp
            }
        };

        const snapshotAntes = {
            platoId: resultado.platoAnulado.platoId,
            nombre: resultado.platoAnulado.nombre,
            estado: resultado.platoAnulado.estadoAlAnular,
            anulado: false
        };

        const snapshotDespues = {
            platoId: resultado.platoAnulado.platoId,
            nombre: resultado.platoAnulado.nombre,
            estado: resultado.platoAnulado.estadoAlAnular,
            anulado: true,
            anuladoRazon: motivo,
            tipoAnulacion: motivo
        };

        await registrarAuditoria(req, snapshotAntes, snapshotDespues, motivo);

        // Emitir evento Socket.io
        if (global.emitPlatoAnulado) {
            await global.emitPlatoAnulado(id, resultado.platoAnulado);
        }

        // También emitir comanda-actualizada para sincronización general
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }

        logger.info(`✅ Plato anulado desde ${sourceApp}`, {
            comandaNumber: resultado.comanda.comandaNumber,
            platoNombre: resultado.platoAnulado.nombre,
            motivo,
            usuarioId
        });

        const vacia = !(resultado.comanda?.platos || []).some((p) => p && p.eliminado !== true && p.anulado !== true);
        res.json({
            message: 'Plato anulado exitosamente',
            ...resultado,
            comandaEliminadaCompleta: vacia,
            ...(vacia ? {
              ticketAnulacion: ticketAnulacionPayload(resultado.comanda, {
                usuario: actor.usuarioNombre,
                motivo: motivo + (observaciones ? ` - ${observaciones}` : ''),
                hora: new Date(),
              }),
            } : {}),
        });

    } catch (error) {
        logger.error('Error en PUT /comanda/:id/anular-plato/:platoIndex', {
            id,
            platoIndex,
            error: error.message,
            stack: error.stack
        });
        
        // Si es intento de anular comanda pagada, registrar en auditoría
        if (error.message.includes('ya pagada')) {
            req.auditoria = {
                accion: 'INTENTO_ANULACION_COMANDA_PAGADA',
                entidadId: id,
                entidadTipo: 'comanda',
                usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
                motivo: `Intento fallido: ${error.message}`,
                ip: req.ip,
                deviceId
            };
            await registrarAuditoria(req, null, null, 'Intento de anulación en comanda pagada');
        }
        
        const statusCode = error.statusCode || 400;
        res.status(statusCode).json({ message: error.message });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Anular toda la comanda desde cocina
 * PUT /api/comanda/:id/anular-todo
 */
router.put('/comanda/:id/anular-todo', async (req, res) => {
    const { id } = req.params;
    const { motivo, observaciones } = req.body;
    const actor = resolverActorAuditoria(req);
    const usuarioId = actor.usuario || req.userId || req.body?.usuarioId || req.headers['x-user-id'] || null;
    const sourceApp = req.body.sourceApp || req.headers['x-source-app'] || 'cocina';
    const deviceId = req.body.deviceId || req.headers['x-device-id'] || null;

    // Validar que el motivo sea obligatorio
    if (!motivo || motivo.trim() === '') {
        return res.status(400).json({ 
            message: 'El motivo de anulación es obligatorio' 
        });
    }

    // Motivos válidos
    const motivosValidos = ['producto_roto', 'insumo_agotado', 'error_preparacion', 'cliente_cancelo', 'otro'];
    if (!motivosValidos.includes(motivo)) {
        return res.status(400).json({ 
            message: `Motivo inválido. Debe ser uno de: ${motivosValidos.join(', ')}` 
        });
    }

    try {
        const resultado = await anularComandaCompleta(
            id, 
            motivo, 
            observaciones || '', 
            usuarioId, 
            sourceApp
        );

        // Registrar auditoría
        req.auditoria = {
            accion: 'COMANDA_ANULADA_COCINA',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: resultado.mesaId,
            comandaId: id,
            motivo: motivo + (observaciones ? ` - ${observaciones}` : ''),
            platosAnulados: resultado.platosAnulados,
            totalAnulado: resultado.totalAnulado,
            comandaNumber: resultado.comandaNumber,
            ip: req.ip,
            deviceId: deviceId,
            metadata: {
                tipoAnulacion: motivo,
                cantidadPlatos: resultado.platosAnulados.length,
                totalAnulado: resultado.totalAnulado,
                sourceApp
            }
        };

        await registrarAuditoria(req, { comandaNumber: resultado.comandaNumber }, resultado, motivo);

        // Emitir evento Socket.io
        if (global.emitComandaAnulada) {
            await global.emitComandaAnulada(id, resultado.motivoGeneral);
        }

        // También emitir comanda-actualizada para sincronización general
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }

        logger.info(`✅ Comanda anulada completamente desde ${sourceApp}`, {
            comandaNumber: resultado.comandaNumber,
            cantidadPlatos: resultado.platosAnulados.length,
            totalAnulado: resultado.totalAnulado,
            motivo,
            usuarioId
        });

        res.json({
            message: 'Comanda anulada completamente',
            ...resultado
        });

    } catch (error) {
        logger.error('Error en PUT /comanda/:id/anular-todo', {
            id,
            error: error.message,
            stack: error.stack
        });
        
        const statusCode = error.statusCode || 400;
        res.status(statusCode).json({ message: error.message });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Aplicar descuento a una comanda
 * PUT /api/comanda/:id/descuento
 * Solo usuarios con rol 'admin' o 'supervisor' pueden aplicar descuentos
 * Body: { descuento: number (0-100), motivo: string, usuarioId: string, usuarioRol: string }
 */
router.put('/comanda/:id/descuento', async (req, res) => {
    const { id } = req.params;
    const { descuento, monto, motivo, usuarioId, usuarioRol } = req.body;
    const actor = resolverActorAuditoria(req);
    const sourceApp = req.body.sourceApp || req.headers['x-source-app'] || 'api';
    const deviceId = req.body.deviceId || req.headers['x-device-id'] || null;

    try {
        // Validar que el ID sea válido
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de comanda inválido' });
        }

        // Obtener snapshot antes del descuento para auditoría
        const comandaAntes = await comandaModel.findById(id)
            .populate('platos.plato')
            .populate('mozos')
            .populate('mesas')
            .lean();

        if (!comandaAntes) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        // Calcular total antes del descuento
        let totalAntes = 0;
        for (let i = 0; i < comandaAntes.platos.length; i++) {
            const platoItem = comandaAntes.platos[i];
            if (platoItem.eliminado || platoItem.anulado) continue;
            const cantidad = comandaAntes.cantidades?.[i] || 1;
            const precio = platoItem.plato?.precio || 0;
            totalAntes += precio * cantidad;
        }

        const rolBody = String(usuarioRol || '').toLowerCase();
        const autorizadoDescuento = (await asegurarPermisoCocina(req, 'aplicar-descuentos'))
            || rolBody === 'admin'
            || rolBody === 'supervisor';
        if (!autorizadoDescuento) {
            return res.status(403).json({ message: 'No autorizado para aplicar descuentos' });
        }

        // comandas.html descuenta cualquier mesa e imprime caja + ticket.
        // La mesa especial solo limita el descuento que manda la app de mozos.
        if (String(sourceApp).toLowerCase() === 'mozos') {
            const { rechazoDescuentoAdmin, identidadDesdeReq } = require('../utils/mesaEspecial');
            const actorDesc = identidadDesdeReq(req);
            const rolDesc = actorDesc?.rol || '';
            const mesaDesc = comandaAntes.mesas && typeof comandaAntes.mesas === 'object'
                ? comandaAntes.mesas
                : null;
            const rechazoMesaDesc = rechazoDescuentoAdmin(mesaDesc, rolDesc);
            if (rechazoMesaDesc) {
                return res.status(rechazoMesaDesc.statusCode).json({ message: rechazoMesaDesc.message });
            }
        }

        // Aplicar descuento
        const resultado = await aplicarDescuento(id, descuento, motivo, usuarioId, usuarioRol, { monto, autorizado: true });

        // Registrar auditoría
        req.auditoria = {
            accion: 'DESCUENTO_COMANDA',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: resultado.comanda.mesas?._id || resultado.comanda.mesas,
            comandaId: id,
            motivo: (motivo && String(motivo).trim()) ? String(motivo).trim().slice(0, 200) : null,
            descuento: descuento,
            comandaNumber: resultado.comanda.comandaNumber,
            ip: req.ip,
            deviceId: deviceId,
            metadata: {
                descuentoPorcentaje: resultado.descuentoAplicado.porcentaje,
                descuentoMonto: resultado.descuentoAplicado.montoDescuento,
                motivoDescuento: motivo,
                totalAntes: totalAntes,
                totalDespues: resultado.descuentoAplicado.totalCalculado,
                montoAhorro: resultado.descuentoAplicado.montoDescuento,
                aplicadoPor: usuarioId,
                rolUsuario: usuarioRol,
                sourceApp
            }
        };

        const snapshotAntes = {
            comandaNumber: comandaAntes.comandaNumber,
            total: totalAntes,
            descuento: comandaAntes.descuento || 0
        };

        const snapshotDespues = {
            comandaNumber: resultado.comanda.comandaNumber,
            total: resultado.descuentoAplicado.totalCalculado,
            descuento: resultado.descuentoAplicado.porcentaje,
            motivoDescuento: motivo,
            montoDescuento: resultado.descuentoAplicado.montoDescuento
        };

        const motivoAud = (motivo && String(motivo).trim()) ? String(motivo).trim().slice(0, 200) : null;
        await registrarAuditoria(req, snapshotAntes, snapshotDespues, motivoAud);

        // Emitir evento Socket.io
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }

        logger.info(`✅ Descuento aplicado a comanda`, {
            comandaId: id,
            comandaNumber: resultado.comanda.comandaNumber,
            descuento: descuento,
            motivo: motivo?.substring(0, 50),
            usuarioId,
            usuarioRol,
            totalAntes,
            totalDespues: resultado.descuentoAplicado.totalCalculado
        });

        res.json({
            message: 'Descuento aplicado exitosamente',
            comanda: resultado.comanda,
            descuentoAplicado: resultado.descuentoAplicado
        });

    } catch (error) {
        logger.error('Error en PUT /comanda/:id/descuento', {
            id,
            error: error.message,
            stack: error.stack
        });
        
        const statusCode = error.statusCode || 400;
        res.status(statusCode).json({ 
            message: error.message,
            error: 'ERROR_DESCUENTO'
        });
    }
});

/**
 * ✅ NUEVO ENDPOINT: Eliminar descuento de una comanda
 * DELETE /api/comanda/:id/descuento
 * Solo usuarios con rol 'admin' o 'supervisor' pueden eliminar descuentos
 * Body: { usuarioId: string, usuarioRol: string, motivoEliminacion: string }
 */
router.delete('/comanda/:id/descuento', async (req, res) => {
    const { id } = req.params;
    const { usuarioId, usuarioRol, motivoEliminacion } = req.body;
    const actor = resolverActorAuditoria(req);
    const sourceApp = req.body.sourceApp || req.headers['x-source-app'] || 'api';
    const deviceId = req.body.deviceId || req.headers['x-device-id'] || null;

    try {
        // Validar que el ID sea válido
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de comanda inválido' });
        }

        const rolBody = String(usuarioRol || '').toLowerCase();
        const autorizadoDescuento = (await asegurarPermisoCocina(req, 'aplicar-descuentos'))
            || rolBody === 'admin'
            || rolBody === 'supervisor';
        if (!autorizadoDescuento) {
            return res.status(403).json({
                message: 'No autorizado. Se requiere permiso para quitar descuentos.'
            });
        }

        // Obtener comanda
        const comanda = await comandaModel.findById(id)
            .populate('platos.plato')
            .populate('mozos')
            .populate('mesas');

        if (!comanda) {
            return res.status(404).json({ message: 'Comanda no encontrada' });
        }

        // Verificar que tenga descuento
        if (!comanda.descuento || comanda.descuento === 0) {
            return res.status(400).json({ message: 'Esta comanda no tiene descuento aplicado' });
        }

        // Guardar valores para auditoría
        const descuentoAnterior = comanda.descuento;
        const motivoAnterior = comanda.motivoDescuento;
        const montoDescuentoAnterior = comanda.montoDescuento;

        // Calcular nuevo total sin descuento
        let subtotalActual = 0;
        for (let i = 0; i < comanda.platos.length; i++) {
            const platoItem = comanda.platos[i];
            if (platoItem.eliminado || platoItem.anulado) continue;
            const cantidad = comanda.cantidades?.[i] || 1;
            // v3.0: usar precioUnitario snapshot (incluye extras) si está disponible
            const precio = platoItem.precioUnitario != null
              ? Number(platoItem.precioUnitario)
              : (platoItem.plato?.precio || platoItem.precio || 0);
            subtotalActual += precio * cantidad;
        }

        const calculosPrecios = require('../utils/calculosPrecios');
        const configMoneda = await calculosPrecios.getConfigMonedaCached();
        const nuevoTotal = calculosPrecios.calcularTotales(subtotalActual, configMoneda).total;
        const datosAntesDescuento = datosTicketVivos(comanda);

        // Eliminar descuento
        comanda.descuento = 0;
        comanda.motivoDescuento = null;
        comanda.descuentoAplicadoPor = null;
        comanda.descuentoAplicadoAt = null;
        comanda.montoDescuento = 0;
        comanda.descuentoMontoFijo = null;
        comanda.totalSinDescuento = nuevoTotal;
        comanda.totalCalculado = nuevoTotal;
        comanda.precioTotal = subtotalActual;
        comanda.version = (comanda.version || 1) + 1;
        comanda.updatedAt = require('moment-timezone')().tz("America/Lima").toDate();
        if (await bajaPlatoLetrasActiva()) {
            registrarLetraRestantes(comanda, {
                datosAntes: datosAntesDescuento,
                usuario: actor.usuarioNombre,
                motivo: motivoEliminacion || 'Descuento eliminado',
            });
        } else {
            bumpRevisionTicketOnDoc(comanda);
        }

        await comanda.save();

        try {
            const { sincronizarDescuentoTicketsComanda } = require('../utils/descuentoTicketsComanda');
            await sincronizarDescuentoTicketsComanda(comanda);
        } catch (syncErr) {
            logger.warn('No se pudo sincronizar quitar descuento a tickets', { error: syncErr.message });
        }

        // Registrar auditoría
        req.auditoria = {
            accion: 'ELIMINAR_DESCUENTO_COMANDA',
            entidadId: id,
            entidadTipo: 'comanda',
            usuario: usuarioId,
            usuarioNombre: actor.usuarioNombre,
            mesaId: comanda.mesas?._id || comanda.mesas,
            comandaId: id,
            comandaNumber: comanda.comandaNumber,
            motivo: motivoEliminacion || 'Descuento eliminado',
            ip: req.ip,
            deviceId: deviceId,
            metadata: {
                descuentoEliminado: descuentoAnterior,
                motivoDescuentoAnterior: motivoAnterior,
                montoDescuentoAnterior: montoDescuentoAnterior,
                nuevoTotal: nuevoTotal,
                aplicadoPor: usuarioId,
                rolUsuario: usuarioRol,
                sourceApp
            }
        };

        const snapshotAntes = {
            comandaNumber: comanda.comandaNumber,
            descuentoEliminado: descuentoAnterior,
            motivoDescuento: motivoAnterior,
            montoDescuento: montoDescuentoAnterior
        };

        const snapshotDespues = {
            comandaNumber: comanda.comandaNumber,
            descuento: 0,
            nuevoTotal: nuevoTotal
        };

        await registrarAuditoria(req, snapshotAntes, snapshotDespues, motivoEliminacion || 'Descuento eliminado');

        // Emitir evento Socket.io
        if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(id);
        }

        logger.info(`✅ Descuento eliminado de comanda`, {
            comandaId: id,
            comandaNumber: comanda.comandaNumber,
            descuentoAnterior,
            nuevoTotal,
            usuarioId,
            usuarioRol
        });

        res.json({
            message: 'Descuento eliminado exitosamente',
            comanda: comanda.toObject(),
            descuentoEliminado: {
                porcentaje: descuentoAnterior,
                motivo: motivoAnterior,
                monto: montoDescuentoAnterior
            }
        });

    } catch (error) {
        logger.error('Error en DELETE /comanda/:id/descuento', {
            id,
            error: error.message,
            stack: error.stack
        });
        
        const statusCode = error.statusCode || 400;
        res.status(statusCode).json({ 
            message: error.message,
            error: 'ERROR_ELIMINAR_DESCUENTO'
        });
    }
});

module.exports = router;