/**
 * Controller de Tickets de Pago Adelantado (TPA)
 * Endpoints REST para crear, listar, aprobar y rechazar TPA.
 */
const express = require('express');
const moment = require('moment-timezone');
const mongoose = require('mongoose');
const router = express.Router();
const {
  crearTicketPagoAdelantado,
  obtenerTicketPorId,
  obtenerTicketsPendientes,
  obtenerTicketsPorFecha,
  aprobarTicket,
  rechazarTicket,
  getComandasParaPagoAdelantado,
  mesaIdEsValido,
} = require('../repository/ticketPagoAdelantado.repository');
const { procesarPagoBoucher } = require('../services/boucherPagoService');
const { nombreClientePreferido } = require('../constants/clienteDefaults');
const { recalcularEstadoMesa } = require('../repository/comanda.repository');
const comandaModel = require('../database/models/comanda.model');
const mesasModel = require('../database/models/mesas.model');
const Reserva = require('../database/models/reserva.model');
const pedidoModel = require('../database/models/pedido.model');
const ticketPagoAdelantadoModel = require('../database/models/ticketPagoAdelantado.model');
const ticketAprobacionModel = require('../database/models/ticketAprobacion.model');
const logger = require('../utils/logger');
const calculosPrecios = require('../utils/calculosPrecios');
const { comandaCalificaLiberarSinCaja } = require('../utils/pendienteCobroMozo');
const { SELECT_PLATO_COCINA } = require('../constants/platoPopulateCocina');
const { aplicarSeparacionCantidadLinea } = require('../utils/separarCantidadLineaPlato');
const { cantidadUnidadesPlato } = require('../utils/cantidadLineaComanda');
const { authMozoOpcional } = require('../middleware/authMozoOpcional');
const { adminAuth, checkRole } = require('../middleware/adminAuth');
const { debeAplicarCobroDirecto } = require('../services/cobroDirectoCaja.service');
const rolesTablaTickets = [adminAuth, checkRole(['admin', 'supervisor', 'cajero'])];

/**
 * POST /pago-adelantado
 * Crear un pago adelantado: genera boucher + ticket TPA
 */
router.post('/pago-adelantado', authMozoOpcional, async (req, res) => {
  try {
    const {
      mesaId,
      mozoId,
      clienteId,
      comandasIds,
      platosSeleccionados,   // Array de { comandaId, platoLineaId, platoSubdocId, cantidad }
      observaciones,
      metodoPago,
      montoRecibido,
      vuelto,
      moneda,
      tipoCambioUsd,
      esPagoAdelantado,
      sinMesa,
      montoCobro,
    } = req.body;

    console.log('🔥 [PPA] POST /pago-adelantado - Request body:', {
      mesaId, mozoId, clienteId, sinMesa,
      platosSeleccionadosCount: platosSeleccionados?.length || 0,
      platosSeleccionadosKeys: platosSeleccionados?.map(ps => Object.keys(ps)) || [],
      platosSeleccionadosSample: platosSeleccionados?.slice(0, 2) || [],
      metodoPago, moneda, esPagoAdelantado,
    });

    if (!mozoId) {
      return res.status(400).json({ error: 'mozoId es requerido' });
    }

    const idsDePlatos = (platosSeleccionados || []).map((p) => p.comandaId).filter(Boolean);
    const idsComanda = [...new Set([...(comandasIds || []), ...idsDePlatos].map(String).filter(Boolean))];
    const mesaOk = mesaIdEsValido(mesaId);
    const pedidoSinMesa = sinMesa === true || !mesaOk;

    if (!mesaOk && idsComanda.length === 0) {
      return res.status(400).json({ error: 'mesaId y mozoId son requeridos' });
    }

    const comandas = await getComandasParaPagoAdelantado(mesaOk ? mesaId : null, idsComanda);
    if (!comandas || comandas.length === 0) {
      return res.status(400).json({ error: 'No hay comandas elegibles para pago adelantado' });
    }

    console.log('🔥 [PPA] Comandas encontradas:', comandas.length, '- Platos elegibles por comanda:',
      comandas.map(c => ({ id: c._id?.toString()?.slice(-6), num: c.comandaNumber, status: c.status, platosElegibles: c.platosElegiblesPPA?.length || 0 }))
    );

    // Construir platos para boucher y ticket
    const platosParaBoucher = [];
    const platosParaTicket = [];

    for (const comanda of comandas) {
      const mozoPop = comanda.mozos;
      const mesaPop = comanda.mesas;

      for (const platoItem of (comanda.platosElegiblesPPA || [])) {
        // Verificar si este plato fue seleccionado
        // Soportar tanto platoLineaId como platoSubdocId (el frontend envía platoSubdocId)
        const platoItemStr = platoItem._id?.toString();
        const seleccionado = (platosSeleccionados || []).find(
          ps => ps.comandaId === comanda._id.toString()
            && (ps.platoLineaId === platoItemStr || ps.platoSubdocId === platoItemStr)
        );
        const configCobro = await calculosPrecios.getConfigMonedaCached();
        const cobraPorCantidad = configCobro.cobroPorCantidad !== false;
        if (!seleccionado && !cobraPorCantidad) continue;

        const cantidad = seleccionado?.cantidad || comanda.cantidades?.[comanda.platos.indexOf(platoItem)] || 1;
        const platoData = platoItem.plato || {};
        const precio = platoData.precio || platoItem.precio || 0;
        const subtotal = precio * cantidad;

        platosParaBoucher.push({
          plato: platoData._id || platoItem.plato,
          platoId: platoItem.platoId || platoData.id || null,
          nombre: platoData.nombre || 'Plato',
          precio,
          cantidad,
          subtotal,
          comandaNumber: comanda.comandaNumber || null,
          complementosSeleccionados: platoItem.complementosSeleccionados || [],
          tipoServicio: platoItem.tipoServicio || 'mesa',
          cocinero: null,
          cocineroId: null,
          tiempoPreparacion: null,
        });

        platosParaTicket.push({
          comandaId: comanda._id,
          comandaNumber: comanda.comandaNumber,
          platoLineaId: platoItem._id,
          plato: platoData._id || platoItem.plato,
          platoId: platoItem.platoId || platoData.id || null,
          nombre: platoData.nombre || 'Plato',
          precio,
          cantidad,
          subtotal,
          tipoServicio: platoItem.tipoServicio || 'mesa',
          complementosSeleccionados: platoItem.complementosSeleccionados || [],
          notaEspecial: platoItem.notaEspecial || '',
          estadoAlPagoAdelantado: platoItem.estado || 'pedido',
        });
      }
    }

    if (platosParaBoucher.length === 0) {
      console.warn('⚠️ [PPA] No se encontraron platos seleccionados válidos.', {
        platosSeleccionados: platosSeleccionados?.length || 0,
        comandasElegibles: comandas.length,
        platosElegiblesPPA: comandas.reduce((sum, c) => sum + (c.platosElegiblesPPA?.length || 0), 0),
      });
      return res.status(400).json({ error: 'No hay platos seleccionados válidos para pago adelantado' });
    }

    console.log('🔥 [PPA] Platos matched:', platosParaBoucher.length, '/', platosSeleccionados?.length || 0, 'seleccionados');

    // No volver a cobrar una comanda que ya tiene un pago adelantado activo
    // por el mismo monto. Si no, caja junta los dos tickets (217 + 217 = 434).
    const comandaIdsPpaCheck = [...new Set(platosParaTicket.map((p) => String(p.comandaId)))];
    const ppaPrevios = await ticketPagoAdelantadoModel.find({
      comandas: { $in: comandaIdsPpaCheck },
      isActive: { $ne: false },
      estado: { $in: ['pendiente_aprobacion', 'aprobado'] },
    }).select('ticketNumber total comandas platos').lean();
    for (const comanda of comandas) {
      const cid = String(comanda._id);
      const nuevos = platosParaTicket.filter((p) => String(p.comandaId) === cid);
      if (!nuevos.length) continue;
      const lineasNuevas = new Set(nuevos.map((p) => String(p.platoLineaId)));
      const previosDeEsta = ppaPrevios.filter((t) => (t.comandas || []).some((id) => String(id) === cid));
      const solapa = previosDeEsta.some((t) => (t.platos || []).some((p) => lineasNuevas.has(String(p.platoLineaId))));
      const ya = previosDeEsta.reduce((s, t) => s + (Number(t.total) || 0), 0);
      const tope = Number(comanda.totalCalculado) || 0;
      const cargoNuevo = nuevos.reduce((s, p) => s + (Number(p.subtotal) || 0), 0);
      if (solapa || (tope > 0 && ya > 0.02 && ya + cargoNuevo > tope + 0.02)) {
        const n = previosDeEsta[0]?.ticketNumber;
        return res.status(409).json({
          error: `La comanda #${comanda.comandaNumber || cid.slice(-4)} ya tiene un pago adelantado${n ? ` (#${n})` : ''}. No se genera otro ticket.`,
        });
      }
    }

    // Calcular totales (fallback si el boucher no trae IGV; el % sale de configuración)
    const subtotalTotal = platosParaBoucher.reduce((sum, p) => sum + (p.subtotal || 0), 0);
    const configMoneda = await calculosPrecios.getConfigMonedaCached();
    const totalesIgv = calculosPrecios.calcularTotales(subtotalTotal, configMoneda);
    const igv = totalesIgv.igv;
    const total = totalesIgv.total;

    // Crear boucher usando el servicio existente (modificado para PPA)
    // Primero, procesar el boucher directamente
    const primeraComanda = comandas[0];
    const mesaInfo = pedidoSinMesa
      ? null
      : (primeraComanda.mesas || await mesasModel.findById(mesaId).select('nummesa estado nombreCombinado').lean());
    const mozoInfo = primeraComanda.mozos || { name: 'N/A' };

    // Usar el servicio de boucher existente con flag esPagoAdelantado
    const platosSeleccionadosForBoucher = platosParaTicket.map(p => ({
      comandaId: p.comandaId?.toString(),
      platoSubdocId: p.platoLineaId?.toString(),
      platoId: p.platoId,
      cantidad: p.cantidad,
    }));

    console.log('🔥 [PPA] Llamando procesarPagoBoucher con:', {
      mesaId,
      mozoId,
      comandasIds: comandas.map(c => c._id.toString()),
      platosSeleccionados: platosSeleccionadosForBoucher,
      metodoPago: metodoPago || 'efectivo',
      moneda: moneda || 'PEN',
      esPagoAdelantado: true,
    });

    const boucherResult = await procesarPagoBoucher({
      mesaId: mesaOk ? mesaId : null,
      mozoId,
      clienteId: clienteId || null,
      comandasIds: comandas.map(c => c._id.toString()),
      platosSeleccionados: platosSeleccionadosForBoucher,
      observaciones: observaciones || 'Pago Adelantado',
      metodoPago: metodoPago || 'efectivo',
      montoRecibido,
      vuelto,
      moneda: moneda || 'PEN',
      tipoCambioUsd,
      esPagoAdelantado: true,
      sinMesa: pedidoSinMesa,
      montoCobro,
    });

    const boucher = boucherResult.boucher;

    // Snapshot de datos del cliente para el ticket PPA (DNI/nombre)
    let clienteDoc = null;
    if (clienteId) {
      try {
        clienteDoc = await mongoose.model('Cliente').findById(clienteId).select('nombre dni').lean();
      } catch (e) {
        logger.warn(`No se pudo obtener cliente ${clienteId} para snapshot PPA: ${e.message}`);
      }
    }

    // Ahora crear el TPA
    const pedidoId = primeraComanda.pedido || null;
    let ticket = await crearTicketPagoAdelantado({
      comandas: comandas.map(c => c._id),
      comandasNumbers: comandas.map(c => c.comandaNumber).filter(Boolean),
      mesa: mesaOk ? mesaId : undefined,
      numMesa: mesaInfo?.nummesa ?? null,
      sinMesa: pedidoSinMesa,
      mozo: mozoId,
      nombreMozo: mozoInfo?.name || 'N/A',
      mozoNombre: mozoInfo?.name || 'N/A',
      pedido: pedidoId,
      platos: platosParaTicket,
      subtotal: boucher.subtotal ?? subtotalTotal,
      igv: boucher.igv ?? igv,
      total: boucher.total ?? total,
      boucher: boucher._id,
      voucherId: boucher.voucherId || null,
      metodoPago: metodoPago || 'efectivo',
      moneda: boucher.moneda || moneda || 'PEN',
      montoRecibido: boucher.montoRecibido ?? null,
      vuelto: boucher.vuelto ?? null,
      cliente: clienteId || null,
      clienteNombre: nombreClientePreferido(
        ...comandas.map((c) => c.clienteNombre),
        ...comandas.map((c) => c.clienteNombreParaLlevar),
        clienteDoc?.nombre,
      ),
      clienteDni: clienteDoc?.dni || null,
      observaciones: observaciones || '',
      sourceApp: 'mozos',
      cobroPorCantidad: boucherResult.esAbonoPorCantidad === true,
      totalCuenta: boucherResult.totalCuenta ?? null,
    });

    const {
      desactivarTicketsAltaPendientes,
      actualizarTicketsForzadosConPpaMozo,
    } = require('../utils/ticketAltaComanda');
    const comandaIdsPpa = comandas.map((c) => c._id);
    await desactivarTicketsAltaPendientes(
      comandaIdsPpa,
      'Reemplazado por pago adelantado del mozo',
      platosParaTicket
    );
    await actualizarTicketsForzadosConPpaMozo(comandaIdsPpa, {
      metodoPago: metodoPago || 'efectivo',
      montoRecibido: boucher.montoRecibido ?? montoRecibido ?? null,
      vuelto: boucher.vuelto ?? vuelto ?? null,
      platos: platosParaTicket,
      subtotal: boucher.subtotal ?? subtotalTotal,
      igv: boucher.igv ?? igv,
      total: boucher.total ?? total,
    });

    // Marcar platos en las comandas con pagoAdelantado
    // PPA PARCIAL v2: si se paga una cantidad < total de la línea, se separa la
    // línea (separarCantidadLineaPlato): la línea original queda con el resto sin
    // pagar (elegible de nuevo para PPA/pago normal) y una línea nueva con la
    // cantidad cobrada recibe pagoAdelantado.cobrado=true.
    // mapaLineaRemapeada: platoLineaId viejo (original) → nuevo id (línea cobrada
    // tras separación). Se usa para re-apuntar ticket/boucher a la línea cobrada.
    const mapaLineaRemapeada = new Map(); // (comandaId|lineaVieja) → lineaNuevaId
    if (boucherResult.esAbonoPorCantidad) {
      // Abono por dinero: los platos se ven, no se marcan cobrados.
    } else for (const comanda of comandas) {
      const comandaDoc = await comandaModel.findById(comanda._id);
      if (!comandaDoc) continue;

      let modificado = false;
      // Mapa línea→cantidad pagada en este PPA (por platoLineaId del ticket)
      const pagadasPorLinea = new Map();
      for (const tp of platosParaTicket) {
        const cid = tp.comandaId?.toString?.() || String(tp.comandaId || '');
        if (cid === comanda._id.toString()) {
          pagadasPorLinea.set(String(tp.platoLineaId), Number(tp.cantidad) || 1);
        }
      }

      for (const plato of comandaDoc.platos) {
        const platoLineaId = plato._id?.toString();
        if (!pagadasPorLinea.has(platoLineaId)) continue;
        const cantidadPagar = pagadasPorLinea.get(platoLineaId);

        const platoIndex = comandaDoc.platos.indexOf(plato);
        const totalLinea = cantidadUnidadesPlato(comandaDoc, platoIndex, plato);
        // Si se paga la línea completa, solo marcar pagoAdelantado
        if (cantidadPagar >= totalLinea) {
          plato.pagoAdelantado = {
            requerido: true,
            cobrado: true,
            ticketId: ticket._id,
            estadoTicket: 'pendiente_aprobacion',
            boucherId: boucher._id,
          };

          // Si es para_llevar, mantener en 'pedido' (retenido en cocina)
          if (plato.tipoServicio === 'para_llevar' && plato.estado === 'pedido') {
            // Se queda en 'pedido', no pasa a en_espera hasta aprobación
          }
          modificado = true;
          continue;
        }

        // Pago PARCIAL de la línea: separar (original queda con el resto, nueva
        // línea al final con la cantidad cobrada). Luego marcar SOLO la nueva línea.
        const idxNueva = comandaDoc.platos.length; // aplicarSeparacionCantidadLinea agrega al final
        const sep = aplicarSeparacionCantidadLinea(comandaDoc, platoIndex, cantidadPagar);
        if (!sep.didSplit) {
          logger.warn('[PPA] No se pudo separar línea para pago parcial', {
            comandaId: comanda._id?.toString(),
            comandaNumber: comanda.comandaNumber,
            platoLineaId,
            cantidadPagar,
            error: sep.error,
          });
          // Fallback: marcar línea completa (comportamiento anterior)
          plato.pagoAdelantado = {
            requerido: true,
            cobrado: true,
            ticketId: ticket._id,
            estadoTicket: 'pendiente_aprobacion',
            boucherId: boucher._id,
          };
          modificado = true;
          continue;
        }

        const lineaNueva = comandaDoc.platos[idxNueva];
        if (lineaNueva) {
          lineaNueva.pagoAdelantado = {
            requerido: true,
            cobrado: true,
            ticketId: ticket._id,
            estadoTicket: 'pendiente_aprobacion',
            boucherId: boucher._id,
          };
          mapaLineaRemapeada.set(
            `${comanda._id.toString()}|${platoLineaId}`,
            lineaNueva._id?.toString()
          );
        }
        // La línea original conserva su estado y queda pendiente de cobrar.
        modificado = true;
      }

      if (modificado) {
        // Para comandas solo_para_llevar, el status puede quedar en 'pedido'
        const platosActivos = comandaDoc.platos.filter(p => !p.eliminado && !p.anulado);
        const composicion = (() => {
          const tieneMesa = platosActivos.some(p => (p.tipoServicio || 'mesa') === 'mesa');
          const tieneLlevar = platosActivos.some(p => p.tipoServicio === 'para_llevar');
          if (tieneMesa && tieneLlevar) return 'mixta';
          if (tieneLlevar) return 'solo_para_llevar';
          return 'solo_mesa';
        })();

        if (composicion === 'solo_para_llevar') {
          // Las comandas solo para llevar quedan en 'pedido' hasta aprobación
          // No cambiamos status
        }
        // Si es mixta, los platos mesa ya pueden estar en_enespera, no tocamos status

        comandaDoc.markModified('platos');
        await comandaDoc.save();
      }
    }

    // PPA PARCIAL v2: re-apuntar snapshot del ticket y boucher a las líneas
    // NUEVAS creadas por separación de cantidad. Así aprobar/rechazar/editar
    // precios operan sobre la línea cobrada y no sobre la original (que queda
    // pendiente con el resto de unidades).
    if (mapaLineaRemapeada.size > 0) {
      const ticketDoc = await ticketPagoAdelantadoModel.findById(ticket._id);
      if (ticketDoc) {
        let cambios = false;
        for (const tp of ticketDoc.platos || []) {
          const key = `${tp.comandaId?.toString?.() || String(tp.comandaId || '')}|${tp.platoLineaId?.toString()}`;
          const nuevoId = mapaLineaRemapeada.get(key);
          if (nuevoId) {
            tp.platoLineaId = new mongoose.Types.ObjectId(nuevoId);
            cambios = true;
          }
        }
        if (cambios) {
          ticketDoc.markModified('platos');
          await ticketDoc.save();
        }
      }

      try {
        const Boucher = mongoose.model('Boucher');
        const boucherDoc = await Boucher.findById(boucher._id);
        if (boucherDoc) {
          let cambiosB = false;
          for (const bp of boucherDoc.platos || []) {
            // Las líneas del boucher llevan platoLineaId solo si llegó
            // platoSubdocId desde el servicio; mapear por (comandaNumber+nombre+linea)
            const tpRef = platosParaTicket.find((t) => t.comandaNumber === bp.comandaNumber
              && t.nombre === bp.nombre
              && String(t.platoLineaId) === String(bp.platoLineaId || ''));
            if (!tpRef) continue;
            const key = `${tpRef.comandaId?.toString?.() || String(tpRef.comandaId || '')}|${tpRef.platoLineaId?.toString()}`;
            const nuevoId = mapaLineaRemapeada.get(key);
            if (nuevoId) {
              bp.platoLineaId = new mongoose.Types.ObjectId(nuevoId);
              cambiosB = true;
            }
          }
          if (cambiosB) {
            boucherDoc.markModified('platos');
            await boucherDoc.save();
          }
        }
      } catch (e) {
        logger.warn('[PPA] No se pudo re-apuntar platoLineaId en boucher (no crítico):', { error: e.message });
      }
    }

    // Actualizar estado de la mesa a "pendiente_pago"
    if (mesaOk) {
      await mesasModel.findByIdAndUpdate(mesaId, { estado: 'pendiente_pago' });
    }

    let cobroDirectoAplicado = false;
    let platosLiberadosDirecto = [];
    if (await debeAplicarCobroDirecto({
      usuario: req.usuario,
      cobroDirectoCaja: req.body?.cobroDirectoCaja === true,
    })) {
      try {
        const apr = await aprobarTicket(
          ticket._id,
          req.usuario?._id || null,
          req.usuario?.name || 'Caja'
        );
        ticket = apr.ticket || ticket;
        platosLiberadosDirecto = apr.platosLiberados || [];
        cobroDirectoAplicado = true;
      } catch (e) {
        logger.error('Cobro directo PPA no pudo aprobar el ticket', { error: e.message });
      }
    }

    // Emitir eventos Socket.io para notificar a cocina y mozos
    const io = global.io;
    if (io) {
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const ticketPopulated = await obtenerTicketPorId(ticket._id);

      if (cobroDirectoAplicado) {
        const payloadAprobado = {
          ticketId: ticket._id,
          ticketNumber: ticket.ticketNumber,
          comandas: ticket.comandas,
          platosLiberados: platosLiberadosDirecto,
          mesa: ticket.mesa,
          nummesa: ticket.numMesa,
          origen: ticket.origen || 'comanda',
          aprobadoPorNombre: ticket.aprobadoPorNombre || null,
          fechaAprobacion: ticket.fechaAprobacion || null,
          estadoMesa: 'pedido',
          message: `Ticket PPA #${ticket.ticketNumber} aprobado (cobro directo caja)`,
        };
        io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-aprobado', payloadAprobado);
        io.of('/cocina').emit('ticket-ppa-aprobado', payloadAprobado);
        io.of('/mozos').emit('ticket-ppa-aprobado', payloadAprobado);
        io.of('/admin').emit('ticket-ppa-aprobado', payloadAprobado);
      } else {
      // Notificar a cocina
      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-nuevo', {
        ticket: ticketPopulated,
        message: 'Nuevo ticket de pago adelantado pendiente de aprobación',
      });
      io.of('/cocina').emit('ticket-ppa-nuevo', {
        ticket: ticketPopulated,
        message: 'Nuevo ticket de pago adelantado pendiente de aprobación',
      });
      io.of('/cocina').emit('ticket-aprobacion-nuevo', {
        mesaId,
        replacedByPpa: true,
      });

      // Notificar al mozo específico
      io.of('/mozos').to(`mozo-${mozoId}`).emit('ticket-ppa-creado', {
        ticket: ticketPopulated,
        mesaId,
        message: 'Pago adelantado registrado. Esperando aprobación de cocina.',
      });

      // Notificar a admin
      io.of('/admin').emit('ticket-ppa-nuevo', {
        ticket: ticketPopulated,
      });
      }

      if (mesaOk) {
        io.of('/mozos').emit('mesa-actualizada', {
          mesaId,
          estado: cobroDirectoAplicado ? 'pedido' : 'pendiente_pago',
          nummesa: mesaInfo?.nummesa || null,
        });
        io.of('/admin').emit('mesa-actualizada', {
          mesaId,
          estado: cobroDirectoAplicado ? 'pedido' : 'pendiente_pago',
          nummesa: mesaInfo?.nummesa || null,
        });
      }

      for (const comanda of comandas) {
        const comandaActualizada = await comandaModel.findById(comanda._id)
          .populate('platos.plato', SELECT_PLATO_COCINA)
          .populate('mozos', 'name')
          .populate('mesas', 'nummesa estado nombreCombinado')
          .lean();

        io.of('/cocina').to(`fecha-${fechaHoy}`).emit('comanda-actualizada', {
          comandaId: comanda._id,
          comanda: comandaActualizada,
          status: comandaActualizada.status,
        });

        if (mesaOk) {
          io.of('/mozos').to(`mesa-${mesaId}`).emit('comanda-actualizada', {
            comandaId: comanda._id,
            comanda: comandaActualizada,
            status: comandaActualizada.status,
          });
        }
      }
    }

    res.status(201).json({
      success: true,
      ticket,
      boucher,
      resumen: {
        mesaPagadaCompletamente: false,
        ticketId: ticket._id,
        estadoTicket: cobroDirectoAplicado ? 'aprobado' : 'pendiente_aprobacion',
        message: cobroDirectoAplicado
          ? 'Pago adelantado aprobado (cobro directo caja).'
          : 'Pago adelantado registrado. Esperando aprobación de cocina.',
      },
    });
  } catch (error) {
    console.error('❌ [PPA] Error completo en POST /pago-adelantado:', {
      message: error.message,
      stack: error.stack,
      statusCode: error.statusCode,
      name: error.name,
    });
    logger.error('Error en POST /pago-adelantado', {
      error: error.message,
      stack: error.stack,
    });
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /pago-adelantado/pendientes
 * Obtener TPA pendientes de aprobación
 */
router.get('/pago-adelantado/pendientes', async (req, res) => {
  try {
    const { fecha } = req.query;
    const tickets = await obtenerTicketsPendientes(fecha);
    res.json({ success: true, tickets, cantidad: tickets.length });
  } catch (error) {
    logger.error('Error en GET /pago-adelantado/pendientes', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /pago-adelantado/fecha/:fecha
 * Obtener TPA por fecha (histórico)
 */
router.get('/pago-adelantado/fecha/:fecha', async (req, res) => {
  try {
    const { fecha } = req.params;
    const tickets = await obtenerTicketsPorFecha(fecha);
    res.json({ success: true, tickets, cantidad: tickets.length });
  } catch (error) {
    logger.error('Error en GET /pago-adelantado/fecha/:fecha', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /pago-adelantado/:id
 * Obtener detalle de un TPA
 */
router.get('/pago-adelantado/:id', async (req, res) => {
  try {
    const ticket = await obtenerTicketPorId(req.params.id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: 'Ticket no encontrado' });
    }
    res.json({ success: true, ticket });
  } catch (error) {
    logger.error('Error en GET /pago-adelantado/:id', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /pago-adelantado/:id/aprobar
 * Aprobar un TPA y liberar platos al KDS
 */
router.put('/pago-adelantado/:id/aprobar', ...rolesTablaTickets, async (req, res) => {
  try {
    const { id } = req.params;
    const usuarioId = req.userId || req.body?.usuarioId || req.headers['x-user-id'];
    const usuarioNombre = req.body?.usuarioNombre || req.body?.nombre || 'Cocina';

    const { ticket, platosLiberados, mesaEstado } = await aprobarTicket(id, usuarioId, usuarioNombre);
    const esReserva = ticket.origen === 'reserva';

    // Emitir eventos Socket.io
    const io = global.io;
    if (io) {
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const payloadAprobado = {
        ticketId: ticket._id,
        ticketNumber: ticket.ticketNumber,
        comandas: ticket.comandas,
        platosLiberados,
        mesa: ticket.mesa,
        nummesa: ticket.numMesa,
        origen: ticket.origen || 'comanda',
        aprobadoPorNombre: ticket.aprobadoPorNombre || null,
        fechaAprobacion: ticket.fechaAprobacion || null,
        reservaId: ticket.reserva || null,
        estadoMesa: esReserva ? (mesaEstado || null) : 'pedido',
        message: esReserva
          ? `Reserva aprobada para mesa ${ticket.numMesa}`
          : `Ticket PPA #${ticket.ticketNumber} aprobado`,
      };

      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-aprobado', payloadAprobado);
      io.of('/mozos').emit('ticket-ppa-aprobado', payloadAprobado);
      io.of('/admin').emit('ticket-ppa-aprobado', payloadAprobado);

      // Comanda de reserva sigue programada (KDS Reservadas); no empujarla al tablero vivo
      if (!esReserva) {
        for (const comandaId of ticket.comandas) {
          const comandaActualizada = await comandaModel.findById(comandaId)
            .populate('platos.plato', SELECT_PLATO_COCINA)
            .populate('mozos', 'name')
            .populate('mesas', 'nummesa estado nombreCombinado')
            .lean();

          if (comandaActualizada) {
            io.of('/cocina').to(`fecha-${fechaHoy}`).emit('comanda-actualizada', {
              comandaId: comandaId,
              comanda: comandaActualizada,
              status: comandaActualizada.status,
            });

            io.of('/mozos').to(`mesa-${ticket.mesa}`).emit('comanda-actualizada', {
              comandaId: comandaId,
              comanda: comandaActualizada,
              status: comandaActualizada.status,
            });
          }
        }
      }

      // Actualizar sidebar PPA en cocina (lista sin el ticket aprobado)
      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-actualizado', {
        ticketId: ticket._id,
        estado: 'aprobado',
        ticket,
      });

      io.of('/admin').emit('ticket-ppa-actualizado', {
        ticketId: ticket._id,
        estado: 'aprobado',
      });

      if (!esReserva) {
        io.of('/mozos').emit('mesa-actualizada', {
          mesaId: ticket.mesa,
          estado: 'pedido',
          nummesa: ticket.numMesa,
        });
        io.of('/admin').emit('mesa-actualizada', {
          mesaId: ticket.mesa,
          estado: 'pedido',
          nummesa: ticket.numMesa,
        });
      } else if (ticket.mesa) {
        try {
          if (global.emitMesaActualizada) await global.emitMesaActualizada(ticket.mesa);
        } catch (e) {
          logger.error('Error al emitir mesa-actualizada de reserva', { error: e.message });
        }
        try {
          const reservaDoc = await Reserva.findById(ticket.reserva)
            .populate('mesa', 'nummesa estado')
            .populate('mozo', 'name')
            .populate('cocineroEncargado', 'name alias');
          if (reservaDoc) {
            if (global.emitReservaCreada) await global.emitReservaCreada(reservaDoc);
            const comandaDoc = reservaDoc.comandaGenerada
              ? await comandaModel.findById(reservaDoc.comandaGenerada)
              : null;
            if (global.emitReservaProgramada) await global.emitReservaProgramada(reservaDoc, comandaDoc);
          }
        } catch (e) {
          logger.error('Error al emitir reserva confirmada', { error: e.message });
        }
      }
    }

    res.json({
      success: true,
      ticket,
      platosLiberados,
      message: `Ticket PPA #${ticket.ticketNumber} aprobado. ${platosLiberados.length} platos liberados a cocina.`,
    });
  } catch (error) {
    logger.error('Error en PUT /pago-adelantado/:id/aprobar', {
      error: error.message,
      stack: error.stack,
    });
    res.status(error.statusCode || 500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /pago-adelantado/:id/rechazar
 * Rechazar un TPA
 */
router.put('/pago-adelantado/:id/rechazar', ...rolesTablaTickets, async (req, res) => {
  try {
    const { id } = req.params;
    const { motivo } = req.body;
    const usuarioId = req.userId || req.body?.usuarioId || req.headers['x-user-id'];
    const usuarioNombre = req.body?.usuarioNombre || req.body?.nombre || 'Cocina';

    // Motivo obligatorio para auditoría
    if (!motivo || String(motivo).trim().length < 3) {
      return res.status(400).json({
        success: false,
        error: 'El motivo de rechazo es obligatorio (mínimo 3 caracteres) para registro en auditoría.',
      });
    }

    const { ticket, comandasAfectadas } = await rechazarTicket(id, motivo, usuarioId, usuarioNombre);

    // Emitir eventos Socket.io
    const io = global.io;
    if (io) {
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');

      // Comanda de reserva programada no estaba en el tablero vivo
      if (ticket.origen !== 'reserva') {
        for (const comandaId of (comandasAfectadas || [])) {
        const comandaActualizada = await comandaModel.findById(comandaId)
          .populate('platos.plato', SELECT_PLATO_COCINA)
          .populate('mozos', 'name')
          .populate('mesas', 'nummesa estado nombreCombinado')
          .lean();

        io.of('/cocina').to(`fecha-${fechaHoy}`).emit('comanda-actualizada', {
          comandaId,
          comanda: comandaActualizada,
          status: comandaActualizada?.status,
        });

        io.of('/mozos').to(`mesa-${ticket.mesa}`).emit('comanda-actualizada', {
          comandaId,
          comanda: comandaActualizada,
          mesaId: ticket.mesa,
          status: comandaActualizada?.status,
        });

        if (comandaActualizada?.status === 'cancelado') {
          io.of('/mozos').to(`mesa-${ticket.mesa}`).emit('comanda-eliminada', {
            comandaId,
            mesaId: ticket.mesa,
          });
          io.of('/cocina').to(`fecha-${fechaHoy}`).emit('comanda-eliminada', {
            comandaId,
            mesaId: ticket.mesa,
          });
        }
        }
      }

      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-rechazado', {
        ticketId: ticket._id,
        ticketNumber: ticket.ticketNumber,
        motivo: ticket.motivoRechazo,
        message: `Ticket PPA #${ticket.ticketNumber} rechazado`,
      });

      io.of('/mozos').emit('ticket-ppa-rechazado', {
        ticketId: ticket._id,
        ticketNumber: ticket.ticketNumber,
        motivo: ticket.motivoRechazo,
        mesa: ticket.mesa,
        nummesa: ticket.numMesa,
        origen: ticket.origen || 'comanda',
        reservaId: ticket.reserva || null,
        message: ticket.origen === 'reserva'
          ? `Reserva rechazada para mesa ${ticket.numMesa}. Motivo: ${ticket.motivoRechazo}`
          : `Pago adelantado rechazado para mesa ${ticket.numMesa}. Motivo: ${ticket.motivoRechazo}`,
      });

      io.of('/cocina').to(`fecha-${fechaHoy}`).emit('ticket-ppa-actualizado', {
        ticketId: ticket._id,
        estado: 'rechazado',
      });

      io.of('/admin').emit('ticket-ppa-actualizado', {
        ticketId: ticket._id,
        estado: 'rechazado',
      });

      try {
        if (global.emitMesaActualizada && ticket.mesa) {
          await global.emitMesaActualizada(ticket.mesa);
        } else {
          const mesaTrasRechazo = await mesasModel.findById(ticket.mesa).select('estado nummesa').lean();
          const estadoMesaFinal = mesaTrasRechazo?.estado || 'pedido';
          io.of('/mozos').emit('mesa-actualizada', {
            mesaId: ticket.mesa,
            estado: estadoMesaFinal,
            nummesa: ticket.numMesa,
          });
          io.of('/admin').emit('mesa-actualizada', {
            mesaId: ticket.mesa,
            estado: estadoMesaFinal,
            nummesa: ticket.numMesa,
          });
        }
      } catch (e) {
        logger.error('Error al emitir mesa-actualizada tras rechazo PPA', { error: e.message });
      }
    }

    res.json({
      success: true,
      ticket,
      message: `Ticket PPA #${ticket.ticketNumber} rechazado. Motivo: ${ticket.motivoRechazo}`,
    });
  } catch (error) {
    logger.error('Error en PUT /pago-adelantado/:id/rechazar', {
      error: error.message,
      stack: error.stack,
    });
    res.status(error.statusCode || 500).json({ success: false, error: error.message });
  }
});

/**
 * GET /pago-adelantado/comandas/:mesaId
 * Obtener comandas y platos elegibles para PPA de una mesa
 * Ruta en /pago-adelantado para evitar conflicto con /comanda/:id
 */
router.get('/pago-adelantado/comandas/:mesaId', async (req, res) => {
  try {
    const { mesaId } = req.params;
    let comandaIds = null;
    const comandaIdsParam = req.query.comandaIds;
    if (comandaIdsParam) {
      // Express puede enviar un string (un ID) o un array (múltiples IDs con misma key)
      const idsRaw = Array.isArray(comandaIdsParam) ? comandaIdsParam : comandaIdsParam.split(',');
      comandaIds = idsRaw.map(id => id.trim()).filter(Boolean);
    }

    const comandas = await getComandasParaPagoAdelantado(mesaId, comandaIds);

    res.json({
      success: true,
      mesaId,
      comandas,
      cantidad: comandas.length,
    });
  } catch (error) {
    logger.error('Error en GET /pago-adelantado/comandas/:mesaId', {
      mesaId: req.params.mesaId,
      error: error.message,
      stack: error.stack,
    });
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /pago-adelantado/confirmar-entrega
 * Confirma la entrega / cierra el ciclo de una comanda ya cobrada por PPA.
 * Acepta 100% para llevar o comandas (mesa/mixta) con todos los platos cobrados vía PPA.
 * Cierra la(s) comanda(s) y libera la mesa a "libre".
 * Body: { mesaId, comandaIds?, usuarioId? }
 */
router.put('/pago-adelantado/confirmar-entrega', async (req, res) => {
  try {
    const { mesaId, comandaIds, usuarioId } = req.body;
    if (!mesaId) {
      return res.status(400).json({ success: false, error: 'mesaId es requerido' });
    }

    const ahora = moment().tz('America/Lima').toDate();

    // Buscar comandas activas de la mesa
    const query = {
      mesas: mesaId,
      IsActive: true,
      status: { $nin: ['pagado', 'completado', 'cancelado'] },
    };
    if (Array.isArray(comandaIds) && comandaIds.length > 0) {
      const validIds = comandaIds.filter(idv => mongoose.Types.ObjectId.isValid(idv));
      if (validIds.length > 0) query._id = { $in: validIds };
    }

    const comandas = await comandaModel.find(query).populate('platos.plato', 'nombre precio');

    const ticketsPPA = await ticketPagoAdelantadoModel.find({
      mesa: mesaId,
      estado: { $in: ['pendiente_aprobacion', 'aprobado'] },
    }).select('comandas platos').lean();
    const ticketsForzados = await ticketAprobacionModel.find({
      mesa: mesaId,
      estado: 'aprobado',
      isActive: { $ne: false },
      $or: [{ pagoForzado: true }, { origen: 'forzado' }],
    }).select('comandas platos').lean();
    const lineasPPA = new Set();
    for (const t of [...(ticketsPPA || []), ...(ticketsForzados || [])]) {
      (t.platos || []).forEach((p) => {
        if (p.platoLineaId) lineasPPA.add(String(p.platoLineaId));
      });
    }

    const esCobradoPPA = (plato) => {
      const pa = plato.pagoAdelantado;
      if (pa) {
        if (pa.cobrado === true) return true;
        const et = pa.estadoTicket;
        if (et === 'pendiente_aprobacion' || et === 'aprobado') return true;
      }
      return !!(plato._id && lineasPPA.has(String(plato._id)));
    };

    const cerrarComandaPPA = async (comanda) => {
      for (const plato of comanda.platos) {
        if (plato.eliminado || plato.anulado) continue;
        if (!plato.tiempos) plato.tiempos = {};
        if (plato.estado !== 'pagado') {
          plato.tiempos.entregado = plato.tiempos.entregado || ahora;
          plato.tiempos.pagado = ahora;
          plato.estado = 'pagado';
        }
      }
      comanda.status = 'pagado';
      comanda.IsActive = false;
      comanda.tiempoPagado = ahora;
      comanda.markModified('platos');
      await comanda.save();
    };

    const comandasCerradas = [];
    let minCreatedPPA = null;
    for (const comanda of comandas) {
      if (!comandaCalificaLiberarSinCaja(comanda, esCobradoPPA)) continue;

      await cerrarComandaPPA(comanda);
      comandasCerradas.push(comanda._id);
      const created = comanda.createdAt ? new Date(comanda.createdAt).getTime() : Date.now();
      if (minCreatedPPA == null || created < minCreatedPPA) minCreatedPPA = created;
    }

    if (comandasCerradas.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No hay comandas pendientes de liberar en esta mesa.',
      });
    }

    // Cerrar comandas fantasma de visitas anteriores en la misma mesa
    const restoActivas = await comandaModel.find({
      mesas: mesaId,
      IsActive: true,
      status: { $nin: ['pagado', 'completado', 'cancelado'] },
      _id: { $nin: comandasCerradas },
    });
    for (const comanda of restoActivas) {
      const created = comanda.createdAt ? new Date(comanda.createdAt).getTime() : 0;
      const esAntigua = minCreatedPPA != null && created > 0 && created < minCreatedPPA - 5000;
      const platosActivos = (comanda.platos || []).filter((p) => !p.eliminado && !p.anulado);
      const todosCerrados = platosActivos.length > 0 && platosActivos.every((p) => {
        const e = (p.estado || '').toLowerCase();
        return e === 'salio' || e === 'entregado' || e === 'pagado';
      });
      if (!esAntigua && !todosCerrados) continue;
      await cerrarComandaPPA(comanda);
      comandasCerradas.push(comanda._id);
    }

    // Cerrar el pedido abierto de la mesa (si ya no quedan comandas activas)
    const quedanActivas = await comandaModel.countDocuments({
      mesas: mesaId,
      IsActive: true,
      status: { $nin: ['pagado', 'completado', 'cancelado'] },
    });

    if (quedanActivas === 0) {
      try {
        const pedidoAbierto = await pedidoModel.findOne({ mesa: mesaId, estado: 'abierto', isActive: true });
        if (pedidoAbierto) {
          pedidoAbierto.estado = 'pagado';
          pedidoAbierto.fechaPago = ahora;
          await pedidoAbierto.save();
        }
      } catch (pedErr) {
        logger.warn('No se pudo cerrar pedido tras confirmar entrega', { error: pedErr.message });
      }
    }

    // Recalcular estado de la mesa (quedará 'libre' si no hay comandas activas)
    let estadoMesaFinal = 'libre';
    try {
      await recalcularEstadoMesa(mesaId);
      const mesaActual = await mesasModel.findById(mesaId).select('estado nummesa').lean();
      estadoMesaFinal = mesaActual?.estado || 'libre';
    } catch (mesaErr) {
      logger.warn('No se pudo recalcular estado de mesa tras confirmar entrega', { error: mesaErr.message });
    }

    // Emitir eventos Socket.io
    const io = global.io;
    if (io) {
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      for (const comandaId of comandasCerradas) {
        io.of('/cocina').to(`fecha-${fechaHoy}`).emit('comanda-actualizada', { comandaId, status: 'pagado' });
        io.of('/mozos').to(`mesa-${mesaId}`).emit('comanda-eliminada', { comandaId, mesaId });
      }
      io.of('/mozos').emit('mesa-actualizada', { mesaId, estado: estadoMesaFinal });
      io.of('/admin').emit('mesa-actualizada', { mesaId, estado: estadoMesaFinal });
    }

    res.json({
      success: true,
      comandasCerradas,
      estadoMesa: estadoMesaFinal,
      message: 'Entrega confirmada. Mesa liberada.',
    });
  } catch (error) {
    logger.error('Error en PUT /pago-adelantado/confirmar-entrega', {
      error: error.message,
      stack: error.stack,
    });
    res.status(error.statusCode || 500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /pago-adelantado/:id/cobrar-saldo
 * Cobra el pendiente de una reserva cuyo adelanto ya fue aprobado.
 */
router.put('/pago-adelantado/:id/cobrar-saldo', ...rolesTablaTickets, async (req, res) => {
  try {
    const { id } = req.params;
    const ticket = await ticketPagoAdelantadoModel.findById(id);
    if (!ticket || ticket.isActive === false) {
      return res.status(404).json({ success: false, error: 'Ticket no encontrado' });
    }
    if (String(ticket.origen || '') !== 'reserva' || !ticket.reserva) {
      return res.status(400).json({ success: false, error: 'Este ticket no es de reserva' });
    }
    if (ticket.estado !== 'aprobado') {
      return res.status(400).json({ success: false, error: 'Primero hay que cobrar el adelanto' });
    }
    if (ticket.saldoReservaCobrado === true) {
      return res.status(400).json({ success: false, error: 'El saldo de esta reserva ya fue cobrado' });
    }

    const reserva = await Reserva.findById(ticket.reserva).lean();
    const adelanto = Number(ticket.montoCobrado != null ? ticket.montoCobrado : reserva?.pagoAdelantado?.montoPagado) || 0;
    const totalCuenta = Number(ticket.total) || Number(reserva?.pagoAdelantado?.totalPlatos) || 0;
    const saldo = Math.max(0, Math.round((totalCuenta - adelanto) * 100) / 100);
    if (saldo <= 0.009) {
      ticket.saldoReservaCobrado = true;
      await ticket.save();
      return res.json({ success: true, ticket, saldo: 0 });
    }

    const comandaId = ticket.comandas?.[0];
    const comanda = comandaId ? await comandaModel.findById(comandaId) : null;
    if (!comanda) {
      return res.status(400).json({ success: false, error: 'Comanda de la reserva no encontrada' });
    }

    const metodoPago = req.body?.metodoPago || ticket.metodoPago || 'efectivo';
    const montoRecibido = req.body?.montoRecibido != null ? Number(req.body.montoRecibido) : saldo;
    const platosSeleccionados = (comanda.platos || [])
      .map((p, index) => ({ p, index }))
      .filter(({ p }) => p && !p.eliminado && !p.anulado)
      .map(({ p, index }) => ({
        comandaId: String(comanda._id),
        platoIndex: index,
        platoSubdocId: p._id ? String(p._id) : undefined,
        cantidad: comanda.cantidades?.[index] || p.cantidad || 1,
      }));
    const resultado = await procesarPagoBoucher({
      mesaId: ticket.mesa,
      mozoId: ticket.mozo,
      comandasIds: [comanda._id],
      platosSeleccionados,
      metodoPago,
      montoRecibido,
      vuelto: req.body?.vuelto,
      esPagoAdelantado: true,
      abonoReserva: adelanto,
      reservaOrigenId: ticket.reserva,
      montoCobro: saldo,
      cobroDirectoCaja: true,
      observaciones: `Saldo de reserva. Adelanto S/. ${adelanto.toFixed(2)}`,
    });

    ticket.saldoReservaCobrado = true;
    ticket.boucherSaldo = resultado?.boucher?._id || resultado?.boucherId || null;
    ticket.montoCobrado = totalCuenta;
    await ticket.save();

    if (reserva?._id) {
      await Reserva.updateOne(
        { _id: reserva._id },
        { $set: { 'pagoAdelantado.montoPendiente': 0 } }
      );
    }

    let cierreReserva = null;
    try {
      const { cerrarCicloReservaTrasSaldo } = require('../utils/cerrarCicloReservaSaldo');
      cierreReserva = await cerrarCicloReservaTrasSaldo(ticket.reserva);
    } catch (cierreErr) {
      logger.warn('Saldo cobrado, pero no se pudo cerrar el ciclo de la reserva', {
        error: cierreErr.message,
        ticketId: ticket._id,
      });
    }

    res.json({
      success: true,
      ticket,
      boucher: resultado?.boucher || resultado,
      saldo,
      cierreReserva,
    });
  } catch (error) {
    logger.error('Error en PUT /pago-adelantado/:id/cobrar-saldo', {
      error: error.message,
      stack: error.stack,
    });
    res.status(error.statusCode || 500).json({ success: false, error: error.message });
  }
});

module.exports = router;