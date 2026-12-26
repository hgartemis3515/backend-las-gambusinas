const comandaModel = require("../database/models/comanda.model");
const mesasModel = require("../database/models/mesas.model");
const platoModel = require("../database/models/plato.model");
const HistorialComandas = require("../database/models/historialComandas.model");
const pedidoModel = require("../database/models/pedido.model");
const logger = require('../utils/logger');
const { AppError } = require('../utils/errorHandler');
const { rechazoOtroMozo, comandaDuena, idMozo, mozoEstaEnComandas } = require('../utils/accesoMesaMozo');
const { rechazoUsoMesaEspecial } = require('../utils/mesaEspecial');
const { parseHexColor } = require('../utils/hexColor');
const moment = require('moment-timezone');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

// FASE 5: Redis Cache para comandas activas
const redisCache = require('../utils/redisCache');
const { bumpRevisionTicketOnDoc } = require('../utils/revisionTicket');
const { datosTicketVivos, registrarParejaBaja, registrarLetraRestantes, bajaPlatoLetrasActiva } = require('../utils/historialLetrasTicket');
const calculosPrecios = require('../utils/calculosPrecios');
const { calcularTotalesConDescuento, comandaTieneDescuento } = require('../utils/descuentoComanda');
const {
  enriquecerComplementosConPrecio,
  calcularPrecioUnitarioConComplementos,
  calcularResumenComplementos,
  overlayPronombresEnComandas
} = require('../utils/precioComplementos');
const { expandirPlatosPorVariante, MAX_NOMBRE_COCINA_PEDIDO } = require('../utils/variantePlato');
const { marcarLineaMenu } = require('../utils/menuPiezaCocina');
const { fusionarGuarnicionesPreseleccionadas } = require('../utils/preseleccionGuarniciones');
const { aplicarCambioGuarnicionAPlato } = require('../utils/cambioGuarnicionPreseleccion');
const { segundosArmado, parseArmadoInicio } = require('../utils/tiempoArmadoComanda');
const { aplicarNumeroSerieComanda } = require('../utils/numeroSeriePlato');
const { indicePlatoPorIdLinea, aplicarSeparacionCantidadLinea, aplicarCobroParcialCantidad } = require('../utils/separarCantidadLineaPlato');
const { SELECT_PLATO_COCINA } = require('../constants/platoPopulateCocina');
const configuracionRepository = require('./configuracion.repository');
const { resolverTomadoEnAlFinalizar } = require('../utils/tiemposPrepPlato');
const { camposRestauracionAlRevertir, restaurarCocineroEnPlatoDocumento } = require('../utils/restaurarAsignacionAlRevertir');
const { obtenerCicloServicioMesa, intersectarComandaIds, obtenerComandaIdsDeTicketsRecientes } = require('../services/mesaCicloServicio.service');
const {
  heredarProgramacionDeComandaPrincipal,
  mesaGrupoPrincipalId,
  mesaEstadoEsReserva
} = require('../utils/reservaComandas');

// ========== RESERVAS: Importar repositorio de reservas ==========
// Importacion diferida para evitar dependencia circular
let reservaRepository = null;
const getReservaRepository = () => {
    if (!reservaRepository) {
        reservaRepository = require('./reserva.repository');
    }
    return reservaRepository;
};
// ========== FIN RESERVAS ==========

const DATA_DIR = path.join(__dirname, '../../data');

// Valores válidos para el campo tipoServicio de cada plato en la comanda.
// Cualquier valor fuera de esta lista se normaliza a 'mesa' (default).
const TIPOS_SERVICIO_VALIDOS = ['mesa', 'para_llevar', 'extra_llevar'];
const normalizarTipoServicio = (valor) =>
  TIPOS_SERVICIO_VALIDOS.includes(valor) ? valor : 'mesa';

const normalizarTipoPedido = (valor) => {
  if (valor == null || valor === '') return null;
  const s = String(valor).toLowerCase().trim();
  if (!s || s.length > 80) return null;
  return s;
};

// ==================== FASE A1: PROYECCIONES OPTIMIZADAS ====================
/**
 * Proyecciones para reducir el tamaño de los documentos retornados
 * Solo incluye los campos que realmente necesita cada tipo de cliente
 */

// Proyección para app de Cocina (endpoint más crítico)
const PROYECCION_COCINA = {
    _id: 1,
    comandaNumber: 1,
    numeroComandaDia: 1,
    numeroComandaMozo: 1,
    revisionTicket: 1,
    status: 1,
    prioridadOrden: 1,
    createdAt: 1,
    updatedAt: 1,
    observaciones: 1,
    numeroSerie: 1,
    cantidades: 1,
    IsActive: 1,
    eliminada: 1,
    procesandoPor: 1,  // 🔥 v7.4: Info del cocinero que está procesando la comanda completa
    // Campos desnormalizados (evitan populate)
    mozoNombre: 1,
    mesaNumero: 1,
    areaNombre: 1,
    clienteNombre: 1,
    clienteNombreParaLlevar: 1,
    numeroTicketCliente: 1,
    // Origen dashboard (badge/borde verde en KDS) / reserva (header morado)
    origenCreacion: 1,
    origenReserva: 1,
    createdByDashboard: 1,
    omitirPago: 1,
    // PLAN_METODO_PRUEBA_ADMIN: etiqueta PRUEBA en las tarjetas KDS
    esPrueba: 1,
    omitirOrdenEntrega: 1,
    // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: flag de comanda programada por reserva
    programadaPorReserva: 1,
    fechaCocinaProgramada: 1,
    fechaAtencionReserva: 1,
    // Referencias mínimas (solo para fallback si no hay desnormalizados)
    mozos: 1,
    mesas: 1,
    // Platos con solo campos necesarios
    'platos._id': 1,  // 🔥 CRÍTICO: ID único del subdocumento (distingue platos duplicados con diferentes complementos)
    'platos.platoId': 1,
    'platos.estado': 1,
    'platos.eliminado': 1,
    'platos.anulado': 1,
    'platos.complementosSeleccionados': 1,
    'platos.cambioGuarnicionPreseleccion': 1,
    'platos.guarnicionesMarcaSnapshot': 1,
    'platos.guarnicionesCambio': 1,
    'platos.notaEspecial': 1,
    'platos.tipoServicio': 1,  // 🔥 NUEVO: Mesa vs Para llevar
    'platos.tipoPedido': 1,
    'platos.nombreCocinaPedido': 1,
    'platos.variantePlato': 1,
    'platos.pagoAdelantado': 1,  // 🔥 PPA: ocultar en KDS platos para_llevar con ticket pendiente_aprobacion
    // v3.0: campos para precio con extras y resumen de complementos en impresión
    'platos.precioBase': 1,
    'platos.extraComplementos': 1,
    'platos.precioUnitario': 1,
    'platos.totalUnidadesComplementos': 1,
    'platos.mostrarResumenComplementos': 1,
    'platos.complementosUnidosAlPlato': 1,
    'platos.ocultarCronometroCocina': 1,
    'platos.juntarGuarnicionesEntreVariantes': 1,
    'platos.numeroSerie': 1,
    'platos.kdsEstiloCompacto': 1,
    'platos.kdsEtiquetaColorFondo': 1,
    'platos.kdsEtiquetaColorLetra': 1,
    'platos.resumenComplementosImpresion': 1,
    'platos.tiempos': 1,
    'platos.entregaAutomatica': 1,
    'platos.eliminadoPor': 1,
    'platos.eliminadoAt': 1,
    'platos.eliminadoRazon': 1,
    'platos.anuladoPor': 1,
    'platos.anuladoRazon': 1,
    'platos.procesandoPor': 1,  // 🔥 v7.2: Info del cocinero que está preparando el plato
    'platos.procesadoPor': 1,   // 🔥 v7.2: Info del cocinero que terminó el plato
    'platos.overrideOrdenCola': 1,
    'platos.plato': 1,  // Se popula solo con nombre y precio
    // Auditoría mínima
    historialPlatos: 1
};

// Proyección para resumen de mesas (app de mozos - mapa de mesas)
const PROYECCION_RESUMEN_MESA = {
    _id: 1,
    comandaNumber: 1,
    numeroComandaDia: 1,
    numeroComandaMozo: 1,
    revisionTicket: 1,
    status: 1,
    precioTotal: 1,
    precioTotalOriginal: 1,
    totalCalculado: 1,
    totalSinDescuento: 1,
    descuento: 1,
    descuentoMontoFijo: 1,
    montoDescuento: 1,
    motivoDescuento: 1,
    mesaNumero: 1,
    mozoNombre: 1,
    areaNombre: 1,
    totalPlatos: 1,
    platosActivos: 1,
    createdAt: 1,
    mesas: 1,
    mozos: 1,
    IsActive: 1,
    cantidades: 1,  // 🔥 Necesario para mostrar cantidades correctas
    origenCreacion: 1,
    origenReserva: 1,
    programadaPorReserva: 1,
    'platos._id': 1,  // 🔥 CRÍTICO: ID único del subdocumento
    'platos.platoId': 1,  // 🔥 Necesario para identificación
    'platos.estado': 1,
    'platos.eliminado': 1,
    'platos.anulado': 1,
    'platos.complementosSeleccionados': 1,  // 🔥 NUEVO: Complementos del plato
    'platos.notaEspecial': 1,  // 🔥 NUEVO: Nota especial del plato
    'platos.tipoServicio': 1,  // 🔥 NUEVO: Mesa vs Para llevar
    'platos.tipoPedido': 1,
    'platos.nombreCocinaPedido': 1,
    'platos.variantePlato': 1,
    'platos.pagoAdelantado': 1,  // 🔥 PPA: estado del ticket para mostrar "PENDIENTE" (naranja)
    'platos.tiempos': 1,
    'platos.entregaAutomatica': 1,
    // v3.0: campos para precio con extras y resumen en impresión
    'platos.precioBase': 1,
    'platos.extraComplementos': 1,
    'platos.precioUnitario': 1,
    'platos.totalUnidadesComplementos': 1,
    'platos.mostrarResumenComplementos': 1,
    'platos.resumenComplementosImpresion': 1,
    'platos.plato': 1  // 🔥 Necesario para populate de nombre y precio
};

// Proyección para pagos (campos necesarios para cálculo)
const PROYECCION_PAGOS = {
    _id: 1,
    comandaNumber: 1,
    numeroComandaDia: 1,
    numeroComandaMozo: 1,
    revisionTicket: 1,
    status: 1,
    precioTotal: 1,
    precioTotalOriginal: 1,
    totalCalculado: 1,
    totalSinDescuento: 1,
    descuento: 1,
    descuentoMontoFijo: 1,
    montoDescuento: 1,
    motivoDescuento: 1,
    mesaNumero: 1,
    mozoNombre: 1,
    clienteNombre: 1,
    observaciones: 1,
    createdAt: 1,
    cantidades: 1,
    mesas: 1,
    mozos: 1,
    cliente: 1,
    IsActive: 1,
    'platos._id': 1,  // 🔥 CRÍTICO: ID único del subdocumento
    'platos.platoId': 1,
    'platos.estado': 1,
    'platos.eliminado': 1,
    'platos.anulado': 1,
    'platos.complementosSeleccionados': 1,
    'platos.tipoServicio': 1,  // 🔥 NUEVO: Mesa vs Para llevar
    'platos.tipoPedido': 1,
    'platos.nombreCocinaPedido': 1,
    'platos.variantePlato': 1,
    'platos.pagoAdelantado': 1,  // 🔥 PPA: estado del ticket para mostrar "PENDIENTE" (naranja)
    // v3.0: campos para precio con extras y resumen en impresión
    'platos.precioBase': 1,
    'platos.extraComplementos': 1,
    'platos.precioUnitario': 1,
    'platos.totalUnidadesComplementos': 1,
    'platos.mostrarResumenComplementos': 1,
    'platos.resumenComplementosImpresion': 1,
    'platos.plato': 1
};

// ==================== FIN PROYECCIONES FASE A1 ====================

/**
 * Helper para validar y convertir usuarioId a ObjectId válido
 * Si no es un ObjectId válido, retorna null
 */
const validarUsuarioId = (usuarioId) => {
  if (!usuarioId) return null;
  
  // Si ya es un ObjectId de mongoose, retornarlo
  if (usuarioId instanceof mongoose.Types.ObjectId) {
    return usuarioId;
  }
  
  // Si es un string de 24 caracteres hexadecimales, convertirlo
  if (typeof usuarioId === 'string' && mongoose.Types.ObjectId.isValid(usuarioId) && usuarioId.length === 24) {
    return new mongoose.Types.ObjectId(usuarioId);
  }
  
  // Si es 'admin' u otro string no válido, retornar null
  console.log(`⚠️ usuarioId "${usuarioId}" no es un ObjectId válido, usando null`);
  return null;
};

/**
 * Helper para sanitizar historialPlatos existente - limpia usuarios inválidos
 */
const sanitizarHistorialPlatos = (historialPlatos) => {
  if (!historialPlatos || !Array.isArray(historialPlatos)) return historialPlatos;
  
  return historialPlatos.map(item => ({
    ...item,
    usuario: validarUsuarioId(item.usuario)
  }));
};

/**
 * Anula tickets (alta, pendientes o ya aprobados) vinculados a una comanda eliminada.
 * Si el ticket cubre varias comandas, solo desvincula esta.
 */
const emitirTicketsAnuladosPorComanda = (tickets) => {
  const io = global.io;
  if (!io || !tickets.length) return;
  const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
  for (const t of tickets) {
    const payload = {
      ticketId: t._id,
      estado: 'anulado',
      comandas: t.comandas,
    };
    try {
      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-eliminado', payload);
      io.of('/admin').emit('ticket-eliminado', payload);
    } catch (err) {
      console.error('⚠️ No se pudo emitir ticket-eliminado', err.message);
    }
  }
};

const anularTicketsPendientesComanda = async (comandaId, motivo, extras = {}) => {
  const ticketAprobacionModel = require('../database/models/ticketAprobacion.model');
  const ticketPagoAdelantadoModel = require('../database/models/ticketPagoAdelantado.model');
  const { esComandaEliminada } = require('../utils/estadisticasComandas');
  const motivoNota = `[Comanda eliminada: ${motivo}]`;
  const anulados = [];
  const idStr = String(comandaId);
  const oid = mongoose.Types.ObjectId.isValid(idStr)
    ? new mongoose.Types.ObjectId(idStr)
    : comandaId;
  const comandaNumber = Number(extras.comandaNumber);
  const orMatch = [{ comandas: oid }, { comandas: idStr }];
  if (Number.isFinite(comandaNumber) && comandaNumber > 0) {
    orMatch.push({ comandasNumbers: comandaNumber });
  }

  for (const model of [ticketAprobacionModel, ticketPagoAdelantadoModel]) {
    const tickets = await model.find({
      isActive: { $ne: false },
      $or: orMatch
    }).select('_id comandas comandasNumbers observaciones').lean();

    for (const t of tickets) {
      try {
        const resto = (t.comandas || []).filter((id) => String(id) !== idStr);
        let vigentesResto = resto;
        if (resto.length) {
          const docs = await comandaModel.find({ _id: { $in: resto } })
            .select('eliminada fechaEliminacion status')
            .lean();
          vigentesResto = resto.filter((id) => {
            const doc = docs.find((d) => String(d._id) === String(id));
            return doc ? !esComandaEliminada(doc) : true;
          });
        }
        if (vigentesResto.length === 0) {
          await model.updateOne(
            { _id: t._id },
            {
              $set: {
                isActive: false,
                observaciones: t.observaciones
                  ? `${t.observaciones}\n${motivoNota}`
                  : motivoNota
              }
            },
            { runValidators: false }
          );
          anulados.push({ _id: t._id, comandas: t.comandas });
        } else {
          const set = { comandas: vigentesResto };
          if (Array.isArray(t.comandasNumbers) && t.comandasNumbers.length) {
            set.comandasNumbers = t.comandasNumbers.filter((n) => Number(n) !== comandaNumber);
          }
          await model.updateOne({ _id: t._id }, { $set: set }, { runValidators: false });
        }
      } catch (errT) {
        console.error('⚠️ No se pudo anular ticket de comanda eliminada', t._id, errT.message);
      }
    }
  }
  emitirTicketsAnuladosPorComanda(anulados);
  return anulados;
};

const normalizarStatusHistorial = (status) => {
  const permitidos = new Set([
    'en_espera', 'recoger', 'salio', 'entregado', 'pagado', 'cancelado',
    'pendiente_aprobar', 'completado', 'pendiente',
  ]);
  return permitidos.has(status) ? status : 'cancelado';
};

/**
 * Comandas antiguas o sin populate pueden tener `mozos` como ObjectId o objeto sin `name`.
 * Rellena `mozoNombre` y `mozos.name` en batch (mapa de mesas / cocina / sync).
 */
const enrichComandasMozoNombre = async (comandas) => {
  if (!Array.isArray(comandas) || comandas.length === 0) return comandas;
  const mozosModel = require('../database/models/mozos.model');

  const tieneNombreEnComanda = (c) => {
    const dn = c.mozoNombre && String(c.mozoNombre).trim();
    if (dn) return true;
    const m = c.mozos;
    if (m && typeof m === 'object' && (m.name || m.nombre)) return true;
    return false;
  };

  const idDe = (c) => {
    const m = c.mozos;
    if (m && mongoose.Types.ObjectId.isValid(String(m)) && String(m).length === 24 && typeof m !== 'object') {
      return String(m);
    }
    if (m && typeof m === 'object' && m._id) {
      const sid = String(m._id);
      if (mongoose.Types.ObjectId.isValid(sid) && sid.length === 24) return sid;
    }
    if (typeof m === 'string' && mongoose.Types.ObjectId.isValid(m) && m.length === 24) return m;
    return null;
  };
  const faltaColor = (c) => {
    const m = c.mozos;
    const color = (m && typeof m === 'object' && m.colorPerfil) || c.colorPerfilMozo;
    return !color;
  };

  const idsNeeded = new Set();
  for (const c of comandas) {
    if (tieneNombreEnComanda(c) && !faltaColor(c)) continue;
    const id = idDe(c);
    if (id) idsNeeded.add(id);
  }
  if (idsNeeded.size === 0) return comandas;

  const idArr = [...idsNeeded];
  const docs = await mozosModel.find({ _id: { $in: idArr } }).select('name colorPerfil colorLetraPerfil').lean();
  const byId = {};
  for (const doc of docs) {
    byId[String(doc._id)] = doc;
  }

  for (const c of comandas) {
    const id = idDe(c);
    if (!id || !byId[id]) continue;
    const doc = byId[id];
    const name = doc.name || '';
    if (name && !c.mozoNombre) c.mozoNombre = name;
    if (!c.mozos || typeof c.mozos !== 'object') {
      c.mozos = { _id: id, name, colorPerfil: doc.colorPerfil || '', colorLetraPerfil: doc.colorLetraPerfil || '' };
    } else {
      if (name && !c.mozos.name) c.mozos.name = name;
      if (!c.mozos.colorPerfil && doc.colorPerfil) c.mozos.colorPerfil = doc.colorPerfil;
      if (!c.mozos.colorLetraPerfil && doc.colorLetraPerfil) c.mozos.colorLetraPerfil = doc.colorLetraPerfil;
    }
    if (!c.colorPerfilMozo && (c.mozos?.colorPerfil || doc.colorPerfil)) {
      c.colorPerfilMozo = c.mozos.colorPerfil || doc.colorPerfil;
    }
    if (!c.colorLetraPerfilMozo && (c.mozos?.colorLetraPerfil || doc.colorLetraPerfil)) {
      c.colorLetraPerfilMozo = c.mozos.colorLetraPerfil || doc.colorLetraPerfil;
    }
  }
  return comandas;
};

// Función helper para asegurar que los platos estén populados
const ensurePlatosPopulated = async (comandas) => {
  try {
    // Validar que comandas sea un array
    if (!Array.isArray(comandas)) {
      console.warn('⚠️ ensurePlatosPopulated recibió un valor que no es array:', typeof comandas);
      return [];
    }

    // Obtener todos los platos una vez
    const todosLosPlatos = await platoModel.find({});
    const platosMapById = new Map(); // Mapa por ObjectId (_id)
    const platosMapByNumId = new Map(); // Mapa por id numérico
    
    todosLosPlatos.forEach(plato => {
      if (plato && plato._id) {
        platosMapById.set(plato._id.toString(), plato);
        if (plato.id) {
          platosMapByNumId.set(plato.id, plato);
        }
      }
    });

    // Mapear cada comanda y asegurar que los platos estén populados
    return comandas.map(comanda => {
      try {
        const comandaObj = comanda.toObject ? comanda.toObject() : comanda;
        
        if (comandaObj.platos && Array.isArray(comandaObj.platos)) {
          comandaObj.platos = comandaObj.platos.map(platoItem => {
            const platoId = platoItem.plato;
            const platoNumId = platoItem.platoId; // ID numérico guardado
            
            const lookupCatalogo = () => {
              if (platoId && typeof platoId === 'object' && platoId._id) {
                const byNested = platosMapById.get(String(platoId._id));
                if (byNested) return byNested;
              }
              if (platoId) {
                const platoIdStr = platoId.toString ? platoId.toString() : String(platoId);
                if (platoIdStr && platoIdStr !== '[object Object]') {
                  const byId = platosMapById.get(platoIdStr);
                  if (byId) return byId;
                }
              }
              if (platoNumId != null && platoNumId !== '') {
                return platosMapByNumId.get(platoNumId) || null;
              }
              return null;
            };

            // Si el plato ya está populado (es un objeto con nombre), usarlo.
            // Un populate fino (PPA: nombre+precio) no trae nombreCocina: rellenar del catálogo.
            if (platoItem.plato && typeof platoItem.plato === 'object' && platoItem.plato.nombre) {
              if (String(platoItem.plato.nombreCocina || '').trim()) return platoItem;
              const cat = lookupCatalogo();
              const alias = String(cat?.nombreCocina || '').trim();
              if (!alias) return platoItem;
              const catPlain = typeof cat.toObject === 'function' ? cat.toObject() : cat;
              const popPlain = typeof platoItem.plato.toObject === 'function'
                ? platoItem.plato.toObject()
                : platoItem.plato;
              return {
                ...platoItem,
                plato: {
                  ...popPlain,
                  nombreCocina: alias,
                  codigo: popPlain.codigo || catPlain.codigo,
                  categoria: popPlain.categoria || catPlain.categoria,
                },
              };
            }
            
            let platoEncontrado = lookupCatalogo();
            if (!platoEncontrado && platoNumId) {
              platoEncontrado = platosMapByNumId.get(platoNumId);
              console.log(`🔍 Plato encontrado por id numérico ${platoNumId}:`, platoEncontrado?.nombre || 'No encontrado');
            }
            
            // Retornar el plato populado o un objeto con datos por defecto
            return {
              ...platoItem,
              plato: platoEncontrado || {
                _id: platoId,
                id: platoNumId,
                nombre: "Plato desconocido",
                precio: 0,
                stock: 0,
                categoria: "Desconocida",
                tipo: "plato-carta normal"
              }
            };
          });
        }
        
        return comandaObj;
      } catch (comandaError) {
        console.warn('⚠️ Error procesando comanda individual:', comandaError.message);
        // Retornar comanda sin modificar si hay error
        return comanda.toObject ? comanda.toObject() : comanda;
      }
    });
  } catch (error) {
    console.error("❌ Error al asegurar que los platos estén populados:", error);
    console.error("Stack trace:", error.stack);
    // Retornar comandas originales en caso de error
    return Array.isArray(comandas) ? comandas : [];
  }
};

const listarComanda = async (incluirEliminadas = false, usarProyeccion = true, incluirPagadas = false, opciones = {}) => {
  try {
    console.log('🔍 [FASE A1] Listando comandas...', { incluirPagadas });
    const startTime = Date.now();
    
    // ESTANDARIZADO: IsActive false en comandas pagadas (boucher) las ocultaba del listado.
    // Panel admin: incluirPagadas=true → sigue excluyendo eliminadas, pero incluye status pagado aunque IsActive sea false.
    const query = incluirEliminadas
      ? {}
      : incluirPagadas
        ? {
            eliminada: { $ne: true },
            $or: [
              { IsActive: { $ne: false, $exists: true } },
              { status: 'pagado' },
              { status: 'completado' }
            ]
          }
        : {
            IsActive: { $ne: false, $exists: true },
            eliminada: { $ne: true }
          };
    if (opciones && opciones.cambioG) {
      query['platos.cambioGuarnicionPreseleccion'] = true;
    }
    if (opciones && opciones.mozoId && mongoose.Types.ObjectId.isValid(String(opciones.mozoId)) && String(opciones.mozoId).length === 24) {
      query.mozos = new mongoose.Types.ObjectId(String(opciones.mozoId));
    }
    if (opciones && opciones.desde && opciones.hasta) {
      const { rangoLima } = require('../utils/estadisticasComandas');
      const r = rangoLima(opciones.desde, opciones.hasta);
      query.createdAt = { $gte: r.inicio, $lte: r.fin };
    }
    
    // ==================== FASE A1: QUERY OPTIMIZADA ====================
    // Construir query con lean() y proyecciones
    let dbQuery = comandaModel.find(query);
    
    // Aplicar proyección para reducir payload
    if (usarProyeccion) {
      dbQuery = dbQuery.select({
        _id: 1,
        comandaNumber: 1,
        numeroComandaDia: 1,
        numeroComandaMozo: 1,
        revisionTicket: 1,
        diaOperativo: 1,
        status: 1,
        precioTotal: 1,
        precioTotalOriginal: 1,
        totalCalculado: 1,
        totalSinDescuento: 1,
        descuento: 1,
        descuentoMontoFijo: 1,
        montoDescuento: 1,
        motivoDescuento: 1,
        descuentoAplicadoPor: 1,
        descuentoAplicadoAt: 1,
        prioridadOrden: 1,
        createdAt: 1,
        updatedAt: 1,
        observaciones: 1,
        cantidades: 1,
        IsActive: 1,
        eliminada: 1,
        fechaEliminacion: 1,
        motivoEliminacion: 1,
        eliminadaPor: 1,
        eliminadaPorNombre: 1,
        historialPlatos: 1,
        // Campos desnormalizados
        mozoNombre: 1,
        mesaNumero: 1,
        areaNombre: 1,
        clienteNombre: 1,
        totalPlatos: 1,
        platosActivos: 1,
        // Origen / dashboard (agrupación y badges) / reserva (header morado)
        origenCreacion: 1,
        origenReserva: 1,
        createdByDashboard: 1,
        omitirPago: 1,
        // PLAN_METODO_PRUEBA_ADMIN: la marca de prueba y el motivo del pago omitido
        // deben viajar en el listado; sin esto el rótulo PRUEBA desaparecía al
        // refrescar la pantalla del panel.
        esPrueba: 1,
        pagoOmitido: 1,
        omitirOrdenEntrega: 1,
        // Referencias mínimas
        mozos: 1,
        mesas: 1,
        cliente: 1,
        pedido: 1,
        // Completo: la proyección dotted omitía entregaAutomatica en la fila de comandas.html
        platos: 1,
        procesandoPor: 1,
        procesadoPor: 1,
        tiempoPagado: 1,
        armadoIniciadoEn: 1,
        armadoEnviadoEn: 1,
        tiempoArmadoSegundos: 1,
        tiempoArmadoAcumuladoSegundos: 1,
      });
    }
    
    // Usar lean() para objetos planos (mucho más rápido)
    dbQuery = dbQuery
      .sort({ createdAt: -1, comandaNumber: -1 })
      .lean();
    
    // Populate MÍNIMO: solo campos necesarios
    dbQuery = dbQuery.populate({
      path: "mozos",
      select: "name DNI colorPerfil colorLetraPerfil",
      options: { lean: true }
    });
    dbQuery = dbQuery.populate({
      path: "mesas",
      select: "nummesa estado area nombreCombinado",
      options: { lean: true },
      populate: {
        path: "area",
        select: "nombre",
        options: { lean: true }
      }
    });
    dbQuery = dbQuery.populate({
      path: "cliente",
      select: "nombre dni telefono",
      options: { lean: true }
    });
    dbQuery = dbQuery.populate({
      path: "platos.plato",
      select: "nombre precio categoria codigo nombreCocina",
      options: { lean: true }
    });
    dbQuery = dbQuery.populate({
      path: "eliminadaPor",
      select: "name",
      options: { lean: true }
    });
    dbQuery = dbQuery.populate({
      path: "descuentoAplicadoPor",
      select: "name",
      options: { lean: true }
    });
    dbQuery = dbQuery.populate({
      path: "platos.eliminadoPor",
      select: "name",
      options: { lean: true }
    });
    dbQuery = dbQuery.populate({
      path: "historialPlatos.usuario",
      select: "name",
      options: { lean: true }
    });
    
    let data = await dbQuery.exec();
    // ==================== FIN QUERY OPTIMIZADA ====================
    
    // Procesar comandas para usar campos desnormalizados
    const dataProcesada = data.map(comanda => {
      // Usar campos desnormalizados si existen, sino usar populate
      if (!comanda.mozoNombre && comanda.mozos?.name) {
        comanda.mozoNombre = comanda.mozos.name;
      }
      if (!comanda.mesaNumero && comanda.mesas?.nummesa) {
        comanda.mesaNumero = comanda.mesas.nummesa;
      }
      if (!comanda.areaNombre && comanda.mesas?.area?.nombre) {
        comanda.areaNombre = comanda.mesas.area.nombre;
      }
      if (comanda.sinMesa === true) {
        comanda.mesas = null;
      } else if (!comanda.mesas && (comanda.mesaNumero == null || comanda.mesaNumero === '')) {
        comanda.sinMesa = true;
        comanda.mesas = null;
      }
      return comanda;
    });
    
    const elapsedMs = Date.now() - startTime;
    console.log(`✅ [FASE A1] listarComanda: ${dataProcesada.length} comandas en ${elapsedMs}ms`);
    await enrichComandasMozoNombre(dataProcesada);
    const { adjuntarCobradoYAdelanto } = require('../utils/cobradoVisibleComanda');
    await adjuntarCobradoYAdelanto(dataProcesada);
    return dataProcesada;
  } catch (error) {
    console.error("❌ Error al listar la comanda:", error);
    console.error("Stack trace:", error.stack);
    throw error;
  }
};

// ==================== FASE A1: VALIDACIÓN BATCH DE PLATOS ====================
/**
 * Valida múltiples platos en una sola consulta (optimización)
 * Antes: N consultas (una por plato)
 * Ahora: 1-2 consultas (batch con $in)
 * @param {Array} platosRefs - Array de referencias a platos (ObjectId o ID numérico)
 * @returns {Promise<Map>} - Mapa de platos encontrados con su información
 */
const validarPlatosBatch = async (platosRefs) => {
  const startTime = Date.now();
  const platoMap = new Map();
  
  if (!platosRefs || platosRefs.length === 0) {
    return platoMap;
  }
  
  // Separar ObjectIds de IDs numéricos
  const objectIds = [];
  const numericIds = [];
  
  platosRefs.forEach(ref => {
    const platoRef = ref?.plato ?? ref?.platoId ?? ref;
    if (platoRef == null || platoRef === '') return;
    
    if (mongoose.Types.ObjectId.isValid(platoRef) && String(platoRef).length === 24) {
      objectIds.push(platoRef);
    } else if (typeof platoRef === 'number' || !Number.isNaN(Number(platoRef))) {
      numericIds.push(Number(platoRef));
    }
  });
  
  // Construir query con $or para buscar ambos tipos de IDs
  const orConditions = [];
  if (objectIds.length > 0) {
    orConditions.push({ _id: { $in: objectIds } });
  }
  if (numericIds.length > 0) {
    orConditions.push({ id: { $in: numericIds } });
  }
  
  if (orConditions.length === 0) {
    return platoMap;
  }
  
  // UNA sola consulta para todos los platos
  const platosEncontrados = await platoModel.find({
    $or: orConditions,
    isActive: { $ne: false }
  }).lean();
  
  // Llenar el mapa para lookup O(1)
  platosEncontrados.forEach(plato => {
    // Por ObjectId
    platoMap.set(plato._id.toString(), plato);
    // Por ID numérico
    if (plato.id) {
      platoMap.set(plato.id, plato);
      platoMap.set(String(plato.id), plato);
    }
  });
  
  const elapsedMs = Date.now() - startTime;
  console.log(`✅ [FASE A1] Validados ${platosEncontrados.length} platos en ${elapsedMs}ms (batch)`);
  
  return platoMap;
};

/**
 * Obtiene información de mesa y mozo para desnormalización
 * @param {ObjectId} mesaId - ID de la mesa
 * @param {ObjectId} mozoId - ID del mozo
 * @returns {Promise<Object>} - Objeto con datos desnormalizados
 */
const obtenerDatosDesnormalizados = async (mesaId, mozoId) => {
  const datos = {
    mozoNombre: null,
    mesaNumero: null,
    areaNombre: null
  };
  
  // Obtener mesa con área en una consulta
  if (mesaId) {
    const mesa = await mesasModel.findById(mesaId)
      .populate('area', 'nombre')
      .lean();
    
    if (mesa) {
      datos.mesaNumero = mesa.nummesa;
      datos.areaNombre = mesa.area?.nombre || null;
    }
  }
  
  // Obtener mozo en una consulta separada (podría combinarse si es necesario)
  if (mozoId) {
    const mozoModel = require('../database/models/mozos.model');
    const mozo = await mozoModel.findById(mozoId).select('name').lean();
    if (mozo) {
      datos.mozoNombre = mozo.name;
    }
  }
  
  return datos;
};
// ==================== FIN VALIDACIÓN BATCH FASE A1 ====================

const agregarComanda = async (data) => {
  const rolActorJwt = String(data.rolActorJwt || '').toLowerCase();
  const operadorId = data.operadorId || null;
  delete data.rolActorJwt;
  delete data.operadorId;
  console.log('📤 Creando comanda con datos:', JSON.stringify(data, null, 2));
  
  // Validar que los datos estén en el formato correcto
  if (!data.platos || !Array.isArray(data.platos)) {
    throw new Error('Los platos deben ser un array');
  }
  
  if (!data.cantidades || !Array.isArray(data.cantidades)) {
    throw new Error('Las cantidades deben ser un array');
  }

  const mesaRef = data.mesas;
  const mesaEsObjeto = mesaRef && typeof mesaRef === 'object' && !Array.isArray(mesaRef);
  const mesaObjId = mesaEsObjeto && mesaRef._id ? mesaRef._id : null;
  const mesaComoId = mesaEsObjeto && !mesaObjId
    ? (typeof mesaRef.toString === 'function' ? String(mesaRef) : '')
    : '';
  const mesaIdValido = mesaObjId
    || (typeof mesaRef === 'string' && /^[a-f0-9]{24}$/i.test(mesaRef) && mesaRef)
    || (/^[a-f0-9]{24}$/i.test(mesaComoId) && mesaComoId !== '[object Object]' ? mesaComoId : null);

  const esSinMesa = data.sinMesa === true
    || mesaRef == null
    || mesaRef === ''
    || (mesaEsObjeto && (
      mesaRef.sinMesa === true
      || mesaRef.nummesa === 'Sin mesa'
      || mesaRef.nummesa === 'SIN_MESA'
      || !mesaIdValido
    ));
  let mesa = null;
  let estadoMesa = 'libre';

  if (esSinMesa) {
    delete data.mesas;
    data.sinMesa = true;
    data.mesaNumero = null;
    logger.info('Comanda sin mesa (para llevar)');
  } else if (mesaIdValido) {
    data.mesas = mesaIdValido;
  } else if (!data.mesas) {
    throw new Error('Debe proporcionarse una mesa');
  }

  // Validar que la mesa exista. NO se valida el estado de comandas existentes en la mesa:
  // las comandas son entidades independientes y una mesa puede tener múltiples comandas
  // simultáneas en cualquier estado (en_espera, recoger, entregado).
  if (!esSinMesa) {
  mesa = await mesasModel.findById(data.mesas);
  if (!mesa) {
    throw new Error('Mesa no encontrada');
  }

  const principalGrupoId = mesaGrupoPrincipalId(mesa);
  if (principalGrupoId) {
    logger.info('Comanda en mesa secundaria: se usa la mesa principal del grupo', {
      secundaria: mesa._id,
      principal: principalGrupoId
    });
    data.mesas = principalGrupoId;
    mesa = await mesasModel.findById(data.mesas);
    if (!mesa) {
      throw new Error('Mesa principal del grupo no encontrada');
    }
  }

  // Validar que el número de mesa sea único (ya está en el schema, pero verificamos)
  if (mesa.nummesa != null && mesa.nummesa !== '') {
  const mesaConMismoNumero = await mesasModel.findOne({ 
    nummesa: mesa.nummesa, 
    _id: { $ne: mesa._id } 
  });
  if (mesaConMismoNumero) {
    const errorMsg = `Ya existe una mesa con el número ${mesa.nummesa}`;
    console.error(`❌ ${errorMsg}`);
    throw new Error(errorMsg);
  }
  }

  let adminOperaMesaEspecial = false;
  const nombreMesaNorm = String(mesa.nombreMesa || '').trim().toLowerCase();
  if (mesa.especial || nombreMesaNorm === 'invitados') {
    let rolOperador = rolActorJwt;
    if (rolOperador !== 'admin' && operadorId) {
      const mozoModel = require('../database/models/mozos.model');
      const operador = await mozoModel.findById(operadorId).select('rol').lean();
      if (operador?.rol) rolOperador = String(operador.rol).toLowerCase();
    }
    adminOperaMesaEspecial = rolOperador === 'admin';
    let esDueno = false;
    if (!adminOperaMesaEspecial && mesa.funcionesEspeciales?.soloAdmin && nombreMesaNorm !== 'invitados') {
      const duenas = await comandaModel.find({
        mesas: mesa._id,
        eliminada: { $ne: true },
        IsActive: { $ne: false },
        status: { $nin: ['cancelado', 'anulado'] },
      }).select('mozos status createdAt comandaNumber IsActive eliminada').lean();
      const duena = comandaDuena(duenas);
      const yo = idMozo(data.mozos) || idMozo(operadorId);
      esDueno = mozoEstaEnComandas(duenas, yo) || !!(duena && idMozo(duena.mozos) && idMozo(duena.mozos) === yo);
    }
    let rolDb = '';
    if (!adminOperaMesaEspecial && !esDueno && mesa.funcionesEspeciales?.soloAdmin && data.mozos) {
      const mozoModel = require('../database/models/mozos.model');
      const mozoActor = await mozoModel.findById(data.mozos).select('rol').lean();
      rolDb = mozoActor?.rol || '';
    }
    const rechazoEsp = rechazoUsoMesaEspecial({
      mesa,
      rolJwt: rolOperador,
      rolDb,
      esDueno,
    });
    if (rechazoEsp) {
      const error = new Error(rechazoEsp.message);
      error.statusCode = rechazoEsp.statusCode;
      throw error;
    }
  }

  if ((mesa.especial || nombreMesaNorm === 'invitados') && Array.isArray(data.platos)) {
    data.platos = data.platos.map((p) => {
      const tipo = String(p?.tipoServicio || '').toLowerCase();
      if (tipo === 'para_llevar' || tipo === 'extra_llevar') {
        return { ...p, tipoServicio: 'mesa' };
      }
      return p;
    });
  }

  // Validación de mesa: solo rechazar si está reservada. NO validar estado de comandas existentes.
  // Las comandas son independientes: una mesa puede tener múltiples comandas en cualquier combinación
  // de estados (en_espera, recoger, entregado). No hay restricción por "mismo mozo" ni por estado previo.
  estadoMesa = (mesa.estado || 'libre').toLowerCase();
  
  // ========== RESERVAS: Validacion de mozo autorizado ==========
  if (mesaEstadoEsReserva(estadoMesa)) {
    console.log(`🔍 Mesa ${mesa.nummesa} está reservada. Verificando autorización del mozo...`);
    console.log(`🔍 Mesa ID: ${mesa._id}, Mozo solicitante: ${data.mozos}`);
    
    try {
      const reservaActiva = await getReservaRepository().obtenerReservaActivaPorMesa(mesa._id, {
        mozoId: data.mozos
      });
      
      console.log(`🔍 Resultado búsqueda reserva:`, reservaActiva ? {
        id: reservaActiva._id,
        estado: reservaActiva.estado,
        mozo: reservaActiva.mozo
      } : 'NO ENCONTRADA');
      
      if (reservaActiva) {
        // Si hay un mozo asignado en la reserva
        // El mozo puede ser un ObjectId directo o un objeto poblado
        const mozoAsignadoId = reservaActiva.mozo?._id 
          ? reservaActiva.mozo._id.toString() 
          : (reservaActiva.mozo ? reservaActiva.mozo.toString() : null);
        
        if (mozoAsignadoId) {
          const mozoSolicitante = data.mozos ? data.mozos.toString() : null;
          const mozoCreador = reservaActiva.creadoPor?._id
            ? reservaActiva.creadoPor._id.toString()
            : (reservaActiva.creadoPor ? reservaActiva.creadoPor.toString() : null);
          
          console.log(`🔍 Comparando mozos - Asignado: ${mozoAsignadoId}, Solicitante: ${mozoSolicitante}`);
          
          if (mozoSolicitante && mozoAsignadoId !== mozoSolicitante && mozoCreador !== mozoSolicitante) {
            const mozoNombre = reservaActiva.mozo?.name || 'desconocido';
            const errorMsg = `Mesa reservada. Solo el mozo asignado (${mozoNombre}) puede atender esta mesa.`;
            console.error(`❌ ${errorMsg} - Mozo solicitante: ${mozoSolicitante}`);
            const error = new Error(errorMsg);
            error.statusCode = 403; // Forbidden
            throw error;
          }
          
          // Mozo autorizado
          console.log(`✅ Mozo autorizado para mesa reservada ${mesa.nummesa}`);
          
        } else {
          // No hay mozo asignado: cualquier mozo puede atender
          console.log(`ℹ️ Mesa ${mesa.nummesa} reservada sin mozo asignado. Cualquier mozo puede atender.`);
        }
        
        // Solo marcar como activa si está en estado pendiente
        // Si ya está activa, significa que ya se creó una comanda antes
        if (reservaActiva.estado === 'pendiente') {
          await getReservaRepository().marcarReservaComoActiva(reservaActiva._id);
          console.log(`✅ Reserva ${reservaActiva._id} marcada como activa`);
        } else {
          console.log(`ℹ️ Reserva ${reservaActiva._id} ya está en estado '${reservaActiva.estado}', no es necesario actualizar`);
        }
        
        // Guardar referencia a la reserva en la comanda
        data.origenReserva = reservaActiva._id;
        const genId = reservaActiva.comandaGenerada?._id || reservaActiva.comandaGenerada;
        if (genId) {
          const principalDoc = await comandaModel.findById(genId)
            .select('programadaPorReserva fechaCocinaProgramada fechaAtencionReserva')
            .lean();
          const flagsProg = heredarProgramacionDeComandaPrincipal(principalDoc);
          if (flagsProg) {
            data.programadaPorReserva = flagsProg.programadaPorReserva;
            data.fechaCocinaProgramada = flagsProg.fechaCocinaProgramada;
            data.fechaAtencionReserva = flagsProg.fechaAtencionReserva;
            data.origenCreacion = flagsProg.origenCreacion;
            data.omitirOrdenEntrega = true;
          }
        }
        data.origenCreacion = data.origenCreacion || 'reserva';
        data.omitirOrdenEntrega = true;
        if (!data.fechaAtencionReserva && reservaActiva.fechaReserva) {
          data.fechaAtencionReserva = reservaActiva.fechaReserva;
        }
        if (!data.fechaCocinaProgramada && reservaActiva.fechaCocina) {
          data.fechaCocinaProgramada = reservaActiva.fechaCocina;
        }
        
      } else if (estadoMesa === 'reservado') {
        // No hay reserva activa, pero la mesa está en estado reservado (inconsistencia o expiró)
        console.log(`⚠️ Mesa ${mesa.nummesa} en estado 'reservado' sin reserva activa. Permitiendo crear comanda.`);
        mesa.estado = 'pedido';
        await mesa.save();
        console.log(`✅ Mesa ${mesa.nummesa} actualizada a estado 'pedido'`);
      }
    } catch (err) {
      if (err.statusCode) throw err; // Re-lanzar errores con status
      console.error('❌ Error al validar reserva:', err.message);
      throw new Error('Error al validar reserva de mesa');
    }
  }
  // ========== FIN VALIDACION RESERVAS ==========
  // Mesa en servicio (pedido, pagado, pendiente_aprobar, …): solo el mozo de la comanda más antigua.
  if (data.origenCreacion !== 'dashboard' && !adminOperaMesaEspecial) {
    const existentes = await comandaModel.find({
      mesas: mesa._id,
      eliminada: { $ne: true },
      IsActive: { $ne: false },
      status: { $nin: ['cancelado', 'anulado'] },
    }).select('mozos mozoNombre status createdAt comandaNumber IsActive eliminada').sort({ createdAt: 1 }).lean();
    const mesaEspecialUso = mesa.especial === true || nombreMesaNorm === 'invitados';
    const mozoAsignado = mesaEspecialUso && mozoEstaEnComandas(existentes, data.mozos);
    if (!mozoAsignado) {
    const rechazo = rechazoOtroMozo({
      estadoMesa,
      origenCreacion: data.origenCreacion,
      mozoSolicitante: data.mozos,
      comandas: existentes,
    });
    if (rechazo) {
      const error = new Error(rechazo.message);
      error.statusCode = rechazo.statusCode;
      throw error;
    }
    }
  }
  console.log(`✅ Permitiendo nueva comanda en mesa ${mesa.nummesa} (estado: ${estadoMesa})`);
  }

  // ========== FASE A1: VALIDACIÓN BATCH DE PLATOS (OPTIMIZADO) ==========
  const ahora = moment.tz("America/Lima").toDate();
  
  // 🚀 OPTIMIZACIÓN: Validar TODOS los platos en una sola consulta
  console.log(`🔍 [FASE A1] Validando ${data.platos.length} platos en batch...`);
  const platosMap = await validarPlatosBatch(data.platos);
  const expandido = expandirPlatosPorVariante(data.platos, data.cantidades, platosMap);
  data.platos = expandido.platos;
  data.cantidades = expandido.cantidades;

  // Validar que cada plato tenga un ID válido y exista
  const bolsaMenu = { listo: false, pecho: 0, pierna: 0 };
  for (let index = 0; index < data.platos.length; index++) {
    const plato = data.platos[index];
    const platoRef = plato.plato ?? plato.platoId;
    if (platoRef == null || platoRef === '') {
      const err = new Error(`El plato en la posición ${index} no tiene ID`);
      err.statusCode = 400;
      throw err;
    }

    // Buscar en el mapa (O(1)) en lugar de consulta individual
    let platoCompleto = null;
    const isObjectId = mongoose.Types.ObjectId.isValid(platoRef) && String(platoRef).length === 24;
    
    if (isObjectId) {
      platoCompleto = platosMap.get(String(platoRef));
    }
    if (!platoCompleto) {
      platoCompleto = platosMap.get(Number(platoRef)) || platosMap.get(String(platoRef));
    }
    
    if (!platoCompleto) {
      const err = new Error(`Plato no encontrado. ID: ${platoRef}`);
      err.statusCode = 404;
      throw err;
    }
    if (platoCompleto.isActive === false) {
      const err = new Error(`Plato inactivo o eliminado. ID: ${platoCompleto.id ?? platoCompleto._id}`);
      err.statusCode = 400;
      throw err;
    }
    plato.plato = platoCompleto._id;
    plato.platoId = platoCompleto.id;
    
    // FASE 1: Validar y normalizar estado del plato
    if (data.programadaPorReserva) {
      plato.estado = 'pendiente';
    } else if (!plato.estado) {
      plato.estado = 'pedido';
    }
    
    const estadosInicialesValidos = data.programadaPorReserva
      ? ['pedido', 'en_espera', 'pendiente']
      : ['pedido', 'en_espera'];
    if (!estadosInicialesValidos.includes(plato.estado)) {
      const errorMsg = `Estado inicial inválido para plato ${index}: "${plato.estado}". Solo se permiten: pedido, en_espera`;
      throw new Error(errorMsg);
    }
    
    // Inicializar timestamps del plato
    if (!plato.tiempos) {
      plato.tiempos = {};
    }
    if (plato.estado !== 'pendiente') {
      plato.tiempos.pedido = ahora;
    } else {
      plato.tiempos.pedido = null;
    }
    if (plato.estado === 'en_espera') {
      plato.tiempos.en_espera = ahora;
    }

    // Normalizar tipoServicio: 'mesa' | 'para_llevar' | 'extra_llevar' (default 'mesa')
    plato.tipoServicio = esSinMesa ? 'para_llevar' : normalizarTipoServicio(plato.tipoServicio);
    plato.tipoPedido = normalizarTipoPedido(plato.tipoPedido);

    // ===== v3.0: ENRIQUECER COMPLEMENTOS CON PRECIO SNAPSHOT =====
    // El backend es la fuente de verdad: toma el precio del menú, no del cliente.
    plato.complementosSeleccionados = fusionarGuarnicionesPreseleccionadas(
      platoCompleto,
      plato.complementosSeleccionados
    );
    aplicarCambioGuarnicionAPlato(plato, platoCompleto);
    if (Array.isArray(plato.complementosSeleccionados) && plato.complementosSeleccionados.length > 0) {
      const afectanPrecio = platoCompleto.complementosAfectanPrecio !== false;
      plato.complementosSeleccionados = enriquecerComplementosConPrecio(
        platoCompleto.complementos || [],
        plato.complementosSeleccionados,
        { afectanPrecio }
      );
    }

    // Calcular precio unitario y resumen usando la config del plato (snapshot)
    const calc = calcularPrecioUnitarioConComplementos(
      platoCompleto.precio || 0,
      plato.complementosSeleccionados || [],
      { afectanPrecio: platoCompleto.complementosAfectanPrecio !== false }
    );
    const resumen = calcularResumenComplementos(
      plato.complementosSeleccionados || [],
      { afectanPrecio: platoCompleto.complementosAfectanPrecio !== false }
    );

    plato.precioBase = platoCompleto.precio || 0;
    plato.extraComplementos = calc.extraComplementos;
    plato.precioUnitario = calc.precioUnitario;
    plato.totalUnidadesComplementos = resumen.totalUnidades;
    plato.mostrarResumenComplementos = !!platoCompleto.mostrarTotalComplementosImpresion;
    plato.complementosUnidosAlPlato = platoCompleto.complementosUnidosAlPlato === true;
    plato.ocultarCronometroCocina = platoCompleto.ocultarCronometroCocina === true;
    plato.juntarGuarnicionesEntreVariantes = platoCompleto.juntarGuarnicionesEntreVariantes === true;
    plato.kdsEstiloCompacto = platoCompleto.kdsEstiloCompacto === true;
    plato.kdsEtiquetaColorFondo = parseHexColor(platoCompleto.kdsEtiquetaColorFondo, '');
    plato.kdsEtiquetaColorLetra = parseHexColor(platoCompleto.kdsEtiquetaColorLetra, '');
    await marcarLineaMenu(plato, platoCompleto, data.cantidades[index], bolsaMenu);
    plato.resumenComplementosImpresion = {
      mostrarCantidad: platoCompleto.resumenComplementosImpresion?.mostrarCantidad !== false,
      mostrarMontoExtra: platoCompleto.resumenComplementosImpresion?.mostrarMontoExtra !== false
    };
    // ===== FIN v3.0 =====

    console.log(`✅ Plato ${index}: ${platoCompleto.nombre} (id=${platoCompleto.id}, tipoServicio=${plato.tipoServicio}, precioUnitario=${plato.precioUnitario})`);
  }

  // ========== PLAN_METODO_PRUEBA_ADMIN: comanda de prueba del admin ==========
  // Solo un admin puede marcarla; los platos quedan con precio 0 (todo monto
  // derivado sale 0) y omitirPago la cierra sola como 'pagado' al entregar.
  const esPruebaSolicitada = data.esPrueba === true;
  delete data.esPrueba;
  if (esPruebaSolicitada) {
    if (rolActorJwt !== 'admin') {
      const err = new Error('Solo un administrador puede crear comandas de prueba');
      err.statusCode = 403;
      throw err;
    }
    for (const p of data.platos) {
      p.precioBase = 0;
      p.extraComplementos = 0;
      p.totalUnidadesComplementos = 0;
      p.precioUnitario = 0;
      p.precio = 0;
      if (Array.isArray(p.complementosSeleccionados)) {
        p.complementosSeleccionados = p.complementosSeleccionados.map((c) => ({ ...c, precio: 0 }));
      }
    }
    data.omitirPago = true;
    data.pagoOmitido = {
      motivo: 'PRUEBA',
      usuarioId: data.createdBy || data.mozos || null,
      fechaActivacion: ahora,
    };
  }
  data.esPrueba = esPruebaSolicitada;

  const recortarNombreCliente = (v) => {
    if (typeof v !== 'string') return null;
    const t = v.trim().slice(0, 60);
    return t || null;
  };
  const nombreClienteAlta = recortarNombreCliente(data.clienteNombre) || recortarNombreCliente(data.clienteNombreParaLlevar);
  data.clienteNombre = nombreClienteAlta;
  data.clienteNombreParaLlevar = nombreClienteAlta;
  if (Array.isArray(data.platos)) {
    data.platos.forEach((p) => {
      if (p) p.clienteNombreLinea = recortarNombreCliente(p.clienteNombreLinea);
    });
  }

  // ========== OBTENER DATOS DESNORMALIZADOS ==========
  // Obtener mozoNombre, mesaNumero, areaNombre para guardar en el documento
  const datosDesnormalizados = await obtenerDatosDesnormalizados(data.mesas, data.mozos);
  
  // Calcular totales de platos
  const totalPlatos = data.platos.length;
  const platosActivos = data.platos.filter(p => !p.eliminado && !p.anulado).length;
  
  // Añadir campos desnormalizados a data
  data.mozoNombre = datosDesnormalizados.mozoNombre;
  data.mesaNumero = datosDesnormalizados.mesaNumero;
  data.areaNombre = datosDesnormalizados.areaNombre;
  data.totalPlatos = totalPlatos;
  data.platosActivos = platosActivos;
  
  console.log(`✅ [FASE A1] Datos desnormalizados: mozo="${data.mozoNombre}", mesa=${data.mesaNumero}, área="${data.areaNombre}"`);
  // ========== FIN FASE A1 ==========
  
  // FASE 1: Calcular estado global inicial basado en estados de platos
  if (!data.status) {
    data.status = calcularEstadoGlobalInicial(data.platos);
    console.log(`FASE1: Estado global calculado: "${data.status}" basado en estados de platos`);
  }
  if (data.programadaPorReserva) {
    data.status = 'en_espera';
  }
  
  // Validar que las cantidades coincidan con los platos (REQUERIDO - rechazar si no coincide)
  if (data.platos.length !== data.cantidades.length) {
    const error = new Error(`Desincronización: ${data.platos.length} platos pero ${data.cantidades.length} cantidades. Deben coincidir.`);
    error.statusCode = 400;
    throw error;
  }
  
  logger.info('Resumen de platos y cantidades', {
    platosCount: data.platos.length,
    cantidadesCount: data.cantidades.length
  });

  aplicarNumeroSerieComanda(data, platosMap);
  
  // Establecer timestamp inicial para estado 'en_espera' (estado por defecto)
  if (!data.tiempoEnEspera && (!data.status || data.status === 'en_espera')) {
    data.tiempoEnEspera = moment.tz("America/Lima").toDate();
  }

  const inicioArmado = parseArmadoInicio(data.armadoIniciadoEn);
  const fallbackArmado = data.tiempoArmadoSegundos;
  if (inicioArmado || (fallbackArmado != null && fallbackArmado !== '')) {
    const enviadoArmado = moment.tz('America/Lima').toDate();
    const calcArmado = segundosArmado({
      iniciadoEn: inicioArmado,
      enviadoEn: enviadoArmado,
      fallbackSegundos: fallbackArmado
    });
    if (calcArmado.segundos != null) {
      data.armadoIniciadoEn = inicioArmado;
      data.armadoEnviadoEn = enviadoArmado;
      data.tiempoArmadoSegundos = calcArmado.segundos;
      if (calcArmado.clamped) {
        logger.warn('tiempoArmadoSegundos clamped', {
          segundos: calcArmado.segundos,
          mozo: data.mozos || null
        });
      }
    } else {
      delete data.armadoIniciadoEn;
      delete data.armadoEnviadoEn;
      delete data.tiempoArmadoSegundos;
    }
  } else {
    delete data.armadoIniciadoEn;
    delete data.armadoEnviadoEn;
    delete data.tiempoArmadoSegundos;
  }
  delete data.tiempoArmadoAcumuladoSegundos;
  
  // Inicializar historial de estados con el estado inicial
  if (!data.historialEstados || data.historialEstados.length === 0) {
    data.historialEstados = [{
      status: data.status || 'en_espera',
      statusAnterior: null,
      timestamp: moment.tz("America/Lima").toDate(),
      usuario: data.createdBy || data.mozos || null,
      accion: 'Comanda creada',
      deviceId: data.deviceId || null,
      sourceApp: data.sourceApp || null,
      motivo: null
    }];
  }
  
  const nuevaComanda = await comandaModel.create(data);
  logger.info('Comanda creada exitosamente', {
    comandaId: nuevaComanda._id,
    comandaNumber: nuevaComanda.comandaNumber,
    mesaId: nuevaComanda.mesas,
    mozoId: nuevaComanda.mozos
  });

  // PLAN_METODO_PRUEBA_ADMIN: auditoría de comandas de prueba
  if (nuevaComanda.esPrueba === true) {
    try {
      const AuditoriaAcciones = mongoose.model('AuditoriaAcciones');
      await AuditoriaAcciones.create({
        accion: 'COMANDA_PRUEBA_CREADA',
        entidadId: nuevaComanda._id,
        entidadTipo: 'comanda',
        usuario: data.createdBy || data.mozos || null,
        motivo: 'PRUEBA',
        metadata: {
          comandaNumber: nuevaComanda.comandaNumber,
          mesaId: nuevaComanda.mesas || null,
          mozoId: nuevaComanda.mozos || null,
          total: 0,
        },
      });
    } catch (pruebaAuditErr) {
      logger.warn('No se pudo auditar COMANDA_PRUEBA_CREADA (no crítico)', { error: pruebaAuditErr.message });
    }
  }

  // ========== ASOCIAR COMANDA AL PEDIDO ==========
  // Mozos: reutiliza pedido abierto de la mesa (agrupa comandas del mismo servicio).
  // Dashboard: pedido dedicado por comanda (no agrupar con mozos ni entre sí).
  // Sin mesa (para llevar): pedido.mesa es obligatorio; no se agrupa en pedido de mesa.
  if (!esSinMesa) {
  try {
    let pedido;
    if (data.origenCreacion === 'dashboard') {
      pedido = await pedidoModel.create({
        mesa: nuevaComanda.mesas,
        numMesa: datosDesnormalizados.mesaNumero,
        areaNombre: datosDesnormalizados.areaNombre,
        mozo: nuevaComanda.mozos,
        nombreMozo: datosDesnormalizados.mozoNombre || 'Sin asignar',
        estado: 'abierto',
        cliente: nuevaComanda.cliente || null,
        clienteNombre: nuevaComanda.clienteNombre || null,
        comandas: [nuevaComanda._id],
        comandasNumbers: [nuevaComanda.comandaNumber]
      });
      console.log(`✅ Comanda dashboard #${nuevaComanda.comandaNumber} → Pedido dedicado #${pedido.pedidoId}`);
    } else {
      const datosPedidoMesa = {
        numMesa: datosDesnormalizados.mesaNumero,
        areaNombre: datosDesnormalizados.areaNombre,
        nombreMozo: datosDesnormalizados.mozoNombre || 'Sin asignar'
      };
      let principalReserva = null;
      if (data.origenReserva) {
        const Reserva = require('../database/models/reserva.model');
        const reservaLean = await Reserva.findById(data.origenReserva).select('comandaGenerada').lean();
        const genId = reservaLean?.comandaGenerada;
        if (genId && String(genId) !== String(nuevaComanda._id)) {
          principalReserva = await comandaModel.findById(genId);
          if (principalReserva?.pedido) {
            const pedidoExistente = await pedidoModel.findById(principalReserva.pedido);
            if (pedidoExistente && pedidoExistente.estado === 'abierto' && pedidoExistente.isActive !== false) {
              pedido = pedidoExistente;
            }
          }
        }
      }
      if (!pedido) {
        const hermana = await comandaModel.findOne({
          mesas: nuevaComanda.mesas,
          mozos: nuevaComanda.mozos,
          _id: { $ne: nuevaComanda._id },
          IsActive: { $ne: false },
          status: { $nin: ['pagado', 'completado', 'cancelado', 'anulado'] },
          pedido: { $ne: null }
        }).sort({ createdAt: -1 }).select('pedido').lean();
        if (hermana?.pedido) {
          const pedidoHermana = await pedidoModel.findById(hermana.pedido);
          if (pedidoHermana && pedidoHermana.isActive !== false && pedidoHermana.estado === 'abierto') {
            pedido = pedidoHermana;
          }
        }
      }
      if (!pedido) {
        pedido = await pedidoModel.obtenerOcrearPedidoAbierto(
          nuevaComanda.mesas,
          nuevaComanda.mozos,
          datosPedidoMesa
        );
      }
      if (principalReserva) {
        if (String(principalReserva.pedido || '') !== String(pedido._id)) {
          principalReserva.pedido = pedido._id;
          await principalReserva.save();
        }
        if (!pedido.comandas.some((c) => c.toString() === principalReserva._id.toString())) {
          pedido.comandas.push(principalReserva._id);
          pedido.comandasNumbers.push(principalReserva.comandaNumber);
        }
      }
      if (!pedido.comandas.some((c) => c.toString() === nuevaComanda._id.toString())) {
        pedido.comandas.push(nuevaComanda._id);
        pedido.comandasNumbers.push(nuevaComanda.comandaNumber);
      }
      await pedido.save();
      console.log(`✅ Comanda #${nuevaComanda.comandaNumber} asociada al Pedido #${pedido.pedidoId} (mesa ${datosDesnormalizados.mesaNumero})`);
    }

    nuevaComanda.pedido = pedido._id;
    await nuevaComanda.save();
  } catch (pedidoError) {
    // No bloquear la creación de comanda si falla la asociación con pedido
    console.error('⚠️ Error al asociar comanda con pedido (no crítico):', pedidoError.message);
    logger.warn('Error al asociar comanda con pedido', {
      comandaId: nuevaComanda._id,
      error: pedidoError.message
    });
  }
  }
  // ========== FIN ASOCIACIÓN PEDIDO ==========

  // Actualizar estado de la mesa a "pedido" automáticamente cuando se crea la comanda
  // Si la mesa estaba en "preparado", cambiar a "pedido" para la nueva comanda
  // Si la mesa estaba en "libre", cambiar a "pedido"
  // Reserva aprobada: la mesa sigue 'reservado' (morado) aunque se agreguen platos
  if (mesa) {
  const esComandaDeReserva = !!(data.origenReserva || data.origenCreacion === 'reserva');
  if (mesaEstadoEsReserva(estadoMesa) && esComandaDeReserva) {
    logger.debug('Mesa reserva: se mantiene estado', { mesaId: mesa._id, numMesa: mesa.nummesa, estadoMesa });
  } else if (estadoMesa === 'preparado' || estadoMesa === 'libre' || estadoMesa === 'reservado' || estadoMesa === 'entregado' || estadoMesa === 'pagado') {
    await mesasModel.updateOne(
      { _id: data.mesas },
      { $set: { estado: 'pedido' } }
    );
    console.log(`✅ Mesa ${mesa.nummesa} actualizada de "${estadoMesa}" a estado "pedido"`);
  }
  
  // Emitir evento Socket.io de mesa actualizada
  if (global.emitMesaActualizada) {
    await global.emitMesaActualizada(mesa._id);
  }
  }
  
  logger.debug('Comanda guardada en MongoDB', {
    _id: nuevaComanda._id,
    platosCount: nuevaComanda.platos?.length,
    cantidadesCount: nuevaComanda.cantidades?.length,
    platos: nuevaComanda.platos?.map(p => ({
      platoId: p.plato?.toString() || p.plato,
      estado: p.estado
    })),
    cantidades: nuevaComanda.cantidades
  });
  
  // Obtener la comanda recién creada con populate (opcional para tests).
  // Para llevar no espera el populate: la respuesta sale con el documento creado
  // y cocina recibe el snapshot ya poblado en el emit posterior.
  let comandaCreada = nuevaComanda;
  if (!esSinMesa) try {
    comandaCreada = await comandaModel
      .findById(nuevaComanda._id)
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
    console.log('✅ FASE1: Comanda populada correctamente');
    
    // Asegurar que los platos estén populados (fallback manual)
    const comandasConPlatos = await ensurePlatosPopulated([comandaCreada]);
    comandaCreada = comandasConPlatos[0];
  } catch (populateError) {
    console.warn('⚠️ Tests: Retornando sin populate:', populateError.message);
    // En tests, retornar comanda sin populate
  }

  const idTicketAlta = comandaCreada?._id || nuevaComanda._id;
  setImmediate(async () => {
    try {
      const aprobacionService = require('../services/aprobacionComanda.service');
      await aprobacionService.crearTicketPendienteDesdeComanda(idTicketAlta);
    } catch (ticketAltaErr) {
      logger.warn('Ticket PENDIENTE al crear comanda no se pudo generar', {
        comandaId: nuevaComanda._id,
        error: ticketAltaErr.message
      });
    }
    if (global.emitReporteComandaNueva) {
      try {
        await global.emitReporteComandaNueva(comandaCreada);
      } catch (error) {
        console.error('⚠️ Error al emitir evento reportes:comanda-nueva (no crítico):', error);
      }
    }
  });

  return { comanda: comandaCreada };
};

function nombreLineaComanda(linea) {
  const plato = linea?.plato && typeof linea.plato === 'object' ? linea.plato : {};
  const candidatos = [
    linea?.nombreCocinaPedido,
    linea?.nombre,
    plato.nombre,
    plato.nombreCocina,
  ];
  for (const c of candidatos) {
    const s = String(c || '').trim();
    if (s && s !== 'Plato' && s !== 'Plato desconocido' && s !== 'Sin nombre') return s;
  }
  return '';
}

/**
 * Eliminar comanda lógicamente (soft-delete) con auditoría completa
 * @param {String} comandaId - ID de la comanda
 * @param {String} usuarioId - ID del usuario que elimina
 * @param {String} motivo - Motivo de la eliminación (obligatorio)
 * @returns {Promise<Object>} - Comanda eliminada
 */
const eliminarLogicamente = async (comandaId, usuarioId, motivo, requerirMotivo = false) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(comandaId)) {
      const error = new Error('ID de comanda inválido');
      error.statusCode = 400;
      throw error;
    }
    
    if (requerirMotivo && (!motivo || motivo.trim() === '')) {
      const error = new Error('El motivo de eliminación es obligatorio');
      error.statusCode = 400;
      throw error;
    }
    
    if (!motivo || motivo.trim() === '') {
      motivo = 'Eliminación sin motivo especificado (legacy)';
    }
    
    const comandaSnapshot = await comandaModel.findById(comandaId)
      .populate('platos.plato', 'nombre precio codigo nombreCocina')
      .lean();
    if (!comandaSnapshot) {
      const error = new Error('Comanda no encontrada');
      error.statusCode = 404;
      throw error;
    }

    const eraPendienteAprobacion = comandaSnapshot.status === 'pendiente_aprobar';
    const usuarioObjId = validarUsuarioId(usuarioId);
    const ts = moment.tz('America/Lima').toDate();
    let eliminadaPorNombre = '';
    if (usuarioObjId) {
      const mozosModel = require('../database/models/mozos.model');
      const mozo = await mozosModel.findById(usuarioObjId).select('name').lean();
      eliminadaPorNombre = String(mozo?.name || '').trim();
    }

    // Anular tickets de cocina pendientes vinculados (evita tickets huérfanos)
    await anularTicketsPendientesComanda(comandaId, motivo, {
      comandaNumber: comandaSnapshot.comandaNumber
    });

    // Archivar bouchers: si quedan activos, reportes/mozos/tickets siguen contando la venta
    try {
      const { desactivarBouchersDeComanda } = require('./boucher.repository');
      await desactivarBouchersDeComanda(comandaId);
    } catch (boucherErr) {
      console.error('⚠️ Error al archivar bouchers de comanda eliminada:', boucherErr.message);
    }

    let precioTotalOriginal = comandaSnapshot.precioTotalOriginal;
    if (!precioTotalOriginal && comandaSnapshot.platos?.length > 0) {
      precioTotalOriginal = 0;
      for (let i = 0; i < comandaSnapshot.platos.length; i++) {
        const platoItem = comandaSnapshot.platos[i];
        const cantidad = comandaSnapshot.cantidades?.[i] || 1;
        if (platoItem.precioUnitario != null) {
          precioTotalOriginal += Number(platoItem.precioUnitario) * cantidad;
          continue;
        }
        const ref = platoItem.plato;
        const precioYa = ref && typeof ref === 'object' ? Number(ref.precio) : 0;
        if (precioYa > 0) {
          precioTotalOriginal += precioYa * cantidad;
        } else {
          const plato = await platoModel.findById(ref?._id || ref).select('precio').lean();
          if (plato?.precio) precioTotalOriginal += plato.precio * cantidad;
        }
      }
    }

    const historialEntries = (comandaSnapshot.platos || []).map((platoItem, index) => ({
      platoId: platoItem.platoId,
      nombreOriginal: nombreLineaComanda(platoItem) || 'Plato desconocido',
      cantidadOriginal: comandaSnapshot.cantidades?.[index] || 1,
      cantidadFinal: 0,
      estado: 'eliminado-completo',
      timestamp: ts,
      usuario: usuarioObjId,
      usuarioNombre: eliminadaPorNombre || null,
      motivo: `comanda-${motivo}`,
    }));

    const nuevaVersion = (comandaSnapshot.version || 1) + 1;

    // Soft-delete atómico: evita re-validar subdocumentos legacy corruptos (ej. finalizadoPor.rol)
    const comanda = await comandaModel.findByIdAndUpdate(
      comandaId,
      {
        $set: {
          fechaEliminacion: ts,
          motivoEliminacion: motivo,
          eliminadaPor: usuarioObjId,
          eliminadaPorNombre: eliminadaPorNombre || null,
          IsActive: false,
          eliminada: true,
          status: 'cancelado',
          version: nuevaVersion,
          revisionTicket: Math.max(0, Math.floor(Number(comandaSnapshot.revisionTicket) || 0)) + 1,
          ...(precioTotalOriginal ? { precioTotalOriginal } : {}),
        },
        ...(historialEntries.length > 0
          ? { $push: { historialPlatos: { $each: historialEntries } } }
          : {}),
      },
      { new: true, runValidators: false }
    );

    if (!comanda) {
      const error = new Error('Comanda no encontrada');
      error.statusCode = 404;
      throw error;
    }

    console.log('🗑️ Comanda eliminada lógicamente (soft-delete):', comandaId);
    // El documento queda en Mongo con eliminada=true. No entra en reportes/listados;
    // el registro oficial es auditoría (comanda_eliminada).
    
    try {
      await HistorialComandas.create({
        comandaId: comanda._id,
        version: nuevaVersion,
        status: normalizarStatusHistorial(comandaSnapshot.status),
        platos: (comandaSnapshot.platos || []).map((p, idx) => ({
          plato: (p.plato && typeof p.plato === 'object') ? (p.plato._id || p.plato) : p.plato,
          platoId: p.platoId,
          estado: p.estado,
          cantidad: comandaSnapshot.cantidades?.[idx] || 1,
          nombre: nombreLineaComanda(p) || 'Plato desconocido',
          precio: p.precioUnitario != null ? Number(p.precioUnitario) : (p.plato?.precio || 0),
        })),
        cantidades: comandaSnapshot.cantidades || [],
        observaciones: comandaSnapshot.observaciones,
        usuario: usuarioObjId,
        accion: 'eliminada',
        motivo,
        precioTotal: precioTotalOriginal || comandaSnapshot.precioTotal || 0,
      });
    } catch (historialError) {
      console.error('⚠️ Error al guardar historial de comanda:', historialError.message);
    }
    
    const mesaId = comandaSnapshot.mesas;
    let reservaCancelada = null;
    const esComandaReserva = comandaSnapshot.origenCreacion === 'reserva'
      || !!comandaSnapshot.origenReserva
      || comandaSnapshot.programadaPorReserva === true;
    if (esComandaReserva) {
      try {
        reservaCancelada = await getReservaRepository().cancelarReservaPorComandaEliminada(
          comandaSnapshot,
          motivo
        );
      } catch (reservaErr) {
        console.error('⚠️ Error al cancelar reserva vinculada:', reservaErr.message);
      }
    }

    if (mesaId) {
      try {
        await recalcularEstadoMesa(mesaId, null, {
          forzar: eraPendienteAprobacion || !!reservaCancelada
        });
        console.log(`✅ Estado de mesa ${mesaId} recalculado después de eliminar comanda`);
      } catch (error) {
        console.error(`⚠️ Error al recalcular estado de mesa después de eliminar comanda:`, error.message);
      }
    }

    if (reservaCancelada && global.emitReservaCancelada) {
      try {
        await global.emitReservaCancelada(reservaCancelada._id, motivo);
      } catch (e) {
        console.error('⚠️ Error al emitir reserva-cancelada:', e.message);
      }
    }

    if (comandaSnapshot.pedido) {
      try {
        const pedido = await pedidoModel.findById(comandaSnapshot.pedido);
        if (pedido && pedido.estado === 'abierto') {
          await pedido.calcularTotales();
          await pedido.save();
          console.log(`✅ Pedido #${pedido.pedidoId} recalculado tras eliminar comanda`);
        }
      } catch (pedidoError) {
        console.error('⚠️ Error al recalcular pedido tras eliminar comanda:', pedidoError.message);
      }
    }

    if (comandaSnapshot.mesas) {
      try {
        const { bloquearMesaEspecial } = require('../utils/mesaEspecial');
        const mesaIdBloqueo = comandaSnapshot.mesas._id || comandaSnapshot.mesas;
        await bloquearMesaEspecial(mesaIdBloqueo, 'comanda_eliminada');
      } catch (bloqErr) {
        console.error('No se pudo bloquear Invitados tras eliminar comanda', bloqErr.message);
      }
    }

    const poblada = await comandaModel.findById(comandaId)
      .populate('platos.plato', 'nombre precio codigo nombreCocina')
      .populate('mesas', 'nummesa nombreCombinado nombreMesa estado')
      .populate('mozos', 'name')
      .lean();
    return poblada || comanda;
  } catch (error) {
    console.error("❌ Error al eliminar comanda lógicamente:", error);
    throw error;
  }
};

/**
 * Comandas borradas en dashboard antes de persistir `eliminada` / `status=cancelado`
 * seguían apareciendo en reportes y mozos. Alinea esos documentos y sus bouchers.
 */
const repararFlagsComandasEliminadas = async () => {
  try {
    const filtroHuellaEliminacion = {
      $or: [
        { eliminada: true },
        { fechaEliminacion: { $ne: null } },
        { motivoEliminacion: { $exists: true, $nin: [null, ''] } }
      ]
    };
    const result = await comandaModel.updateMany(
      {
        $and: [
          filtroHuellaEliminacion,
          {
            $or: [
              { eliminada: { $ne: true } },
              { status: { $ne: 'cancelado' } },
              { IsActive: { $ne: false } }
            ]
          }
        ]
      },
      {
        $set: {
          eliminada: true,
          status: 'cancelado',
          IsActive: false
        }
      }
    );
    let bouchersArchivados = 0;
    try {
      const { desactivarBouchersDeComanda } = require('./boucher.repository');
      const ids = await comandaModel.find(filtroHuellaEliminacion).select('_id').lean();
      for (const doc of ids) {
        bouchersArchivados += await desactivarBouchersDeComanda(doc._id) || 0;
      }
    } catch (boucherErr) {
      console.error('⚠️ Error al archivar bouchers de comandas ya eliminadas:', boucherErr.message);
    }
    const comandasAlineadas = result.modifiedCount || 0;
    if (comandasAlineadas || bouchersArchivados) {
      console.log(
        `🔧 Comandas eliminadas alineadas: ${comandasAlineadas} documento(s), ${bouchersArchivados} boucher(s) archivado(s)`
      );
    }
    return { comandasAlineadas, bouchersArchivados };
  } catch (error) {
    console.error('⚠️ Error al reparar flags de comandas eliminadas:', error.message);
    return { comandasAlineadas: 0, bouchersArchivados: 0 };
  }
};

/**
 * Función legacy - Mantener compatibilidad pero usar soft-delete
 * @deprecated Usar eliminarLogicamente en su lugar
 */
const eliminarComanda = async (comandaId, usuarioId = null, motivo = 'Eliminación sin motivo especificado') => {
  try {
    // Validar que el ID sea válido
    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(comandaId)) {
      const error = new Error('ID de comanda inválido');
      error.statusCode = 400;
      throw error;
    }
    
    // Obtener la comanda antes de eliminarla para saber qué mesa afecta
    const comandaAEliminar = await comandaModel.findById(comandaId);
    if (!comandaAEliminar) {
      const error = new Error('Comanda no encontrada');
      error.statusCode = 404;
      throw error;
    }
    
    const mesaId = comandaAEliminar.mesas;
    
    // Usar soft-delete en lugar de eliminación física
    const deletedComanda = await eliminarLogicamente(comandaId, usuarioId, motivo);
    console.log('🗑️ Comanda eliminada (soft-delete):', comandaId);
    
    // Verificar si hay otras comandas activas en la mesa
    // IMPORTANTE: Incluir comandas en estado "entregado" que aún no están pagadas
    // Solo excluir las que están pagadas o completadas
    const comandasRestantes = await comandaModel.find({
      mesas: mesaId,
      IsActive: true,
      status: { $nin: ['pagado', 'completado'] }
    });
    
    // Determinar el estado correcto de la mesa basado en las comandas restantes
    let nuevoEstadoMesa = 'libre';
    
    if (comandasRestantes.length > 0) {
      // Prioridad 1: Verificar si hay comandas en estado "entregado" (no pagadas)
      // Estas comandas deben dejar la mesa en "entregado" (lista para cobrar) hasta que se paguen
      const hayComandasEntregadas = comandasRestantes.some(c => c.status?.toLowerCase() === 'entregado');
      
      if (hayComandasEntregadas) {
        // Si hay comandas entregadas pero no pagadas, la mesa debe estar en "entregado"
        nuevoEstadoMesa = 'entregado';
        console.log(`✅ Mesa tiene ${comandasRestantes.length} comanda(s) restante(s), incluyendo ${comandasRestantes.filter(c => c.status?.toLowerCase() === 'entregado').length} en estado "entregado" (no pagadas) - Mesa a "entregado"`);
      } else {
        // Prioridad 2: Verificar si hay comandas en estado "recoger" (preparado)
        const hayComandasPreparadas = comandasRestantes.some(c => c.status?.toLowerCase() === 'recoger');
        
        if (hayComandasPreparadas) {
          // Si hay comandas preparadas, la mesa debe estar en "preparado"
          nuevoEstadoMesa = 'preparado';
          console.log(`✅ Mesa tiene ${comandasRestantes.length} comanda(s) restante(s) en estado "recoger" - Mesa a "preparado"`);
        } else {
          // Prioridad 3: Si hay comandas pero no están preparadas, deben estar en "en_espera" (pedido)
          const hayComandasEnEspera = comandasRestantes.some(c => c.status?.toLowerCase() === 'en_espera');
          if (hayComandasEnEspera) {
            nuevoEstadoMesa = 'pedido';
            console.log(`✅ Mesa tiene ${comandasRestantes.length} comanda(s) restante(s) en estado "en_espera" - Mesa a "pedido"`);
          }
        }
      }
    } else {
      // No hay comandas activas (o todas están pagadas), la mesa debe estar en "libre"
      nuevoEstadoMesa = 'libre';
      console.log(`✅ No hay comandas activas restantes (o todas están pagadas) - Mesa a "libre"`);
    }
    
    // Actualizar el estado de la mesa
    const mesa = await mesasModel.findById(mesaId);
    if (mesa) {
      const estadoAnterior = mesa.estado;
      mesa.estado = nuevoEstadoMesa;
      await mesa.save();
      console.log(`✅ Mesa ${mesa.nummesa} actualizada de "${estadoAnterior}" a "${nuevoEstadoMesa}" después de eliminar comanda`);
      
      // Emitir evento Socket.io de mesa actualizada
      if (global.emitMesaActualizada) {
        await global.emitMesaActualizada(mesa._id);
      }
    } else {
      console.warn(`⚠️ No se encontró la mesa ${mesaId} para actualizar su estado`);
    }
    
    return deletedComanda;
  } catch (error) {
    console.error("error al eliminar la comanda", error);
    throw error;
  }
};

/**
 * Editar comanda con auditoría completa de cambios
 * @param {String} comandaId - ID de la comanda
 * @param {Array} platosNuevos - Array de platos nuevos
 * @param {Array} platosEliminados - Array de IDs de platos eliminados
 * @param {String} usuarioId - ID del usuario que edita
 * @param {String} motivo - Motivo de la edición (opcional)
 * @returns {Promise<Object>} - Comanda actualizada
 */
const editarConAuditoria = async (comandaId, platosNuevos, platosEliminados, usuarioId, motivo = null) => {
  try {
    const comanda = await comandaModel.findById(comandaId);
    if (!comanda) {
      throw new Error('Comanda no encontrada');
    }
    
    // Populate platos antes de crear snapshot para obtener nombres
    await comanda.populate('platos.plato');
    
    // Snapshot antes de la edición
    const snapshotAntes = {
      platos: comanda.platos.map((p, idx) => {
        let nombrePlato = 'Plato desconocido';
        if (p.plato) {
          if (typeof p.plato === 'object' && p.plato.nombre) {
            nombrePlato = p.plato.nombre;
          } else if (p.plato._id) {
            // Si es ObjectId, buscar el plato completo
            // Nota: esto se hará de forma asíncrona, pero para el snapshot usamos el ID
            nombrePlato = 'Plato desconocido'; // Se actualizará después
          }
        }
        return {
          platoId: p.platoId,
          plato: p.plato?._id || p.plato,
          nombre: nombrePlato,
          // v3.0: usar precioUnitario snapshot si está disponible
          precio: p.precioUnitario != null ? Number(p.precioUnitario) : (p.plato?.precio || 0),
          cantidad: comanda.cantidades[idx] || 1,
          estado: p.estado
        };
      }),
      cantidades: [...comanda.cantidades],
      observaciones: comanda.observaciones
    };
    
    // Obtener nombres de platos si no están populados
    for (let i = 0; i < snapshotAntes.platos.length; i++) {
      const p = snapshotAntes.platos[i];
      if (p.nombre === 'Plato desconocido' && p.plato) {
        const platoCompleto = await platoModel.findById(p.plato);
        if (platoCompleto) {
          snapshotAntes.platos[i].nombre = platoCompleto.nombre;
          snapshotAntes.platos[i].precio = platoCompleto.precio || 0;
        }
      }
    }
    
    // Inicializar historialPlatos si no existe
    if (!comanda.historialPlatos) {
      comanda.historialPlatos = [];
    }
    
    // Registrar platos eliminados en historial y REMOVER completamente del array
    if (platosEliminados && platosEliminados.length > 0) {
      // Populate platos antes de procesar eliminados para obtener nombres
      await comanda.populate('platos.plato');
      
      // Array para almacenar índices a eliminar (en orden inverso para evitar problemas al eliminar)
      const indicesAEliminar = [];
      const platosInfoEliminados = [];
      
      for (const platoEliminado of platosEliminados) {
        // Mejorar búsqueda para manejar tanto ObjectId como ID numérico
        const platoEliminadoId = platoEliminado.platoId;
        const esObjectId = typeof platoEliminadoId === 'string' && platoEliminadoId.length === 24;
        
        const platoOriginal = comanda.platos.find(p => {
          // Comparar por platoId numérico
          if (p.platoId && p.platoId === platoEliminadoId) {
            return true;
          }
          // Comparar por ObjectId del plato (string)
          if (p.plato && p.plato.toString() === platoEliminadoId) {
            return true;
          }
          // Si el plato eliminado es ObjectId, comparar con p.plato
          if (esObjectId && p.plato) {
            const platoStr = typeof p.plato === 'object' ? p.plato._id?.toString() : p.plato.toString();
            if (platoStr === platoEliminadoId) {
              return true;
            }
          }
          // Si el plato eliminado es numérico, comparar con p.platoId
          if (!esObjectId && p.platoId == platoEliminadoId) {
            return true;
          }
          return false;
        });
        
        console.log(`🔍 Buscando plato a eliminar: platoId=${platoEliminadoId}, encontrado=${platoOriginal ? 'SÍ' : 'NO'}`);
        
        if (platoOriginal) {
          const index = comanda.platos.indexOf(platoOriginal);
          const cantidad = comanda.cantidades[index] || 1;
          
          // Obtener nombre del plato (populado o desde el modelo)
          let nombrePlato = 'Plato desconocido';
          if (platoOriginal.plato) {
            if (typeof platoOriginal.plato === 'object' && platoOriginal.plato.nombre) {
              nombrePlato = platoOriginal.plato.nombre;
            } else if (platoOriginal.plato._id) {
              // Si es ObjectId, buscar el plato completo
              const platoCompleto = await platoModel.findById(platoOriginal.plato._id || platoOriginal.plato);
              if (platoCompleto) {
                nombrePlato = platoCompleto.nombre || 'Plato desconocido';
              }
            }
          }
          
          // Si aún no tenemos nombre, intentar buscar por platoId numérico
          if ((!nombrePlato || nombrePlato === 'Plato desconocido') && platoOriginal.platoId) {
            const platoPorId = await platoModel.findOne({ id: platoOriginal.platoId });
            if (platoPorId && platoPorId.nombre) {
              nombrePlato = platoPorId.nombre;
              console.log(`✅ Nombre encontrado por platoId ${platoOriginal.platoId}: ${nombrePlato}`);
            }
          }
          
          console.log(`📝 Guardando plato eliminado: platoId=${platoOriginal.platoId}, nombre=${nombrePlato}`);
          
          // Guardar información para historial
          platosInfoEliminados.push({
            platoId: platoOriginal.platoId,
            nombreOriginal: nombrePlato,
            cantidadOriginal: cantidad,
            index: index
          });
          
          // Agregar índice a la lista (solo si no está ya)
          if (indicesAEliminar.indexOf(index) === -1) {
            indicesAEliminar.push(index);
          }
        }
      }
      
      // Registrar en historialPlatos
      for (const info of platosInfoEliminados) {
        comanda.historialPlatos.push({
          platoId: info.platoId,
          nombreOriginal: info.nombreOriginal,
          cantidadOriginal: info.cantidadOriginal,
          cantidadFinal: 0,
          estado: 'eliminado',
          timestamp: new Date(),
          usuario: validarUsuarioId(usuarioId),
          motivo: motivo || 'Plato eliminado de comanda'
        });
      }
      
      // Eliminar platos del array (en orden inverso para evitar problemas de índices)
      indicesAEliminar.sort((a, b) => b - a); // Ordenar descendente
      const platosAntes = comanda.platos.length;
      const cantidadesAntes = comanda.cantidades.length;
      
      for (const index of indicesAEliminar) {
        const platoEliminado = comanda.platos[index];
        const nombrePlato = platoEliminado?.plato?.nombre || platoEliminado?.platoId || 'desconocido';
        console.log(`🗑️ Eliminando plato en índice ${index}: ${nombrePlato}`);
        comanda.platos.splice(index, 1);
        comanda.cantidades.splice(index, 1);
      }
      
      console.log(`✅ ${platosInfoEliminados.length} plato(s) eliminado(s) completamente de comanda ${comanda.comandaNumber}`);
      if (indicesAEliminar.length > 0) {
        bumpRevisionTicketOnDoc(comanda);
      }
      console.log(`📊 Platos antes: ${platosAntes}, después: ${comanda.platos.length}`);
      console.log(`📊 Cantidades antes: ${cantidadesAntes}, después: ${comanda.cantidades.length}`);
      
      // Verificar que los arrays estén sincronizados (deben estar siempre sincronizados)
      if (comanda.platos.length !== comanda.cantidades.length) {
        const error = new AppError(
          `Desincronización crítica: ${comanda.platos.length} platos pero ${comanda.cantidades.length} cantidades después de eliminar. Deben coincidir.`,
          500
        );
        logger.error('Desincronización después de eliminar platos', {
          comandaId: comanda._id,
          comandaNumber: comanda.comandaNumber,
          platosLength: comanda.platos.length,
          cantidadesLength: comanda.cantidades.length
        });
        throw error;
      }
    }
    
    // Agregar nuevos platos (solo los que NO existen ya en la comanda)
    if (platosNuevos && platosNuevos.length > 0) {
      console.log(`➕ Procesando ${platosNuevos.length} plato(s) para comanda ${comanda.comandaNumber}`);
      
      for (const nuevoPlato of platosNuevos) {
        console.log(`🔍 Buscando plato: _id=${nuevoPlato.plato}, platoId=${nuevoPlato.platoId}`);
        
        // Verificar si el plato YA existe en la comanda (para actualizar, no agregar)
        const platoExistenteIndex = comanda.platos.findIndex(p => {
          const platoIdMatch = p.platoId && p.platoId === nuevoPlato.platoId;
          const platoObjectIdMatch = p.plato && p.plato.toString() === nuevoPlato.plato;
          return platoIdMatch || platoObjectIdMatch;
        });
        
        if (platoExistenteIndex !== -1) {
          // El plato ya existe, ACTUALIZAR sus propiedades
          console.log(`📝 Actualizando plato existente en índice ${platoExistenteIndex}`);
          const linea = comanda.platos[platoExistenteIndex];
          linea.estado = nuevoPlato.estado || linea.estado;
          linea.tipoServicio = normalizarTipoServicio(nuevoPlato.tipoServicio ?? linea.tipoServicio);
          const tipoPedidoNuevo = normalizarTipoPedido(nuevoPlato.tipoPedido);
          if (tipoPedidoNuevo) linea.tipoPedido = tipoPedidoNuevo;
          comanda.cantidades[platoExistenteIndex] = nuevoPlato.cantidad || comanda.cantidades[platoExistenteIndex];
          if (Array.isArray(nuevoPlato.complementosSeleccionados)) {
            let cat = await platoModel.findById(nuevoPlato.plato || linea.plato);
            if (!cat && nuevoPlato.platoId) cat = await platoModel.findOne({ id: nuevoPlato.platoId });
            if (cat) {
              linea.complementosSeleccionados = fusionarGuarnicionesPreseleccionadas(
                cat,
                nuevoPlato.complementosSeleccionados
              );
              aplicarCambioGuarnicionAPlato(linea, cat, {
                snapshotExistente: linea.guarnicionesMarcaSnapshot,
              });
            }
          }
          console.log(`✅ Plato actualizado: cantidad=${comanda.cantidades[platoExistenteIndex]}, estado=${linea.estado}, tipoServicio=${linea.tipoServicio}`);
        } else {
          // El plato NO existe, AGREGAR como nuevo
          console.log(`➕ Agregando nuevo plato...`);
          
          // Buscar el plato completo por _id
          let platoCompleto = await platoModel.findById(nuevoPlato.plato);
          
          // Si no se encuentra por _id, intentar buscar por platoId numérico
          if (!platoCompleto && nuevoPlato.platoId) {
            console.log(`⚠️ No se encontró plato por _id, intentando por platoId numérico: ${nuevoPlato.platoId}`);
            platoCompleto = await platoModel.findOne({ id: nuevoPlato.platoId });
          }
          
          if (platoCompleto) {
            if (platoCompleto.isActive === false) {
              throw new AppError(`Plato inactivo o eliminado. ID: ${platoCompleto.id ?? platoCompleto._id}`, 400);
            }
            const platoAgregado = {
              plato: platoCompleto._id,
              platoId: platoCompleto.id,
              estado: nuevoPlato.estado || 'pedido',
              tipoServicio: normalizarTipoServicio(nuevoPlato.tipoServicio),
              tipoPedido: normalizarTipoPedido(nuevoPlato.tipoPedido),
              complementosUnidosAlPlato: platoCompleto.complementosUnidosAlPlato === true,
              ocultarCronometroCocina: platoCompleto.ocultarCronometroCocina === true,
              juntarGuarnicionesEntreVariantes: platoCompleto.juntarGuarnicionesEntreVariantes === true,
              kdsEstiloCompacto: platoCompleto.kdsEstiloCompacto === true,
              kdsEtiquetaColorFondo: parseHexColor(platoCompleto.kdsEtiquetaColorFondo, ''),
              kdsEtiquetaColorLetra: parseHexColor(platoCompleto.kdsEtiquetaColorLetra, ''),
              numeroSerie: String(nuevoPlato.numeroSerie || '').replace(/\D/g, '').slice(0, 4),
              nombreCocinaPedido: String(nuevoPlato.nombreCocinaPedido || '').trim().slice(0, MAX_NOMBRE_COCINA_PEDIDO),
              variantePlato: nuevoPlato.variantePlato || undefined,
              complementosSeleccionados: fusionarGuarnicionesPreseleccionadas(
                platoCompleto,
                Array.isArray(nuevoPlato.complementosSeleccionados)
                  ? nuevoPlato.complementosSeleccionados
                  : []
              )
            };
            aplicarCambioGuarnicionAPlato(platoAgregado, platoCompleto);
            await marcarLineaMenu(platoAgregado, platoCompleto, nuevoPlato.cantidad || 1, { listo: false, pecho: 0, pierna: 0 });
            comanda.platos.push(platoAgregado);
            comanda.cantidades.push(nuevoPlato.cantidad || 1);
            console.log(`✅ Plato nuevo agregado: ${platoCompleto.nombre} (id numérico: ${platoCompleto.id}, cantidad: ${nuevoPlato.cantidad || 1}, tipoServicio: ${platoAgregado.tipoServicio})`);
          } else {
            const errorMsg = `❌ ERROR: No se pudo encontrar el plato con _id=${nuevoPlato.plato} o platoId=${nuevoPlato.platoId}`;
            console.error(errorMsg);
            logger.error('Plato no encontrado al agregar a comanda', {
              comandaId: comanda._id,
              comandaNumber: comanda.comandaNumber,
              nuevoPlato: nuevoPlato
            });
            // Lanzar error para que el usuario sepa que algo salió mal
            throw new AppError(
              `No se pudo encontrar el plato para agregar a la comanda. ID: ${nuevoPlato.plato || nuevoPlato.platoId}`,
              404
            );
          }
        }
      }
      
      console.log(`✅ Total de platos procesados: ${platosNuevos.length}. Platos totales en comanda: ${comanda.platos.length}`);
    }
    
    comanda.version++;
    
    // 🔥 SANITIZAR historialPlatos para limpiar usuarios inválidos existentes
    if (comanda.historialPlatos && comanda.historialPlatos.length > 0) {
      comanda.historialPlatos = sanitizarHistorialPlatos(comanda.historialPlatos);
      console.log(`🧹 HistorialPlatos sanitizado - ${comanda.historialPlatos.length} items`);
    }
    
    console.log(`💾 Guardando comanda ${comanda.comandaNumber} con ${comanda.platos.length} plato(s) después de edición`);
    console.log(`📋 Cantidades: ${comanda.cantidades.length}`);
    
    await comanda.save();
    
    // Verificar que se guardó correctamente
    const comandaVerificada = await comandaModel.findById(comanda._id);
    console.log(`✅ Comanda guardada. Platos en BD: ${comandaVerificada.platos.length}, Cantidades: ${comandaVerificada.cantidades.length}`);
    
    if (comandaVerificada.platos.length !== comanda.platos.length) {
      console.error(`❌ ERROR: Desincronización! Platos en memoria: ${comanda.platos.length}, Platos en BD: ${comandaVerificada.platos.length}`);
    }
    
    // Populate platos después de guardar para obtener nombres en el snapshot
    await comanda.populate('platos.plato');
    
    // Obtener nombres de platos si no están populados
    for (let i = 0; i < comanda.platos.length; i++) {
      const p = comanda.platos[i];
      if (p.plato && typeof p.plato === 'object' && !p.plato.nombre) {
        const platoCompleto = await platoModel.findById(p.plato._id || p.plato);
        if (platoCompleto) {
          // Actualizar referencia del plato con datos completos
          p.plato = platoCompleto;
        }
      }
    }
    
    // Guardar en historial de comandas
    try {
      await HistorialComandas.create({
        comandaId: comanda._id,
        version: comanda.version,
        status: comanda.status,
        platos: comanda.platos.map((p, idx) => {
          let nombrePlato = 'Plato desconocido';
          let precioPlato = 0;
          
          if (p.plato) {
            if (typeof p.plato === 'object' && p.plato.nombre) {
              nombrePlato = p.plato.nombre;
              precioPlato = p.plato.precio || 0;
            } else if (p.plato._id) {
              const platoCompleto = p.plato;
              if (platoCompleto && platoCompleto.nombre) {
                nombrePlato = platoCompleto.nombre;
                precioPlato = platoCompleto.precio || 0;
              }
            }
          }
          
          return {
            plato: p.plato?._id || p.plato,
            platoId: p.platoId,
            estado: p.estado,
            cantidad: comanda.cantidades[idx] || 1,
            nombre: nombrePlato,
            precio: precioPlato
          };
        }),
        cantidades: comanda.cantidades,
        observaciones: comanda.observaciones,
        usuario: validarUsuarioId(usuarioId),
        accion: 'editada',
        motivo: motivo
      });
    } catch (historialError) {
      console.error('⚠️ Error al guardar historial de comanda:', historialError.message);
    }
    
    // Obtener comanda actualizada con populate
    // IMPORTANTE: Recargar desde BD para asegurar que tenemos la versión más reciente
    const comandaActualizada = await comandaModel.findById(comandaId)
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
    
    // 🔥 AUDITORÍA: Asegurar que historialPlatos tenga nombres correctos
    if (comandaActualizada.historialPlatos && comandaActualizada.historialPlatos.length > 0) {
      let necesitaGuardar = false;
      for (let i = 0; i < comandaActualizada.historialPlatos.length; i++) {
        const h = comandaActualizada.historialPlatos[i];
        if (h.estado === 'eliminado' && (!h.nombreOriginal || h.nombreOriginal === 'Plato desconocido' || h.nombreOriginal === 'Sin nombre')) {
          // Buscar el plato por platoId numérico
          if (h.platoId) {
            const plato = await platoModel.findOne({ id: h.platoId });
            if (plato && plato.nombre) {
              comandaActualizada.historialPlatos[i].nombreOriginal = plato.nombre;
              necesitaGuardar = true;
              console.log(`✅ Nombre corregido en historialPlatos: platoId=${h.platoId}, nombre=${plato.nombre}`);
            }
          }
        }
      }
      // Guardar los cambios en el historialPlatos si hubo correcciones
      if (necesitaGuardar) {
        await comandaActualizada.save();
      }
    }
    
    console.log(`✅ Comanda ${comandaActualizada.comandaNumber} actualizada - Platos finales: ${comandaActualizada.platos.length}`);
    console.log(`📊 HistorialPlatos eliminados: ${comandaActualizada.historialPlatos?.filter(h => h.estado === 'eliminado').length || 0}`);
    
    return comandaActualizada;
  } catch (error) {
    console.error("❌ Error al editar comanda con auditoría:", error);
    throw error;
  }
};

const actualizarComanda = async (comandaId, newData) => {
  try {
    console.log('✏️ Actualizando comanda:', comandaId);
    console.log('📋 Datos a actualizar:', JSON.stringify(newData, null, 2));
    
    if (newData.platos) {
      if (!Array.isArray(newData.platos)) {
        throw new Error('Los platos deben ser un array');
      }

      const comanda = await comandaModel.findById(comandaId);
      if (comanda) {
        newData.version = (comanda.version || 1) + 1;
      }
      
      // Obtener los ids numéricos de los platos
      const bolsaMenu = { listo: false, pecho: 0, pierna: 0 };
      for (let index = 0; index < newData.platos.length; index++) {
        const plato = newData.platos[index];
        if (!plato.plato) {
          throw new Error(`El plato en la posición ${index} no tiene ID`);
        }
        
        // Buscar el plato para obtener su id numérico
        let platoCompleto = null;
        try {
          platoCompleto = await platoModel.findById(plato.plato);
          if (platoCompleto && platoCompleto.id) {
            plato.platoId = platoCompleto.id;
            console.log(`  - Plato ${index}: _id=${plato.plato}, id=${platoCompleto.id}, nombre=${platoCompleto.nombre}, Estado=${plato.estado || 'en_espera'}, tipoServicio=${plato.tipoServicio || 'mesa'}`);
          } else {
            console.warn(`⚠️ No se encontró el id numérico para el plato ${plato.plato}`);
          }
        } catch (error) {
          console.error(`Error al buscar el plato ${plato.plato}:`, error);
        }

        // Normalizar tipoServicio: 'mesa' | 'para_llevar' | 'extra_llevar' (default 'mesa').
        // Si el PUT no envía el campo, lo fijamos explícitamente a 'mesa' para que
        // mongoose no lo elimine al reemplazar el subdocumento.
        plato.tipoServicio = normalizarTipoServicio(plato.tipoServicio);
        const prev = comanda?.platos?.[index];
        plato.tipoPedido = normalizarTipoPedido(plato.tipoPedido)
          || normalizarTipoPedido(prev?.tipoPedido);
        const nombreVar = String(plato.nombreCocinaPedido || prev?.nombreCocinaPedido || '').trim();
        if (nombreVar) plato.nombreCocinaPedido = nombreVar.slice(0, MAX_NOMBRE_COCINA_PEDIDO);
        if (plato.variantePlato || prev?.variantePlato) {
          plato.variantePlato = plato.variantePlato || prev.variantePlato;
        }
        if (platoCompleto) await marcarLineaMenu(plato, platoCompleto, (comanda && comanda.cantidades && comanda.cantidades[index]) || 1, bolsaMenu);
        if (platoCompleto) {
          plato.complementosSeleccionados = fusionarGuarnicionesPreseleccionadas(
            platoCompleto,
            plato.complementosSeleccionados
          );
          aplicarCambioGuarnicionAPlato(plato, platoCompleto, {
            snapshotExistente: prev?.guarnicionesMarcaSnapshot,
          });
        }
      }
      const mapCats = new Map();
      // PLAN_METODO_PRUEBA_ADMIN: editar una comanda de prueba mantiene montos 0
      if (comanda?.esPrueba === true) {
        for (const p of newData.platos) {
          p.precioBase = 0;
          p.extraComplementos = 0;
          p.totalUnidadesComplementos = 0;
          p.precioUnitario = 0;
          p.precio = 0;
          if (Array.isArray(p.complementosSeleccionados)) {
            p.complementosSeleccionados = p.complementosSeleccionados.map((c) => ({ ...c, precio: 0 }));
          }
        }
      }
      for (const plato of newData.platos) {
        try {
          const cat = await platoModel.findById(plato.plato).lean();
          if (cat) mapCats.set(String(cat._id), cat);
        } catch (_) { /* ignore */ }
      }
      if (!newData.numeroSerie && comanda?.numeroSerie) newData.numeroSerie = comanda.numeroSerie;
      aplicarNumeroSerieComanda(newData, mapCats);
    }
    
    if (newData && typeof newData === 'object') {
      delete newData.forzarAdmin;
      delete newData.motivo;
    }

    if (newData.cantidades) {
      if (!Array.isArray(newData.cantidades)) {
        throw new Error('Las cantidades deben ser un array');
      }
      
      // Validar que las cantidades coincidan con los platos (REQUERIDO - rechazar si no coincide)
      if (newData.platos && newData.platos.length !== newData.cantidades.length) {
        const error = new AppError(
          `Desincronización: ${newData.platos.length} platos pero ${newData.cantidades.length} cantidades. Deben coincidir.`,
          400
        );
        logger.warn('Intento de actualizar comanda con platos/cantidades desincronizados', {
          comandaId,
          platosLength: newData.platos.length,
          cantidadesLength: newData.cantidades.length
        });
        throw error;
      }
    }

    const populateComandaQuery = (q) => q
      .populate({ path: 'mozos' })
      .populate({ path: 'mesas', populate: { path: 'area' } })
      .populate({ path: 'cliente' })
      .populate({ path: 'platos.plato', model: 'platos' });

    if (newData.sinMesa === true) {
      newData.mesas = null;
      newData.mesaNumero = null;
    } else if (newData.mesas && typeof newData.mesas === 'object' && newData.mesas._id) {
      newData.mesas = newData.mesas._id;
    }

    let updatedComanda;
    if (Array.isArray(newData.cantidades) && !newData.platos) {
      const doc = await comandaModel.findById(comandaId);
      if (!doc) throw new Error('Comanda no encontrada');
      if (doc.platos.length !== newData.cantidades.length) {
        const error = new AppError(
          `Desincronización: ${doc.platos.length} platos pero ${newData.cantidades.length} cantidades. Deben coincidir.`,
          400
        );
        logger.warn('Intento de actualizar comanda con platos/cantidades desincronizados', {
          comandaId,
          platosLength: doc.platos.length,
          cantidadesLength: newData.cantidades.length
        });
        throw error;
      }
      doc.cantidades = newData.cantidades.map((n) => {
        const v = Number(n);
        return Number.isFinite(v) && v > 0 ? Math.floor(v) : 1;
      });
      doc.version = (doc.version || 1) + 1;
      await doc.save();
      updatedComanda = await populateComandaQuery(comandaModel.findById(comandaId));
    } else {
      updatedComanda = await populateComandaQuery(
        comandaModel.findByIdAndUpdate(comandaId, newData, { new: true })
      );
    }
    
    // Asegurar que los platos estén populados (fallback manual)
    const comandasConPlatos = await ensurePlatosPopulated([updatedComanda]);
    updatedComanda = comandasConPlatos[0];
    
    console.log('✅ Comanda actualizada:', {
      _id: updatedComanda._id,
      platosCount: updatedComanda.platos?.length,
      cantidadesCount: updatedComanda.cantidades?.length,
      platos: updatedComanda.platos?.map(p => ({
        platoId: p.plato?._id || p.plato,
        nombre: p.plato?.nombre || 'N/A',
        estado: p.estado
      })),
      cantidades: updatedComanda.cantidades
    });
    
    
    return updatedComanda;
  } catch (error) {
    console.error("Error al actualizar la comanda", error);
    throw error;
  }
};

const cambiarEstadoPlato = async (comandaId, platoId, nuevoEstado, opciones = {}) => {
  try {
    console.log(`🔄 [cambiarEstadoPlato] Iniciando cambio de estado para comanda ${comandaId}, plato ${platoId} → ${nuevoEstado}`);
    
    // FASE 5: Intentar obtener del cache primero (si está disponible)
    let comanda = null;
    try {
      comanda = await redisCache.get(comandaId);
    } catch (cacheError) {
      // Si cache falla, continuar sin cache
      logger.debug('FASE5: Cache no disponible, obteniendo de MongoDB', { error: cacheError.message });
    }
    
    if (!comanda) {
      // Cache miss: obtener de MongoDB
      comanda = await comandaModel.findById(comandaId);
      if (!comanda) {
        console.error(`❌ [cambiarEstadoPlato] Comanda ${comandaId} no encontrada`);
        throw new Error('Comanda no encontrada');
      }
      
      // Guardar en cache (sin populate para ahorrar espacio) - opcional
      try {
        await redisCache.set(comandaId, comanda.toObject());
      } catch (cacheError) {
        // Si cache falla, continuar sin cache
        logger.debug('FASE5: No se pudo guardar en cache', { error: cacheError.message });
      }
    } else {
      // Cache hit: convertir a Mongoose document si es necesario
      if (!comanda._id) {
        comanda = await comandaModel.findById(comandaId);
      }
    }
    
    // Populate mesas si es necesario
    if (comanda.mesas && typeof comanda.mesas === 'object' && !comanda.mesas._id) {
      await comanda.populate('mesas');
    }

    // 🔥 FIX CRÍTICO: Buscar plato por PRIORIDAD para distinguir platos duplicados
    // PRIORIDAD:
    // 1. p._id (ObjectId del subdocumento) - ÚNICO por cada instancia de plato
    // 2. p.platoId (ID numérico del plato)
    // 3. p.plato (ObjectId del plato referenciado)
    
    let platoIndex = -1;
    const idxOpt = Number(opciones.platoIndex);
    if (Number.isInteger(idxOpt) && idxOpt >= 0 && comanda.platos?.[idxOpt]?._id
      && String(comanda.platos[idxOpt]._id) === String(platoId)) {
      platoIndex = idxOpt;
    }
    
    // PRIORIDAD 1: Buscar por _id del subdocumento (ÚNICO - es la clave para platos duplicados)
    if (platoIndex === -1) platoIndex = comanda.platos.findIndex(p => 
      p._id && p._id.toString() === platoId.toString()
    );
    
    if (platoIndex !== -1) {
      console.log(`✅ [cambiarEstadoPlato] Plato encontrado por _id de subdocumento (único): índice ${platoIndex}`);
    } else {
      // PRIORIDAD 2: Buscar por platoId numérico
      platoIndex = comanda.platos.findIndex(p => 
        p.platoId && p.platoId.toString() === platoId.toString()
      );
      
      if (platoIndex !== -1) {
        console.log(`✅ [cambiarEstadoPlato] Plato encontrado por platoId numérico: índice ${platoIndex}`);
      } else {
        // PRIORIDAD 3: Buscar por plato ObjectId (referencia al modelo)
        platoIndex = comanda.platos.findIndex(p => 
          p.plato && p.plato.toString() === platoId.toString()
        );
        
        if (platoIndex !== -1) {
          console.log(`✅ [cambiarEstadoPlato] Plato encontrado por plato ObjectId: índice ${platoIndex}`);
        }
      }
    }
    
    if (platoIndex === -1) {
      // Debug detallado para identificar el problema
      console.error(`❌ [cambiarEstadoPlato] Plato NO encontrado`);
      console.error(`   Buscado: ${platoId}`);
      console.error(`   Platos disponibles en comanda:`);
      comanda.platos.forEach((p, idx) => {
        console.error(`   [${idx}] _id=${p._id?.toString()}, platoId=${p.platoId}, plato=${p.plato?.toString()}, estado=${p.estado}`);
      });
      
      const error = new Error('Plato no encontrado en comanda');
      error.status = 404;
      error.platoId = platoId;
      error.comandaId = comandaId;
      throw error;
    }
    
    const plato = comanda.platos[platoIndex];
    const estadoActual = plato.estado || 'pedido';
    
    // Validación: Si el plato ya está en el estado destino, retornar éxito sin error
    if (estadoActual === nuevoEstado) {
      console.log(`ℹ️ [cambiarEstadoPlato] Plato ${platoId} ya está en estado "${nuevoEstado}" - Sin cambios necesarios`);
      return comanda;
    }
    if (estadoActual === 'pagado' && (nuevoEstado === 'entregado' || nuevoEstado === 'salio')) {
      return comanda;
    }
    
    // FASE 1: Validar transición de estado
    if (!validarTransicionPlato(estadoActual, nuevoEstado)) {
      const errorMsg = `Transición inválida de estado: "${estadoActual}" → "${nuevoEstado}". Transiciones permitidas: pedido/en_espera → recoger/salio, recoger → salio, salio → entregado, entregado → pagado`;
      console.error(`❌ [cambiarEstadoPlato] ${errorMsg}`);
      const error = new Error(errorMsg);
      error.status = 400;
      throw error;
    }
    
    console.log(`✅ [cambiarEstadoPlato] Plato ${platoId}: ${estadoActual} → ${nuevoEstado}`);
    
    // FASE 7: Actualización GRANULAR con MongoDB updateOne (solo el plato específico) + Auditoría
    const ahora = moment.tz("America/Lima").toDate();
    
    // Obtener información de usuario/device desde headers o contexto
    const usuarioId = global.currentRequestId ? null : null; // Se puede obtener de req si está disponible
    const deviceId = null; // Se puede obtener de headers
    const sourceApp = 'cocina'; // Por defecto cocina para cambios de estado de platos
    
    // Entrada de historial para el cambio de estado del plato
    const historialEntry = {
      status: `plato_${nuevoEstado}`,
      statusAnterior: `plato_${estadoActual}`,
      timestamp: ahora,
      usuario: validarUsuarioId(usuarioId),
      accion: `Plato ${platoId} cambió de "${estadoActual}" a "${nuevoEstado}"`,
      deviceId: deviceId || null,
      sourceApp: sourceApp,
      motivo: null
    };
    
    // Usar updateOne con índice explícito para mayor precisión
    const setFields = {
      [`platos.${platoIndex}.estado`]: nuevoEstado,
      [`platos.${platoIndex}.tiempos.${nuevoEstado}`]: ahora,
      updatedAt: ahora
    };
    // Mismo write que el estado: si procesandoPor queda con cocineroId, Ver Cocina
    // sigue mostrando el plato aunque Mongo ya tenga recoger (hasta recargar).
    if (nuevoEstado === 'recoger' || nuevoEstado === 'salio' || nuevoEstado === 'entregado' || nuevoEstado === 'pagado') {
      const tomadoEnTimestamp = resolverTomadoEnAlFinalizar(plato);
      setFields[`platos.${platoIndex}.procesandoPor`] = {
        cocineroId: null,
        nombre: null,
        alias: null,
        timestamp: null
      };
      if (nuevoEstado === 'recoger') {
        const cocineroToma = plato.procesandoPor?.cocineroId || plato.procesadoPor?.cocineroId || null;
        setFields[`platos.${platoIndex}.procesadoPor`] = {
          cocineroId: cocineroToma,
          nombre: plato.procesandoPor?.nombre || plato.procesadoPor?.nombre || null,
          alias: plato.procesandoPor?.alias || plato.procesadoPor?.alias || null,
          pronombre: plato.procesandoPor?.pronombre || plato.procesadoPor?.pronombre || '',
          timestamp: ahora,
          tomadoEn: tomadoEnTimestamp
        };
      }
    } else if (nuevoEstado === 'en_espera' || nuevoEstado === 'pedido') {
      Object.assign(setFields, camposRestauracionAlRevertir(plato, platoIndex, ahora));
    }
    await comandaModel.updateOne(
      { _id: comandaId },
      {
        $set: setFields,
        $push: { historialEstados: historialEntry }
      }
    );

    // Crítico: verificación dedicada "todos los platos entregados → status recoger" (desbloquea pago)
    const resultadoTodosEntregados = await actualizarComandaSiTodosEntregados(comandaId);
    if (!resultadoTodosEntregados.updated) {
      // Si no se actualizó por "todos entregados", aplicar recálculo general.
      // En un lote (emitir: false) no se avisa aquí: el aviso va al cerrar el lote,
      // si no la tabla KDS se queda con el primer plato y los demás no se ven.
      await recalcularEstadoComandaPorPlatos(comandaId, { emitir: opciones.emitir !== false });
    }

    // FASE 5: Invalidar cache de la comanda después de actualizar (opcional)
    try {
      await redisCache.invalidate(comandaId);
    } catch (cacheError) {
      // Si cache falla, continuar sin cache
      logger.debug('FASE5: No se pudo invalidar cache', { error: cacheError.message });
    }
    
    // Obtener comanda actualizada después del recálculo
    const comandaActualizada = await comandaModel.findById(comandaId);
    
    // Obtener la mesa para actualizar su estado
    // Manejar tanto ObjectId como objeto populado
    const mesaId = comandaActualizada?.mesas?._id || comandaActualizada?.mesas || null;
    
    // FASE 2: Emitir evento WebSocket GRANULAR (solo plato, no toda la comanda)
    if (opciones.emitir !== false && global.emitPlatoActualizadoGranular) {
      try {
        // Obtener fecha de la comanda para el room de cocina
        const fecha = comandaActualizada.createdAt 
          ? moment(comandaActualizada.createdAt).tz("America/Lima").format('YYYY-MM-DD')
          : moment().tz("America/Lima").format('YYYY-MM-DD');
        
        await global.emitPlatoActualizadoGranular({
          comandaId: comandaId.toString(),
          platoId: platoId.toString(),
          nuevoEstado: nuevoEstado,
          estadoAnterior: estadoActual,
          mesaId: mesaId ? mesaId.toString() : null,
          fecha: fecha
        });
        console.log(`FASE2: Evento granular emitido para plato ${platoId} → ${nuevoEstado}`);
      } catch (wsError) {
        console.error('FASE2: Error al emitir evento granular:', wsError.message);
        // No fallar la operación si el WebSocket falla
      }
    }
    // Para llevar / sin mesa: no hay mesa que recalcular. Antes esto lanzaba
    // "Mesa no encontrada" a mitad de la cadena y el lote solo dejaba el primer plato.
    if (mesaId) {
      const mesa = await mesasModel.findById(mesaId);
      if (mesa) {
        await recalcularEstadoMesa(mesaId);
      } else {
        logger.warn('Mesa no encontrada al cambiar estado de plato', { comandaId, mesaId });
      }
    }

    // FIX BUG (Mesa Libre tras entregar todos los platos):
    // Antes existía un bloque legacy que recalculaba el estado de la mesa aquí mismo
    // sin contemplar comandas en 'entregado' ni 'salio', lo que dejaba la mesa en 'libre'
    // aunque la comanda estuviera activa con todos los platos entregados.
    // Ahora delegamos en `recalcularEstadoMesa`, fuente única que ya cubre:
    //   en_espera → pedido · recoger/salio → preparado · entregado → entregado · (sin comandas) → libre
    // y emite el evento `mesa-actualizada` por Socket.io.

    // Obtener la comanda actualizada con populate completo (opcional para tests)
    let comandaCompleta = await comandaModel.findById(comandaId);

    // Entregar en Ver Comandas puede pedir la comanda ya guardada, sin populate.
    // El aviso a las pantallas sigue saliendo después, con el mismo contenido.
    const { debePopularComandaTrasCambio } = require('../utils/entregaRespuestaRapida');
    if (!debePopularComandaTrasCambio(opciones)) {
      return comandaCompleta;
    }
    
    // Populate de forma segura
    if (comandaCompleta) {
      try {
        // Intentar populate encadenado primero (producción)
        comandaCompleta = await comandaModel
          .findById(comandaId)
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
        console.log('✅ FASE1: Comanda populada correctamente en cambiarEstadoPlato');
      } catch (populateError) {
        // Si falla (tests), usar populate individual
        try {
          await comandaCompleta.populate('mozos');
          await comandaCompleta.populate({
            path: 'mesas',
            populate: { path: 'area' }
          });
          await comandaCompleta.populate('cliente');
          await comandaCompleta.populate({
            path: 'platos.plato',
            model: 'platos'
          });
        } catch (populateError2) {
          console.warn('⚠️ Tests: Retornando sin populate:', populateError2.message);
        }
      }
    }

    return comandaCompleta;
  } catch (error) {
    console.error("Error al cambiar el estado del plato en la comanda", error);
    throw error;
  }
};

/**
 * FASE 1: Valida si una transición de estado de PLATO es válida
 * Transiciones permitidas:
 * - 'pedido' → ['recoger', 'salio', 'entregado']
 * - 'en_espera' → ['recoger', 'salio', 'entregado'] (equivalente a pedido)
 * - 'recoger' → ['salio']
 * - 'entregado' → ['pagado']
 * - Cualquier estado → 'pedido' o 'en_espera' (revertir - solo admin/cocina)
 * @param {string} estadoActual - Estado actual del plato
 * @param {string} nuevoEstado - Nuevo estado solicitado
 * @returns {boolean} true si la transición es válida
 */
const validarTransicionPlato = (estadoActual, nuevoEstado) => {
  // Normalizar estados equivalentes
  const estadoNormalizado = (estadoActual === 'en_espera' || estadoActual === 'pendiente' || estadoActual === 'ingresante')
    ? 'pedido'
    : estadoActual;
  const nuevoNormalizado = nuevoEstado === 'en_espera' ? 'pedido' : nuevoEstado;
  
  // Permitir revertir a 'pedido' o 'en_espera' desde cualquier estado (solo admin/cocina)
  if (nuevoNormalizado === 'pedido') {
    return true; // Revertir siempre permitido
  }
  
  // Definir transiciones válidas según el plan SALIO
  // Flujo: pedido/en_espera → recoger → salio → entregado → pagado
  // Cocina: recoger → salio (confirmar salida del pass)
  // Mozo: salio → entregado (confirmar entrega al comensal)
  // Bloqueado: recoger → entregado directo (debe pasar por salio primero)
  const transicionesValidas = {
    'pedido': ['recoger', 'salio', 'entregado'], // Cocina puede finalizar directo o marcar salió
    'recoger': ['salio'],       // Solo cocina puede confirmar salida del pass
    'salio': ['entregado'],     // Solo mozo puede confirmar entrega al comensal
    'entregado': ['pagado'],    // Solo al procesar pago
    'pagado': []                // Estado final
  };
  
  const estadosPermitidos = transicionesValidas[estadoNormalizado] || [];
  return estadosPermitidos.includes(nuevoNormalizado);
};

/**
 * Valida si una transición de estado es válida (para comanda global)
 * Transiciones permitidas:
 * - en_espera -> recoger
 * - recoger -> salio
 * - entregado -> pagado
 * - Cualquier estado -> en_espera (revertir)
 * @param {string} estadoActual - Estado actual de la comanda
 * @param {string} nuevoEstado - Nuevo estado solicitado
 * @returns {boolean} true si la transición es válida
 */
const ESTADOS_STATUS_ADMIN = ['en_espera', 'recoger', 'salio', 'entregado', 'pagado', 'cancelado', 'pendiente_aprobar', 'completado'];

const validarTransicionEstado = (estadoActual, nuevoEstado, options = {}) => {
  // Permitir mantener el mismo estado
  if (estadoActual === nuevoEstado) {
    return true;
  }

  // El panel puede dejar la comanda en el estado elegido (p. ej. en_espera → pagado).
  if (options.sourceApp === 'dashboard' && ESTADOS_STATUS_ADMIN.includes(nuevoEstado)) {
    return true;
  }
  
  // Permitir revertir a en_espera desde cualquier estado (para admin)
  if (nuevoEstado === 'en_espera') {
    return true;
  }
  
  // Permitir cancelar desde cualquier estado (para admin)
  if (nuevoEstado === 'cancelado') {
    return true;
  }
  
  // Definir transiciones válidas (flujo normal con estado SALIO intermedio)
  const transicionesValidas = {
    'en_espera': ['recoger'],
    'recoger': ['salio'],
    'salio': ['entregado'],
    'entregado': ['pagado'],
    'pagado': [] // No se puede cambiar desde pagado (excepto revertir o cancelar)
  };
  
  const estadosPermitidos = transicionesValidas[estadoActual] || [];
  return estadosPermitidos.includes(nuevoEstado);
};

/**
 * Cambia el status de una comanda con validación de transiciones y registro de timestamps
 * @param {string} comandaId - ID de la comanda
 * @param {string} nuevoStatus - Nuevo status
 * @param {Object} options - Opciones adicionales { usuario, deviceId, sourceApp, motivo }
 * @returns {Promise<Object>} Comanda actualizada
 */
const cambiarStatusComanda = async (comandaId, nuevoStatus, options = {}) => {
  try {
      // Obtener comanda actual
      const comandaActual = await comandaModel.findById(comandaId);
      
      if (!comandaActual) {
        throw new AppError('Comanda no encontrada', 404);
      }
      
      const estadoActual = comandaActual.status;
      
      // Validar transición de estado
      if (!validarTransicionEstado(estadoActual, nuevoStatus, options)) {
        const error = new AppError(
          `Transición inválida: no se puede cambiar de "${estadoActual}" a "${nuevoStatus}"`,
          400
        );
        logger.warn('Intento de transición inválida', {
          comandaId,
          estadoActual,
          nuevoStatus,
          usuario: options.usuario
        });
        throw error;
      }
      
      // Preparar actualización con timestamps
      const updateData = {
        status: nuevoStatus,
        updatedAt: moment.tz("America/Lima").toDate(),
        updatedBy: options.usuario || null
      };
      
      // TIMESTAMPS AUTOMÁTICOS: Actualizar siempre al cambiar de estado
      const timestampActual = moment.tz("America/Lima").toDate();
      if (nuevoStatus === 'en_espera') {
        updateData.tiempoEnEspera = timestampActual;
      } else if (nuevoStatus === 'recoger') {
        updateData.tiempoRecoger = timestampActual;
      } else if (nuevoStatus === 'entregado') {
        updateData.tiempoEntregado = timestampActual;
      } else if (nuevoStatus === 'pagado') {
        updateData.tiempoPagado = timestampActual;
      }
      
      // Actualizar historial de estados
      const historialEntry = {
        status: nuevoStatus,
        statusAnterior: estadoActual,
        timestamp: moment.tz("America/Lima").toDate(),
        usuario: options.usuario || null,
        accion: `Cambio de estado de "${estadoActual}" a "${nuevoStatus}"`,
        deviceId: options.deviceId || null,
        sourceApp: options.sourceApp || null,
        motivo: options.motivo || null
      };
      
      // ACTUALIZACIÓN INTELIGENTE DE PLATOS: Actualizar platos cuando cambia status de comanda
      // Reutilizar timestampActual ya declarado arriba
      let platosModificados = false;
      
      // Si el nuevo status es "recoger", actualizar TODOS los platos que NO estén ya en "recoger", "salio" o "entregado"
      if (nuevoStatus === "recoger") {
        let cantidadActualizados = 0;
        comandaActual.platos.forEach((plato, index) => {
          // Solo actualizar platos que están en "en_espera" o "ingresante"
          // Dejar intactos los que ya están en "recoger", "salio" o "entregado" (idempotente)
          if (plato.estado === "en_espera" || plato.estado === "ingresante") {
            comandaActual.platos[index].estado = "recoger";
            // Actualizar timestamp del plato
            if (!comandaActual.platos[index].tiempos) {
              comandaActual.platos[index].tiempos = {};
            }
            comandaActual.platos[index].tiempos.recoger = timestampActual;
            platosModificados = true;
            cantidadActualizados++;
          }
        });
        
        if (platosModificados) {
          logger.info('Platos modificados para actualización a "recoger"', {
            comandaId,
            platosActualizados: cantidadActualizados,
            totalPlatos: comandaActual.platos.length
          });
        }
      }
      
      // Si el nuevo status es "entregado", actualizar TODOS los platos a "entregado" (sin excepciones)
      if (nuevoStatus === "entregado") {
        comandaActual.platos.forEach((plato, index) => {
          comandaActual.platos[index].estado = "entregado";
          // Actualizar timestamp del plato
          if (!comandaActual.platos[index].tiempos) {
            comandaActual.platos[index].tiempos = {};
          }
          comandaActual.platos[index].tiempos.entregado = timestampActual;
        });
        platosModificados = true;
        
        logger.info('Platos modificados para actualización a "entregado"', {
          comandaId,
          totalPlatos: comandaActual.platos.length
        });
      }
      
      // Si se modificaron platos, guardar primero los cambios en platos (antes de actualizar status)
      if (platosModificados) {
        // Guardar cambios en platos directamente en el documento
        await comandaActual.save();
        logger.info('Platos guardados exitosamente antes de actualizar status', {
          comandaId,
          nuevoStatus,
          totalPlatos: comandaActual.platos.length
        });
      }
      
      // Usar $set para campos regulares y $push para arrays
      const updateQuery = {
        $set: updateData,
        $push: { historialEstados: historialEntry }
      };
      
      const updatedComanda = await comandaModel.findByIdAndUpdate(
          comandaId,
          updateQuery,
          { new: true }
      ).populate('mesas');
      
      // Verificar que los platos se actualizaron correctamente
      if (platosModificados) {
        const platosEnEstadoCorrecto = updatedComanda.platos.filter(p => {
          if (nuevoStatus === "recoger") {
            return p.estado === "recoger" || p.estado === "salio" || p.estado === "entregado";
          } else if (nuevoStatus === "entregado") {
            return p.estado === "entregado";
          }
          return true;
        }).length;
        
        logger.info('Comanda y platos actualizados exitosamente', {
          comandaId,
          comandaNumber: updatedComanda.comandaNumber,
          nuevoStatus,
          platosEnEstadoCorrecto,
          totalPlatos: updatedComanda.platos.length,
          detallePlatos: updatedComanda.platos.map(p => ({
            nombre: p.plato?.nombre || p.nombre,
            estado: p.estado
          }))
        });
      }
      
      logger.info('Estado de comanda actualizado', {
        comandaId,
        comandaNumber: updatedComanda.comandaNumber,
        estadoAnterior: estadoActual,
        nuevoEstado: nuevoStatus,
        usuario: options.usuario,
        sourceApp: options.sourceApp
      });
      
      // Si el nuevo status es "recoger", actualizar la mesa a "preparado"
      if (nuevoStatus === "recoger" && updatedComanda.mesas) {
        const mesaId = updatedComanda.mesas._id || updatedComanda.mesas;
        const mesa = await mesasModel.findById(mesaId);
        if (mesa && mesa.estado !== "preparado" && mesa.estado !== "pagando") {
          mesa.estado = "preparado";
          await mesa.save();
          logger.info(`Mesa ${mesa.nummesa} actualizada a estado "preparado" - Comanda lista para recoger`);
          
          // Emitir evento Socket.io de mesa actualizada
          if (global.emitMesaActualizada) {
            await global.emitMesaActualizada(mesa._id);
          }
        }
      }
      
      // Si el nuevo status es "entregado", verificar si todas las comandas están entregadas
      if (nuevoStatus === "entregado" && updatedComanda.mesas) {
        const mesaId = updatedComanda.mesas._id || updatedComanda.mesas;
        const comandasActivas = await comandaModel.find({
          mesas: mesaId,
          IsActive: true,
          status: { $in: ['en_espera', 'recoger'] }
        });
        
        // Si no hay comandas activas, la mesa puede estar libre
        if (comandasActivas.length === 0) {
          const mesa = await mesasModel.findById(mesaId);
          if (mesa && mesa.estado !== "libre" && mesa.estado !== "pagando") {
            // No cambiar a libre automáticamente, esperar a que se pague
            // Pero sí emitir evento para actualizar estado
            if (global.emitMesaActualizada) {
              await global.emitMesaActualizada(mesa._id);
            }
          }
        }
      }
      
      return updatedComanda;
  } catch (error) {
      logger.error("Error al cambiar el estado de la comanda", {
        comandaId,
        nuevoStatus,
        error: error.message,
        stack: error.stack
      });
      throw error;
  }
};

const cambiarEstadoComanda = async (comandaId, nuevoEstado) => {
  try {
      const updatedComanda = await comandaModel.findByIdAndUpdate(
          comandaId,
          { IsActive: nuevoEstado },
          { new: true }
      );
      return updatedComanda;
  } catch (error) {
      console.error("Error al cambiar el estado de la comanda", error);
      throw error;
  }
};

const adjuntarHorariosReserva = async (comandas) => {
  if (!Array.isArray(comandas) || comandas.length === 0) return comandas;
  const ids = [];
  for (const c of comandas) {
    if (!c || !(c.origenCreacion === 'reserva' || c.origenReserva)) continue;
    const rid = c.origenReserva && (c.origenReserva._id || c.origenReserva);
    if (rid) ids.push(String(rid));
  }
  const unique = [...new Set(ids)];
  if (!unique.length) return comandas;
  const Reserva = require('../database/models/reserva.model');
  const reservas = await Reserva.find({ _id: { $in: unique } })
    .select('fechaReserva fechaCocina')
    .lean();
  const map = new Map(reservas.map((r) => [String(r._id), r]));
  for (const c of comandas) {
    const rid = c.origenReserva && String(c.origenReserva._id || c.origenReserva);
    const r = rid ? map.get(rid) : null;
    if (!r) continue;
    if (!c.fechaAtencionReserva && r.fechaReserva) c.fechaAtencionReserva = r.fechaReserva;
    if (!c.fechaCocinaProgramada && r.fechaCocina) c.fechaCocinaProgramada = r.fechaCocina;
  }
  return comandas;
};

const listarComandaPorFechaEntregado = async (fecha, usarProyeccion = true, opciones = {}) => {
  try {
    console.log('🔍 [FASE A1] Buscando comandas para fecha:', fecha);
    const startTime = Date.now();
    const incluirEntregadas = opciones && opciones.incluirEntregadas === true;
    
    // Convertir fecha string a rango de fechas (inicio y fin del día)
    const fechaInicio = moment.tz(fecha, "YYYY-MM-DD", "America/Lima").startOf('day').toDate();
    const fechaFin = moment.tz(fecha, "YYYY-MM-DD", "America/Lima").endOf('day').toDate();
    
    console.log('📅 Rango de búsqueda:', {
      desde: fechaInicio,
      hasta: fechaFin
    });
    
    // ==================== FASE A1: QUERY OPTIMIZADA ====================
    // KDS: día pedido + pendientes atrasadas (días anteriores aún no entregadas/pagadas).
    // Antes: solo hoy; si hoy vacío → fallback 50 sin fecha. Al tomar plato y refrescar
    // (ya con comandas de hoy) el fallback no corría y las atrasadas desaparecían.
    // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: excluir comandas programadas por reserva
    // (van al tab "Reservadas"; entran a esta cola solo al activarse, cuando el job
    // pone programadaPorReserva=false y prioridadOrden=Date.now()).
    let query = comandaModel.find({
      IsActive: true,
      status: { $nin: incluirEntregadas ? ["pagado"] : ["entregado", "pagado"] },
      programadaPorReserva: { $ne: true },
      $or: [
        { createdAt: { $gte: fechaInicio, $lte: fechaFin } },
        { createdAt: { $lt: fechaInicio } }
      ]
    });
    
    // Aplicar proyección si está habilitada (reducir tamaño del documento)
    if (usarProyeccion) {
      query = query.select(PROYECCION_COCINA);
    }
    
    // Ordenar por prioridad y fecha (usará índice)
    query = query.sort({ prioridadOrden: -1, createdAt: -1, comandaNumber: -1 });
    
    // Usar lean() para obtener objetos planos (más rápido)
    query = query.lean();
    
    // Populate MÍNIMO: solo campos necesarios para la UI
    query = query.populate({
      path: "mozos",
      select: "name DNI colorPerfil colorLetraPerfil",
      options: { lean: true }
    });
    query = query.populate({
      path: "mesas",
      select: "nummesa estado area nombreCombinado",
      options: { lean: true },
      populate: {
        path: "area",
        select: "nombre",
        options: { lean: true }
      }
    });
    // Solo nombre y precio del plato (no todo el documento)
    query = query.populate({
      path: "platos.plato",
      select: SELECT_PLATO_COCINA,
      options: { lean: true }
    });
    
    let data = await query.exec();
    // ==================== FIN QUERY OPTIMIZADA ====================
    
    // Procesar comandas para usar campos desnormalizados o fallback a populate
    const dataProcesada = data.map(comanda => {
      // Usar campos desnormalizados si existen, sino usar populate
      if (!comanda.mozoNombre && comanda.mozos?.name) {
        comanda.mozoNombre = comanda.mozos.name;
      }
      if (!comanda.mesaNumero && comanda.mesas?.nummesa) {
        comanda.mesaNumero = comanda.mesas.nummesa;
      }
      if (!comanda.areaNombre && comanda.mesas?.area?.nombre) {
        comanda.areaNombre = comanda.mesas.area.nombre;
      }
      return comanda;
    });

    await enrichComandasMozoNombre(dataProcesada);
    overlayPronombresEnComandas(dataProcesada);
    await adjuntarHorariosReserva(dataProcesada);
    
    const elapsedMs = Date.now() - startTime;
    console.log(`✅ [FASE A1] Encontradas ${dataProcesada.length} comandas en ${elapsedMs}ms`);
    
    if (dataProcesada.length > 0) {
      const primeraComanda = dataProcesada[0];
      console.log('📋 Ejemplo de comanda:', {
        _id: primeraComanda._id,
        numero: primeraComanda.comandaNumber,
        status: primeraComanda.status,
        mesa: primeraComanda.mesaNumero || primeraComanda.mesas?.nummesa,
        mozo: primeraComanda.mozoNombre || primeraComanda.mozos?.name,
        platos: primeraComanda.platos?.length,
        prioridad: primeraComanda.prioridadOrden
      });
    }
    
    return dataProcesada;
  } catch (error) {
    logger.error("Error al listar comandas por fecha (entregado)", {
      fecha,
      error: error.message,
      stack: error.stack
    });
    throw error;
  }
};

const listarComandaPorFecha = async (fecha, usarProyeccion = true) => {
  try {
    console.log('🔍 [FASE A1] Buscando comandas para fecha:', fecha);
    const startTime = Date.now();
    
    // Convertir fecha string a rango de fechas (inicio y fin del día)
    const fechaInicio = moment.tz(fecha, "YYYY-MM-DD", "America/Lima").startOf('day').toDate();
    const fechaFin = moment.tz(fecha, "YYYY-MM-DD", "America/Lima").endOf('day').toDate();
    
    console.log('📅 Rango de búsqueda:', {
      desde: fechaInicio,
      hasta: fechaFin
    });
    
    // ==================== FASE A1: QUERY OPTIMIZADA ====================
    // Usar índice idx_comanda_fecha_general
    let query = comandaModel.find({ 
      createdAt: { $gte: fechaInicio, $lte: fechaFin },
      IsActive: true
    });
    
    // Aplicar proyección si está habilitada
    if (usarProyeccion) {
      query = query.select(PROYECCION_RESUMEN_MESA);
    }
    
    query = query.sort({ createdAt: -1, comandaNumber: -1 }).lean();
    
    // Populate mínimo
    query = query.populate({
      path: "mozos",
      select: "name DNI colorPerfil colorLetraPerfil",
      options: { lean: true }
    });
    query = query.populate({
      path: "mesas",
      select: "nummesa estado area nombreCombinado",
      options: { lean: true },
      populate: {
        path: "area",
        select: "nombre",
        options: { lean: true }
      }
    });
    query = query.populate({
      path: "platos.plato",
      select: "nombre precio codigo nombreCocina",
      options: { lean: true }
    });

    const data = await query.exec();
    
    // Procesar comandas para usar campos desnormalizados
    const dataProcesada = data.map(comanda => {
      if (!comanda.mozoNombre && comanda.mozos?.name) {
        comanda.mozoNombre = comanda.mozos.name;
      }
      if (!comanda.mesaNumero && comanda.mesas?.nummesa) {
        comanda.mesaNumero = comanda.mesas.nummesa;
      }
      if (!comanda.areaNombre && comanda.mesas?.area?.nombre) {
        comanda.areaNombre = comanda.mesas.area.nombre;
      }
      return comanda;
    });

    await enrichComandasMozoNombre(dataProcesada);
    
    const elapsedMs = Date.now() - startTime;
    console.log(`✅ [FASE A1] Encontradas ${dataProcesada.length} comandas para la fecha ${fecha} en ${elapsedMs}ms`);
    
    if (dataProcesada.length > 0) {
      const primeraComanda = dataProcesada[0];
      console.log('📋 Ejemplo de comanda:', {
        numero: primeraComanda.comandaNumber,
        mesa: primeraComanda.mesaNumero || primeraComanda.mesas?.nummesa,
        mozo: primeraComanda.mozoNombre || primeraComanda.mozos?.name,
        platos: primeraComanda.platos?.length
      });
    }
    
    return dataProcesada;
  } catch (error) {
    console.error("error al listar la comanda por fecha", error);
    throw error;
  }
};

/**
 * Recalcula el estado de una mesa basándose en todas sus comandas activas
 * @param {ObjectId|String} mesaId - ID de la mesa
 * @param {Session} session - Sesión de MongoDB para transacciones (opcional)
 * @returns {Promise<String>} - Nuevo estado de la mesa
 */
/**
 * Recalcula el estado de una mesa basado en las comandas activas
 * PRIORIDAD: en_espera > recoger > salio > entregado > pagado
 * @param {string} mesaId - ID de la mesa
 * @param {object} session - Sesión de MongoDB (opcional)
 * @returns {Promise<string>} - Nuevo estado de la mesa
 */
const recalcularEstadoMesa = async (mesaId, session = null, options = {}) => {
  const { forzar = false } = options;
  try {
    // 🔥 FILTRO TRIPLE EXPLÍCITO: IsActive=true, eliminada!=true, status NO pagado
    // Esto garantiza que comandas ya cobradas no interfieran en el cálculo
    const query = {
      mesas: mesaId,
      IsActive: true,                    // Solo comandas activas
      eliminada: { $ne: true },           // Excluir comandas eliminadas (soft-delete)
      status: { $nin: ['pagado', 'completado', 'cancelado'] }  // Excluir comandas pagadas/completadas/canceladas
    };

    const comandasActivas = session
      ? await comandaModel.find(query).session(session)
      : await comandaModel.find(query);
    
    let nuevoEstadoMesa = 'libre';
    
    if (comandasActivas.length > 0) {
      // Contar comandas por estado (simplificado)
      const comandasEnEspera = comandasActivas.filter(c => c.status === 'en_espera');
      const comandasRecoger = comandasActivas.filter(c => c.status === 'recoger');
      const comandasSalio = comandasActivas.filter(c => c.status === 'salio');
      const comandasEntregadas = comandasActivas.filter(c => c.status === 'entregado');
      
      // PRIORIDAD CLARA Y SIMPLE: en_espera > recoger > salio > entregado
      if (comandasEnEspera.length > 0) {
        nuevoEstadoMesa = 'pedido';
        logger.debug('Mesa con comandas en espera', {
          mesaId,
          comandasEnEspera: comandasEnEspera.length,
          nuevoEstado: nuevoEstadoMesa
        });
      } else if (comandasRecoger.length > 0) {
        nuevoEstadoMesa = 'preparado';
        logger.debug('Mesa con comandas listas para recoger', {
          mesaId,
          comandasRecoger: comandasRecoger.length,
          nuevoEstado: nuevoEstadoMesa
        });
      } else if (comandasSalio.length > 0) {
        nuevoEstadoMesa = 'preparado';
        logger.debug('Mesa con comandas con platos que salieron de cocina', {
          mesaId,
          comandasSalio: comandasSalio.length,
          nuevoEstado: nuevoEstadoMesa
        });
      } else if (comandasEntregadas.length > 0) {
        // Mesa con comandas en 'entregado' (todos los platos entregados, pendiente de cobro)
        // → mesa en 'entregado' para distinguir de 'preparado' (platos en salio/recoger).
        nuevoEstadoMesa = 'entregado';
        logger.debug('Mesa con comandas entregadas esperando pago', {
          mesaId,
          comandasEntregadas: comandasEntregadas.length,
          nuevoEstado: nuevoEstadoMesa
        });
      }
    } else {
      nuevoEstadoMesa = 'libre';
      logger.debug('Mesa sin comandas activas', { mesaId, nuevoEstado: nuevoEstadoMesa });
    }

    const esComandaReserva = comandasActivas.some((c) =>
      c.programadaPorReserva === true
      || c.origenCreacion === 'reserva'
      || !!c.origenReserva
    );
    if (esComandaReserva && (nuevoEstadoMesa === 'pedido' || nuevoEstadoMesa === 'libre')) {
      nuevoEstadoMesa = 'reservado';
    }
    
    // Actualizar el estado de la mesa
    // PLAN_PLANTILLA_COMANDAS: No sobrescribir estados de aprobación — estos los controla el flujo de aprobación
    const ESTADOS_PROTEGIDOS = ['pendiente_aprobar', 'reportado', 'pagado'];

    const mesa = session
      ? await mesasModel.findById(mesaId).session(session)
      : await mesasModel.findById(mesaId);
    
    if (mesa) {
      const estadoAnterior = mesa.estado;

      // Si la mesa está en un estado protegido del flujo de aprobación, no recalcular
      if (!forzar && ESTADOS_PROTEGIDOS.includes(estadoAnterior)) {
        logger.info('Mesa en estado protegido, no se recalcula', {
          mesaId: mesa._id,
          numMesa: mesa.nummesa,
          estadoActual: estadoAnterior,
          estadoCalculado: nuevoEstadoMesa,
          razon: 'pendiente_aprobar/reportado/pagado solo se cambian via aprobación o liberación'
        });
        return estadoAnterior;
      }

      if (!forzar && estadoAnterior === 'reservado' && (nuevoEstadoMesa === 'libre' || nuevoEstadoMesa === 'pedido')) {
        return estadoAnterior;
      }

      if (mesa.estado !== nuevoEstadoMesa) {
        mesa.estado = nuevoEstadoMesa;
        if (session) {
          await mesa.save({ session });
        } else {
          await mesa.save();
        }
        logger.info('Estado de mesa actualizado', {
          mesaId: mesa._id,
          numMesa: mesa.nummesa,
          estadoAnterior,
          nuevoEstado: nuevoEstadoMesa
        });
        
        // Emitir evento Socket.io de mesa actualizada (solo si no hay sesión activa, para evitar duplicados)
        if (!session && global.emitMesaActualizada) {
          await global.emitMesaActualizada(mesa._id);
        }
      } else {
        logger.debug('Mesa ya está en el estado correcto', {
          mesaId: mesa._id,
          numMesa: mesa.nummesa,
          estado: nuevoEstadoMesa
        });
      }
    } else {
      logger.warn('Mesa no encontrada para actualizar estado', { mesaId });
    }
    
    return nuevoEstadoMesa;
  } catch (error) {
    logger.error("Error al recalcular estado de mesa", {
      mesaId,
      error: error.message,
      stack: error.stack
    });
    throw error;
  }
};

/**
 * Revierte el status de una comanda a un estado anterior con validación y auditoría
 * NOTA: Funciona sin transacciones MongoDB (compatible con MongoDB standalone)
 * @param {String} comandaId - ID de la comanda
 * @param {String} nuevoStatus - Nuevo status al que revertir ('en_espera', 'recoger')
 * @param {String|ObjectId} usuarioId - ID del usuario que realiza la reversión
 * @returns {Promise<Object>} - Comanda actualizada
 */
const revertirStatusComanda = async (comandaId, nuevoStatus, usuarioId) => {
  try {
    // Obtener la comanda
    const comanda = await comandaModel.findById(comandaId);
    
    if (!comanda) {
      throw new Error('Comanda no encontrada');
    }
    
    const statusActual = comanda.status?.toLowerCase() || 'en_espera';
    const nuevoStatusLower = nuevoStatus?.toLowerCase();
    
    // ✅ VALIDAR TRANSICIÓN LEGAL
    const transicionesValidas = {
      'recoger': ['en_espera'], 
      'entregado': ['recoger', 'en_espera']
    };
    
    if (!transicionesValidas[statusActual]?.includes(nuevoStatusLower)) {
      const errorMsg = `No se puede revertir de ${statusActual} → ${nuevoStatusLower}. Transiciones válidas: ${JSON.stringify(transicionesValidas[statusActual] || [])}`;
      console.error(`❌ ${errorMsg}`);
      throw new Error(errorMsg);
    }
    
    // ✅ AUDITORÍA - Agregar al historial
    if (!comanda.historialEstados) {
      comanda.historialEstados = [];
    }
    
    // Validar y convertir usuarioId a ObjectId válido o null
    let usuarioIdValido = null;
    if (usuarioId) {
      const mongoose = require('mongoose');
      // Si es un ObjectId válido, usarlo; si no, intentar convertirlo
      if (mongoose.Types.ObjectId.isValid(usuarioId)) {
        usuarioIdValido = usuarioId;
      } else {
        // Si no es válido (ej: "sistema"), guardar como null
        console.log(`⚠️ usuarioId "${usuarioId}" no es un ObjectId válido, guardando como null en historial`);
        usuarioIdValido = null;
      }
    }
    
    comanda.historialEstados.push({
      status: nuevoStatusLower,
      timestamp: new Date(),
      usuario: usuarioIdValido, // null si no es válido
      accion: `revertido-desde-${statusActual}${usuarioIdValido ? '' : '-por-sistema'}`
    });
    
    // Actualizar el status
    comanda.status = nuevoStatusLower;
    
    // 🔥 CRÍTICO: Revertir TODOS los platos a "en_espera" cuando se revierte la comanda
    // Esto asegura que los platos se muestren correctamente en la app de cocina
    // 🔥 v7.3: También resetea información del cocinero y tiempos para métricas correctas
    if (comanda.platos && comanda.platos.length > 0) {
      comanda.platos.forEach(plato => {
        // Solo revertir platos que están en "recoger", "salio" o "entregado"
        if (plato.estado === 'recoger' || plato.estado === 'salio' || plato.estado === 'entregado') {
          plato.estado = 'en_espera';
          restaurarCocineroEnPlatoDocumento(plato, new Date());

          // Resetear tiempo de recoger (el plato vuelve a cola de preparación)
          plato.tiempos = {
            ...plato.tiempos,
            recoger: null,
            entregado: null
          };
        }
      });
      console.log(`🔄 Revertidos ${comanda.platos.filter(p => p.estado === 'en_espera').length} plato(s) a "en_espera" (cocinero y tiempos reseteados)`);
    }
    
    // Guardar comanda (incluye platos actualizados)
    await comanda.save();
    
    // ✅ RECALCULAR MESA (sin sesión de transacción)
    const mesaId = comanda.mesas?._id || comanda.mesas;
    let nuevoEstadoMesa = null;
    if (mesaId) {
      nuevoEstadoMesa = await recalcularEstadoMesa(mesaId, null); // null = sin sesión
    }
    
    console.log(`✅ Comanda ${comandaId} revertida de "${statusActual}" a "${nuevoStatusLower}" por usuario ${usuarioId} (sin transacciones - MongoDB standalone)`);
    
    // Obtener la comanda actualizada con populate para emitir
    const comandaActualizada = await comandaModel
      .findById(comandaId)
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
    
    // Obtener mesa actualizada para incluir en el evento
    let mesaActualizada = null;
    if (mesaId) {
      mesaActualizada = await mesasModel.findById(mesaId).populate('area');
    }
    
    // 🔥 EMITIR A COCINA Y MOZOS - ESTÁNDAR INDUSTRIA: Rooms por mesa
    // El evento incluye tanto comanda como mesa para evitar condición de carrera
    if (global.emitComandaRevertida) {
      await global.emitComandaRevertida(comandaActualizada, mesaActualizada);
    }
    
    // También emitir mesa-actualizada por separado para compatibilidad
    if (mesaId && global.emitMesaActualizada) {
      await global.emitMesaActualizada(mesaId);
      console.log(`📤 Evento 'mesa-actualizada' emitido después de revertir comanda - Mesa ahora en estado: ${nuevoEstadoMesa}`);
    }
    
    return { comanda: comandaActualizada, mesa: mesaActualizada };
  } catch (error) {
    console.error("❌ Error al revertir status de comanda:", error);
    throw error;
  }
};

/**
 * Obtiene las comandas listas para pagar de una mesa (todas sus platos no eliminados en estado 'entregado').
 * Incluye comandas con status 'recoger' o 'entregado' y filtra por estado real de platos; opcionalmente
 * auto-corrige status cuando todos los platos están entregados pero el status estaba desincronizado.
 * Si se pasa comandaIds, solo se devuelven esas comandas (útil para pagar solo la comanda actual en mesa reutilizada).
 * @param {string} mesaId - ID de la mesa
 * @param {string[]} [comandaIds] - Opcional. IDs de comandas a incluir; si se pasa, solo se devuelven esas comandas de la mesa
 * @returns {Promise<Array>} Array de comandas listas para pagar (todas con todos los platos entregados)
 */
/** Platos elegibles para cobro: entregados al cliente y aún no pagados. */
function obtenerPlatosPagables(comanda) {
  const result = [];
  (comanda.platos || []).forEach((p, index) => {
    if (p.eliminado === true || p.anulado === true) return;
    const estado = (p.estado || '').toLowerCase();
    if (estado === 'entregado') {
      result.push({ platoItem: p, index, cantidad: comanda.cantidades?.[index] || 1 });
    }
  });
  return result;
}

/** Suma precio*cantidad de platos entregados pendientes de pago. */
function calcularSubtotalPlatosPagables(comanda) {
  return obtenerPlatosPagables(comanda).reduce((sum, { platoItem, cantidad }) => {
    // v3.0: usar precioUnitario snapshot (incluye extras) si está disponible
    const precio = platoItem.precioUnitario != null
      ? Number(platoItem.precioUnitario)
      : (platoItem.plato?.precio || platoItem.precio || 0);
    return sum + precio * cantidad;
  }, 0);
}

/**
 * Total pendiente de cobro en una mesa (solo platos en estado entregado).
 */
const calcularTotalPendienteMesa = async (mesaId) => {
  const comandas = await getComandasParaPagar(mesaId);
  return comandas.reduce((sum, c) => {
    if (comandaTieneDescuento(c) && c.totalCalculado != null) {
      const subPagable = calcularSubtotalPlatosPagables(c);
      const subTotal = (c.platos || []).reduce((s, p, i) => {
        if (!p.eliminado && !p.anulado) {
          // v3.0: usar precioUnitario snapshot si está disponible
          const precio = p.precioUnitario != null ? Number(p.precioUnitario) : (p.plato?.precio || p.precio || 0);
          return s + precio * (c.cantidades?.[i] || 1);
        }
        return s;
      }, 0);
      if (subTotal > 0 && subPagable < subTotal) {
        const ratio = subPagable / subTotal;
        return sum + (c.totalCalculado || 0) * ratio;
      }
      return sum + (c.totalCalculado || 0);
    }
    return sum + calcularSubtotalPlatosPagables(c);
  }, 0);
};

const getComandasPagadasPorMesa = async (mesaId) => {
  try {
    const ciclo = await obtenerCicloServicioMesa(mesaId);
    if (!ciclo.pedidoId && !ciclo.comandaIds?.length) {
      console.log(
        `ℹ️ [getComandasPagadasPorMesa] Mesa ${mesaId}: sin comandas en ciclo (${ciclo.tipo})`
      );
      return [];
    }

    const idsTickets = await obtenerComandaIdsDeTicketsRecientes(mesaId, ciclo.pedidoId);
    const query = { mesas: mesaId };
    // Con pedido del ciclo: no filtrar en exclusivo por tickets aprobados.
    // Un parcial pendiente_aprobacion no está en tickets 'aprobado' y, si hay
    // tickets viejos de la misma mesa, Ver pedido devolvía lista vacía.
    if (ciclo.pedidoId) {
      query.pedido = ciclo.pedidoId;
    } else {
      const ids = [...new Set([...(ciclo.comandaIds || []).map(String), ...idsTickets])];
      if (!ids.length) {
        console.log(
          `ℹ️ [getComandasPagadasPorMesa] Mesa ${mesaId}: ciclo ${ciclo.tipo} sin IDs`
        );
        return [];
      }
      query._id = { $in: ids };
    }

    const comandas = await comandaModel
      .find({
        ...query,
        status: { $in: ['pagado', 'completado', 'entregado', 'en_espera', 'recoger', 'salio', 'pendiente', 'pendiente_aprobar'] },
      })
      .populate('platos.plato', 'nombre precio codigo')
      .populate('mozos', 'name _id')
      .populate('mesas', 'nummesa estado nombreCombinado')
      .populate('cliente', 'nombre dni')
      .populate('pedido', 'pedidoId estado')
      .sort({ tiempoPagado: -1, createdAt: -1 });

    const comandasConPlatos = await ensurePlatosPopulated(comandas);
    let soloPagados = mapComandasSoloPlatosPagados(comandasConPlatos);
    soloPagados = acotarComandasPagadasAlUltimoPago(soloPagados);
    console.log(
      `✅ [getComandasPagadasPorMesa] Mesa ${mesaId} ciclo=${ciclo.tipo} pedido=${ciclo.pedidoId || '—'} tickets=${idsTickets.length}: ${soloPagados.length} comanda(s)`
    );
    return soloPagados;
  } catch (error) {
    console.error('❌ Error al obtener comandas pagadas por mesa:', error);
    throw error;
  }
};

const acotarComandasPagadasAlUltimoPago = (comandas) => {
  if (!comandas?.length || comandas.length === 1) return comandas || [];
  const ts = (c) => {
    const t = c.tiempoPagado || c.createdAt;
    return t ? new Date(t).getTime() : 0;
  };
  const maxTs = Math.max(...comandas.map(ts));
  const minTs = Math.min(...comandas.map(ts));
  const OCHO_H = 8 * 60 * 60 * 1000;
  const CUATRO_H = 4 * 60 * 60 * 1000;
  if (maxTs - minTs <= OCHO_H) return comandas;
  return comandas.filter((c) => maxTs - ts(c) <= CUATRO_H);
};

/** Solo platos en estado pagado/pedido/pendiente (alinea índices de cantidades). */
const mapComandasSoloPlatosPagados = (comandas) => {
  const result = [];
  for (const comanda of comandas || []) {
    const doc = comanda.toObject ? comanda.toObject({ virtuals: true }) : { ...comanda };
    const platos = [];
    const cantidades = [];
    (doc.platos || []).forEach((p, i) => {
      if (p.eliminado || p.anulado) return;
      // Incluir platos pagados, en pedido, en pendiente (esperando aprobación) y en espera
      const estadoLower = (p.estado || '').toLowerCase();
      if (!['pagado', 'pedido', 'pendiente', 'en_espera', 'recoger', 'salio', 'entregado'].includes(estadoLower)) return;
      platos.push(p);
      cantidades.push(doc.cantidades?.[i] ?? p.cantidad ?? 1);
    });
    if (platos.length === 0) continue;
    doc.platos = platos;
    doc.cantidades = cantidades;
    result.push(doc);
  }
  return result;
};

/**
 * Comandas del ciclo actual para PagosScreen (platos entregados + ya pagados en parciales).
 */
const getComandasCicloParaPagos = async (mesaId, comandaIdsOpcional = null) => {
  try {
    const ciclo = await obtenerCicloServicioMesa(mesaId);
    if (!ciclo.pedidoId && !ciclo.comandaIds?.length) {
      return [];
    }

    const idsEfectivos = intersectarComandaIds(ciclo, comandaIdsOpcional);

    const query = { mesas: mesaId, status: { $nin: ['cancelado', 'anulado'] } };
    if (ciclo.pedidoId) {
      query.pedido = ciclo.pedidoId;
    }
    if (idsEfectivos?.length) {
      query._id = { $in: idsEfectivos };
    } else if (!ciclo.pedidoId && ciclo.comandaIds?.length) {
      query._id = { $in: ciclo.comandaIds };
    }

    const comandas = await comandaModel
      .find(query)
      .populate('platos.plato', 'nombre precio codigo')
      .populate('mozos', 'name')
      .populate('mesas', 'nummesa estado nombreCombinado')
      .populate('cliente', 'nombre dni')
      .populate('pedido', 'pedidoId estado')
      .sort({ createdAt: -1 });

    const comandasConPlatos = await ensurePlatosPopulated(comandas);
    // BUG_PAGOS_PARCIALES_APROBACION_COCINA (Fase 4): incluir también comandas con platos
    // 'pendiente' (cobrados en un parcial, esperando aprobación de cocina) para que el
    // mozo los vea en la lista con check y pueda continuar cobrando el resto.
    // ADAPTACIÓN PPA EN PARTES: incluir comandas con platos que tengan pagoAdelantado
    // (pendiente_aprobacion o aprobado) aunque su estado sea 'pedido'/'en_espera',
    // para que el mozo vea con check los platos ya cobrados vía PPA en partes.
    const filtradas = comandasConPlatos.filter((comanda) =>
      (comanda.platos || []).some((p) => {
        if (p.eliminado || p.anulado) return false;
        const e = (p.estado || '').toLowerCase();
        if (e === 'entregado' || e === 'pagado' || e === 'pendiente') return true;
        // Platos con PPA (para_llevar cobrado en partes): mostrar para que el mozo
        // vea el check de "ya pagado vía PPA" y no intente cobrarlos de nuevo.
        const estadoTicketPPA = p.pagoAdelantado?.estadoTicket;
        if (estadoTicketPPA === 'pendiente_aprobacion' || estadoTicketPPA === 'aprobado') return true;
        return false;
      })
    );

    console.log(
      `✅ [getComandasCicloParaPagos] Mesa ${mesaId} ciclo=${ciclo.tipo}: ${filtradas.length} comanda(s)`
    );
    return filtradas;
  } catch (error) {
    console.error('❌ Error getComandasCicloParaPagos:', error);
    throw error;
  }
};

/**
 * Comandas activas de una mesa acotadas al ciclo de servicio actual.
 */
const getComandasActivasPorMesa = async (mesaId) => {
  try {
    const { reconciliarComandasPpaParcial } = require('../utils/reconciliarPpaParcial');
    const abiertas = await comandaModel.find({
      mesas: mesaId,
      IsActive: true,
      status: { $nin: ['pagado', 'completado', 'cancelado', 'anulado'] },
    }).select('_id').lean();
    await reconciliarComandasPpaParcial(abiertas.map((c) => c._id));
  } catch (err) {
    logger.warn('[PPA parcial] reconcile al abrir mesa', { mesaId: String(mesaId), error: err.message });
  }
  const ciclo = await obtenerCicloServicioMesa(mesaId);
  let comandas = [];
  if (ciclo.pedidoId || ciclo.comandaIds?.length) {
    const query = {
      mesas: mesaId,
      IsActive: true,
      status: { $nin: ['pagado', 'completado'] },
    };
    if (ciclo.pedidoId) {
      query.pedido = ciclo.pedidoId;
    } else {
      query._id = { $in: ciclo.comandaIds };
    }
    comandas = await comandaModel
      .find(query)
      .populate('platos.plato')
      .populate('mesas')
      .populate('mozos', 'name _id')
      .populate('cliente', 'nombre dni')
      .populate('pedido', 'pedidoId estado')
      .sort({ createdAt: -1 })
      .lean();
  }

  const reservaIds = [...new Set(
    comandas
      .map((c) => c.origenReserva && (c.origenReserva._id || c.origenReserva))
      .filter(Boolean)
      .map(String)
  )];
  let idsReserva = reservaIds;
  if (!idsReserva.length) {
    const conReserva = await comandaModel.find({
      mesas: mesaId,
      IsActive: true,
      origenReserva: { $ne: null },
      status: { $nin: ['pagado', 'completado', 'cancelado'] }
    }).select('origenReserva').lean();
    idsReserva = [...new Set(conReserva.map((c) => String(c.origenReserva)))];
  }
  if (idsReserva.length) {
    const ya = new Set(comandas.map((c) => String(c._id)));
    const hermanas = await comandaModel
      .find({
        mesas: mesaId,
        IsActive: true,
        origenReserva: { $in: idsReserva },
        status: { $nin: ['pagado', 'completado'] },
        ...(ya.size ? { _id: { $nin: [...ya] } } : {})
      })
      .populate('platos.plato')
      .populate('mesas')
      .populate('mozos', 'name _id')
      .populate('cliente', 'nombre dni')
      .populate('pedido', 'pedidoId estado')
      .lean();
    if (hermanas.length) comandas = comandas.concat(hermanas);
  }

  if (!comandas.length) return [];
  if (comandas.length === 1) return comandas;
  const ts = (c) => (c.createdAt ? new Date(c.createdAt).getTime() : 0);
  const maxT = Math.max(...comandas.map(ts));
  const minT = Math.min(...comandas.map(ts));
  if (maxT - minT <= 8 * 60 * 60 * 1000) return comandas;
  return comandas.filter((c) => maxT - ts(c) <= 4 * 60 * 60 * 1000);
};

const getComandasParaPagar = async (mesaId, comandaIds = null) => {
  try {
    // BUG_PAGOS_PARCIALES_APROBACION_COCINA (Fase 1):
    // Incluir 'pendiente_aprobar' para que una comanda con pago parcial registrado
    // siga apareciendo aquí (sus platos restantes 'entregado' aún son cobrables).
    // obtenerPlatosPagables sigue devolviendo solo platos en 'entregado'.
    const query = {
      mesas: mesaId,
      IsActive: true,
      status: { $in: ['pedido', 'en_espera', 'recoger', 'salio', 'entregado', 'pendiente_aprobar'] }
    };
    if (comandaIds && Array.isArray(comandaIds) && comandaIds.length > 0) {
      const ids = comandaIds.map(id => (typeof id === 'string' ? id.trim() : id)).filter(Boolean);
      if (ids.length > 0) {
        query._id = { $in: ids };
      }
    }
    const comandas = await comandaModel.find(query)
      .populate('platos.plato', 'nombre precio codigo')
      .populate('mozos', 'name')
      .populate('mesas', 'nummesa estado nombreCombinado')
      .sort({ createdAt: -1 });

    const comandasListasParaPagar = [];
    for (const comanda of comandas) {
      if (!comanda.platos || comanda.platos.length === 0) continue;
      const pagables = obtenerPlatosPagables(comanda);
      if (pagables.length === 0) continue;

      const platosActivos = comanda.platos.filter(p => p.eliminado !== true && p.anulado !== true);
      const todosEntregadosOPagados = platosActivos.every(p => {
        const e = (p.estado || '').toLowerCase();
        return e === 'entregado' || e === 'pagado';
      });

      if (todosEntregadosOPagados && comanda.status !== 'entregado' && comanda.status !== 'pagado' && comanda.status !== 'pendiente_aprobar') {
        try {
          await comandaModel.findByIdAndUpdate(comanda._id, { status: 'entregado' });
          comanda.status = 'entregado';
        } catch (e) {
          logger.warn('[getComandasParaPagar] No se pudo auto-corregir status', { comandaId: comanda._id, error: e.message });
        }
      }
      comandasListasParaPagar.push(comanda);
    }

    const comandasConPlatos = await ensurePlatosPopulated(comandasListasParaPagar);
    console.log(`✅ [getComandasParaPagar] Mesa ${mesaId}: ${comandasConPlatos.length} comanda(s) con platos pendientes de pago`);
    return comandasConPlatos;
  } catch (error) {
    console.error("❌ Error al obtener comandas para pagar:", error);
    throw error;
  }
};

/**
 * BUG_PAGO_PARCIAL_DOBLE_ENVIO (Jose Gambu #2087): detecta líneas de plato que
 * ya fueron enviadas a cobro en un ticket pago_parcial PENDIENTE de aprobación
 * (estado 'pendiente_aprobacion') de las mismas comandas. Mientras cocina no
 * apruebe/rechace ese envío, las mismas líneas no se pueden volver a cobrar —
 * así un doble tap o reenvío del app no crea 2 bouchers del mismo cobro.
 *
 * Los tickets ya APROBADOS no bloquean: cantidades[] ya fue decrementada al
 * cobrar, así que un cobro sucesivo legítimo (ej. pollo 2 de 5) sigue válido.
 *
 * Nota PPA: los platos con pagoAdelantado ya se bloquean aparte; este guard cubre
 * el pago normal parcial (POST /boucher).
 */
const bloquearSeleccionesYaCobradas = async (platosSeleccionados, comandasIds) => {
  try {
    const ticketModel = require('../database/models/ticketAprobacion.model');
    const tickets = await ticketModel.find({
      comandas: { $in: comandasIds },
      tipo: 'pago_parcial',
      estado: 'pendiente_aprobacion',
      isActive: { $ne: false },
    })
      .select('platos createdAt')
      .lean();
    if (!tickets.length) return;

    // platoLineaId → cantidad pendiente de aprobación (ticket más nuevo gana)
    const pendientePorLinea = new Map();
    for (const t of tickets) {
      for (const p of t.platos || []) {
        if (!p || p.eliminado || p.anulado) continue;
        const id = String(p.platoLineaId || p.platoSubdocId || '');
        if (!id) continue;
        pendientePorLinea.set(id, Math.max(pendientePorLinea.get(id) || 0, Number(p.cantidad) || 1));
      }
    }

    for (const sel of platosSeleccionados || []) {
      const id = String(sel.platoSubdocId || sel.platoLineaId || '');
      if (!id) continue;
      const enPendiente = pendientePorLinea.get(id);
      if (!enPendiente) continue;
      const err = new Error(
        'Estas líneas ya fueron enviadas a cobro en un pago parcial pendiente. Espera la aprobación de cocina o consulta al supervisor antes de volver a cobrarlas.'
      );
      err.statusCode = 409;
      throw err;
    }
  } catch (err) {
    if (err.statusCode === 409) throw err;
    // Fallar suave: no bloquear el pago por un error del guard
    console.warn('⚠️ [pago parcial] guard anti-duplicado no pudo validar:', err.message);
  }
};

/**
 * Valida que las comandas pertenecen a la mesa, no están pagadas, y que TODOS sus platos no eliminados están en estado 'entregado'.
 * @param {string} mesaId - ID de la mesa
 * @param {Array<string>} comandasIds - Array de IDs de comandas a validar
 * @returns {Promise<Array>} Array de comandas válidas
 */
/**
 * Valida selección de platos para pago parcial.
 * platosSeleccionados: [{ comandaId, platoIndex?, platoSubdocId?, cantidad? }]
 */
const validarPlatosSeleccionadosParaPago = async (mesaId, platosSeleccionados, esPagoAdelantado = false) => {
  if (!Array.isArray(platosSeleccionados) || platosSeleccionados.length === 0) {
    const err = new Error('Debe seleccionar al menos un plato para el pago parcial');
    err.statusCode = 400;
    throw err;
  }

  const comandasIds = [...new Set(platosSeleccionados.map((s) => String(s.comandaId)))];
  // Para pago adelantado, permitir comandas en estados más tempranos (pedido, en_espera, recoger, salio, entregado)
  // BUG_PAGOS_PARCIALES_APROBACION_COCINA (Fase 4): incluir 'pendiente_aprobar' en el flujo
  // normal para permitir cobros parciales sucesivos sobre la misma comanda. Los platos
  // cobrables siguen siendo solo 'entregado' (validación por plato más abajo).
  // Incluye pedido/en_espera: el header puede quedar desfasado si se eliminó
  // un plato de cocina y el resto ya está entregado (#1857). El filtro real
  // de cobro es el estado del plato, más abajo.
  const estadosValidos = ['pedido', 'en_espera', 'recoger', 'salio', 'entregado', 'pendiente_aprobar'];
  const comandas = await comandaModel
    .find({
      _id: { $in: comandasIds },
      IsActive: true,
      status: { $in: estadosValidos },
      ...(mesaId ? { mesas: mesaId } : {}),
    })
    .populate('platos.plato', 'nombre precio codigo')
    .populate('mozos')
    .populate('mesas', 'nummesa nombreCombinado');

  if (comandas.length !== comandasIds.length) {
    const err = new Error('Algunas comandas no son válidas para pago parcial en esta mesa');
    err.statusCode = 400;
    throw err;
  }

  const comandaMap = new Map(comandas.map((c) => [c._id.toString(), c]));
  const platosParaBoucher = [];
  const selecciones = [];

  // BUG_PAGO_PARCIAL_DOBLE_ENVIO (Jose Gambu #2087):
  // El pago parcial decrementa cantidades[] pero el plato sigue 'entregado',
  // así que un segundo envío idéntico (doble tap / retry del app) era válido y
  // creaba 2 bouchers + 2 tickets del mismo cobro. Bloquear líneas que ya están
  // en un ticket pago_parcial activo (pendiente o aprobado) del mismo pedido.
  await bloquearSeleccionesYaCobradas(platosSeleccionados, comandasIds);

  // Para pago adelantado, permitir platos en estado pedido/en_espera además de entregado
  const estadosPlatoValidos = esPagoAdelantado
    ? ['pedido', 'en_espera', 'recoger', 'salio', 'entregado']
    : ['entregado'];

  for (const sel of platosSeleccionados) {
    const comanda = comandaMap.get(String(sel.comandaId));
    if (!comanda) {
      const err = new Error(`Comanda ${sel.comandaId} no encontrada`);
      err.statusCode = 400;
      throw err;
    }

    let platoIndex = sel.platoIndex;
    if (sel.platoSubdocId != null) {
      const idx = (comanda.platos || []).findIndex(
        (p) => p._id?.toString() === String(sel.platoSubdocId)
      );
      if (idx >= 0) platoIndex = idx;
    } else if (sel.platoLineaId != null) {
      const idx = (comanda.platos || []).findIndex(
        (p) => p._id?.toString() === String(sel.platoLineaId)
      );
      if (idx >= 0) platoIndex = idx;
    }
    if (platoIndex == null || platoIndex < 0) {
      const err = new Error('Cada plato seleccionado debe incluir platoIndex o platoSubdocId');
      err.statusCode = 400;
      throw err;
    }

    const platoItem = comanda.platos?.[platoIndex];
    if (!platoItem || platoItem.eliminado || platoItem.anulado) {
      const err = new Error(`Plato índice ${platoIndex} no válido en comanda #${comanda.comandaNumber}`);
      err.statusCode = 400;
      throw err;
    }

    const estado = (platoItem.estado || '').toLowerCase();
    if (!estadosPlatoValidos.includes(estado)) {
      const estadosPermitidos = esPagoAdelantado
        ? '"pedido", "en_espera", "recoger", "salio" o "entregado"'
        : '"entregado"';
      const err = new Error(
        `Solo se pueden pagar platos en estado ${estadosPermitidos}. Plato "${platoItem.plato?.nombre || 'N/A'}" está en "${estado}".`
      );
      err.statusCode = 400;
      throw err;
    }

    // ADAPTACIÓN PPA EN PARTES: impedir cobrar de nuevo un plato que ya tiene
    // pagoAdelantado (pendiente_aprobacion o aprobado). Estos platos ya fueron
    // cobrados en partes vía PPA y deben mostrarse con check, no volver a pagarse.
    const estadoTicketPPA = platoItem.pagoAdelantado?.estadoTicket;
    const esReservaComanda = !!(comanda.origenReserva || comanda.origenCreacion === 'reserva');
    if ((estadoTicketPPA === 'pendiente_aprobacion' || estadoTicketPPA === 'aprobado') && !esReservaComanda) {
      const err = new Error(
        `El plato "${platoItem.plato?.nombre || 'N/A'}" ya fue cobrado vía pago adelantado (estado: ${estadoTicketPPA}). No se puede cobrar de nuevo.`
      );
      err.statusCode = 400;
      throw err;
    }

    const cantidadMax = comanda.cantidades?.[platoIndex] || 1;
    const cantidad = sel.cantidad != null ? Number(sel.cantidad) : cantidadMax;
    if (!Number.isFinite(cantidad) || cantidad <= 0 || cantidad > cantidadMax) {
      const err = new Error(`Cantidad inválida para plato índice ${platoIndex} (máx ${cantidadMax})`);
      err.statusCode = 400;
      throw err;
    }

    const plato = platoItem.plato || platoItem;
    // v3.0: usar precioUnitario snapshot (base + extras) si está disponible
    const precioSnapshot = platoItem.precioUnitario != null
      ? Number(platoItem.precioUnitario)
      : (plato.precio || platoItem.precio || 0);
    const precio = precioSnapshot;
    platosParaBoucher.push({
      plato: plato._id || plato,
      platoId: platoItem.platoId || plato.id || null,
      platoSubdocId: platoItem._id?.toString?.() || null,
      nombre: plato.nombre || 'Plato',
      precio,
      cantidad,
      subtotal: precio * cantidad,
      comandaNumber: comanda.comandaNumber || null,
      complementosSeleccionados: platoItem.complementosSeleccionados || [],
      // NUEVO: Tipo de servicio (Mesa vs Para llevar)
      tipoServicio: platoItem.tipoServicio || 'mesa',
      cocinero: platoItem.procesadoPor?.alias || platoItem.procesadoPor?.nombre || null,
      cocineroId: platoItem.procesadoPor?.cocineroId || null,
      tiempoPreparacion: null,
    });

    selecciones.push({
      comandaId: comanda._id.toString(),
      platoIndex,
      cantidad,
    });
  }

  const comandasConPlatos = await ensurePlatosPopulated(comandas);
  return {
    comandas: comandasConPlatos,
    comandasIds,
    platosParaBoucher,
    selecciones,
  };
};

/**
 * Marca platos como pagados. Si cantidad < cantidades[index], reduce cantidad.
 * Retorna IDs de comandas 100% pagadas.
 *
 * PLAN_PLANTILLA_COMANDAS: el parámetro opcional `estadoPlato` permite
 * marcar platos como 'pendiente' (en vez de 'pagado') cuando el pago normal
 * requiere aprobación posterior de cocina. En ese caso, el campo de tiempo
 * usado es `tiempos[estadoPlato]` (ej. tiempos.pendiente).
 *
 * Compatibilidad: sin opciones o `estadoPlato: 'pagado'`, comportamiento
 * idéntico al anterior.
 */
const marcarPlatosComoPagados = async (selecciones, { clienteId, ahoraPago } = {}, opciones = {}) => {
  const estadoPlato = opciones.estadoPlato || 'pagado';
  const comandasCompletamentePagadas = new Set();
  const remapeosLinea = [];
  const porComanda = new Map();

  for (const sel of selecciones) {
    const key = String(sel.comandaId);
    if (!porComanda.has(key)) porComanda.set(key, []);
    porComanda.get(key).push(sel);
  }

  for (const [comandaId, sels] of porComanda.entries()) {
    const comanda = await comandaModel.findById(comandaId);
    if (!comanda) continue;

    for (const sel of sels) {
      const plato = comanda.platos[sel.platoIndex];
      if (!plato) continue;
      const cantidadMax = comanda.cantidades?.[sel.platoIndex] || 1;
      const cantidadPagar = sel.cantidad || cantidadMax;
      // Cobro de una parte de la línea: no restar unidades del total de venta.
      // La línea nueva (unidades cobradas) conserva el monto; el resto sigue pendiente.
      const cobro = aplicarCobroParcialCantidad(
        comanda,
        sel.platoIndex,
        cantidadPagar,
        estadoPlato,
        ahoraPago || new Date()
      );
      if (cobro.didSplit && cobro.lineaViejaId && cobro.lineaNuevaId) {
        remapeosLinea.push({
          comandaId,
          lineaViejaId: cobro.lineaViejaId,
          lineaNuevaId: cobro.lineaNuevaId,
        });
      }
      comanda.markModified('platos');
      comanda.markModified('cantidades');
    }

    if (clienteId) comanda.cliente = clienteId;

    const activos = (comanda.platos || []).filter((p) => !p.eliminado && !p.anulado);
    // Considera "completamente pagada" cuando todos los platos están en el estado final esperado.
    // En modo pendiente_aprobar: todos en 'pendiente'; en modo clásico: todos en 'pagado'.
    const todosEnEstadoFinal = activos.length > 0
      && activos.every((p) => (p.estado || '').toLowerCase() === estadoPlato);

    if (todosEnEstadoFinal) {
      // PLAN_PLANTILLA_COMANDAS:
      // - Modo clásico (estadoPlato='pagado'): comanda pasa a 'pagado' IsActive=false.
      // - Modo pendiente_aprobar (estadoPlato='pendiente'): comanda en 'pendiente_aprobar'
      //   (espera aprobación de cocina), IsActive=true.
      if (estadoPlato === 'pagado') {
        comanda.status = 'pagado';
        comanda.IsActive = false;
        comanda.tiempoPagado = ahoraPago || new Date();
      } else {
        comanda.status = 'pendiente_aprobar';
        comanda.IsActive = true;
      }
      comandasCompletamentePagadas.add(comandaId);
    } else {
      // Comanda con pago parcial: mientras tenga platos pendientes de pagar,
      // marcarla como pendiente_aprobar si al menos tiene algunos platos en 'pendiente'.
      const hayAlgunoEnPendiente = activos.some(
        (p) => (p.estado || '').toLowerCase() === estadoPlato
      );
      comanda.status = hayAlgunoEnPendiente && estadoPlato !== 'pagado'
        ? 'pendiente_aprobar'
        : 'entregado';
      comanda.IsActive = true;
    }

    // updateOne: solo persiste campos del pago sin revalidar historialEstados completo
    // (evita fallos si entradas previas tienen sourceApp legacy vía updateOne sin validators)
    const updateData = {
      platos: comanda.platos,
      cantidades: comanda.cantidades,
      status: comanda.status,
      IsActive: comanda.IsActive,
      updatedAt: ahoraPago || new Date(),
    };
    if (clienteId) updateData.cliente = clienteId;
    if (todosEnEstadoFinal && estadoPlato === 'pagado') {
      updateData.tiempoPagado = comanda.tiempoPagado;
    }

    await comandaModel.updateOne({ _id: comandaId }, { $set: updateData });
  }

  return {
    comandasCompletamentePagadas: [...comandasCompletamentePagadas],
    remapeosLinea,
  };
};

const validarComandasParaPagar = async (mesaId, comandasIds) => {
  try {
    if (!Array.isArray(comandasIds) || comandasIds.length === 0) {
      throw new Error('Debe proporcionar al menos una comanda');
    }

    const comandas = await comandaModel.find({
      _id: { $in: comandasIds },
      mesas: mesaId,
      IsActive: true,
      status: { $in: ['pedido', 'en_espera', 'recoger', 'salio', 'entregado', 'pendiente_aprobar'] }
    })
      .populate('platos.plato', 'nombre precio codigo')
      .populate('mozos')
      .populate('mesas', 'nummesa nombreCombinado');

    if (comandas.length !== comandasIds.length) {
      const encontradas = comandas.map(c => c._id.toString());
      const faltantes = comandasIds.filter(id => !encontradas.includes(id.toString()));
      throw new Error(`Algunas comandas no son válidas para pagar: ${faltantes.join(', ')}`);
    }

    for (const comanda of comandas) {
      const platosActivos = (comanda.platos || []).filter(p => p.eliminado !== true);
      const noEntregados = platosActivos.filter(p => (p.estado || '').toLowerCase() !== 'entregado');
      if (noEntregados.length > 0) {
        const estados = noEntregados.map(p => p.estado || 'sin estado');
        throw new Error(
          `No se puede procesar el pago. La comanda #${comanda.comandaNumber || comanda._id.toString().slice(-6)} tiene platos que aún no han sido entregados al cliente (estados: ${[...new Set(estados)].join(', ')}). Todos los platos deben estar en estado "entregado".`
        );
      }
    }

    const comandasConPlatos = await ensurePlatosPopulated(comandas);
    return comandasConPlatos;
  } catch (error) {
    console.error("❌ Error al validar comandas para pagar:", error);
    throw error;
  }
};

/**
 * Construye mapa platoId (numérico) -> _id actual en BD. Llamar después de importar platos.
 */
const buildPlatoIdToObjectIdMap = async () => {
  const platos = await platoModel.find({}).select('id _id').lean();
  const map = new Map();
  platos.forEach(p => { if (p.id != null) map.set(Number(p.id), p._id); });
  return map;
};

/**
 * Importa comandas desde data/comandas.json. Reemplaza refs de plato por _id actual en BD.
 */
const importarComandasDesdeJSON = async () => {
  try {
    const filePath = path.join(DATA_DIR, 'comandas.json');
    if (!fs.existsSync(filePath)) {
      console.log('⚠️ Archivo comandas.json no encontrado');
      return { imported: 0, updated: 0, errors: 0 };
    }
    const jsonData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(jsonData)) {
      console.log('⚠️ comandas.json no contiene un array válido');
      return { imported: 0, updated: 0, errors: 0 };
    }
    const platoIdMap = await buildPlatoIdToObjectIdMap();
    const toObjId = (id) => (id ? new mongoose.Types.ObjectId(id) : null);
    let imported = 0, errors = 0;
    for (const item of jsonData) {
      try {
        const existente = await comandaModel.findById(item._id).lean();
        if (existente) continue;
        const platos = (item.platos || []).map(p => ({
          plato: platoIdMap.get(Number(p.platoId)) || toObjId(p.plato),
          platoId: p.platoId,
          estado: p.estado || 'en_espera',
          eliminado: p.eliminado === true,
          eliminadoPor: toObjId(p.eliminadoPor),
          eliminadoAt: p.eliminadoAt ? new Date(p.eliminadoAt) : null,
          eliminadoRazon: p.eliminadoRazon || null
        }));
        const doc = {
          _id: toObjId(item._id),
          mozos: toObjId(item.mozos),
          mesas: toObjId(item.mesas),
          cliente: toObjId(item.cliente),
          dividedFrom: toObjId(item.dividedFrom),
          platos,
          cantidades: item.cantidades || platos.map(() => 1),
          observaciones: item.observaciones || '',
          status: item.status || 'en_espera',
          IsActive: item.IsActive !== false,
          comandaNumber: item.comandaNumber,
          tiempoEnEspera: item.tiempoEnEspera ? new Date(item.tiempoEnEspera) : null,
          tiempoRecoger: item.tiempoRecoger ? new Date(item.tiempoRecoger) : null,
          tiempoEntregado: item.tiempoEntregado ? new Date(item.tiempoEntregado) : null,
          tiempoPagado: item.tiempoPagado ? new Date(item.tiempoPagado) : null,
          createdBy: toObjId(item.createdBy),
          updatedBy: toObjId(item.updatedBy),
          deviceId: item.deviceId || null,
          sourceApp: item.sourceApp || null,
          fechaEliminacion: item.fechaEliminacion ? new Date(item.fechaEliminacion) : null,
          motivoEliminacion: item.motivoEliminacion || null,
          eliminadaPor: toObjId(item.eliminadaPor),
          precioTotalOriginal: item.precioTotalOriginal ?? 0,
          precioTotal: item.precioTotal ?? 0,
          version: item.version ?? 1,
          createdAt: item.createdAt ? new Date(item.createdAt) : undefined,
          updatedAt: item.updatedAt ? new Date(item.updatedAt) : undefined
        };
        if (item.historialEstados && item.historialEstados.length) {
          doc.historialEstados = item.historialEstados.map(h => ({
            status: h.status,
            statusAnterior: h.statusAnterior,
            timestamp: h.timestamp ? new Date(h.timestamp) : new Date(),
            usuario: toObjId(h.usuario),
            accion: h.accion,
            deviceId: h.deviceId,
            sourceApp: h.sourceApp,
            motivo: h.motivo
          }));
        }
        if (item.historialPlatos && item.historialPlatos.length) {
          doc.historialPlatos = item.historialPlatos.map(h => ({
            platoId: h.platoId,
            nombreOriginal: h.nombreOriginal,
            cantidadOriginal: h.cantidadOriginal,
            cantidadFinal: h.cantidadFinal,
            estado: h.estado || 'activo',
            timestamp: h.timestamp ? new Date(h.timestamp) : new Date(),
            usuario: toObjId(h.usuario),
            motivo: h.motivo
          }));
        }
        await comandaModel.create(doc);
        imported++;
      } catch (err) {
        errors++;
        console.error(`❌ Error al importar comanda ${item.comandaNumber || item._id}:`, err.message);
      }
    }
    if (imported > 0 || errors > 0) {
      console.log(`✅ Comandas: ${imported} importadas${errors ? `, ${errors} errores` : ''}`);
    }
    return { imported, updated: 0, errors };
  } catch (error) {
    console.error('❌ Error al importar comandas:', error.message);
    return { imported: 0, updated: 0, errors: 1 };
  }
};

/**
 * Marca un plato individual como entregado
 * Solo permite transición desde estado "recoger" a "entregado"
 * @param {String} comandaId - ID de la comanda
 * @param {String|Number} platoId - ID del plato (puede ser ObjectId o platoId numérico)
 * @returns {Object} Comanda actualizada
 */
const marcarPlatoComoEntregado = async (comandaId, platoId) => {
  try {
    // Buscar comanda
    const comanda = await comandaModel.findById(comandaId);
    if (!comanda) {
      throw new Error('Comanda no encontrada');
    }
    
    // Encontrar plato - buscar por platoId numérico o ObjectId
    const platoIndex = comanda.platos.findIndex(p => {
      // Comparar por platoId numérico
      if (p.platoId && p.platoId.toString() === platoId.toString()) {
        return true;
      }
      // Comparar por ObjectId
      if (p.plato && (p.plato.toString() === platoId.toString() || p.plato._id?.toString() === platoId.toString())) {
        return true;
      }
      return false;
    });
    
    if (platoIndex === -1) {
      throw new Error('Plato no encontrado en la comanda');
    }
    
    const plato = comanda.platos[platoIndex];
    
    // VALIDACIÓN CRÍTICA: Solo desde "recoger"
    if (plato.estado !== 'recoger' && plato.estado !== 'en_espera') {
      throw new Error(`No se puede marcar como entregado un plato en estado "${plato.estado}". Solo se permiten platos en estado "recoger" o "en_espera".`);
    }
    
    // VALIDACIÓN: No revertir si ya está entregado
    if (plato.estado === 'entregado') {
      throw new Error('Este plato ya fue marcado como entregado. No se puede revertir.');
    }
    
    // Actualizar estado y timestamp
    const estadoAnterior = plato.estado;
    comanda.platos[platoIndex].estado = 'entregado';
    
    // Inicializar tiempos si no existe
    if (!comanda.platos[platoIndex].tiempos) {
      comanda.platos[platoIndex].tiempos = {};
    }
    
    // Actualizar timestamp de entregado
    comanda.platos[platoIndex].tiempos.entregado = moment.tz("America/Lima").toDate();
    
    // Si no tiene timestamp de pedido, establecerlo ahora
    if (!comanda.platos[platoIndex].tiempos.pedido) {
      comanda.platos[platoIndex].tiempos.pedido = comanda.createdAt || moment.tz("America/Lima").toDate();
    }
    
    await comanda.save();

    // Crítico: verificación dedicada "todos los platos entregados → status recoger" (desbloquea pago)
    const resultadoTodosEntregados = await actualizarComandaSiTodosEntregados(comandaId);
    if (!resultadoTodosEntregados.updated) {
      // Si no se actualizó por "todos entregados", aplicar recálculo general (recoger, en_espera, etc.)
      await recalcularEstadoComandaPorPlatos(comandaId);
    }

    // Obtener plato populado para el evento
    const platoPopulado = await comandaModel.findById(comandaId)
      .populate('platos.plato')
      .then(c => c.platos[platoIndex]);
    
    // Emitir evento WebSocket
    if (global.emitPlatoEntregado) {
      const platoNombre = platoPopulado?.plato?.nombre || 'Plato desconocido';
      await global.emitPlatoEntregado(comandaId, platoId, platoNombre, estadoAnterior);
    }
    
    // FASE 9: Emitir evento para actualización de reportes en tiempo real
    if (global.emitReportePlatoListo) {
      try {
        const platoNombre = platoPopulado?.plato?.nombre || 'Plato desconocido';
        const platoPrecio = platoPopulado?.plato?.precio || 0;
        await global.emitReportePlatoListo(comandaId, platoId, platoNombre, platoPrecio);
        console.log('✅ Evento reportes:plato-listo emitido');
      } catch (error) {
        console.error('⚠️ Error al emitir evento reportes:plato-listo (no crítico):', error);
      }
    }
    
    // Retornar comanda actualizada populada
    return await comandaModel.findById(comandaId)
      .populate('mozos')
      .populate('mesas')
      .populate('platos.plato');
      
  } catch (error) {
    console.error('❌ Error al marcar plato como entregado:', error);
    throw error;
  }
};

/**
 * FASE 1: Calcula el estado global inicial de una comanda basado en estados de platos
 * - Si TODOS los platos tienen MISMO estado → usar ese estado
 * - Si hay mezcla → usar estado MÁS BAJO ('en_espera')
 * - Ignora platos eliminados
 * @param {Array} platos - Array de platos con estados
 * @returns {string} Estado global calculado
 */
const calcularEstadoGlobalInicial = (platos) => {
  if (!platos || platos.length === 0) {
    return 'en_espera'; // Default si no hay platos
  }
  
  // Filtrar solo platos no eliminados
  const platosActivos = platos.filter(p => !p.eliminado);
  
  if (platosActivos.length === 0) {
    return 'en_espera';
  }
  
  // Obtener estados únicos de platos activos
  const estados = platosActivos.map(p => {
    const estado = p.estado || 'pedido';
    // Normalizar 'en_espera' a 'pedido' para comparación
    return estado === 'en_espera' ? 'pedido' : estado;
  });
  
  const estadosUnicos = [...new Set(estados)];
  
  // Si todos tienen el mismo estado, usar ese estado
  if (estadosUnicos.length === 1) {
    const estadoUnico = estadosUnicos[0];
    // Mapear 'pedido' a 'en_espera' para estado global de comanda
    return estadoUnico === 'pedido' ? 'en_espera' : estadoUnico;
  }
  
  // Si hay mezcla, usar el estado más bajo (más temprano en el flujo)
  const prioridad = { 
    'pedido': 1, 
    'en_espera': 1, 
    'recoger': 2, 
    'salio': 3, 
    'entregado': 4, 
    'pagado': 5 
  };
  
  const estadoMasBajo = estados.reduce((min, e) => 
    prioridad[e] < prioridad[min] ? e : min
  );
  
  // Mapear 'pedido' a 'en_espera' para estado global
  return estadoMasBajo === 'pedido' ? 'en_espera' : estadoMasBajo;
};

function platoCobradoPpaOForzado(plato) {
  if (!plato?.pagoAdelantado) return false;
  if (plato.pagoAdelantado.cobrado === true) return true;
  return String(plato.pagoAdelantado.estadoTicket || '').toLowerCase() === 'aprobado';
}

async function reservaTieneSaldoPendiente(comanda) {
  const rid = comanda?.origenReserva?._id || comanda?.origenReserva;
  if (!rid) return false;
  const Reserva = require('../database/models/reserva.model');
  const reserva = await Reserva.findById(rid).select('pagoAdelantado').lean();
  if (!reserva) return false;
  const ticketId = reserva.pagoAdelantado?.ticketId;
  let ticket = null;
  if (ticketId) {
    const Ticket = require('../database/models/ticketPagoAdelantado.model');
    ticket = await Ticket.findById(ticketId).select('saldoReservaCobrado').lean();
  }
  const { saldoReservaSiguePendiente } = require('../utils/cerrarCicloReservaSaldo');
  return saldoReservaSiguePendiente(reserva, ticket);
}

async function mesaTieneOtrasComandasActivas(mesaId, comandaIdExcluir) {
  if (!mesaId) return false;
  const n = await comandaModel.countDocuments({
    mesas: mesaId,
    _id: { $ne: comandaIdExcluir },
    IsActive: true,
    eliminada: { $ne: true },
    status: { $nin: ['pagado', 'completado', 'cancelado'] },
  });
  return n > 0;
}

async function cerrarComandaPpaTrasEntrega(comanda, platosActivos, statusActual) {
  if (statusActual === 'pagado' && comanda.IsActive === false) {
    return { updated: false, reason: 'status_ya_pagado', nuevoEstado: 'pagado' };
  }
  const ahora = moment.tz('America/Lima').toDate();
  const comandaId = comanda._id;
  const mozoId = comanda.mozos?._id
    ? String(comanda.mozos._id)
    : (comanda.mozos ? String(comanda.mozos) : null);

  const platoOps = [];
  (comanda.platos || []).forEach((p, idx) => {
    if (p.eliminado === true || p.anulado === true) return;
    if ((p.estado || '').toLowerCase() === 'pagado') return;
    platoOps.push({
      updateOne: {
        filter: { _id: comandaId },
        update: {
          $set: {
            [`platos.${idx}.estado`]: 'pagado',
            [`platos.${idx}.tiempos.pagado`]: ahora,
          },
        },
      },
    });
  });
  if (platoOps.length) await comandaModel.bulkWrite(platoOps);

  await comandaModel.updateOne(
    { _id: comandaId },
    {
      $set: {
        status: 'pagado',
        IsActive: false,
        tiempoPagado: ahora,
        updatedAt: ahora,
      },
      $push: {
        historialEstados: {
          status: 'pagado',
          statusAnterior: statusActual,
          timestamp: ahora,
          usuario: mozoId,
          accion: 'Cierre automático: cobro adelantado/forzado + todos entregados',
          deviceId: null,
          sourceApp: 'sistema',
          motivo: 'ppa_forzado_al_entregar',
        },
      },
    }
  );

  const mesaId = comanda.mesas?._id || comanda.mesas;
  if (mesaId) {
    const hayOtras = await mesaTieneOtrasComandasActivas(mesaId, comandaId);
    if (!hayOtras) {
      await mesasModel.findByIdAndUpdate(mesaId, { estado: 'pagado' });
      try {
        const { bloquearMesaEspecial } = require('../utils/mesaEspecial');
        await bloquearMesaEspecial(mesaId, 'pago_total');
      } catch (bloqErr) {
        logger.warn('No se pudo bloquear mesa especial tras pago', { error: bloqErr.message });
      }
      try {
        const pedidoAbierto = await pedidoModel.findOne({ mesa: mesaId, estado: 'abierto', isActive: true });
        if (pedidoAbierto) {
          pedidoAbierto.estado = 'pagado';
          pedidoAbierto.fechaPago = ahora;
          await pedidoAbierto.save();
        }
      } catch (pedErr) {
        logger.warn('No se pudo cerrar pedido tras PPA/forzar al entregar', { error: pedErr.message });
      }
    } else {
      try {
        await recalcularEstadoMesa(mesaId);
      } catch (err) {
        logger.warn('Error recalculando mesa tras cerrar comanda PPA', { error: err.message });
      }
    }
    if (global.emitMesaActualizada) {
      try { await global.emitMesaActualizada(mesaId); } catch (e) { /* no crítico */ }
    }
  }

  if (global.emitComandaActualizada) {
    try {
      await global.emitComandaActualizada(comandaId, statusActual, 'pagado', {
        ppaForzadoAlEntregar: true,
      }, { skipPush: true });
    } catch (err) {
      logger.warn('Error emitiendo comanda-actualizada tras PPA/forzar al entregar', { error: err.message });
    }
  }

  const reservaId = comanda.origenReserva?._id || comanda.origenReserva;
  if (reservaId) {
    try {
      const { cerrarCicloReservaTrasSaldo } = require('../utils/cerrarCicloReservaSaldo');
      await cerrarCicloReservaTrasSaldo(reservaId);
    } catch (cierreErr) {
      logger.warn('Comanda PPA cerrada, pero no se pudo completar la reserva', {
        error: cierreErr.message,
        comandaId: String(comandaId),
        reservaId: String(reservaId),
      });
    }
  }

  return {
    updated: true,
    estadoAnterior: statusActual,
    nuevoEstado: 'pagado',
    motivo: 'ppa_forzado_al_entregar',
    totalPlatos: platosActivos.length,
    platosEntregados: platosActivos.length,
  };
}

/**
 * Actualiza el status de la comanda a 'recoger' cuando TODOS los platos activos están en estado 'entregado'.
 * Función dedicada de una sola regla: evita bloqueos de pago cuando los platos se entregan de forma gradual.
 * Se debe llamar DESPUÉS de persistir el cambio de estado del plato (después de comanda.save() o updateOne).
 * Idempotente: si el status ya es 'recoger' o 'entregado', no hace nada.
 *
 * @param {string} comandaId - ID de la comanda
 * @returns {Promise<{updated: boolean, estadoAnterior?: string, nuevoEstado?: string, totalPlatos?: number, platosEntregados?: number, reason?: string}>}
 */
const actualizarComandaSiTodosEntregados = async (comandaId, options = {}) => {
  const logPrefix = `[actualizarComandaSiTodosEntregados] ${comandaId}`;
  try {
    logger.info(`${logPrefix} Iniciando verificación (todos los platos entregados → status recoger)`);

    const comanda = await comandaModel
      .findById(comandaId)
      .select('platos status comandaNumber mesas mozos tiempoRecoger tiempoEntregado tiempoEnEspera tiempoPagado historialEstados omitirPago pagoOmitido origenReserva origenCreacion programadaPorReserva')
      .lean();

    if (!comanda) {
      logger.warn(`${logPrefix} Comanda no encontrada`);
      return { updated: false, reason: 'comanda_no_encontrada' };
    }

    const totalPlatos = comanda.platos?.length ?? 0;
    const platosActivos = (comanda.platos || []).filter(p => p.eliminado !== true && p.anulado !== true);
    const numActivos = platosActivos.length;
    const statusActual = comanda.status || 'en_espera';

    logger.info(`${logPrefix} Comanda #${comanda.comandaNumber} | Total platos: ${totalPlatos} | Eliminados: ${totalPlatos - numActivos} | Activos: ${numActivos} | Status actual: ${statusActual} | omitirPago: ${!!comanda.omitirPago}`);

    if (numActivos === 0) {
      logger.warn(`${logPrefix} Sin platos activos, no se actualiza`);
      return { updated: false, reason: 'sin_platos_activos', totalPlatos: 0, platosEntregados: 0 };
    }

    const platosEntregados = platosActivos.filter(p => (p.estado || '').toLowerCase() === 'entregado').length;
    logger.info(`${logPrefix} Platos activos: ${numActivos} | Con estado entregado: ${platosEntregados}`);

    if (platosEntregados !== numActivos) {
      const todosSalieronKds = platosActivos.every((p) => {
        const e = (p.estado || '').toLowerCase();
        return e === 'salio' || e === 'entregado' || e === 'pagado';
      });
      if (
        todosSalieronKds
        && statusActual !== 'pagado'
        && comanda.programadaPorReserva !== true
        && platosActivos.every(platoCobradoPpaOForzado)
        && !(await reservaTieneSaldoPendiente(comanda))
      ) {
        logger.info(`${logPrefix} cobro PPA/forzado + KDS entregó todos (salio) → cerrando comanda y mesa pagado`);
        return cerrarComandaPpaTrasEntrega(comanda, platosActivos, statusActual);
      }
      logger.info(`${logPrefix} No todos entregados (faltan ${numActivos - platosEntregados}), no se actualiza`);
      return {
        updated: false,
        reason: 'no_todos_entregados',
        totalPlatos: numActivos,
        platosEntregados
      };
    }

    // ========== RAMA OMITIR PAGO: cerrar como 'pagado' automáticamente ==========
    if (comanda.omitirPago === true && comanda.pagoOmitido?.aplicado !== true) {
      const mozoEntregaId = comanda.mozos?._id ? String(comanda.mozos._id) : (comanda.mozos ? String(comanda.mozos) : null);
      logger.info(`${logPrefix} omitirPago=true → cerrando comanda como 'pagado' automáticamente (sin boucher/caja)`);

      if (statusActual === 'pagado') {
        // MEJORA: idempotencia — si ya está pagada por otro camino, solo marcar aplicado
        logger.info(`${logPrefix} Status ya 'pagado', solo marcando pagoOmitido.aplicado`);
        await comandaModel.updateOne(
          { _id: comandaId },
          {
            $set: {
              'pagoOmitido.aplicado': true,
              'pagoOmitido.aplicadoEn': moment.tz("America/Lima").toDate(),
              'pagoOmitido.entregadoPorMozo': mozoEntregaId
            }
          }
        );
        return { updated: false, reason: 'status_ya_pagado', estadoAnterior: statusActual, totalPlatos: numActivos, platosEntregados };
      }

      const ahora = moment.tz("America/Lima").toDate();
      const estadoAnterior = statusActual;

      // 1) Marcar platos activos como 'pagado' + tiempos.pagado
      const platoOps = [];
      comanda.platos.forEach((p, idx) => {
        if (p.eliminado === true || p.anulado === true) return;
        if ((p.estado || '').toLowerCase() === 'pagado') return; // ya pagado, no tocar
        platoOps.push({
          updateOne: {
            filter: { _id: comandaId },
            update: {
              $set: {
                [`platos.${idx}.estado`]: 'pagado',
                [`platos.${idx}.tiempos.pagado`]: ahora
              }
            }
          }
        });
      });
      if (platoOps.length > 0) {
        await comandaModel.bulkWrite(platoOps);
        logger.info(`${logPrefix} ${platoOps.length} plato(s) marcados como 'pagado' (omitirPago)`);
      }

      // 2) Cerrar comanda: status 'pagado', IsActive false, tiempoPagado, pagoOmitido.aplicado
      await comandaModel.updateOne(
        { _id: comandaId },
        {
          $set: {
            status: 'pagado',
            IsActive: false,
            tiempoPagado: ahora,
            updatedAt: ahora,
            'pagoOmitido.aplicado': true,
            'pagoOmitido.aplicadoEn': ahora,
            'pagoOmitido.entregadoPorMozo': mozoEntregaId
          },
          $push: {
            historialEstados: {
              status: 'pagado',
              statusAnterior: estadoAnterior,
              timestamp: ahora,
              usuario: mozoEntregaId,
              accion: 'Auto-pago por omitirPago al entregar (dashboard)',
              deviceId: null,
              sourceApp: 'sistema',
              motivo: 'omitir_pago_al_entregar'
            }
          }
        }
      );

      logger.info(`${logPrefix} Comanda #${comanda.comandaNumber} cerrada como 'pagado' (omitirPago) — estado anterior: "${estadoAnterior}"`);

      // 3) Auditoría
      try {
        const AuditoriaAcciones = mongoose.model('AuditoriaAcciones');
        await AuditoriaAcciones.create({
          accion: 'COMANDA_OMITIR_PAGO_AUTO_PAGADO',
          entidadId: comanda._id,
          entidadTipo: 'comanda',
          usuario: comanda.pagoOmitido?.usuarioId || null,
          motivo: comanda.pagoOmitido?.motivo || 'Omitir pago al entregar (auto-pagado)',
          datosAntes: { status: estadoAnterior, IsActive: true },
          datosDespues: { status: 'pagado', IsActive: false, pagoOmitido: { aplicado: true, aplicadoEn: ahora } },
          metadata: {
            comandaNumber: comanda.comandaNumber,
            mesaId: comanda.mesas?._id || comanda.mesas,
            omitirPago: true,
            referenciaExterna: comanda.pagoOmitido?.referenciaExterna || null,
            entregadoPorMozo: mozoEntregaId,
            sourceApp: 'sistema'
          }
        });
        logger.info(`${logPrefix} Auditoría COMANDA_OMITIR_PAGO_AUTO_PAGADO registrada`);
      } catch (auditErr) {
        logger.warn(`${logPrefix} No se pudo registrar auditoría de omitirPago (no crítico):`, auditErr.message);
      }

      // 4) Recalcular estado de mesa
      const mesaId = comanda.mesas?._id || comanda.mesas;
      if (mesaId) {
        try {
          await recalcularEstadoMesa(mesaId);
        } catch (err) {
          logger.warn(`${logPrefix} Error al recalcular estado de mesa (no crítico):`, err.message);
        }
      }

      // 5) Emitir comanda-actualizada
      if (global.emitComandaActualizada) {
        try {
          await global.emitComandaActualizada(comandaId, estadoAnterior, 'pagado', {
            omitirPago: true,
            autoPagoAlEntregar: true
          }, { skipPush: true });
        } catch (err) {
          logger.warn(`${logPrefix} Error al emitir comanda-actualizada (no crítico):`, err.message);
        }
      }

      return {
        updated: true,
        estadoAnterior,
        nuevoEstado: 'pagado',
        motivo: 'omitir_pago_al_entregar',
        totalPlatos: numActivos,
        platosEntregados
      };
    }
    // ========== FIN RAMA OMITIR PAGO ==========

    if (statusActual !== 'pagado' && comanda.programadaPorReserva !== true) {
      const todosCobradosPpa = platosActivos.every(platoCobradoPpaOForzado);
      if (todosCobradosPpa && !(await reservaTieneSaldoPendiente(comanda))) {
        logger.info(`${logPrefix} cobro PPA/forzado + todos entregados → cerrando comanda y mesa pagado`);
        return cerrarComandaPpaTrasEntrega(comanda, platosActivos, statusActual);
      }
    }

    if (statusActual === 'entregado' || statusActual === 'pagado') {
      logger.info(`${logPrefix} Status ya es "${statusActual}", no se actualiza`);
      return {
        updated: false,
        reason: 'status_ya_correcto',
        estadoAnterior: statusActual,
        totalPlatos: numActivos,
        platosEntregados
      };
    }

    const ahora = moment.tz("America/Lima").toDate();
    await comandaModel.updateOne(
      { _id: comandaId },
      {
        $set: { status: 'entregado', updatedAt: ahora },
        $push: {
          historialEstados: {
            status: 'entregado',
            statusAnterior: statusActual,
            timestamp: ahora,
            usuario: null,
            accion: `Auto-actualización: todos los platos entregados → status "entregado" (antes: "${statusActual}")`,
            deviceId: null,
            sourceApp: 'sistema',
            motivo: 'actualizarComandaSiTodosEntregados'
          }
        }
      }
    );

    logger.info(`${logPrefix} Comanda #${comanda.comandaNumber} actualizada: "${statusActual}" → "entregado" (todos los platos entregados)`);

    const mesaId = comanda.mesas?._id || comanda.mesas;
    if (mesaId) {
      try {
        await recalcularEstadoMesa(mesaId);
      } catch (err) {
        logger.warn(`${logPrefix} Error al recalcular estado de mesa (no crítico):`, err.message);
      }
    }

    if (global.emitComandaActualizada) {
      try {
        await global.emitComandaActualizada(comandaId, statusActual, 'entregado', {
          pedido: 0,
          en_espera: 0,
          recoger: 0,
          salio: 0,
          entregado: numActivos,
          pagado: 0
        }, { skipPush: true });
      } catch (err) {
        logger.warn(`${logPrefix} Error al emitir comanda-actualizada (no crítico):`, err.message);
      }
    }

    return {
      updated: true,
      estadoAnterior: statusActual,
      nuevoEstado: 'recoger',
      totalPlatos: numActivos,
      platosEntregados
    };
  } catch (error) {
    logger.error(`${logPrefix} Error (no debe interrumpir el flujo principal):`, { error: error.message, stack: error.stack });
    return { updated: false, reason: 'error', error: error.message };
  }
};

/**
 * Recalcula el estado de la comanda basado en los estados individuales de los platos.
 * Se debe llamar después de cada cambio de estado de un plato (cambiarEstadoPlato, marcarPlatoComoEntregado).
 * @param {String} comandaId - ID de la comanda
 * @returns {Promise<{changed: boolean, estadoAnterior?: string, nuevoEstado?: string, cuentas?: object}>}
 */
const recalcularEstadoComandaPorPlatos = async (comandaId, opciones = {}) => {
  try {
    const comanda = await comandaModel.findById(comandaId).select('platos status mesas tiempoRecoger tiempoEntregado tiempoEnEspera tiempoPagado historialEstados');
    if (!comanda) {
      console.warn(`⚠️ [recalcularEstadoComanda] Comanda ${comandaId} no encontrada`);
      return { changed: false };
    }

    // Contar platos por estado (solo platos no eliminados)
    const platosActivos = comanda.platos.filter(p => p.eliminado !== true);
    const estadosPlatos = platosActivos.map(p => (p.estado || 'pedido'));

    const cuentas = {
      pedido: 0,
      en_espera: 0,
      recoger: 0,
      salio: 0,
      entregado: 0,
      pagado: 0
    };

    platosActivos.forEach(plato => {
      const estado = plato.estado || 'pedido';
      const estadoNormalizado = estado === 'en_espera' ? 'pedido' : estado;
      cuentas[estadoNormalizado] = (cuentas[estadoNormalizado] || 0) + 1;
    });

    const total = platosActivos.length;
    let nuevoEstado = comanda.status || 'en_espera';
    const estadoAnterior = comanda.status || 'en_espera';

    // Prioridad de estados (de mayor a menor avance):
    //   pagado > entregado > salio > recoger > en_espera/pedido
    // El status de la comanda refleja el estado MÁS AVANZADO presente entre sus platos.
    // Esto corrige el bug anterior donde una comanda con platos en {salio, recoger}
    // volvía a 'en_espera' en lugar de quedarse en 'salio'.
    if (total === 0) {
      nuevoEstado = 'en_espera';
    } else if (cuentas.pagado === total) {
      nuevoEstado = 'pagado';
    } else if (cuentas.entregado === total) {
      nuevoEstado = 'entregado';
    } else if (cuentas.salio === total) {
      // Todos los platos salieron del pass → comanda totalmente lista en cocina
      nuevoEstado = 'salio';
    } else if (cuentas.salio > 0) {
      // Hay al menos un plato en salio (y otros en estados previos) → todavía en pass
      nuevoEstado = 'salio';
    } else if (cuentas.recoger > 0) {
      // Hay al menos un plato listo para recoger (sin ninguno salio, o mix con estados previos)
      nuevoEstado = 'recoger';
    } else if (cuentas.pedido > 0 || cuentas.en_espera > 0) {
      // Mix p. ej. entregado + pedido (revertir post-entrega) debe volver al KDS
      nuevoEstado = 'en_espera';
    } else {
      nuevoEstado = comanda.status || 'en_espera';
    }

    const changed = comanda.status !== nuevoEstado;

    logger.info('[recalcularEstadoComanda] Ejecutado', {
      comandaId: comandaId.toString(),
      estadosPlatos,
      estadoAnterior,
      nuevoEstado,
      changed,
      totalPlatos: total,
      cuentas,
      timestamp: new Date().toISOString()
    });

    if (changed) {
      comanda.status = nuevoEstado;
      const ahora = moment.tz("America/Lima").toDate();
      if (nuevoEstado === 'recoger' && !comanda.tiempoRecoger) comanda.tiempoRecoger = ahora;
      else if (nuevoEstado === 'salio' && !comanda.tiempoSalio) comanda.tiempoSalio = ahora;
      else if (nuevoEstado === 'entregado' && !comanda.tiempoEntregado) comanda.tiempoEntregado = ahora;
      else if (nuevoEstado === 'en_espera' && !comanda.tiempoEnEspera) comanda.tiempoEnEspera = ahora;
      else if (nuevoEstado === 'pagado' && !comanda.tiempoPagado) comanda.tiempoPagado = ahora;

      if (!comanda.historialEstados) comanda.historialEstados = [];
      comanda.historialEstados.push({
        status: nuevoEstado,
        statusAnterior: estadoAnterior,
        timestamp: ahora,
        usuario: null,
        accion: `Estado recalculado automáticamente: "${estadoAnterior}" → "${nuevoEstado}"`,
        deviceId: null,
        sourceApp: 'sistema',
        motivo: 'Recálculo por cambio de estado de platos'
      });

      await comanda.save();

      if (comanda.mesas) {
        await recalcularEstadoMesa(comanda.mesas);
      }

      if (opciones.emitir !== false && global.emitComandaActualizada) {
        await global.emitComandaActualizada(comandaId, estadoAnterior, nuevoEstado, cuentas);
      }
    }

    return { changed, estadoAnterior, nuevoEstado, cuentas };
  } catch (error) {
    console.error('❌ Error al recalcular estado de comanda por platos:', error);
    logger.error('recalcularEstadoComandaPorPlatos', { comandaId, error: error.message, stack: error.stack });
    return { changed: false };
  }
};

/**
 * Anula un plato individual desde la App de Cocina
 * Diferente de eliminación (mozo): la anulación es por motivos operativos de cocina
 * @param {String} comandaId - ID de la comanda
 * @param {Number} platoIndex - Índice del plato en el array
 * @param {String} motivo - Tipo de anulación (producto_roto, insumo_agotado, etc.)
 * @param {String} observaciones - Observaciones adicionales
 * @param {String} usuarioId - ID del usuario que anula
 * @param {String} sourceApp - App origen (cocina, admin, etc.)
 * @returns {Object} Comanda actualizada y datos del plato anulado
 */
const anularPlato = async (comandaId, platoIndex, motivo, observaciones, usuarioId, sourceApp = 'cocina', usuarioNombre = '') => {
  const logPrefix = `[anularPlato] ${comandaId} index=${platoIndex}`;
  logger.info(logPrefix, { motivo, observaciones, usuarioId, sourceApp });

  try {
    const comanda = await comandaModel.findById(comandaId).populate('platos.plato');
    if (!comanda) {
      throw new AppError('Comanda no encontrada', 404);
    }

    // Validación: no anular comandas pagadas
    if (comanda.status === 'pagado') {
      throw new AppError('No se puede anular platos de una comanda ya pagada. Use el flujo de reembolsos.', 400);
    }

    // Validar índice
    const index = parseInt(platoIndex);
    if (isNaN(index) || index < 0 || index >= comanda.platos.length) {
      throw new AppError('Índice de plato inválido', 400);
    }

    const plato = comanda.platos[index];
    if (!plato) {
      throw new AppError('Plato no encontrado en la comanda', 404);
    }

    // Validar que no esté ya anulado o eliminado
    if (plato.anulado) {
      throw new AppError('Este plato ya fue anulado', 400);
    }
    if (plato.eliminado) {
      throw new AppError('Este plato ya fue eliminado', 400);
    }

    // Validación: no anular platos ya entregados (a menos que sea admin con permisos especiales)
    if (plato.estado === 'entregado' && sourceApp !== 'admin') {
      throw new AppError('No se puede anular un plato que ya fue entregado al cliente. Para devoluciones use el flujo de reembolsos.', 400);
    }

    const ahora = moment.tz("America/Lima").toDate();
    const estadoAlAnular = plato.estado;
    const razonCompleta = observaciones ? `${motivo} - ${observaciones}` : motivo;
    const datosAntes = datosTicketVivos(comanda);

    // 🔥 IMPORTANTE: Marcar como ELIMINADO (igual que eliminación desde app mozos)
    // Esto asegura que el sistema de pagos lo excluya correctamente
    plato.eliminado = true;
    plato.eliminadoPor = usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null;
    plato.eliminadoPorNombre = usuarioNombre || null;
    plato.eliminadoAt = ahora;
    plato.eliminadoRazon = razonCompleta;
    plato.estadoAlEliminar = estadoAlAnular;
    
    // Campos adicionales para auditoría (source app cocina)
    plato.anulado = true;
    plato.anuladoPor = usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null;
    plato.anuladoAt = ahora;
    plato.anuladoRazon = razonCompleta;
    plato.anuladoSourceApp = sourceApp;
    plato.tipoAnulacion = motivo;

    // Si estaba en recoger, marcar como desperdicio
    if (estadoAlAnular === 'recoger') {
      plato.generoDesperdicio = true;
    }

    // Registrar en historialPlatos como 'eliminado' (igual que app mozos)
    if (!comanda.historialPlatos) {
      comanda.historialPlatos = [];
    }

    const nombrePlato = plato.plato?.nombre || 'Plato desconocido';
    comanda.historialPlatos.push({
      platoId: plato.platoId,
      lineaIndex: index,
      nombreOriginal: nombrePlato,
      cantidadOriginal: comanda.cantidades[index] || 1,
      cantidadFinal: 0,
      cantidadEliminada: comanda.cantidades[index] || 1,
      estado: 'eliminado', // Usar 'eliminado' para consistencia con app mozos
      timestamp: ahora,
      usuario: usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null,
      usuarioNombre: usuarioNombre || null,
      motivo: razonCompleta,
      anuladoPor: usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null,
      anuladoSourceApp: sourceApp,
      tipoAnulacion: motivo
    });

    // Incrementar versión. Si quedan platos, dos letras; si no, una (anulación completa).
    comanda.version = (comanda.version || 1) + 1;
    const quedanTrasAnular = comanda.platos.some((p) => p && !p.eliminado && !p.anulado);
    let ticketsBaja = null;
    if (quedanTrasAnular && await bajaPlatoLetrasActiva()) {
      ticketsBaja = registrarParejaBaja(comanda, {
        datosAntes,
        usuario: usuarioNombre,
        motivo: razonCompleta,
      });
    } else {
      bumpRevisionTicketOnDoc(comanda);
    }
    await comanda.save();

    try {
      const { sincronizarDescuentoTicketsComanda } = require('../utils/descuentoTicketsComanda');
      await sincronizarDescuentoTicketsComanda(comanda);
    } catch (syncErr) {
      logger.warn(`${logPrefix} No se pudo sincronizar tickets tras anular plato`, { error: syncErr.message });
    }

    // Verificar si todos los platos están anulados/eliminados
    const platosActivos = comanda.platos.filter(p => !p.anulado && !p.eliminado);
    if (platosActivos.length === 0) {
      comanda.IsActive = false;
      comanda.eliminada = true;
      comanda.status = 'cancelado';
      comanda.fechaEliminacion = ahora;
      comanda.motivoEliminacion = razonCompleta;
      comanda.eliminadaPor = usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null;
      comanda.eliminadaPorNombre = usuarioNombre || null;
      await comanda.save();
      try {
        await anularTicketsPendientesComanda(comandaId, razonCompleta, {
          comandaNumber: comanda.comandaNumber
        });
      } catch (ticketErr) {
        logger.warn(`${logPrefix} No se pudieron anular tickets`, { error: ticketErr.message });
      }
      try {
        const { desactivarBouchersDeComanda } = require('./boucher.repository');
        await desactivarBouchersDeComanda(comandaId);
      } catch (boucherErr) {
        logger.warn(`${logPrefix} Error archivando bouchers`, { error: boucherErr.message });
      }
      logger.info(`${logPrefix} Comanda #${comanda.comandaNumber} eliminada porque no quedó ningún plato`);
    } else {
      await actualizarComandaSiTodosEntregados(comandaId);
    }

    // Recalcular estado de la mesa si es necesario
    const mesaId = comanda.mesas?._id || comanda.mesas;
    if (mesaId && platosActivos.length === 0) {
      try {
        await recalcularEstadoMesa(mesaId);
      } catch (err) {
        logger.warn(`${logPrefix} Error al recalcular estado de mesa:`, err.message);
      }
    }

    // Obtener comanda completa populada
    const comandaActualizada = await comandaModel.findById(comandaId)
      .populate('mozos')
      .populate({ path: 'mesas', populate: { path: 'area' } })
      .populate('cliente')
      .populate('platos.plato');

    const cantidadAnulada = comanda.cantidades[index] || 1;
    // v3.0: usar precioUnitario snapshot (incluye extras) si está disponible
    const precioUnitario = plato.precioUnitario != null ? Number(plato.precioUnitario) : (plato.plato?.precio || 0);

    logger.info(`${logPrefix} Plato anulado/eliminado exitosamente`, {
      comandaNumber: comanda.comandaNumber,
      platoNombre: nombrePlato,
      motivo,
      estadoAlAnular,
      cantidad: cantidadAnulada
    });

    return {
      comanda: comandaActualizada,
      ticketsBaja: ticketsBaja || null,
      platoAnulado: {
        index,
        platoId: plato.platoId,
        nombre: nombrePlato,
        cantidad: cantidadAnulada,
        precioUnitario,
        subtotal: precioUnitario * cantidadAnulada,
        estadoAlAnular,
        motivo,
        observaciones,
        anuladoAt: ahora,
        tipoAnulacion: motivo
      },
      auditoria: {
        activos: comandaActualizada.platos.filter(p => !p.anulado && !p.eliminado).length,
        anulados: comandaActualizada.platos.filter(p => p.anulado).length,
        eliminados: comandaActualizada.platos.filter(p => p.eliminado).length
      }
    };
  } catch (error) {
    logger.error(`${logPrefix} Error:`, { error: error.message, stack: error.stack });
    throw error;
  }
};

/**
 * Anula todos los platos de una comanda desde la App de Cocina
 * @param {String} comandaId - ID de la comanda
 * @param {String} motivo - Tipo de anulación
 * @param {String} observaciones - Observaciones adicionales
 * @param {String} usuarioId - ID del usuario que anula
 * @param {String} sourceApp - App origen
 * @returns {Object} Comanda actualizada y resumen de anulaciones
 */
const anularComandaCompleta = async (comandaId, motivo, observaciones, usuarioId, sourceApp = 'cocina') => {
  const logPrefix = `[anularComandaCompleta] ${comandaId}`;
  logger.info(logPrefix, { motivo, observaciones, usuarioId, sourceApp });

  try {
    const comanda = await comandaModel.findById(comandaId).populate('platos.plato');
    if (!comanda) {
      throw new AppError('Comanda no encontrada', 404);
    }

    // Validación: no anular comandas pagadas
    if (comanda.status === 'pagado') {
      throw new AppError('No se puede anular una comanda ya pagada. Use el flujo de reembolsos.', 400);
    }

    const ahora = moment.tz("America/Lima").toDate();
    const razonCompleta = observaciones ? `${motivo} - ${observaciones}` : motivo;
    const platosAnulados = [];
    let totalAnulado = 0;

    // Anular cada plato que no esté ya anulado o eliminado
    for (let index = 0; index < comanda.platos.length; index++) {
      const plato = comanda.platos[index];
      
      if (plato.anulado || plato.eliminado) {
        continue; // Saltar platos ya anulados/eliminados
      }

      const estadoAlAnular = plato.estado;
      const nombrePlato = plato.plato?.nombre || 'Plato desconocido';
      const cantidad = comanda.cantidades[index] || 1;
      // v3.0: usar precioUnitario snapshot si está disponible
      const precioUnitario = plato.precioUnitario != null ? Number(plato.precioUnitario) : (plato.plato?.precio || 0);

      // 🔥 IMPORTANTE: Marcar como ELIMINADO (igual que eliminación desde app mozos)
      // Esto asegura que el sistema de pagos lo excluya correctamente
      plato.eliminado = true;
      plato.eliminadoPor = usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null;
      plato.eliminadoAt = ahora;
      plato.eliminadoRazon = razonCompleta;
      plato.estadoAlEliminar = estadoAlAnular;

      // Marcar plato como anulado (campos adicionales para auditoría)
      plato.anulado = true;
      plato.anuladoPor = usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null;
      plato.anuladoAt = ahora;
      plato.anuladoRazon = razonCompleta;
      plato.anuladoSourceApp = sourceApp;
      plato.estadoAlAnular = estadoAlAnular;
      plato.tipoAnulacion = motivo;

      if (estadoAlAnular === 'recoger') {
        plato.generoDesperdicio = true;
      }

      // Registrar en historialPlatos como 'eliminado' (consistencia con app mozos)
      if (!comanda.historialPlatos) {
        comanda.historialPlatos = [];
      }
      comanda.historialPlatos.push({
        platoId: plato.platoId,
        nombreOriginal: nombrePlato,
        cantidadOriginal: cantidad,
        cantidadFinal: 0,
        estado: 'eliminado',
        timestamp: ahora,
        usuario: usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null,
        motivo: razonCompleta,
        anuladoPor: usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null,
        anuladoSourceApp: sourceApp,
        tipoAnulacion: motivo
      });

      platosAnulados.push({
        index,
        platoId: plato.platoId,
        nombre: nombrePlato,
        cantidad,
        precioUnitario,
        subtotal: precioUnitario * cantidad,
        estadoAlAnular,
        motivo
      });

      totalAnulado += precioUnitario * cantidad;
    }

    // Cambiar estado de la comanda a cancelado
    comanda.status = 'cancelado';
    comanda.version = (comanda.version || 1) + 1;
    
    // Registrar en historialEstados
    if (!comanda.historialEstados) {
      comanda.historialEstados = [];
    }
    comanda.historialEstados.push({
      status: 'cancelado',
      statusAnterior: comanda.status,
      timestamp: ahora,
      usuario: usuarioId ? new mongoose.Types.ObjectId(usuarioId) : null,
      accion: `Comanda anulada completamente desde ${sourceApp}`,
      deviceId: null,
      sourceApp,
      motivo: razonCompleta
    });

    await comanda.save();

    try {
      const { sincronizarDescuentoTicketsComanda } = require('../utils/descuentoTicketsComanda');
      await sincronizarDescuentoTicketsComanda(comanda);
    } catch (syncErr) {
      logger.warn(`${logPrefix} No se pudo sincronizar tickets tras anular comanda`, { error: syncErr.message });
    }

    // 🔥 FIX AGRUPACIÓN: Si el Pedido asociado quedó solo con comandas canceladas,
    // cerrarlo para que la próxima comanda de la misma mesa genere un Pedido NUEVO.
    // Evita que comandas canceladas se agrupen con comandas nuevas en el dashboard.
    if (comanda.pedido) {
      try {
        const pedido = await pedidoModel.findById(comanda.pedido);
        if (pedido && pedido.estado === 'abierto') {
          const comandasActivasPedido = await comandaModel.countDocuments({
            _id: { $in: pedido.comandas || [] },
            IsActive: true,
            status: { $ne: 'cancelado' }
          });
          if (comandasActivasPedido === 0) {
            pedido.estado = 'cerrado';
            pedido.fechaCierre = ahora;
            await pedido.save();
            logger.info(`${logPrefix} Pedido #${pedido.pedidoId} cerrado (sin comandas activas tras anulación)`);
          }
        }
      } catch (pedidoError) {
        logger.warn(`${logPrefix} No se pudo verificar/cerrar el pedido asociado: ${pedidoError.message}`);
      }
    }

    // Recalcular estado de la mesa
    const mesaId = comanda.mesas?._id || comanda.mesas;
    if (mesaId) {
      try {
        await recalcularEstadoMesa(mesaId);
        logger.info(`${logPrefix} Estado de mesa ${mesaId} recalculado`);
      } catch (err) {
        logger.warn(`${logPrefix} Error al recalcular estado de mesa:`, err.message);
      }
    }

    // Obtener comanda completa populada
    const comandaActualizada = await comandaModel.findById(comandaId)
      .populate('mozos')
      .populate({ path: 'mesas', populate: { path: 'area' } })
      .populate('cliente')
      .populate('platos.plato');

    logger.info(`${logPrefix} Comanda #${comanda.comandaNumber} anulada completamente`, {
      platosAnulados: platosAnulados.length,
      totalAnulado
    });

    return {
      comanda: comandaActualizada,
      platosAnulados,
      totalAnulado,
      motivoGeneral: razonCompleta,
      mesaId,
      numMesa: comandaActualizada.mesas?.nummesa,
      comandaNumber: comanda.comandaNumber
    };
  } catch (error) {
    logger.error(`${logPrefix} Error:`, { error: error.message, stack: error.stack });
    throw error;
  }
};

/**
 * 🔥 NUEVA FUNCIÓN: Aplicar descuento a una comanda
 * Solo usuarios con rol 'admin' o 'supervisor' pueden aplicar descuentos
 * @param {string} comandaId - ID de la comanda
 * @param {number} descuento - Porcentaje de descuento (0-100)
 * @param {string} motivo - Motivo del descuento (requerido si descuento > 0)
 * @param {string} usuarioId - ID del usuario que aplica el descuento
 * @param {string} usuarioRol - Rol del usuario para validación
 * @param {Object} [opciones]
 * @param {number} [opciones.monto] - Descuento en S/. restado del total con IGV (sin redondear el %)
 * @returns {Object} Comanda actualizada con descuento aplicado
 */
const aplicarDescuento = async (comandaId, descuento, motivo, usuarioId, usuarioRol, opciones = {}) => {
  const logPrefix = '💰 [aplicarDescuento]';
  
  try {
    // 1. Validar autorización (controller ya chequea JWT / permiso)
    if (!opciones.autorizado) {
      const rolesPermitidos = ['admin', 'supervisor'];
      if (!rolesPermitidos.includes(usuarioRol)) {
        const error = new Error(`No autorizado. Solo usuarios con permiso de descuentos pueden aplicarlos. Tu rol: ${usuarioRol}`);
        error.statusCode = 403;
        throw error;
      }
    }

    // 2. El % se valida después de resolver monto fijo (si aplica)
    let descuentoNum = Number(descuento);

    // 4. Buscar la comanda
    const comanda = await comandaModel.findById(comandaId)
      .populate('platos.plato')
      .populate('mozos')
      .populate('mesas');

    if (!comanda) {
      const error = new Error('Comanda no encontrada');
      error.statusCode = 404;
      throw error;
    }

    // 5. Permitido también si ya está pagada (corrección admin en dashboard).
    //    Tickets/bouchers de una sola comanda se sincronizan más abajo.

    // 6. Calcular el subtotal actual de la comanda (platos activos)
    let subtotalActual = 0;

    for (let i = 0; i < comanda.platos.length; i++) {
      const platoItem = comanda.platos[i];
      // Solo contar platos no eliminados ni anulados
      if (platoItem.eliminado || platoItem.anulado) continue;

      const cantidad = comanda.cantidades?.[i] || 1;
      // v3.0: usar precioUnitario snapshot si está disponible
      const precio = platoItem.precioUnitario != null
        ? Number(platoItem.precioUnitario)
        : (platoItem.plato?.precio || platoItem.precio || 0);
      subtotalActual += precio * cantidad;
    }

    // 7. Totales: monto fijo se resta del TOTAL con IGV (sin redondear el % a 2 decimales)
    const configMoneda = await configuracionRepository.obtenerConfiguracionMoneda();
    const calc = calcularTotalesConDescuento(subtotalActual, {
      porcentaje: descuentoNum,
      monto: opciones?.monto
    }, configMoneda);
    descuentoNum = calc.descuentoNum;
    const totalSinDescuento = calc.totalSinDescuento;
    const totalCalculado = calc.totalCalculado;
    const montoDescuento = calc.montoDescuento;
    const igvConDescuento = calc.igv;

    const motivoFinal = (motivo && String(motivo).trim()) ? String(motivo).trim().slice(0, 200) : '';

    // 8. Guardar valores anteriores para auditoría
    const valoresAnteriores = {
      descuento: comanda.descuento || 0,
      descuentoMontoFijo: comanda.descuentoMontoFijo || 0,
      motivoDescuento: comanda.motivoDescuento,
      totalCalculado: comanda.totalCalculado != null ? comanda.totalCalculado : totalSinDescuento,
      precioTotal: comanda.precioTotal || subtotalActual
    };

    const datosAntesDescuento = datosTicketVivos(comanda);

    // 9. Actualizar la comanda
    comanda.descuento = descuentoNum;
    comanda.descuentoMontoFijo = calc.descuentoMontoFijo;
    comanda.motivoDescuento = descuentoNum > 0 ? motivoFinal : null;
    comanda.descuentoAplicadoPor = validarUsuarioId(usuarioId);
    comanda.descuentoAplicadoAt = descuentoNum > 0 ? moment.tz("America/Lima").toDate() : null;
    comanda.totalSinDescuento = totalSinDescuento;
    comanda.montoDescuento = montoDescuento;
    comanda.totalCalculado = totalCalculado;
    comanda.precioTotal = calc.precioTotal;
    comanda.version = (comanda.version || 1) + 1;
    comanda.updatedAt = moment.tz("America/Lima").toDate();

    if (Number(valoresAnteriores.descuento) !== descuentoNum
      || Number(valoresAnteriores.descuentoMontoFijo) !== Number(calc.descuentoMontoFijo || 0)) {
      if (await bajaPlatoLetrasActiva()) {
        registrarLetraRestantes(comanda, {
          datosAntes: datosAntesDescuento,
          usuario: opciones.usuarioNombre || '',
          motivo: motivoFinal || 'Descuento',
        });
      } else {
        bumpRevisionTicketOnDoc(comanda);
      }
    }

    await comanda.save();

    try {
      const { sincronizarDescuentoTicketsComanda } = require('../utils/descuentoTicketsComanda');
      await sincronizarDescuentoTicketsComanda(comanda);
    } catch (syncErr) {
      logger.warn(`${logPrefix} No se pudo sincronizar descuento a tickets`, { error: syncErr.message });
    }

    // 10. Obtener comanda completa actualizada
    const comandaActualizada = await comandaModel.findById(comandaId)
      .populate('mozos', 'name DNI rol')
      .populate({ path: 'mesas', populate: { path: 'area' } })
      .populate('cliente')
      .populate('platos.plato');

    logger.info(`${logPrefix} Descuento aplicado exitosamente`, {
      comandaId,
      comandaNumber: comanda.comandaNumber,
      descuento: descuentoNum,
      motivo: motivo?.substring(0, 50),
      totalAnterior: valoresAnteriores.totalCalculado,
      totalNuevo: totalCalculado,
      montoAhorro: totalSinDescuento - totalCalculado,
      aplicadoPor: usuarioId,
      comandaYaPagada: comanda.status === 'pagado' || comanda.status === 'completado'
    });

    return {
      comanda: comandaActualizada,
      descuentoAplicado: {
        porcentaje: descuentoNum,
        motivo: motivo?.trim(),
        totalSinDescuento: Number(totalSinDescuento.toFixed(2)),
        montoDescuento: Number(montoDescuento.toFixed(2)),
        igv: Number(igvConDescuento.toFixed(2)),
        totalCalculado: Number(totalCalculado.toFixed(2)),
        aplicadoPor: comandaActualizada.descuentoAplicadoPor,
        aplicadoAt: comanda.descuentoAplicadoAt
      },
      valoresAnteriores,
      usuarioRol
    };
  } catch (error) {
    logger.error(`${logPrefix} Error:`, { error: error.message, stack: error.stack });
    throw error;
  }
};

/**
 * Parte la línea si cantidadEntregar < qty. La porción a entregar queda al final.
 */
const separarCantidadLineaPlato = async (comandaId, platoId, cantidadEntregar) => {
  const n = Math.floor(Number(cantidadEntregar));
  const comanda = await comandaModel.findById(comandaId);
  if (!comanda) {
    const err = new Error('Comanda no encontrada');
    err.status = 404;
    throw err;
  }
  const platoIndex = indicePlatoPorIdLinea(comanda.platos, platoId);
  if (platoIndex === -1) {
    const err = new Error('Plato no encontrado en la comanda');
    err.status = 404;
    throw err;
  }
  const originalId = comanda.platos[platoIndex]._id;
  const r = aplicarSeparacionCantidadLinea(comanda, platoIndex, n);
  if (r.error) {
    const err = new Error(r.error);
    err.status = 400;
    throw err;
  }
  if (!r.didSplit) {
    return {
      didSplit: false,
      platoEntregarId: String(originalId),
      platoRestanteId: String(originalId),
      indexEntregar: platoIndex,
      indexRestante: platoIndex,
      cantidadEntregar: r.cantidadEntregar,
      cantidadRestante: r.cantidadRestante,
      comanda
    };
  }
  comanda.markModified('platos');
  comanda.markModified('cantidades');
  comanda.totalPlatos = comanda.platos.length;
  comanda.platosActivos = (comanda.platos || []).filter((p) => !p.eliminado && !p.anulado).length;
  await comanda.save();
  try {
    await redisCache.invalidate(comandaId);
  } catch (e) { /* cache opcional */ }
  const saved = await comandaModel.findById(comandaId);
  const indexEntregar = saved.platos.length - 1;
  const platoEntregarId = saved.platos[indexEntregar]._id;
  try {
    const { sincronizarParticionTicketsAlta } = require('../utils/ticketAltaComanda');
    await sincronizarParticionTicketsAlta(comandaId, {
      lineaViejaId: String(saved.platos[platoIndex]._id),
      lineaNuevaId: String(platoEntregarId),
      cantidadMovida: r.cantidadEntregar,
    });
  } catch (syncErr) {
    logger.warn('No se pudo partir el ticket de alta tras separar la línea', {
      comandaId: String(comandaId),
      error: syncErr.message,
    });
  }
  return {
    didSplit: true,
    platoEntregarId: String(platoEntregarId),
    platoRestanteId: String(saved.platos[platoIndex]._id),
    indexEntregar,
    indexRestante: platoIndex,
    cantidadEntregar: r.cantidadEntregar,
    cantidadRestante: r.cantidadRestante,
    comanda: saved
  };
};

const moverComandasAMesa = async (comandaIds, mesaDestinoId) => {
  const ids = [...new Set((comandaIds || []).map((id) => String(id)))].filter((id) => /^[a-f0-9]{24}$/i.test(id));
  if (!ids.length) {
    const err = new Error('Elige al menos una comanda');
    err.statusCode = 400;
    throw err;
  }
  if (!/^[a-f0-9]{24}$/i.test(String(mesaDestinoId || ''))) {
    const err = new Error('Mesa destino inválida');
    err.statusCode = 400;
    throw err;
  }
  const mesa = await mesasModel.findById(mesaDestinoId);
  if (!mesa) {
    const err = new Error('Mesa destino no encontrada');
    err.statusCode = 404;
    throw err;
  }
  if (mesa.especial === true && mesa.usoEspecial && mesa.usoEspecial.bloqueada === true) {
    const err = new Error('La mesa destino está bloqueada. Un administrador debe autorizarla.');
    err.statusCode = 400;
    throw err;
  }
  const comandas = await comandaModel.find({ _id: { $in: ids } });
  if (comandas.length !== ids.length) {
    const err = new Error('Alguna comanda no existe');
    err.statusCode = 404;
    throw err;
  }
  for (const c of comandas) {
    const est = String(c.status || '').toLowerCase();
    if (c.eliminada === true || est === 'pagado' || est === 'cancelado' || est === 'completado') {
      const err = new Error('No se mueve una comanda pagada, cancelada o eliminada');
      err.statusCode = 400;
      throw err;
    }
  }
  const mesasOrigen = [...new Set(comandas.map((c) => (c.mesas ? String(c.mesas) : '')).filter(Boolean))];
  const pedido = await pedidoModel.obtenerOcrearPedidoAbierto(mesa._id, comandas[0].mozos, {
    numMesa: mesa.nummesa,
    nombreMozo: comandas[0].mozoNombre || 'Sin asignar',
  });
  const ticketAprobacionModel = require('../database/models/ticketAprobacion.model');
  for (const c of comandas) {
    if (c.pedido && String(c.pedido) !== String(pedido._id)) {
      await pedidoModel.updateOne(
        { _id: c.pedido },
        { $pull: { comandas: c._id, comandasNumbers: c.comandaNumber } }
      );
    }
    c.mesas = mesa._id;
    c.sinMesa = false;
    c.mesaNumero = mesa.nummesa;
    c.pedido = pedido._id;
    await c.save();
    if (!Array.isArray(pedido.comandas)) pedido.comandas = [];
    if (!pedido.comandas.some((id) => String(id) === String(c._id))) {
      pedido.comandas.push(c._id);
      if (!Array.isArray(pedido.comandasNumbers)) pedido.comandasNumbers = [];
      pedido.comandasNumbers.push(c.comandaNumber);
    }
    await ticketAprobacionModel.updateMany(
      { comandas: c._id, estado: 'pendiente_aprobacion', isActive: { $ne: false } },
      { $set: { mesa: mesa._id, numMesa: mesa.nummesa, sinMesa: false } }
    );
  }
  await pedido.save();
  for (const mid of [...mesasOrigen, String(mesa._id)]) {
    if (mid) await recalcularEstadoMesa(mid);
  }
  const emitMesa = (mesaId, comandaId) => {
    if (!global.io || !mesaId) return;
    const payload = { comandaId, mesaId: String(mesa._id), movida: true };
    try {
      global.io.to(`mesa-${mesaId}`).emit('comanda-actualizada', payload);
      global.io.of('/mozos').to(`mesa-${mesaId}`).emit('comanda-actualizada', payload);
      global.io.of('/cocina').to(`mesa-${mesaId}`).emit('comanda-actualizada', payload);
      global.io.of('/admin').to(`mesa-${mesaId}`).emit('comanda-actualizada', payload);
    } catch (e) {
      logger.warn('No se pudo emitir cambio de mesa', { error: e.message });
    }
  };
  comandas.forEach((c) => {
    mesasOrigen.forEach((mid) => emitMesa(mid, c._id));
    emitMesa(String(mesa._id), c._id);
  });
  return { movidas: comandas.length, mesaDestino: mesa.nummesa, pedidoId: pedido._id };
};

module.exports = { 
  listarComanda, 
  agregarComanda, 
  moverComandasAMesa,
  eliminarComanda, 
  eliminarLogicamente,
  anularTicketsPendientesComanda,
  repararFlagsComandasEliminadas,
  editarConAuditoria,
  actualizarComanda, 
  cambiarStatusComanda, 
  cambiarEstadoComanda, 
  listarComandaPorFecha, 
  listarComandaPorFechaEntregado, 
  cambiarEstadoPlato,
  separarCantidadLineaPlato, 
  revertirStatusComanda, 
  recalcularEstadoMesa,
  validarTransicionEstado, // Exportar para tests
  validarTransicionPlato, // FASE 1: Exportar para tests
  calcularEstadoGlobalInicial, // FASE 1: Exportar para tests
  getComandasParaPagar,
  getComandasPagadasPorMesa,
  getComandasCicloParaPagos,
  getComandasActivasPorMesa,
  calcularTotalPendienteMesa,
  validarPlatosSeleccionadosParaPago,
  marcarPlatosComoPagados,
  obtenerPlatosPagables,
  validarComandasParaPagar,
  importarComandasDesdeJSON,
  buildPlatoIdToObjectIdMap,
  ensurePlatosPopulated,
  enrichComandasMozoNombre,
  marcarPlatoComoEntregado,
  recalcularEstadoComandaPorPlatos,
  actualizarComandaSiTodosEntregados,
  anularPlato,
  anularComandaCompleta,
  aplicarDescuento,
  // FASE A1: Nuevas funciones optimizadas
  validarPlatosBatch,
  obtenerDatosDesnormalizados,
  PROYECCION_COCINA,
  PROYECCION_RESUMEN_MESA,
  PROYECCION_PAGOS,
  // NUEVO: Tipo de servicio de platos (Mesa vs Para llevar)
  normalizarTipoServicio,
  TIPOS_SERVICIO_VALIDOS
};
