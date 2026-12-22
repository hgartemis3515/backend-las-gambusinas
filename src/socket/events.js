const comandaModel = require('../database/models/comanda.model');
const mesasModel = require('../database/models/mesas.model');
const moment = require('moment-timezone');
const logger = require('../utils/logger');
const { 
  authenticateCocina, 
  authenticateMozos, 
  authenticateAdmin,
  emitToZona 
} = require('../middleware/socketAuth');
const {
  notifyPlatoListo,
  notifyComandaLista,
  shouldNotifyComandaLista,
} = require('../services/pushNotifications');
const { overlayPronombresEnComandas } = require('../utils/precioComplementos');
const { toCartaMozo } = require('../utils/cartaMozoPlato');
const { historialCuentaComoEliminacion, unidadesEliminadasHistorial } = require('../utils/bajaCantidadPlato');
const { getSosCocineras } = require('../services/sosCocineras.service');

function avisarInventarioPorVenta() {
    try {
        require('../repository/inventario.repository').avisarAlertas();
    } catch (error) {
        logger.warn('No se avisó el inventario por la comanda', { error: error.message });
    }
}

/** Emite solo al mozo asignado a la comanda (room mozo-{id}) */
function emitToMozoAsignado(ns, comanda, eventName, eventData) {
  if (!ns?.sockets) return;
  const mozoRaw = comanda?.mozos?._id || comanda?.mozos;
  const mozoId = mozoRaw != null ? String(mozoRaw) : '';
  if (mozoId && mozoId !== '[object Object]') {
    ns.to(`mozo-${mozoId}`).emit(eventName, eventData);
    return;
  }
  const mesaRaw = comanda?.mesas?._id || comanda?.mesas;
  const mesaId = mesaRaw != null ? String(mesaRaw) : '';
  if (mesaId && mesaId !== '[object Object]') {
    ns.to(`mesa-${mesaId}`).emit(eventName, eventData);
    return;
  }
  ns.emit(eventName, eventData);
}

/**
 * Configuración de eventos Socket.io para namespaces /cocina, /mozos y /admin
 * Con reconexión robusta, backoff exponencial y autenticación JWT
 * 
 * @version 7.1
 * @param {Server} io - Instancia principal de Socket.io
 * @param {Namespace} cocinaNamespace - Namespace /cocina para app cocina
 * @param {Namespace} mozosNamespace - Namespace /mozos para app mozos
 * @param {Namespace} adminNamespace - Namespace /admin para dashboard admin
 */
module.exports = (io, cocinaNamespace, mozosNamespace, adminNamespace) => {

  // ==================== MIDDLEWARE DE AUTENTICACIÓN ====================
  
  /**
   * Aplicar middleware de autenticación a cada namespace
   * Los sockets no autenticados serán rechazados
   */
  cocinaNamespace.use(authenticateCocina);
  mozosNamespace.use(authenticateMozos);
  adminNamespace.use(authenticateAdmin);
  
  logger.info('Middlewares de autenticación Socket.io configurados', {
    namespaces: ['/cocina', '/mozos', '/admin']
  });

  // ========== NAMESPACE /COCINA ==========
  cocinaNamespace.on('connection', (socket) => {
    logger.info('Socket cocina conectado', { 
      socketId: socket.id,
      userId: socket.user?.id,
      userName: socket.user?.name,
      rol: socket.user?.rol
    });

    // SOS Cocineras: snapshot al conectar (TVs / kiosk sin esperar GET)
    getSosCocineras()
      .then((activo) => {
        if (socket.connected) {
          socket.emit('sos-cocineras', {
            activo: !!activo,
            by: null,
            at: new Date().toISOString(),
          });
        }
      })
      .catch((err) => {
        logger.warn('SOS cocineras snapshot falló', { error: err.message });
      });

    // Validar namespace (seguridad adicional)
    if (socket.nsp.name !== '/cocina') {
      logger.warn('Intento de conexión a namespace incorrecto', {
        socketId: socket.id,
        namespace: socket.nsp.name
      });
      socket.disconnect();
      return;
    }

    // Auto-join room personal para mensajería (mensaje:nuevo → cocinero-{id})
    if (socket.user?.id) {
      const personalRoom = `cocinero-${socket.user.id}`;
      socket.join(personalRoom);
      logger.debug('Socket cocina auto-unido a room personal', { socketId: socket.id, room: personalRoom });
    }

    // === ALERTAS: auto-join a rooms de pantalla y cocinera asignada ===
    // - Monitores (TVs/kiosk): se unen a pantalla-{N} para recibir alertas aunque
    //   el FAB de chat esté oculto. Si traen cocineroId (bootstrap) también se unen
    //   a cocinero-{id} para que la alerta dirigida a esa cocinera llegue al TV.
    // - Sesiones humanas de cocineros: el cocineroId lo emite el cliente vía
    //   join-cocinero (ver abajo); aquí solo cubrimos lo que ya viene en el JWT.
    if (socket.user?.esMonitor) {
      if (socket.user?.numeroPantalla) {
        const tvRoom = `pantalla-${socket.user.numeroPantalla}`;
        socket.join(tvRoom);
        logger.debug('Monitor TV auto-unido a room', { socketId: socket.id, room: tvRoom });
      }
      if (socket.user?.cocineroId) {
        const cRoom = `cocinero-${socket.user.cocineroId}`;
        socket.join(cRoom);
        logger.debug('Monitor TV auto-unido a room cocinera', { socketId: socket.id, room: cRoom, cocineroId: socket.user.cocineroId });
      }
    }

    // ACK de alertas desde este socket (cliente → server)
    socket.on('alerta:ack', async (payload) => {
      try {
        if (!payload?.alertaId) return;
        const alertaService = require('../services/alertaService');
        await alertaService.ackAlerta(payload.alertaId, {
          usuarioId: socket.user?.id,
          numeroPantalla: socket.user?.numeroPantalla || payload.numeroPantalla || null
        });
      } catch (e) {
        logger.warn('[alertas] ack fallido', { error: e.message });
      }
    });

    // Room de conversación (chat abierto)
    socket.on('join-conversacion', (conversacionId) => {
      if (!conversacionId) return;
      const roomName = `conv-${conversacionId}`;
      socket.join(roomName);
      socket.emit('joined-conversacion', { conversacionId, roomName });
    });

    // Unirse a room por fecha para recibir solo comandas del día activo
    socket.on('join-fecha', async (fecha) => {
      if (!fecha) {
        logger.warn('Intento de join-fecha sin fecha', { socketId: socket.id });
        return;
      }
      
      const roomName = `fecha-${fecha}`;
      socket.join(roomName);
      logger.debug('Socket cocina se unió a room', { socketId: socket.id, roomName });
      
      // Confirmar join
      socket.emit('joined-fecha', { fecha, roomName });
    });

    // 🔥 TEMA 1: Unirse a room personal del cocinero para recibir actualizaciones de configuración
    // Esto permite emitir eventos específicos a cada cocinero sin broadcast a todos
    socket.on('join-cocinero', async (cocineroId) => {
      if (!cocineroId) {
        logger.warn('Intento de join-cocinero sin cocineroId', { socketId: socket.id });
        return;
      }
      
      const roomName = `cocinero-${cocineroId}`;
      socket.join(roomName);
      logger.debug('Socket cocina se unió a room personal', { socketId: socket.id, cocineroId, roomName });
      
      // Confirmar join
      socket.emit('joined-cocinero', { cocineroId, roomName });
    });

    // Salir de room personal del cocinero
    socket.on('leave-cocinero', (cocineroId) => {
      if (!cocineroId) {
        logger.warn('Intento de leave-cocinero sin cocineroId', { socketId: socket.id });
        return;
      }
      
      const roomName = `cocinero-${cocineroId}`;
      socket.leave(roomName);
      logger.debug('Socket cocina salió de room personal', { socketId: socket.id, cocineroId, roomName });
    });

    // ==================== ROOMS POR ZONA (v7.1) ====================
    
    /**
     * Unirse a room de zona específica
     * Permite recibir eventos solo de comandas/platos de esa zona
     * El cocinero se une automáticamente a sus zonas asignadas
     */
    socket.on('join-zona', async (zonaId) => {
      if (!zonaId) {
        logger.warn('Intento de join-zona sin zonaId', { socketId: socket.id });
        return;
      }
      
      // Validar que el usuario tiene acceso a esta zona
      // (El cocinero debe tener la zona asignada o ser admin/supervisor)
      const user = socket.user;
      const isAdmin = ['admin', 'supervisor'].includes(user?.rol);
      
      // Si no es admin, verificar que la zona esté asignada
      if (!isAdmin) {
        try {
          const Mozos = require('../database/models/mozos.model');
          const cocinero = await Mozos.findById(user.id).select('zonaIds').lean();
          
          if (!cocinero || !cocinero.zonaIds?.some(z => z.toString() === zonaId)) {
            logger.warn('Intento de join-zona sin permisos', { 
              socketId: socket.id, 
              zonaId, 
              userId: user.id 
            });
            socket.emit('zona-error', { 
              zonaId, 
              error: 'No tiene acceso a esta zona' 
            });
            return;
          }
        } catch (error) {
          logger.error('Error al validar zona del cocinero', { error: error.message });
          return;
        }
      }
      
      const roomName = `zona-${zonaId}`;
      socket.join(roomName);
      
      logger.info('Socket cocina se unió a room de zona', { 
        socketId: socket.id, 
        zonaId, 
        roomName,
        userId: user?.id 
      });
      
      // Confirmar join
      socket.emit('joined-zona', { zonaId, roomName });
    });

    /**
     * Salir de room de zona
     */
    socket.on('leave-zona', (zonaId) => {
      if (!zonaId) {
        logger.warn('Intento de leave-zona sin zonaId', { socketId: socket.id });
        return;
      }
      
      const roomName = `zona-${zonaId}`;
      socket.leave(roomName);
      
      logger.debug('Socket cocina salió de room de zona', { 
        socketId: socket.id, 
        zonaId, 
        roomName 
      });
    });

    /**
     * Unirse a todas las zonas asignadas al cocinero
     * Endpoint de conveniencia para no tener que hacer múltiples join-zona
     */
    socket.on('join-mis-zonas', async () => {
      try {
        const user = socket.user;
        
        if (!user?.id) {
          logger.warn('join-mis-zonas sin usuario autenticado');
          return;
        }
        
        // Admins y supervisores se unen a todas las zonas
        if (['admin', 'supervisor'].includes(user.rol)) {
          const Zona = require('../database/models/zona.model');
          const zonas = await Zona.find({ activo: { $ne: false } }).select('_id').lean();
          
          zonas.forEach(z => {
            const roomName = `zona-${z._id}`;
            socket.join(roomName);
          });
          
          logger.info('Admin/supervisor se unió a todas las zonas', { 
            socketId: socket.id, 
            userId: user.id,
            zonasCount: zonas.length 
          });
          
          socket.emit('joined-mis-zonas', { 
            zonas: zonas.map(z => z._id),
            todas: true 
          });
          return;
        }
        
        // Cocineros: unirse solo a sus zonas asignadas
        const Mozos = require('../database/models/mozos.model');
        const cocinero = await Mozos.findById(user.id).select('zonaIds').lean();
        
        if (!cocinero || !cocinero.zonaIds?.length) {
          logger.info('Cocinero sin zonas asignadas', { userId: user.id });
          socket.emit('joined-mis-zonas', { zonas: [] });
          return;
        }
        
        // Unirse a cada zona
        const zonaIds = cocinero.zonaIds.map(z => z.toString());
        zonaIds.forEach(zonaId => {
          const roomName = `zona-${zonaId}`;
          socket.join(roomName);
        });
        
        logger.info('Cocinero se unió a sus zonas', { 
          socketId: socket.id, 
          userId: user.id,
          zonas: zonaIds 
        });
        
        socket.emit('joined-mis-zonas', { zonas: zonaIds });
        
      } catch (error) {
        logger.error('Error en join-mis-zonas', { error: error.message });
      }
    });

    // Heartbeat para detectar desconexión
    socket.on('heartbeat', () => {
      socket.emit('heartbeat-ack');
    });

    // Manejo de errores de conexión
    socket.on('error', (error) => {
      logger.error('Error en socket cocina', { socketId: socket.id, error: error.message });
    });

    socket.on('disconnect', (reason) => {
      logger.info('Socket cocina desconectado', { socketId: socket.id, reason });
    });
  });

  // ========== NAMESPACE /MOZOS ==========
  mozosNamespace.on('connection', (socket) => {
    logger.info('Socket mozos conectado', { socketId: socket.id });

    // Validar namespace (seguridad)
    if (socket.nsp.name !== '/mozos') {
      logger.warn('Intento de conexión a namespace incorrecto', {
        socketId: socket.id,
        namespace: socket.nsp.name
      });
      socket.disconnect();
      return;
    }

    // Auto-join room personal para mensajería (mensaje:nuevo → mozo-{id})
    if (socket.user?.id) {
      const personalRoom = `mozo-${socket.user.id}`;
      socket.join(personalRoom);
      logger.debug('Socket mozos auto-unido a room personal', { socketId: socket.id, room: personalRoom });
    }

    // ACK de alertas (App Mozos)
    socket.on('alerta:ack', async (payload) => {
      try {
        if (!payload?.alertaId) return;
        const alertaService = require('../services/alertaService');
        await alertaService.ackAlerta(payload.alertaId, {
          usuarioId: socket.user?.id,
          numeroPantalla: payload.numeroPantalla || null
        });
      } catch (e) {
        logger.warn('[alertas] ack mozos fallido', { error: e.message });
      }
    });

    socket.on('join-conversacion', (conversacionId) => {
      if (!conversacionId) return;
      const roomName = `conv-${conversacionId}`;
      socket.join(roomName);
      socket.emit('joined-conversacion', { conversacionId, roomName });
    });

    // 🔥 ROOMS POR MESA - Estándar industria (Odoo POS, restaurant Vue.js)
    socket.on('join-mesa', (mesaId) => {
      if (!mesaId) {
        logger.warn('Intento de join-mesa sin mesaId', { socketId: socket.id });
        return;
      }
      
      const roomName = `mesa-${mesaId}`;
      socket.join(roomName);
      logger.debug('Mozo se unió a room', { socketId: socket.id, mesaId, roomName });
      
      // Confirmar join
      socket.emit('joined-mesa', { mesaId, roomName });
    });

    socket.on('leave-mesa', (mesaId) => {
      if (!mesaId) {
        logger.warn('Intento de leave-mesa sin mesaId', { socketId: socket.id });
        return;
      }
      
      const roomName = `mesa-${mesaId}`;
      socket.leave(roomName);
      logger.debug('Mozo salió de room', { socketId: socket.id, mesaId, roomName });
    });

    socket.on('join-mozo-personal', async (mozoId) => {
      if (!mozoId) {
        logger.warn('Intento de join-mozo-personal sin mozoId', { socketId: socket.id });
        return;
      }
      const roomName = `mozo-${mozoId}`;
      socket.join(roomName);
      logger.debug('Mozo se unió a room personal', { socketId: socket.id, mozoId, roomName });
      socket.emit('joined-mozo-personal', { mozoId, roomName });
    });

    socket.on('leave-mozo-personal', (mozoId) => {
      if (!mozoId) return;
      const roomName = `mozo-${mozoId}`;
      socket.leave(roomName);
      logger.debug('Mozo salió de room personal', { socketId: socket.id, mozoId, roomName });
    });

    // Heartbeat para detectar desconexión
    socket.on('heartbeat', () => {
      socket.emit('heartbeat-ack');
    });

    // Manejo de errores de conexión
    socket.on('error', (error) => {
      logger.error('Error en socket mozos', { socketId: socket.id, error: error.message });
    });

    socket.on('disconnect', (reason) => {
      logger.info('Socket mozos desconectado', { socketId: socket.id, reason });
    });
  });

  // ========== NAMESPACE /ADMIN ==========
  adminNamespace.on('connection', (socket) => {
    logger.info('Socket admin conectado', { socketId: socket.id });

    // Validar namespace (seguridad)
    if (socket.nsp.name !== '/admin') {
      logger.warn('Intento de conexión a namespace incorrecto', {
        socketId: socket.id,
        namespace: socket.nsp.name
      });
      socket.disconnect();
      return;
    }

    // Auto-join room personal para mensajería (mensaje:nuevo → user-{id})
    if (socket.user?.id) {
      const personalRoom = `user-${socket.user.id}`;
      socket.join(personalRoom);
      logger.debug('Socket admin auto-unido a room personal', { socketId: socket.id, room: personalRoom });
    }

    // ACK de alertas (Dashboard admin)
    socket.on('alerta:ack', async (payload) => {
      try {
        if (!payload?.alertaId) return;
        const alertaService = require('../services/alertaService');
        await alertaService.ackAlerta(payload.alertaId, {
          usuarioId: socket.user?.id,
          numeroPantalla: payload.numeroPantalla || null
        });
      } catch (e) {
        logger.warn('[alertas] ack admin fallido', { error: e.message });
      }
    });

    // Heartbeat para detectar desconexión
    socket.on('heartbeat', () => {
      socket.emit('heartbeat-ack');
    });

    // Unirse al room del dashboard de cocineros (vista de rendimiento en vivo)
    socket.on('join-dashboard-cocineros', () => {
      const roomName = 'dashboard-cocineros';
      socket.join(roomName);
      logger.debug('Socket admin se unió a room dashboard-cocineros', { socketId: socket.id, roomName });
      socket.emit('joined-dashboard-cocineros', { roomName });
    });

    socket.on('leave-dashboard-cocineros', () => {
      socket.leave('dashboard-cocineros');
    });

    socket.on('join-dashboard-mozos', () => {
      const roomName = 'dashboard-mozos';
      socket.join(roomName);
      logger.debug('Socket admin se unió a room dashboard-mozos', { socketId: socket.id, roomName });
      socket.emit('joined-dashboard-mozos', { roomName });
    });

    socket.on('leave-dashboard-mozos', () => {
      socket.leave('dashboard-mozos');
    });

    socket.on('comandaActualizada', async (payload) => {
      const id = payload?._id || payload?.comandaId || payload?.comanda?._id;
      if (!id || !global.emitComandaActualizada) return;
      try {
        await global.emitComandaActualizada(id);
      } catch (e) {
        logger.warn('Rebroadcast comandaActualizada falló', { error: e.message, socketId: socket.id });
      }
    });

    // Room de conversación (opcional; los DMs también llegan por user-{id})
    socket.on('join-conversacion', (conversacionId) => {
      if (!conversacionId) return;
      const roomName = `conv-${conversacionId}`;
      socket.join(roomName);
      socket.emit('joined-conversacion', { conversacionId, roomName });
    });

    // Manejo de errores de conexión
    socket.on('error', (error) => {
      logger.error('Error en socket admin', { socketId: socket.id, error: error.message });
    });

    socket.on('disconnect', (reason) => {
      logger.info('Socket admin desconectado', { socketId: socket.id, reason });
    });
  });

  // ========== FUNCIONES HELPER PARA EMITIR EVENTOS ==========

  /**
   * Emitir evento de nueva comanda a cocina
   */
  global.emitNuevaComanda = async (comanda, opciones = {}) => {
    try {
      let comandaCompleta = null;
      const yaLista = opciones.yaPopulada === true && comanda && typeof comanda === 'object' && comanda._id;
      if (yaLista) {
        comandaCompleta = comanda.toObject ? comanda.toObject() : comanda;
      } else {
      // Obtener comanda con populate completo (lean: objeto plano, evita
      // documentos Mongoose que al serializar confunden el merge en cocina)
      comandaCompleta = await comandaModel
        .findById(comanda._id || comanda)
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
        })
        .lean();
      }

      if (!comandaCompleta) {
        logger.warn('Comanda no encontrada para emitir evento');
        return;
      }
      try {
        const { enrichComandasMozoNombre } = require('../repository/comanda.repository');
        await enrichComandasMozoNombre([comandaCompleta]);
      } catch (eMozo) {
        logger.warn('No se pudo completar color de mozo en nueva-comanda', { error: eMozo.message });
      }

      // IDs como string para comparaciones estables en clientes KDS
      if (comandaCompleta._id) {
        comandaCompleta._id = String(comandaCompleta._id);
      }
      if (!comandaCompleta.areaNombre && comandaCompleta.mesas?.area?.nombre) {
        comandaCompleta.areaNombre = comandaCompleta.mesas.area.nombre;
      }

      // Obtener fecha de la comanda
      const fecha = moment(comandaCompleta.createdAt).tz("America/Lima").format('YYYY-MM-DD');
      const roomName = `fecha-${fecha}`;
      const timestamp = moment().tz('America/Lima').toISOString();

      // Emitir a cocina (room por fecha)
      cocinaNamespace.to(roomName).emit('nueva-comanda', {
        comanda: comandaCompleta,
        socketId: 'server',
        timestamp: timestamp
      });

      // Emitir a mozos (todos los mozos conectados) - Datos completos populados
      // Validar que el namespace existe antes de emitir
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('nueva-comanda', {
          comanda: comandaCompleta,
          socketId: 'server',
          timestamp: timestamp
        });
      }

      // Emitir a admin (panel de comandas) - Datos completos populados
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('nueva-comanda', {
          comanda: comandaCompleta,
          socketId: 'server',
          timestamp: timestamp
        });
      }
      avisarInventarioPorVenta();

      logger.info('Evento nueva-comanda emitido', {
        comandaNumber: comandaCompleta.comandaNumber,
        roomName,
        timestamp,
        mozosConnected: mozosNamespace?.sockets?.size || 0,
        adminsConnected: adminNamespace?.sockets?.size || 0
      });

      // Dashboard rendimiento mozos: aparece al crear el pedido
      if (global.emitRendimientoMozoActualizado) {
        const mozoId = comandaCompleta.mozos?._id || comandaCompleta.mozos;
        global.emitRendimientoMozoActualizado({
          tipo: 'comanda_creada',
          mozoId,
          comandaId: comandaCompleta._id
        });
      }
    } catch (error) {
      logger.error('Error al emitir nueva-comanda', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de comanda actualizada a cocina / mozos / admin (panel comandas.html)
   * @param {String} comandaId - ID de la comanda
   * @param {String} estadoAnterior - Estado anterior (opcional)
   * @param {String} estadoNuevo - Estado nuevo (opcional)
   * @param {Object} cuentasPlatos - Cuentas de platos por estado (opcional)
   * @param {{ adminOnly?: boolean }} options - Si adminOnly: solo notifica /admin (evita duplicar a cocina/mozos tras plato-actualizado-batch)
   */
  global.emitComandaActualizada = async (comandaId, estadoAnterior = null, estadoNuevo = null, cuentasPlatos = null, options = {}) => {
    const { adminOnly = false, skipPush = false } = options;
    try {
      const comanda = await comandaModel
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
        })
        .populate('eliminadaPor', 'name')
        .populate('platos.eliminadoPor', 'name')
        .populate('historialPlatos.usuario', 'name')
        .lean();

      if (!comanda) {
        logger.warn('Comanda no encontrada para emitir evento');
        return;
      }
      if (comanda._id) comanda._id = String(comanda._id);
      try {
        const { enrichComandasMozoNombre } = require('../repository/comanda.repository');
        await enrichComandasMozoNombre([comanda]);
      } catch (eMozo) {
        logger.warn('No se pudo completar color de mozo en comanda-actualizada', { error: eMozo.message });
      }

      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const fecha = moment(comanda.createdAt).tz("America/Lima").format('YYYY-MM-DD');
      const roomName = `fecha-${fecha}`;
      const timestamp = moment().tz('America/Lima').toISOString();

      // Obtener platos eliminados del historial con nombres correctos
      const platosEliminados = [];
      if (comanda.historialPlatos && comanda.historialPlatos.length > 0) {
        const platoModel = require('../database/models/plato.model');
        for (const h of comanda.historialPlatos) {
          if (historialCuentaComoEliminacion(h)) {
            let nombrePlato = h.nombreOriginal;
            // Si no tiene nombre o es un placeholder, buscarlo desde la BD
            if (!nombrePlato || nombrePlato === 'Plato desconocido' || nombrePlato === 'Sin nombre' || nombrePlato.startsWith('Plato #')) {
              if (h.platoId) {
                const plato = await platoModel.findOne({ id: h.platoId });
                if (plato && plato.nombre) {
                  nombrePlato = plato.nombre;
                  console.log(`✅ Nombre encontrado para plato eliminado: platoId=${h.platoId}, nombre=${nombrePlato}`);
                } else {
                  console.warn(`⚠️ No se encontró plato con id=${h.platoId} para obtener nombre`);
                }
              }
            }
            platosEliminados.push({
              ...h,
              nombreOriginal: nombrePlato || `Plato #${h.platoId || 'N/A'}`,
              cantidad: unidadesEliminadasHistorial(h),
            });
          }
        }
      }

      const mesaId = comanda.mesas?._id || comanda.mesas;
      const comandaPlain = comanda;
      overlayPronombresEnComandas([comandaPlain]);
      const eventData = {
        comandaId: comandaId?.toString?.() || String(comandaId),
        comanda: comandaPlain,
        mesaId: mesaId ? String(mesaId) : null,
        platosEliminados: platosEliminados,
        socketId: 'server',
        timestamp: timestamp
      };

      if (estadoAnterior !== null && estadoNuevo !== null) {
        eventData.estadoAnterior = estadoAnterior;
        eventData.estadoNuevo = estadoNuevo;
      }

      if (cuentasPlatos) {
        eventData.platosEnPedido = cuentasPlatos.pedido || 0;
        eventData.platosEnRecoger = cuentasPlatos.recoger || 0;
        eventData.platosEnSalio = cuentasPlatos.salio || 0;
        eventData.platosEntregados = cuentasPlatos.entregado || 0;
      }

      if (!adminOnly) {
        const roomsCocina = new Set([`fecha-${fechaHoy}`, `fecha-${fecha}`]);
        for (const roomCocina of roomsCocina) {
          cocinaNamespace.to(roomCocina).emit('comanda-actualizada', eventData);
        }

        if (mesaId && mozosNamespace && mozosNamespace.sockets) {
          const roomNameMesa = `mesa-${mesaId}`;
          mozosNamespace.to(roomNameMesa).emit('comanda-actualizada', eventData);
        }
        emitToMozoAsignado(mozosNamespace, comanda, 'comanda-actualizada', eventData);
      }

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('comanda-actualizada', eventData);
      }
      avisarInventarioPorVenta();

      // Push: solo cuando cocina dejó TODOS los platos en "recoger" (no al marcar entregado)
      if (!adminOnly && !skipPush && shouldNotifyComandaLista(comanda, estadoNuevo)) {
        notifyComandaLista(comanda).catch(err =>
          logger.warn('[push] Error notificación comanda lista', { error: err.message })
        );
      }

      logger.info('Evento comanda-actualizada emitido', {
        comandaNumber: comanda.comandaNumber || comandaId,
        roomName,
        timestamp,
        adminOnly,
        mozosConnected: mozosNamespace?.sockets?.size || 0,
        adminsConnected: adminNamespace?.sockets?.size || 0,
        estadoAnterior,
        estadoNuevo
      });

      // Dashboard rendimiento mozos: alta de platos, pago, cierre, etc.
      if (global.emitRendimientoMozoActualizado) {
        const mozoId = comanda.mozos?._id || comanda.mozos;
        const cerrado = ['pagado', 'completado', 'cancelado'].includes(
          String(estadoNuevo || comanda.status || '').toLowerCase()
        ) || comanda.IsActive === false;
        global.emitRendimientoMozoActualizado({
          tipo: cerrado ? 'comanda_cerrada' : 'comanda_actualizada',
          mozoId,
          comandaId,
          estadoNuevo: estadoNuevo || comanda.status
        });
      }
    } catch (error) {
      logger.error('Error al emitir comanda-actualizada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de plato actualizado a cocina
   */
  global.emitPlatoActualizado = async (comandaId, platoId, nuevoEstado, options = {}) => {
    const { skipPush = false } = options;
    try {
      const comanda = await comandaModel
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

      if (!comanda) {
        logger.warn('Comanda no encontrada para emitir evento');
        return;
      }

      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const fechaComanda = moment(comanda.createdAt).tz("America/Lima").format('YYYY-MM-DD');
      const roomsCocina = new Set([`fecha-${fechaHoy}`, `fecha-${fechaComanda}`]);
      const timestamp = moment().tz('America/Lima').toISOString();
      const comandaPlain = typeof comanda.toObject === 'function' ? comanda.toObject() : comanda;
      const eventDataCocina = {
        comandaId: comandaId?.toString?.() || String(comandaId),
        platoId: platoId?.toString?.() || (platoId != null ? String(platoId) : undefined),
        nuevoEstado: nuevoEstado,
        comanda: comandaPlain,
        socketId: 'server',
        timestamp: timestamp
      };

      const esListo = ['recoger', 'salio', 'entregado', 'pagado'].includes(String(nuevoEstado || '').toLowerCase());
      if (esListo) {
        // Ver Cocina Completo solo está en fecha-hoy; atrasadas y desfaces de room
        // no deben dejar el plato en pantalla. El parche en cliente es idempotente.
        cocinaNamespace.emit('plato-actualizado', eventDataCocina);
      } else {
        for (const roomCocina of roomsCocina) {
          cocinaNamespace.to(roomCocina).emit('plato-actualizado', eventDataCocina);
        }
      }

      // Emitir a mozos (todos los mozos conectados) - Datos completos populados
      // Validar que el namespace existe antes de emitir
      const mesaIdPop = comanda.mesas?._id || comanda.mesas;
      const mesaNumero = comanda.mesas?.nummesa || comanda.mesas?.numero || null;
      const mozoIdPop = comanda.mozos?._id || comanda.mozos;
      const { findNombrePlatoEnComanda } = require('../services/pushNotifications');
      const platoNombre =
        nuevoEstado === 'recoger' ? findNombrePlatoEnComanda(comanda, platoId) : null;
      const pidEv = platoId?.toString?.() || (platoId != null ? String(platoId) : '');
      const platoEvDoc = (comanda.platos || []).find((p) =>
        String(p._id || '') === pidEv
        || String(p.platoId || '') === pidEv
        || String(p.plato?._id || p.plato || '') === pidEv
      );
      const entregaAutomaticaEv = platoEvDoc?.entregaAutomatica === true;
      const platoEventMozos = {
        comandaId: comandaId,
        platoId: platoId,
        nuevoEstado: nuevoEstado,
        entregaAutomatica: entregaAutomaticaEv,
        mesaId: mesaIdPop ? mesaIdPop.toString() : null,
        mesaNumero,
        comandaNumber: comanda.comandaNumber ?? null,
        platoNombre,
        mozoId: mozoIdPop ? mozoIdPop.toString() : null,
        comanda: comanda,
        socketId: 'server',
        timestamp: timestamp
      };
      if (nuevoEstado === 'recoger') {
        emitToMozoAsignado(mozosNamespace, comanda, 'plato-actualizado', platoEventMozos);
        if (mesaIdPop && mozosNamespace && mozosNamespace.sockets) {
          mozosNamespace.to(`mesa-${mesaIdPop}`).emit('plato-actualizado', platoEventMozos);
        }
      } else if (nuevoEstado === 'salio') {
        // SALIO: Notificar específicamente al mozo asignado que el plato salió de cocina
        emitToMozoAsignado(mozosNamespace, comanda, 'plato-actualizado', platoEventMozos);
        // También emitir a la room de la mesa para que otros mozos vean la actualización
        if (mesaIdPop && mozosNamespace && mozosNamespace.sockets) {
          mozosNamespace.to(`mesa-${mesaIdPop}`).emit('plato-actualizado', platoEventMozos);
        }
      } else if (mozosNamespace && mozosNamespace.sockets) {
        if (mesaIdPop) {
          mozosNamespace.to(`mesa-${mesaIdPop}`).emit('plato-actualizado', platoEventMozos);
        } else {
          emitToMozoAsignado(mozosNamespace, comanda, 'plato-actualizado', platoEventMozos);
        }
      }

      if (mozosNamespace?.sockets && ['salio', 'recoger', 'entregado'].includes(String(nuevoEstado || '').toLowerCase())) {
        mozosNamespace.emit('plato-actualizado', {
          comandaId: comandaId?.toString?.() || String(comandaId),
          platoId: platoId?.toString?.() || (platoId != null ? String(platoId) : undefined),
          nuevoEstado,
          entregaAutomatica: entregaAutomaticaEv,
          mesaId: mesaIdPop ? String(mesaIdPop) : null,
          mozoId: mozoIdPop ? String(mozoIdPop) : null,
          timestamp,
        });
      }

      const platoPayload = {
        comandaId: comandaId,
        platoId: platoId,
        nuevoEstado: nuevoEstado,
        entregaAutomatica: entregaAutomaticaEv,
        comanda: comanda,
        socketId: 'server',
        timestamp: timestamp
      };
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('plato-actualizado', platoPayload);
      }

      logger.info('Evento plato-actualizado emitido', {
        comandaNumber: comanda.comandaNumber,
        platoId,
        nuevoEstado,
        rooms: [...roomsCocina],
        namespaceBroadcast: esListo,
        timestamp,
        mozosConnected: mozosNamespace?.sockets?.size || 0
      });

      // Dashboard rendimiento mozos: congelar T. cocina / arrancar T. mozo al pasar a recoger/salio/entregado
      if (global.emitRendimientoMozoActualizado && ['recoger', 'salio', 'entregado', 'pagado'].includes(String(nuevoEstado || '').toLowerCase())) {
        const mozoIdRz = comanda.mozos?._id || comanda.mozos;
        global.emitRendimientoMozoActualizado({
          tipo: nuevoEstado === 'recoger' ? 'plato_finalizado_cocina' : 'plato_actualizado',
          mozoId: mozoIdRz,
          comandaId,
          platoId,
          nuevoEstado
        });
      }

      // Push remota (ruta /finalizar sin batch). PUT /estado usa skipPush + emitPlatoBatch
      if (nuevoEstado === 'recoger' && !skipPush) {
        const { findNombrePlatoEnComanda } = require('../services/pushNotifications');
        const nombrePlato = findNombrePlatoEnComanda(comanda, platoId);
        notifyPlatoListo(comanda, { platoId, nombre: nombrePlato, nuevoEstado }).catch(err =>
          logger.warn('[push] Error notificación plato listo', { error: err.message })
        );
      }

      // SALIO: Push notificación "plato salió de cocina" para mozos
      if (nuevoEstado === 'salio' && !skipPush) {
        const { findNombrePlatoEnComanda, notifyPlatoSalioCocina } = require('../services/pushNotifications');
        const nombrePlato = findNombrePlatoEnComanda(comanda, platoId);
        notifyPlatoSalioCocina(comanda, { platoId, nombre: nombrePlato, nuevoEstado: 'salio' }).catch(err =>
          logger.warn('[push] Error notificación plato salió de cocina', { error: err.message })
        );
      }
    } catch (error) {
      logger.error('Error al emitir plato-actualizado', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * FASE 5: Emitir batch de platos actualizados (optimización batching)
   * @param {Object} batch - {comandaId, platos: Array, mesaId, fecha}
   */
  global.emitPlatoBatch = async (batch) => {
    try {
      const { comandaId, platos, mesaId, fecha } = batch;
      
      if (!comandaId || !platos || platos.length === 0) {
        logger.warn('FASE5: Batch inválido', batch);
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const fechaComanda = fecha || fechaHoy;
      const roomsCocina = new Set([`fecha-${fechaHoy}`, `fecha-${fechaComanda}`]);
      const roomNameCocina = `fecha-${fechaComanda}`;
      const roomNameMesa = mesaId ? `mesa-${mesaId}` : null;

      // Payload batch: múltiples platos en 1 evento
      const eventData = {
        comandaId: comandaId.toString(),
        mesaId: mesaId ? mesaId.toString() : null,
        platos: platos.map(p => ({
          platoId: p.platoId?.toString(),
          nuevoEstado: p.nuevoEstado,
          estadoAnterior: p.estadoAnterior || null
        })),
        timestamp: timestamp,
        socketId: 'server',
        batchSize: platos.length
      };

      // Emitir a cocina (hoy + día de la comanda; atrasadas)
      let cocinaClients = 0;
      for (const roomCocina of roomsCocina) {
        cocinaClients += cocinaNamespace.adapter.rooms.get(roomCocina)?.size || 0;
        cocinaNamespace.to(roomCocina).emit('plato-actualizado-batch', eventData);
      }

      const platosRecoger = platos.filter(p => p.nuevoEstado === 'recoger');
      const platosSalio = platos.filter(p => p.nuevoEstado === 'salio');
      let comanda = null;
      const tocaCobroOEntrega = platos.some((p) =>
        ['entregado', 'pagado'].includes(String(p.nuevoEstado || '').toLowerCase())
      );
      if (platosRecoger.length > 0 || platosSalio.length > 0 || tocaCobroOEntrega) {
        comanda = await comandaModel.findById(comandaId)
          .populate('mozos')
          .populate({ path: 'mesas', populate: { path: 'area' } })
          .populate({ path: 'platos.plato', model: 'platos' });
        const mozoId = comanda?.mozos?._id || comanda?.mozos;
        if (mozoId) eventData.mozoId = mozoId.toString();
        eventData.mesaNumero = comanda.mesas?.nummesa ?? comanda.mesas?.numero ?? null;
        eventData.comandaNumber = comanda.comandaNumber ?? null;
        eventData.comanda = typeof comanda.toObject === 'function' ? comanda.toObject() : comanda;
      }

      // Recoger/salio: room del mozo y room de la mesa (ComandaDetalle está en mesa-*)
      let mozosClients = 0;
      if (mozosNamespace && mozosNamespace.sockets) {
        if ((platosRecoger.length > 0 || platosSalio.length > 0 || tocaCobroOEntrega) && comanda) {
          const mozoId = comanda.mozos?._id || comanda.mozos;
          if (mozoId) {
            const roomMozo = `mozo-${mozoId}`;
            mozosClients += mozosNamespace.adapter.rooms.get(roomMozo)?.size || 0;
            mozosNamespace.to(roomMozo).emit('plato-actualizado-batch', eventData);
          }
          if (roomNameMesa) {
            mozosClients += mozosNamespace.adapter.rooms.get(roomNameMesa)?.size || 0;
            mozosNamespace.to(roomNameMesa).emit('plato-actualizado-batch', eventData);
          }
        } else if (roomNameMesa) {
          mozosClients = mozosNamespace.adapter.rooms.get(roomNameMesa)?.size || 0;
          mozosNamespace.to(roomNameMesa).emit('plato-actualizado-batch', eventData);
        }
        if (platosRecoger.length > 0 || platosSalio.length > 0 || tocaCobroOEntrega) {
          mozosNamespace.emit('plato-actualizado-batch', {
            comandaId: eventData.comandaId,
            platos: eventData.platos,
            mesaId: eventData.mesaId,
            mozoId: eventData.mozoId || null,
            timestamp: eventData.timestamp,
          });
        }
      }

      if (global.emitComandaActualizada) {
        await global.emitComandaActualizada(comandaId, null, null, null, { adminOnly: !tocaCobroOEntrega });
      }

      const totalClients = cocinaClients + mozosClients;
      const payloadSize = JSON.stringify(eventData).length;
      
      logger.info('FASE5: Batch de platos emitido', {
        comandaId: comandaId.toString(),
        platosCount: platos.length,
        roomNameCocina,
        roomNameMesa: roomNameMesa || 'mozo-asignado',
        cocinaClients,
        mozosClients,
        totalClients,
        payloadSize,
        reduction: `${Math.round((1 - payloadSize / (platos.length * 200)) * 100)}%`,
        timestamp
      });

      console.log(`FASE5: Batch ${platos.length} platos → ${totalClients} clientes (${payloadSize}B payload)`);

      // Una sola push por plato en batch (PUT /estado cocina)
      if (platosRecoger.length > 0 && comanda) {
        try {
          const { findNombrePlatoEnComanda } = require('../services/pushNotifications');
          for (const platoEvt of platosRecoger) {
            const nombrePlato = findNombrePlatoEnComanda(comanda, platoEvt.platoId);
            await notifyPlatoListo(comanda, {
              platoId: platoEvt.platoId,
              nombre: nombrePlato,
              nuevoEstado: 'recoger',
            });
          }
        } catch (pushErr) {
          logger.warn('[push] Error notificación plato listo en batch', { error: pushErr.message });
        }
      }

      // SALIO: Push notificación para cada plato que salió de cocina en batch
      if (platosSalio.length > 0 && comanda) {
        try {
          const { findNombrePlatoEnComanda, notifyPlatoSalioCocina } = require('../services/pushNotifications');
          for (const platoEvt of platosSalio) {
            const nombrePlato = findNombrePlatoEnComanda(comanda, platoEvt.platoId);
            await notifyPlatoSalioCocina(comanda, {
              platoId: platoEvt.platoId,
              nombre: nombrePlato,
              nuevoEstado: 'salio',
            });
          }
        } catch (pushErr) {
          logger.warn('[push] Error notificación plato salió de cocina en batch', { error: pushErr.message });
        }
      }
    } catch (error) {
      logger.error('FASE5: Error al emitir batch de platos', {
        error: error.message,
        stack: error.stack,
        batch
      });
    }
  };

  /**
   * FASE 2: Emitir evento GRANULAR de plato actualizado (solo datos mínimos)
   * FASE 5: Ahora usa batching para optimizar múltiples eventos
   * Optimización: En lugar de emitir toda la comanda (10KB), solo emite el plato cambiado (200B)
   * @param {Object} datos - {comandaId, platoId, nuevoEstado, estadoAnterior, mesaId, fecha}
   */
  global.emitPlatoActualizadoGranular = async (datos) => {
    // FASE 5: Agregar a queue de batching en lugar de emitir inmediatamente
    const batchQueue = require('../utils/websocketBatch');
    batchQueue.addPlatoEvent(datos);
    
    // FASE 5: El evento se emitirá en batch cada 300ms
    // Mantener compatibilidad: también emitir evento individual si es necesario
    // (comentado para forzar uso de batching - descomentar si se necesita compatibilidad)
    return; // Salir temprano para usar solo batching
    
    /* CÓDIGO ORIGINAL (comentado para usar batching):
    try {
      const { comandaId, platoId, nuevoEstado, estadoAnterior, mesaId, fecha } = datos;
      
      if (!comandaId || !platoId || !nuevoEstado) {
        logger.warn('FASE2: Datos incompletos para emitPlatoActualizadoGranular', datos);
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();
      
      // Determinar fecha si no se proporciona
      let fechaComanda = fecha;
      if (!fechaComanda) {
        try {
          const comanda = await comandaModel.findById(comandaId);
          if (comanda && comanda.createdAt) {
            fechaComanda = moment(comanda.createdAt).tz("America/Lima").format('YYYY-MM-DD');
          } else {
            fechaComanda = moment().tz("America/Lima").format('YYYY-MM-DD');
          }
        } catch (error) {
          fechaComanda = moment().tz("America/Lima").format('YYYY-MM-DD');
        }
      }

      const roomNameCocina = `fecha-${fechaComanda}`;
      const roomNameMesa = mesaId ? `mesa-${mesaId}` : null;

      // Payload mínimo (200 bytes vs 10KB de comanda completa)
      const eventData = {
        comandaId: comandaId.toString(),
        platoId: platoId.toString(),
        nuevoEstado: nuevoEstado,
        estadoAnterior: estadoAnterior || null,
        timestamp: timestamp,
        socketId: 'server'
      };

      // Emitir a cocina (room por fecha)
      const cocinaClients = cocinaNamespace.adapter.rooms.get(roomNameCocina)?.size || 0;
      cocinaNamespace.to(roomNameCocina).emit('plato-actualizado', eventData);

      // Emitir a mozos. salio/recoger/entregado: namespace (Inicio/Pendientes sin join-all).
      // Resto: room de mesa (ComandaDetalle) o fallback a todos.
      let mozosClients = 0;
      if (mozosNamespace && mozosNamespace.sockets) {
        const tocaMozoEnPantalla = ['salio', 'recoger', 'entregado'].includes(String(nuevoEstado || '').toLowerCase());
        if (tocaMozoEnPantalla) {
          mozosClients = mozosNamespace.sockets.size || 0;
          mozosNamespace.emit('plato-actualizado', eventData);
        } else if (roomNameMesa) {
          mozosClients = mozosNamespace.adapter.rooms.get(roomNameMesa)?.size || 0;
          mozosNamespace.to(roomNameMesa).emit('plato-actualizado', eventData);
        } else {
          mozosClients = mozosNamespace.sockets.size;
          mozosNamespace.emit('plato-actualizado', eventData);
        }
      }

      const totalClients = cocinaClients + mozosClients;
      
      logger.info('FASE2: Plato actualizado granular emitido', {
        comandaId: comandaId.toString(),
        platoId: platoId.toString(),
        estadoAnterior: estadoAnterior || 'N/A',
        nuevoEstado: nuevoEstado,
        roomNameCocina,
        roomNameMesa: roomNameMesa || 'todos',
        cocinaClients,
        mozosClients,
        totalClients,
        payloadSize: JSON.stringify(eventData).length,
        timestamp
      });

      console.log(`FASE2: Plato ${platoId} → estado ${nuevoEstado} → ${totalClients} clientes notificados`);
    } catch (error) {
      logger.error('FASE2: Error al emitir plato-actualizado granular', {
        error: error.message,
        stack: error.stack,
        datos
      });
    }
    */
  };

  /**
   * Emitir evento de comanda eliminada a cocina y mozos
   */
  global.emitComandaEliminada = async (comandaId) => {
    try {
      const comanda = await comandaModel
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
        })
        .populate('eliminadaPor', 'name')
        .populate('platos.eliminadoPor', 'name')
        .populate('historialPlatos.usuario', 'name');

      if (!comanda) {
        logger.warn('Comanda no encontrada para emitir evento de eliminación');
        return;
      }

      const fecha = moment(comanda.createdAt).tz("America/Lima").format('YYYY-MM-DD');
      const roomName = `fecha-${fecha}`;
      const timestamp = moment().tz('America/Lima').toISOString();

      const { ticketAnulacionPayload } = require('../utils/comandasNumbers');
      const ticketAnulacion = ticketAnulacionPayload(comanda, {
        usuario: comanda.eliminadaPorNombre || comanda.eliminadaPor?.name,
        motivo: comanda.motivoEliminacion,
        hora: comanda.fechaEliminacion,
      });

      // Emitir a cocina (room por fecha) - IMPORTANTE: La comanda eliminada debe desaparecer
      cocinaNamespace.to(roomName).emit('comanda-eliminada', {
        comandaId: comandaId,
        comanda: comanda,
        ticketAnulacion,
        socketId: 'server',
        timestamp: timestamp
      });

      // Emitir a mozos (room por mesa) - IMPORTANTE: Notificar a los mozos de la mesa
      const mesaId = comanda.mesas?._id || comanda.mesas;
      if (mesaId && mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.to(`mesa-${mesaId}`).emit('comanda-eliminada', {
          comandaId: comandaId,
          comanda: comanda,
          ticketAnulacion,
          socketId: 'server',
          timestamp: timestamp
        });
      }

      // Emitir a admin (comandas, reportes, mozos, cocineros, dashboard)
      if (adminNamespace && adminNamespace.sockets) {
        const eventData = {
          comandaId: comandaId,
          comanda: comanda,
          ticketAnulacion,
          comandaNumber: comanda.comandaNumber,
          numMesa: comanda.mesas?.nummesa || comanda.mesaNumero || null,
          socketId: 'server',
          timestamp: timestamp
        };
        adminNamespace.emit('comanda-eliminada', eventData);
        adminNamespace.emit('reportes:comanda-eliminada', eventData);
        adminNamespace.to('dashboard-mozos').emit('rendimiento-mozo-actualizado', {
          tipo: 'comanda-eliminada',
          comandaId,
          timestamp
        });
        adminNamespace.to('dashboard-cocineros').emit('rendimiento-cocinero-actualizado', {
          tipo: 'comanda-eliminada',
          comandaId,
          timestamp
        });
      }

      avisarInventarioPorVenta();
      logger.info('Evento comanda-eliminada emitido', {
        comandaNumber: comanda.comandaNumber,
        comandaId: comandaId,
        roomName,
        mesaId: mesaId,
        timestamp,
        cocinaConnected: cocinaNamespace?.sockets?.size || 0,
        mozosConnected: mozosNamespace?.sockets?.size || 0,
        adminsConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir comanda-eliminada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento cuando se actualiza un plato del menú (tipo/categoría) para que mozos y cocina refresquen listas
   * @param {Object} plato - Documento plato (puede ser lean o mongoose doc)
   */
  global.emitPlatoMenuActualizado = async (plato, op, extra) => {
    try {
      const opNorm = String(op || 'upsert').toLowerCase();
      const timestamp = moment().tz('America/Lima').toISOString();
      const extraSafe = extra && typeof extra === 'object' ? extra : {};
      let eventData;
      if (opNorm === 'invalidate') {
        eventData = {
          plato: null,
          op: 'invalidate',
          socketId: 'server',
          timestamp
        };
      } else if (opNorm === 'orden') {
        eventData = {
          plato: null,
          op: 'orden',
          items: Array.isArray(extraSafe.items) ? extraSafe.items : [],
          socketId: 'server',
          timestamp
        };
      } else if (opNorm === 'delete') {
        const raw = plato && plato.toObject ? plato.toObject() : plato;
        if (!raw || (raw._id == null && raw.id == null)) {
          logger.warn('emitPlatoMenuActualizado: delete sin id');
          return;
        }
        eventData = {
          plato: { _id: raw._id, id: raw.id },
          op: 'delete',
          socketId: 'server',
          timestamp
        };
      } else {
        const carta = toCartaMozo(plato);
        if (!carta || carta._id == null) {
          logger.warn('emitPlatoMenuActualizado: plato inválido');
          return;
        }
        eventData = {
          plato: carta,
          op: 'upsert',
          socketId: 'server',
          timestamp
        };
      }
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.emit('plato-menu-actualizado', eventData);
      }
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('plato-menu-actualizado', eventData);
      }
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('plato-menu-actualizado', eventData);
      }
      logger.info('Evento plato-menu-actualizado emitido', {
        op: eventData.op,
        platoId: eventData.plato?.id || eventData.plato?._id,
        tipo: eventData.plato?.tipo,
        cocinaConnected: cocinaNamespace?.sockets?.size || 0,
        mozosConnected: mozosNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir plato-menu-actualizado', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de mesa actualizada a mozos
   */
  global.emitMesaActualizada = async (mesaId) => {
    try {
      const mesa = await mesasModel.findById(mesaId).populate('area');
      if (!mesa) {
        logger.warn('Mesa no encontrada para emitir evento');
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      // Emitir a mozos (todos los mozos conectados) - Datos completos populados
      // Validar que el namespace existe antes de emitir
      const plain = typeof mesa.toObject === 'function' ? mesa.toObject() : mesa;

      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('mesa-actualizada', {
          mesaId: String(mesaId),
          mesa: plain,
          socketId: 'server',
          timestamp: timestamp
        });
      }

      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.emit('mesa-actualizada', {
          mesaId: String(mesaId),
          mesa: plain,
          socketId: 'server',
          timestamp: timestamp
        });
      }

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('mesa-actualizada', {
          mesaId: String(mesaId),
          mesa: plain,
          socketId: 'server',
          timestamp: timestamp
        });
      }

      logger.info('Evento mesa-actualizada emitido', {
        mesaId: mesa._id,
        numMesa: mesa.nummesa,
        estado: mesa.estado,
        timestamp,
        mozosConnected: mozosNamespace?.sockets?.size || 0,
        cocinaConnected: cocinaNamespace?.sockets?.size || 0,
        adminsConnected: adminNamespace?.sockets?.size || 0
      });

      // Al liberar / pasar a pagado: refrescar rendimiento en vivo (comandas salen del ciclo)
      const estadoMesa = String(mesa.estado || '').toLowerCase();
      if (global.emitRendimientoMozoActualizado && (estadoMesa === 'libre' || estadoMesa === 'pagado')) {
        global.emitRendimientoMozoActualizado({
          tipo: 'mesa_liberada',
          mesaId: mesa._id,
          estadoMesa
        });
      }
    } catch (error) {
      logger.error('Error al emitir mesa-actualizada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de mapa de mesas actualizado
   * Se emite cuando el admin guarda cambios en el editor de mapa
   * @param {String} areaId - ID del área cuyo mapa fue actualizado
   */
  global.emitMapaActualizado = async (areaId) => {
    try {
      if (!areaId) {
        logger.warn('emitMapaActualizado: areaId no proporcionado');
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        areaId: areaId?.toString(),
        timestamp: timestamp
      };

      // Emitir a namespace mozos para que recarguen el mapa
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('mapa-actualizado', eventData);
        logger.debug('Evento mapa-actualizado emitido a mozos', {
          areaId,
          mozosConnected: mozosNamespace.sockets.size
        });
      }

      // Emitir a namespace admin para que el dashboard se actualice
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('mapa-actualizado', eventData);
        logger.debug('Evento mapa-actualizado emitido a admin', {
          areaId,
          adminConnected: adminNamespace?.sockets?.size || 0
        });
      }

      logger.info('Evento mapa-actualizado emitido', {
        areaId,
        timestamp,
        mozosConnected: mozosNamespace?.sockets?.size || 0,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir mapa-actualizado', {
        error: error.message,
        stack: error.stack,
        areaId
      });
    }
  };

  /**
   * Catálogo de mesas/áreas cambió (admin: areas.html, mesas.html).
   * Los mozos deben refetch GET /mesas y GET /areas.
   */
  global.emitCatalogoMesasAreasActualizado = async (opts = {}) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();
      const eventData = {
        timestamp,
        razon: opts.razon || null
      };

      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('catalogo-mesas-areas-actualizado', eventData);
        logger.debug('Evento catalogo-mesas-areas-actualizado emitido a mozos', {
          razon: eventData.razon,
          mozosConnected: mozosNamespace.sockets.size
        });
      }

      logger.info('Evento catalogo-mesas-areas-actualizado emitido', {
        razon: eventData.razon,
        timestamp,
        mozosConnected: mozosNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir catalogo-mesas-areas-actualizado', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de comanda revertida a cocina y mozos
   * CRÍTICO: Este evento soluciona el problema de desincronización cuando cocina revierte una comanda
   * ESTÁNDAR INDUSTRIA: Usa Rooms por mesa para notificar solo a mozos relevantes
   */
  global.emitComandaRevertida = async (comanda, mesa) => {
    try {
      // Si comanda es un ID, obtener la comanda completa
      let comandaCompleta = comanda;
      if (typeof comanda === 'string' || (comanda && comanda._id && !comanda.mesas)) {
        const comandaId = typeof comanda === 'string' ? comanda : comanda._id;
        comandaCompleta = await comandaModel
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
      }

      if (!comandaCompleta) {
        logger.warn('Comanda no encontrada para emitir evento de reversión');
        return;
      }

      // Obtener mesa si no se proporcionó
      let mesaActualizada = mesa;
      if (!mesaActualizada) {
        const mesaId = comandaCompleta.mesas?._id || comandaCompleta.mesas;
        if (mesaId) {
          mesaActualizada = await mesasModel.findById(mesaId).populate('area');
        }
      }

      const fecha = moment(comandaCompleta.createdAt).tz("America/Lima").format('YYYY-MM-DD');
      const roomNameCocina = `fecha-${fecha}`;
      const mesaId = mesaActualizada?._id || comandaCompleta.mesas?._id || comandaCompleta.mesas;
      const roomNameMesa = mesaId ? `mesa-${mesaId}` : null;
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        comandaId: comandaCompleta._id,
        comanda: comandaCompleta,
        mesa: mesaActualizada ? {
          _id: mesaActualizada._id,
          nummesa: mesaActualizada.nummesa,
          estado: mesaActualizada.estado,
          area: mesaActualizada.area
        } : null,
        socketId: 'server',
        timestamp: timestamp
      };

      // Emitir a cocina (room por fecha)
      cocinaNamespace.to(roomNameCocina).emit('comanda-revertida', eventData);

      // 🔥 ESTÁNDAR INDUSTRIA: Emitir a ROOM específico de la mesa (solo mozos de esa mesa)
      // Validar que el namespace existe antes de emitir
      if (mozosNamespace && mozosNamespace.sockets) {
        if (roomNameMesa) {
          mozosNamespace.to(roomNameMesa).emit('comanda-revertida', eventData);
          logger.info('Evento comanda-revertida emitido a room', {
            comandaNumber: comandaCompleta.comandaNumber || comandaCompleta._id,
            status: comandaCompleta.status,
            roomNameCocina,
            roomNameMesa,
            numMesa: mesaActualizada?.nummesa,
            estadoMesa: mesaActualizada?.estado,
            timestamp,
            mozosInRoom: mozosNamespace.adapter.rooms.get(roomNameMesa)?.size || 0
          });
        } else {
          // Fallback: emitir a todos los mozos si no hay mesaId
          mozosNamespace.emit('comanda-revertida', eventData);
          logger.info('Evento comanda-revertida emitido (fallback)', {
            comandaNumber: comandaCompleta.comandaNumber || comandaCompleta._id,
            roomNameCocina,
            timestamp,
            mozosConnected: mozosNamespace.sockets.size
          });
        }
      }
    } catch (error) {
      logger.error('Error al emitir comanda-revertida', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento cuando un plato es marcado como entregado
   * @param {String} comandaId - ID de la comanda
   * @param {String|Number} platoId - ID del plato
   * @param {String} platoNombre - Nombre del plato
   * @param {String} estadoAnterior - Estado anterior del plato
   */
  global.emitPlatoEntregado = async (comandaId, platoId, platoNombre, estadoAnterior = 'recoger') => {
    try {
      const comanda = await comandaModel.findById(comandaId)
        .populate('mozos')
        .populate('mesas')
        .populate('platos.plato');
      
      if (!comanda) {
        logger.warn('Comanda no encontrada para emitir evento plato-entregado', { comandaId });
        return;
      }
      
      const evento = {
        comandaId,
        comandaNumber: comanda.comandaNumber,
        platoId,
        platoNombre,
        estadoAnterior,
        estadoNuevo: 'entregado',
        mozoId: comanda.mozos?._id || comanda.mozos,
        mozoNombre: comanda.mozos?.name || 'Desconocido',
        mesaId: comanda.mesas?._id || comanda.mesas,
        mesaNumero: comanda.mesas?.nummesa || 'N/A',
        timestamp: moment().tz('America/Lima').toISOString(),
        comanda,
        mesa: comanda.mesas || null
      };
      
      // Emitir a namespace mozos (room de mesa si existe)
      const mesaId = comanda.mesas?._id || comanda.mesas;
      if (mesaId && mozosNamespace && mozosNamespace.sockets) {
        const roomNameMesa = `mesa-${mesaId}`;
        mozosNamespace.to(roomNameMesa).emit('plato-entregado', evento);
        logger.debug('Evento plato-entregado emitido a room de mesa', {
          comandaId,
          platoId,
          mesaId,
          roomNameMesa
        });
      } else if (mozosNamespace && mozosNamespace.sockets) {
        // Fallback: emitir a todos los mozos
        mozosNamespace.emit('plato-entregado', evento);
      }
      
      // Emitir a namespace cocina (para estadísticas)
      const fecha = moment(comanda.createdAt).tz("America/Lima").format('YYYY-MM-DD');
      const roomNameCocina = `fecha-${fecha}`;
      cocinaNamespace.to(roomNameCocina).emit('plato-entregado', evento);
      
      logger.info('Evento plato-entregado emitido', {
        comandaId,
        comandaNumber: comanda.comandaNumber,
        platoId,
        platoNombre,
        mesaId
      });
    } catch (error) {
      logger.error('Error al emitir plato-entregado', {
        error: error.message,
        stack: error.stack,
        comandaId,
        platoId
      });
    }
  };

  // Enviar estado de socket cada 30 segundos
  const statusInterval = setInterval(() => {
    const timestamp = moment().tz('America/Lima').toISOString();
    
    cocinaNamespace.emit('socket-status', {
      connected: true,
      socketId: 'server',
      timestamp: timestamp
    });
    
    mozosNamespace.emit('socket-status', {
      connected: true,
      socketId: 'server',
      timestamp: timestamp
    });

    adminNamespace.emit('socket-status', {
      connected: true,
      socketId: 'server',
      timestamp: timestamp
    });
  }, 30000); // Cada 30 segundos

  // Limpiar intervalo al cerrar (opcional, pero buena práctica)
  process.on('SIGINT', () => {
    clearInterval(statusInterval);
  });

  // ========== FUNCIONES PARA EMITIR EVENTOS DE REPORTES ==========

  /**
   * Emitir evento cuando se crea un boucher (afecta reportes de ventas)
   * @param {Object} boucher - Boucher creado
   */
  global.emitReporteBoucherNuevo = async (boucher) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        avisarInventarioPorVenta();
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();
      const fechaPago = moment(boucher.fechaPago || new Date()).tz('America/Lima').format('YYYY-MM-DD');

      // Payload mínimo para reportes (optimizado)
      const eventData = {
        boucherId: boucher._id?.toString() || boucher._id,
        boucherNumber: boucher.boucherNumber,
        monto: boucher.total || 0,
        subtotal: boucher.subtotal || 0,
        igv: boucher.igv || 0,
        fecha: fechaPago,
        fechaPago: boucher.fechaPago,
        numMesa: boucher.numMesa || boucher.mesa?.nummesa,
        mozoId: boucher.mozo?._id?.toString() || boucher.mozo?.toString() || boucher.mozo,
        nombreMozo: boucher.nombreMozo || boucher.mozo?.name || 'Desconocido',
        cantidadPlatos: boucher.platos?.length || 0,
        platos: (boucher.platos || []).map(p => ({
          nombre: p.nombre || 'Plato desconocido',
          cantidad: p.cantidad || 0,
          precio: p.precio || 0,
          subtotal: p.subtotal || 0
        })),
        timestamp: timestamp
      };

      adminNamespace.emit('reportes:boucher-nuevo', eventData);
      avisarInventarioPorVenta();

      logger.info('Evento reportes:boucher-nuevo emitido', {
        boucherNumber: boucher.boucherNumber,
        monto: eventData.monto,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reportes:boucher-nuevo', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento cuando se crea una comanda (afecta reportes de comandas)
   * @param {Object} comanda - Comanda creada
   */
  global.emitReporteComandaNueva = async (comanda) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        avisarInventarioPorVenta();
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();
      const fechaCreacion = moment(comanda.createdAt || new Date()).tz('America/Lima').format('YYYY-MM-DD');

      // Payload mínimo para reportes
      const eventData = {
        comandaId: comanda._id?.toString() || comanda._id,
        comandaNumber: comanda.comandaNumber,
        fecha: fechaCreacion,
        fechaCreacion: comanda.createdAt,
        numMesa: comanda.mesas?.nummesa || comanda.mesas?.numMesa,
        mozoId: comanda.mozos?._id?.toString() || comanda.mozos?.toString() || comanda.mozos,
        nombreMozo: comanda.mozos?.name || 'Desconocido',
        cantidadPlatos: comanda.platos?.length || 0,
        platos: (comanda.platos || []).map(p => ({
          nombre: p.plato?.nombre || 'Plato desconocido',
          cantidad: p.cantidad || 1,
          estado: p.estado || 'pedido'
        })),
        timestamp: timestamp
      };

      adminNamespace.emit('reportes:comanda-nueva', eventData);
      avisarInventarioPorVenta();

      logger.info('Evento reportes:comanda-nueva emitido', {
        comandaNumber: comanda.comandaNumber,
        cantidadPlatos: eventData.cantidadPlatos,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reportes:comanda-nueva', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento cuando un plato cambia a estado "listo" (entregado)
   * @param {String} comandaId - ID de la comanda
   * @param {String|Number} platoId - ID del plato
   * @param {String} nombrePlato - Nombre del plato
   * @param {Number} precio - Precio del plato
   */
  global.emitReportePlatoListo = async (comandaId, platoId, nombrePlato, precio) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        return; // No hay clientes admin conectados
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        comandaId: comandaId?.toString() || comandaId,
        platoId: platoId?.toString() || platoId,
        nombre: nombrePlato || 'Plato desconocido',
        precio: precio || 0,
        estado: 'entregado',
        timestamp: timestamp
      };

      adminNamespace.emit('reportes:plato-listo', eventData);

      logger.debug('Evento reportes:plato-listo emitido', {
        comandaId: eventData.comandaId,
        platoId: eventData.platoId,
        nombre: eventData.nombre,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reportes:plato-listo', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de plato anulado por cocina
   * @param {String} comandaId - ID de la comanda
   * @param {Object} platoData - Datos del plato anulado
   */
  global.emitPlatoAnulado = async (comandaId, platoData) => {
    try {
      const comanda = await comandaModel
        .findById(comandaId)
        .populate('mozos')
        .populate({ path: 'mesas', populate: { path: 'area' } })
        .populate('cliente')
        .populate('platos.plato');

      if (!comanda) {
        logger.warn('Comanda no encontrada para emitir evento plato-anulado');
        return;
      }

      const fecha = moment(comanda.createdAt).tz("America/Lima").format('YYYY-MM-DD');
      const roomNameCocina = `fecha-${fecha}`;
      const mesaId = comanda.mesas?._id || comanda.mesas;
      const roomNameMesa = mesaId ? `mesa-${mesaId}` : null;
      const timestamp = moment().tz('America/Lima').toISOString();

      const platosActivos = comanda.platos.filter(p => !p.anulado && !p.eliminado);
      const platosAnulados = comanda.platos.filter(p => p.anulado);
      const platosEliminados = comanda.platos.filter(p => p.eliminado);

      const eventData = {
        comandaId: comandaId.toString(),
        comanda: comanda,
        platoAnulado: platoData,
        auditoria: {
          activos: platosActivos.length,
          anulados: platosAnulados.length,
          eliminados: platosEliminados.length
        },
        socketId: 'server',
        timestamp: timestamp
      };

      // Emitir a cocina (room por fecha)
      cocinaNamespace.to(roomNameCocina).emit('plato-anulado', eventData);
      logger.debug('Evento plato-anulado emitido a cocina', {
        comandaId: comandaId.toString(),
        roomNameCocina,
        platoNombre: platoData?.nombre
      });

      // Emitir a mozos de la mesa específica
      if (roomNameMesa && mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.to(roomNameMesa).emit('plato-anulado', eventData);
        logger.debug('Evento plato-anulado emitido a mozos', {
          comandaId: comandaId.toString(),
          roomNameMesa,
          platoNombre: platoData?.nombre
        });
      }

      logger.info('Evento plato-anulado emitido', {
        comandaNumber: comanda.comandaNumber,
        platoNombre: platoData?.nombre,
        motivo: platoData?.motivo,
        roomNameCocina,
        roomNameMesa: roomNameMesa || 'todos'
      });
      avisarInventarioPorVenta();
    } catch (error) {
      logger.error('Error al emitir plato-anulado', {
        error: error.message,
        stack: error.stack,
        comandaId
      });
    }
  };

  /**
   * Emitir evento de comanda completamente anulada por cocina
   * @param {String} comandaId - ID de la comanda
   * @param {String} motivoGeneral - Motivo de la anulación
   */
  global.emitComandaAnulada = async (comandaId, motivoGeneral) => {
    try {
      const comanda = await comandaModel
        .findById(comandaId)
        .populate('mozos')
        .populate({ path: 'mesas', populate: { path: 'area' } })
        .populate('cliente')
        .populate('platos.plato');

      if (!comanda) {
        logger.warn('Comanda no encontrada para emitir evento comanda-anulada');
        return;
      }

      const fecha = moment(comanda.createdAt).tz("America/Lima").format('YYYY-MM-DD');
      const roomNameCocina = `fecha-${fecha}`;
      const mesaId = comanda.mesas?._id || comanda.mesas;
      const roomNameMesa = mesaId ? `mesa-${mesaId}` : null;
      const timestamp = moment().tz('America/Lima').toISOString();

      // Preparar lista de platos anulados para el evento
      const platosAnulados = comanda.platos
        .filter(p => p.anulado)
        .map((p, idx) => ({
          nombre: p.plato?.nombre || 'Plato desconocido',
          cantidad: comanda.cantidades?.[idx] || 1,
          motivo: p.anuladoRazon,
          estadoAlAnular: p.estadoAlAnular
        }));

      // Calcular total anulado
      const totalAnulado = comanda.platos
        .filter(p => p.anulado)
        .reduce((sum, p, idx) => {
          const precio = p.plato?.precio || 0;
          const cantidad = comanda.cantidades?.[idx] || 1;
          return sum + (precio * cantidad);
        }, 0);

      const eventData = {
        comandaId: comandaId.toString(),
        comanda: comanda,
        platosAnulados: platosAnulados,
        motivoGeneral: motivoGeneral,
        totalAnulado: totalAnulado,
        mesaId: mesaId,
        numMesa: comanda.mesas?.nummesa,
        comandaNumber: comanda.comandaNumber,
        numeroComandaDia: comanda.numeroComandaDia ?? null,
        numeroComandaMozo: comanda.numeroComandaMozo ?? null,
        socketId: 'server',
        timestamp: timestamp
      };

      // Emitir a cocina (room por fecha)
      cocinaNamespace.to(roomNameCocina).emit('comanda-anulada', eventData);
      logger.debug('Evento comanda-anulada emitido a cocina', {
        comandaId: comandaId.toString(),
        roomNameCocina,
        comandaNumber: comanda.comandaNumber
      });

      // Emitir a mozos de la mesa específica
      if (roomNameMesa && mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.to(roomNameMesa).emit('comanda-anulada', eventData);
        logger.debug('Evento comanda-anulada emitido a mozos', {
          comandaId: comandaId.toString(),
          roomNameMesa,
          comandaNumber: comanda.comandaNumber
        });
      }

      logger.info('Evento comanda-anulada emitido', {
        comandaNumber: comanda.comandaNumber,
        totalAnulado,
        cantidadPlatos: platosAnulados.length,
        motivoGeneral,
        roomNameCocina,
        roomNameMesa: roomNameMesa || 'todos'
      });
      avisarInventarioPorVenta();
    } catch (error) {
      logger.error('Error al emitir comanda-anulada', {
        error: error.message,
        stack: error.stack,
        comandaId
      });
    }
  };

  logger.info('Eventos Socket.io configurados correctamente', {
    namespaces: ['/cocina', '/mozos', '/admin']
  });

  // ========== FUNCIONES PARA EMITIR NOTIFICACIONES ==========

  /**
   * Emitir nueva notificación al namespace admin
   * @param {Object} notificacion - Notificación creada
   */
  global.emitNotificacion = async (notificacion) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      adminNamespace.emit('nueva-notificacion', {
        ...notificacion,
        timestamp
      });

      logger.debug('Evento nueva-notificacion emitido', {
        notificacionId: notificacion._id?.toString(),
        tipo: notificacion.tipo,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir notificación', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de roles actualizados al namespace admin
   * @param {String} mozoId - ID del mozo actualizado
   * @param {String} tipo - Tipo de cambio: 'asignacion', 'actualizacion', 'reset'
   */
  global.emitRolesActualizados = async (mozoId, tipo = 'actualizacion') => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        mozoId: mozoId?.toString(),
        tipo: tipo,
        timestamp: timestamp
      };

      adminNamespace.emit('roles-actualizados', eventData);

      logger.info('Evento roles-actualizados emitido', {
        mozoId,
        tipo,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir roles-actualizados', {
        error: error.message,
        stack: error.stack,
        mozoId
      });
    }
  };

  // ========== FUNCIONES PARA EMITIR EVENTOS DE JUNTAR/SEPARAR MESAS ==========

  /**
   * Emitir evento cuando se juntan mesas
   * @param {Object} mesaPrincipal - Mesa principal del grupo
   * @param {Array} mesasSecundarias - Array de mesas secundarias
   * @param {String} mozoId - ID del mozo que ejecutó la acción
   */
  global.emitMesasJuntadas = async (mesaPrincipal, mesasSecundarias, mozoId) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        mesaPrincipal: mesaPrincipal,
        mesasSecundarias: mesasSecundarias,
        mozoId: mozoId?.toString(),
        totalMesas: 1 + (mesasSecundarias?.length || 0),
        timestamp: timestamp
      };

      // Emitir a namespace mozos (todos los mozos conectados)
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('mesas-juntadas', eventData);
        logger.debug('Evento mesas-juntadas emitido a mozos', {
          mesaPrincipal: mesaPrincipal?.nummesa,
          totalMesas: eventData.totalMesas,
          mozosConnected: mozosNamespace.sockets.size
        });
      }

      // Emitir a namespace admin para el dashboard
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('mesas-juntadas', eventData);
        logger.debug('Evento mesas-juntadas emitido a admin', {
          mesaPrincipal: mesaPrincipal?.nummesa,
          adminConnected: adminNamespace?.sockets?.size || 0
        });
      }

      // Emitir a namespace cocina para que sepan el estado
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.emit('mesas-juntadas', eventData);
      }

      logger.info('Evento mesas-juntadas emitido', {
        mesaPrincipal: mesaPrincipal?.nummesa,
        mesasSecundarias: mesasSecundarias?.map(m => m.nummesa),
        mozoId,
        totalMesas: eventData.totalMesas
      });
    } catch (error) {
      logger.error('Error al emitir mesas-juntadas', {
        error: error.message,
        stack: error.stack,
        mesaPrincipal: mesaPrincipal?._id
      });
    }
  };

  /**
   * Emitir evento cuando se separan mesas
   * @param {Object} mesaPrincipal - Mesa principal que se separa
   * @param {Array} mesasSecundarias - Array de mesas secundarias liberadas
   * @param {String} mozoId - ID del mozo que ejecutó la acción
   */
  global.emitMesasSeparadas = async (mesaPrincipal, mesasSecundarias, mozoId) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        mesaPrincipal: mesaPrincipal,
        mesasSecundarias: mesasSecundarias,
        mozoId: mozoId?.toString(),
        totalMesasLiberadas: (mesasSecundarias?.length || 0),
        timestamp: timestamp
      };

      // Emitir a namespace mozos
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('mesas-separadas', eventData);
        logger.debug('Evento mesas-separadas emitido a mozos', {
          mesaPrincipal: mesaPrincipal?.nummesa,
          mesasLiberadas: eventData.totalMesasLiberadas,
          mozosConnected: mozosNamespace.sockets.size
        });
      }

      // Emitir a namespace admin
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('mesas-separadas', eventData);
        logger.debug('Evento mesas-separadas emitido a admin', {
          mesaPrincipal: mesaPrincipal?.nummesa,
          adminConnected: adminNamespace?.sockets?.size || 0
        });
      }

      // Emitir a namespace cocina
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.emit('mesas-separadas', eventData);
      }

      logger.info('Evento mesas-separadas emitido', {
        mesaPrincipal: mesaPrincipal?.nummesa,
        mesasSecundarias: mesasSecundarias?.map(m => m.nummesa),
        mozoId,
        totalMesasLiberadas: eventData.totalMesasLiberadas
      });
    } catch (error) {
      logger.error('Error al emitir mesas-separadas', {
        error: error.message,
        stack: error.stack,
        mesaPrincipal: mesaPrincipal?._id
      });
    }
  };

  /**
   * Emitir evento de configuración de cocinero actualizada
   * Se emite cuando un admin cambia la configuración KDS de un cocinero
   * Si el cocinero está conectado, recibirá la actualización en tiempo real
   * 
   * TEMA 1: Ahora emite a la room específica del cocinero (cocinero-<id>)
   * para garantizar que solo el cocinero afectado reciba su configuración
   * 
   * @param {String} cocineroId - ID del usuario/cocinero
   * @param {Object} cambios - Campos actualizados
   */
  global.emitConfigCocineroActualizada = async (cocineroId, cambios = {}) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        cocineroId: cocineroId?.toString(),
        cambios: cambios,
        timestamp: timestamp
      };

      // Emitir al namespace admin para que el dashboard se actualice
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('config-cocinero-actualizada', eventData);
        logger.debug('Evento config-cocinero-actualizada emitido a admin', {
          cocineroId,
          adminConnected: adminNamespace?.sockets?.size || 0
        });
      }

      // TEMA 1: Emitir a la room específica del cocinero en el namespace cocina
      // Esto garantiza que solo el cocinero afectado reciba su configuración
      if (cocinaNamespace && cocinaNamespace.sockets && cocineroId) {
        const roomName = `cocinero-${cocineroId}`;
        const clientsInRoom = cocinaNamespace.adapter.rooms.get(roomName)?.size || 0;
        
        cocinaNamespace.to(roomName).emit('config-cocinero-actualizada', eventData);
        
        logger.info('Evento config-cocinero-actualizada emitido a room específica', {
          cocineroId,
          roomName,
          clientsInRoom,
          camposActualizados: Object.keys(cambios),
          timestamp
        });
      }
    } catch (error) {
      logger.error('Error al emitir config-cocinero-actualizada', {
        error: error.message,
        stack: error.stack,
        cocineroId
      });
    }
  };

  /**
   * Personalización Ver Cocina de un monitor despegado (2–9).
   * Broadcast a /cocina: las TVs del Hub y las ventanas kiosk aplican el diseño.
   */
  global.emitMonitorConfigVisual = (numeroPantalla, config) => {
    try {
      const eventData = {
        numeroPantalla: Number(numeroPantalla),
        config: config || null,
        timestamp: moment().tz('America/Lima').toISOString(),
      };
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.emit('monitor-config-visual', eventData);
      }
    } catch (error) {
      logger.error('Error al emitir monitor-config-visual', {
        error: error.message,
        numeroPantalla,
      });
    }
  };

  /**
   * Permisos/rol de un usuario cambiaron (Roles o Usuarios).
   * App Cocina aplica el payload y renueva el JWT sin relogin ni reinicio.
   */
  global.emitPermisosActualizados = (payload = {}) => {
    try {
      const usuarioId = payload.usuarioId != null ? String(payload.usuarioId) : '';
      const mozoId = payload.mozoId != null ? String(payload.mozoId) : '';
      const eventData = {
        usuarioId: usuarioId || undefined,
        mozoId: mozoId || undefined,
        rol: payload.rol,
        permisos: Array.isArray(payload.permisos) ? payload.permisos : [],
        reglas: Array.isArray(payload.reglas) ? payload.reglas : [],
        timestamp: moment().tz('America/Lima').toISOString()
      };

      if (cocinaNamespace && cocinaNamespace.sockets) {
        const rooms = new Set();
        if (usuarioId) rooms.add(`cocinero-${usuarioId}`);
        if (mozoId && `cocinero-${mozoId}` !== `cocinero-${usuarioId}`) {
          rooms.add(`cocinero-${mozoId}`);
        }
        for (const roomName of rooms) {
          cocinaNamespace.to(roomName).emit('permisos-actualizados', eventData);
        }
        cocinaNamespace.emit('permisos-actualizados', eventData);
      }
    } catch (error) {
      logger.error('Error al emitir permisos-actualizados', {
        error: error.message,
        usuarioId: payload.usuarioId
      });
    }
  };

  // ========== TEMA 4: EVENTOS DE PROCESAMIENTO CON IDENTIFICACIÓN DE COCINERO ==========

  const emitProcesamientoToMesaMozos = async (eventName, comandaId, eventData) => {
    try {
      // PLAN GUARNICIONES_SEPARADAS v1.1.1 §9.3.1: el mozo solo se entera del
      // plato principal. Los eventos de guarnición (tipo='guarnicion') no se
      // emiten al namespace /mozos ni a la room mesa-{id}.
      if (eventData && eventData.tipo === 'guarnicion') return;
      if (!mozosNamespace?.sockets || !comandaId) return;
      const comanda = await comandaModel.findById(comandaId).select('mesas').lean();
      const mesaId = comanda?.mesas?._id || comanda?.mesas;
      if (mesaId) {
        mozosNamespace.to(`mesa-${mesaId}`).emit(eventName, eventData);
      }
    } catch (error) {
      logger.error(`Error al emitir ${eventName} a mozos`, { error: error.message, comandaId });
    }
  };

  /**
   * Emitir evento cuando un cocinero toma un plato
   * @param {String} comandaId - ID de la comanda
   * @param {String} platoId - ID del plato
   * @param {Object} cocinero - Info del cocinero { cocineroId, nombre, alias }
   */
  global.emitPlatoProcesando = async (comandaId, platoId, cocinero, opts = {}) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();
      const fechaHoy = moment().tz('America/Lima').format('YYYY-MM-DD');
      const rooms = new Set([`fecha-${fechaHoy}`]);

      // También emitir a la room del día de creación (comandas atrasadas)
      try {
        const meta = await comandaModel.findById(comandaId).select('createdAt').lean();
        if (meta?.createdAt) {
          const fechaComanda = moment(meta.createdAt).tz('America/Lima').format('YYYY-MM-DD');
          rooms.add(`fecha-${fechaComanda}`);
        }
      } catch (_) { /* no bloquear emit */ }

      const cocineroConTiempo = cocinero
        ? { ...cocinero, timestamp: cocinero.timestamp || timestamp }
        : cocinero;
      const eventData = {
        comandaId: comandaId?.toString(),
        platoId: platoId?.toString(),
        cocinero: cocineroConTiempo,
        procesandoPor: cocineroConTiempo,
        timestamp
      };

      // PLAN GUARNICIONES_SEPARADAS v1.1: si el trabajo es una guarnición,
      // incluir complementoId y tipo para que el cliente parchee el subdoc,
      // no el procesandoPor del plato padre.
      if (opts && (opts.complementoId || (Array.isArray(opts.complementoIds) && opts.complementoIds.length))) {
        const ids = Array.isArray(opts.complementoIds)
          ? opts.complementoIds.filter(Boolean).map(String)
          : [];
        eventData.complementoId = String(opts.complementoId || ids[0] || '');
        if (ids.length) eventData.complementoIds = ids;
        eventData.tipo = opts.tipo || 'guarnicion';
        if (opts.estadoCocina) eventData.estadoCocina = opts.estadoCocina;
      }

      for (const roomName of rooms) {
        cocinaNamespace.to(roomName).emit('plato-procesando', eventData);
      }
      await emitProcesamientoToMesaMozos('plato-procesando', comandaId, eventData);

      // Panel admin (mozos.html modal Ver completo): cocinero asignado en tiempo real
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('plato-procesando', eventData);
        adminNamespace.to('dashboard-mozos').emit('plato-procesando', eventData);
      }
      if (global.emitRendimientoMozoActualizado) {
        global.emitRendimientoMozoActualizado({
          tipo: 'plato_tomado',
          comandaId,
          platoId,
          cocineroId: cocinero?.cocineroId
        });
      }

      logger.info('Evento plato-procesando emitido', {
        comandaId,
        platoId,
        cocineroId: cocinero?.cocineroId,
        rooms: [...rooms]
      });
    } catch (error) {
      logger.error('Error al emitir plato-procesando', {
        error: error.message,
        comandaId,
        platoId
      });
    }
  };

  /**
   * Emitir evento cuando un cocinero libera un plato
   */
  global.emitPlatoLiberado = async (comandaId, platoId, cocineroId, opts = {}) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();
      const fecha = moment().tz('America/Lima').format('YYYY-MM-DD');
      const roomName = `fecha-${fecha}`;

      const eventData = {
        comandaId: comandaId?.toString(),
        platoId: platoId?.toString(),
        cocineroId: cocineroId?.toString(),
        timestamp
      };
      // PLAN GUARNICIONES_SEPARADAS v1.1: liberación de guarnición.
      if (opts && (opts.complementoId || (Array.isArray(opts.complementoIds) && opts.complementoIds.length))) {
        const ids = Array.isArray(opts.complementoIds)
          ? opts.complementoIds.filter(Boolean).map(String)
          : [];
        eventData.complementoId = String(opts.complementoId || ids[0] || '');
        if (ids.length) eventData.complementoIds = ids;
        eventData.tipo = opts.tipo || 'guarnicion';
      }

      cocinaNamespace.to(roomName).emit('plato-liberado', eventData);
      await emitProcesamientoToMesaMozos('plato-liberado', comandaId, eventData);

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('plato-liberado', eventData);
        adminNamespace.to('dashboard-mozos').emit('plato-liberado', eventData);
      }
      if (global.emitRendimientoMozoActualizado) {
        global.emitRendimientoMozoActualizado({
          tipo: 'plato_liberado',
          comandaId,
          platoId,
          cocineroId
        });
      }

      logger.info('Evento plato-liberado emitido', { comandaId, platoId, cocineroId });
    } catch (error) {
      logger.error('Error al emitir plato-liberado', { error: error.message });
    }
  };

  /**
   * Emitir evento cuando un cocinero toma una comanda completa
   * v7.4: Ahora incluye la comanda completa con los platos actualizados
   */
  global.emitComandaProcesando = async (comandaId, cocinero, comandaActualizada = null) => {
    try {
      const comanda = comandaActualizada || await comandaModel.findById(comandaId)
        .populate({ path: "platos.plato", select: "nombre precio categoria nombreCocina tipo tipos complementosUnidosAlPlato" });
      if (!comanda) return;

      const timestamp = moment().tz('America/Lima').toISOString();
      const fecha = moment(comanda.createdAt).tz('America/Lima').format('YYYY-MM-DD');
      const roomName = `fecha-${fecha}`;

      const eventData = {
        comandaId: comandaId?.toString(),
        comandaNumber: comanda.comandaNumber,
        cocinero,
        comanda, // Incluir comanda completa con platos actualizados
        timestamp
      };

      cocinaNamespace.to(roomName).emit('comanda-procesando', eventData);
      await emitProcesamientoToMesaMozos('comanda-procesando', comandaId, {
        ...eventData,
        procesandoPor: cocinero
      });

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('comanda-procesando', eventData);
        adminNamespace.to('dashboard-mozos').emit('comanda-procesando', eventData);
      }
      if (global.emitRendimientoMozoActualizado) {
        global.emitRendimientoMozoActualizado({
          tipo: 'comanda_tomada',
          comandaId,
          cocineroId: cocinero?.cocineroId
        });
      }

      logger.info('Evento comanda-procesando emitido', {
        comandaId,
        comandaNumber: comanda.comandaNumber,
        cocineroId: cocinero?.cocineroId,
        roomName
      });
    } catch (error) {
      logger.error('Error al emitir comanda-procesando', { error: error.message });
    }
  };

  /**
   * Emitir evento cuando un cocinero libera una comanda
   * v7.4: Ahora incluye la comanda completa actualizada
   */
  global.emitComandaLiberada = async (comandaId, cocineroId, comandaActualizada = null) => {
    try {
      const comanda = comandaActualizada || await comandaModel.findById(comandaId)
        .populate({ path: "platos.plato", select: "nombre precio categoria nombreCocina tipo tipos complementosUnidosAlPlato" });
      if (!comanda) return;

      const timestamp = moment().tz('America/Lima').toISOString();
      const fecha = moment(comanda.createdAt).tz('America/Lima').format('YYYY-MM-DD');
      const roomName = `fecha-${fecha}`;

      const eventData = {
        comandaId: comandaId?.toString(),
        comandaNumber: comanda.comandaNumber,
        cocineroId: cocineroId?.toString(),
        comanda: comanda, // Incluir comanda completa con platos actualizados
        timestamp
      };

      cocinaNamespace.to(roomName).emit('comanda-liberada', eventData);
      await emitProcesamientoToMesaMozos('comanda-liberada', comandaId, eventData);

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('comanda-liberada', eventData);
        adminNamespace.to('dashboard-cocineros').emit('comanda-liberada', eventData);
      }

      logger.info('Evento comanda-liberada emitido', { comandaId, cocineroId, roomName });
    } catch (error) {
      logger.error('Error al emitir comanda-liberada', { error: error.message });
    }
  };

  /**
   * Emitir evento cuando un cocinero finaliza una comanda completa
   * v7.4: Sistema de 3 estados para Finalizar Comanda
   * v7.5: Ahora también emite a /mozos para actualización en tiempo real
   */
  global.emitComandaFinalizada = async (comandaId, cocinero, comandaActualizada = null) => {
    try {
      const comanda = comandaActualizada || await comandaModel.findById(comandaId)
        .populate({ path: "platos.plato", select: "nombre precio categoria nombreCocina tipo tipos complementosUnidosAlPlato" })
        .populate({ path: "mozos" })
        .populate({ path: "mesas", populate: { path: "area" } })
        .populate({ path: "cliente" });
      if (!comanda) return;

      const timestamp = moment().tz('America/Lima').toISOString();
      const fecha = moment(comanda.createdAt).tz('America/Lima').format('YYYY-MM-DD');
      const roomName = `fecha-${fecha}`;

      const eventData = {
        comandaId: comandaId?.toString(),
        comandaNumber: comanda.comandaNumber,
        cocinero,
        comanda: comanda, // Incluir comanda completa con platos actualizados
        timestamp
      };

      // Emitir a cocina (room por fecha)
      cocinaNamespace.to(roomName).emit('comanda-finalizada', eventData);

      // v7.5: También emitir a mozos para actualización en tiempo real
      // Usar room de la mesa si está disponible, sino broadcast a todos
      const mesaId = comanda.mesas?._id || comanda.mesas;
      if (mesaId && mozosNamespace && mozosNamespace.sockets) {
        const roomNameMesa = `mesa-${mesaId}`;
        mozosNamespace.to(roomNameMesa).emit('comanda-actualizada', {
          comandaId: comandaId?.toString(),
          comanda: comanda,
          tipo: 'comanda-finalizada',
          socketId: 'server',
          timestamp
        });
        logger.debug('Evento comanda-actualizada emitido a room de mozos', {
          comandaId,
          mesaId,
          roomNameMesa
        });
      } else if (mozosNamespace && mozosNamespace.sockets) {
        // Fallback: emitir a todos los mozos si no hay mesa
        mozosNamespace.emit('comanda-actualizada', {
          comandaId: comandaId?.toString(),
          comanda: comanda,
          tipo: 'comanda-finalizada',
          socketId: 'server',
          timestamp
        });
      }

      // Admin dashboard: refrescar En vivo (T. cocina congela, T. mozo arranca en pass)
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('comanda-actualizada', {
          comandaId: comandaId?.toString(),
          comanda,
          tipo: 'comanda-finalizada',
          socketId: 'server',
          timestamp
        });
        adminNamespace.emit('comanda-finalizada', eventData);
        adminNamespace.to('dashboard-cocineros').emit('comanda-finalizada', eventData);
      }
      avisarInventarioPorVenta();
      if (global.emitRendimientoMozoActualizado) {
        const mozoId = comanda.mozos?._id || comanda.mozos;
        global.emitRendimientoMozoActualizado({
          tipo: 'comanda_finalizada_cocina',
          mozoId,
          comandaId,
          estadoNuevo: 'recoger'
        });
      }

      logger.info('Evento comanda-finalizada emitido', {
        comandaId,
        comandaNumber: comanda.comandaNumber,
        cocineroId: cocinero?.cocineroId,
        roomName,
        mozosNotified: !!(mozosNamespace && mozosNamespace.sockets)
      });
    } catch (error) {
      logger.error('Error al emitir comanda-finalizada', { error: error.message });
    }
  };

  // ========== FUNCIONES HELPER PARA EMITIR A ZONAS (v7.1) ==========

  /**
   * Emitir evento de nueva comanda a una zona específica
   * @param {String} zonaId - ID de la zona
   * @param {Object} comanda - Comanda completa
   */
  global.emitNuevaComandaToZona = async (zonaId, comanda) => {
    try {
      if (!zonaId || !comanda) {
        logger.warn('emitNuevaComandaToZona: parámetros inválidos');
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();
      const roomName = `zona-${zonaId}`;

      const eventData = {
        comanda,
        zonaId,
        socketId: 'server',
        timestamp
      };

      cocinaNamespace.to(roomName).emit('nueva-comanda-zona', eventData);

      const clientsInRoom = cocinaNamespace.adapter.rooms.get(roomName)?.size || 0;
      logger.info('Evento nueva-comanda-zona emitido', {
        zonaId,
        comandaNumber: comanda.comandaNumber,
        roomName,
        clientsInRoom
      });
    } catch (error) {
      logger.error('Error al emitir nueva-comanda-zona', { error: error.message });
    }
  };

  /**
   * Emitir evento de conflicto de procesamiento
   * Cuando un cocinero intenta tomar un plato que otro ya está procesando
   */
  global.emitConflictoProcesamiento = async (comandaId, platoId, cocineroActual, cocineroIntentando) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      // Emitir al cocinero que intentó tomar el plato
      const roomName = `cocinero-${cocineroIntentando.cocineroId || cocineroIntentando}`;
      
      const eventData = {
        comandaId: comandaId?.toString(),
        platoId: platoId?.toString(),
        procesadoPor: cocineroActual,
        timestamp,
        mensaje: `Este plato ya está siendo procesado por ${cocineroActual.nombre || 'otro cocinero'}`
      };

      cocinaNamespace.to(roomName).emit('conflicto-procesamiento', eventData);

      logger.info('Evento conflicto-procesamiento emitido', {
        comandaId,
        platoId,
        cocineroActual: cocineroActual.cocineroId,
        cocineroIntentando: cocineroIntentando.cocineroId || cocineroIntentando
      });
    } catch (error) {
      logger.error('Error al emitir conflicto-procesamiento', { error: error.message });
    }
  };

  /**
   * Emitir evento de liberación automática por desconexión
   * Cuando un cocinero se desconecta, se liberan sus platos automáticamente
   */
  global.emitLiberacionAutomatica = async (cocineroId, platosLiberados) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();
      const fecha = moment().tz('America/Lima').format('YYYY-MM-DD');
      const roomName = `fecha-${fecha}`;

      const eventData = {
        cocineroId: cocineroId?.toString(),
        platosLiberados: platosLiberados || [],
        timestamp,
        motivo: 'desconexión'
      };

      cocinaNamespace.to(roomName).emit('liberacion-automatica', eventData);

      logger.info('Evento liberacion-automatica emitido', {
        cocineroId,
        platosCount: platosLiberados?.length || 0
      });
    } catch (error) {
      logger.error('Error al emitir liberacion-automatica', { error: error.message });
    }
  };

  /**
   * Obtener zonas activas de un cocinero
   * Helper para el frontend
   */
  global.getZonasCocinero = async (cocineroId) => {
    try {
      const Mozos = require('../database/models/mozos.model');
      const Zona = require('../database/models/zona.model');

      const cocinero = await Mozos.findById(cocineroId).select('zonaIds').lean();
      
      if (!cocinero || !cocinero.zonaIds?.length) {
        return [];
      }

      const zonas = await Zona.find({
        _id: { $in: cocinero.zonaIds },
        activo: { $ne: false }
      }).select('nombre descripcion color icono').lean();

      return zonas;
    } catch (error) {
      logger.error('Error al obtener zonas del cocinero', { error: error.message });
      return [];
    }
  };

  // ========== FUNCIONES PARA EMITIR EVENTOS DE RESERVAS ==========

  /**
   * Emitir evento de nueva reserva creada
   * @param {Object} reserva - Reserva creada
   */
  global.emitReservaCreada = async (reserva) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        reserva: reserva,
        timestamp: timestamp
      };

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('reserva-creada', eventData);
      }
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('reserva-creada', eventData);
      }
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.emit('reserva-creada', eventData);
      }

      logger.info('Evento reserva-creada emitido', {
        reservaId: reserva._id?.toString(),
        mesaId: reserva.mesa?._id?.toString() || reserva.mesa?.toString(),
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reserva-creada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de reserva actualizada
   * @param {String} reservaId - ID de la reserva
   * @param {Object} cambios - Campos actualizados
   */
  global.emitReservaActualizada = async (reservaId, cambios = {}) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        reservaId: reservaId?.toString(),
        cambios: cambios,
        timestamp: timestamp
      };

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('reserva-actualizada', eventData);
      }
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('reserva-actualizada', eventData);
      }
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.emit('reserva-actualizada', eventData);
      }

      logger.info('Evento reserva-actualizada emitido', {
        reservaId: reservaId?.toString(),
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reserva-actualizada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de reserva expirada/rechazada
   * @param {String} reservaId - ID de la reserva
   * @param {Object} reserva - Datos de la reserva expirada
   */
  global.emitReservaExpirada = async (reservaId, reserva = null) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        reservaId: reservaId?.toString(),
        reserva: reserva,
        timestamp: timestamp
      };

      // Emitir a admin
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('reserva-expirada', eventData);
      }

      // Emitir a cocina para que actualicen estado de mesa
      const fecha = moment().tz('America/Lima').format('YYYY-MM-DD');
      const roomNameCocina = `fecha-${fecha}`;
      if (cocinaNamespace) {
        cocinaNamespace.to(roomNameCocina).emit('reserva-expirada', eventData);
      }

      logger.info('Evento reserva-expirada emitido', {
        reservaId: reservaId?.toString(),
        adminConnected: adminNamespace?.sockets?.size || 0,
        cocinaConnected: cocinaNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reserva-expirada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir alerta de reserva proxima a expirar (5 minutos)
   * @param {String} reservaId - ID de la reserva
   * @param {Object} datos - Datos adicionales { mesa, cliente, minutosRestantes }
   */
  global.emitReservaAlertaExpiracion = async (reservaId, datos = {}) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        reservaId: reservaId?.toString(),
        mesa: datos.mesa,
        cliente: datos.cliente,
        minutosRestantes: datos.minutosRestantes || 5,
        timestamp: timestamp
      };

      adminNamespace.emit('reserva-alerta-expiracion', eventData);

      logger.info('Evento reserva-alerta-expiracion emitido', {
        reservaId: reservaId?.toString(),
        mesa: datos.mesa,
        minutosRestantes: datos.minutosRestantes,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reserva-alerta-expiracion', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento de reserva cancelada
   * @param {String} reservaId - ID de la reserva
   * @param {String} motivo - Motivo de cancelacion
   */
  global.emitReservaCancelada = async (reservaId, motivo = null) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        reservaId: reservaId?.toString(),
        motivo: motivo,
        timestamp: timestamp
      };

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('reserva-cancelada', eventData);
      }
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('reserva-cancelada', eventData);
      }
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.emit('reserva-cancelada', eventData);
      }

      logger.info('Evento reserva-cancelada emitido', {
        reservaId: reservaId?.toString(),
        motivo,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reserva-cancelada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  // ========== PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: evento de reserva programada ==========

  /**
   * Emitir evento de reserva programada (comanda creada para cocina).
   * Notifica a /cocina (room del encargado y zona) y /mozos (room del mozo),
   * además de /admin. La cocina usa este evento para pintar el tab "Reservadas".
   * @param {Object} reserva - Reserva creada (con mesa/mozo poblados)
   * @param {Object} comanda - Comanda programada creada
   */
  global.emitReservaProgramada = async (reserva, comanda) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();
      const mesaId = reserva.mesa?._id?.toString() || reserva.mesa?.toString();
      const mozoId = reserva.mozo?._id?.toString() || reserva.mozo?.toString();
      const encargadoId = reserva.cocineroEncargado?._id?.toString() || reserva.cocineroEncargado?.toString();

      const eventData = {
        reservaId: reserva._id?.toString(),
        comandaId: comanda?._id?.toString(),
        comandaNumber: comanda?.comandaNumber,
        mesaId,
        numMesa: reserva.mesa?.nummesa,
        mozoId,
        clienteNombre: reserva.clienteNombre,
        fechaReserva: reserva.fechaReserva,
        fechaCocina: reserva.fechaCocina,
        cocineroEncargadoId: encargadoId || null,
        tienePPA: !!(reserva.pagoAdelantado && reserva.pagoAdelantado.activo),
        timestamp
      };

      // /admin
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('reserva-programada', eventData);
      }
      // /cocina: al room del encargado si existe, y a toda la cocina como broadcast ligero
      if (cocinaNamespace && cocinaNamespace.sockets) {
        if (encargadoId) {
          cocinaNamespace.to(`cocinero-${encargadoId}`).emit('reserva-programada', eventData);
        }
        cocinaNamespace.emit('reserva-programada', eventData);
      }
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.emit('reserva-programada', eventData);
      }

      logger.info('Evento reserva-programada emitido', {
        reservaId: eventData.reservaId,
        comandaId: eventData.comandaId,
        mesaId,
        encargadoId,
        cocinaConnected: cocinaNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reserva-programada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  // ========== FIN PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1 ==========

  /**
   * Emitir evento cuando se reasigna el cocinero encargado de una reserva programada.
   * PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1 — notifica a cocina (nuevo encargado + general)
   * y a admin para que el tab Reservadas y la vista de cocina se actualicen.
   * @param {Object} reserva - Reserva actualizada con cocineroEncargado poblado
   */
  global.emitReservaReasignadaEncargado = async (reserva) => {
    try {
      if (!reserva) return;
      const timestamp = moment().tz('America/Lima').toISOString();
      const encargadoId = reserva.cocineroEncargado?._id?.toString() || reserva.cocineroEncargado?.toString();
      const eventData = {
        reservaId: reserva._id?.toString(),
        cocineroEncargadoId: encargadoId || null,
        timestamp
      };

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('reserva-actualizada', eventData);
      }
      if (cocinaNamespace && cocinaNamespace.sockets) {
        if (encargadoId) {
          cocinaNamespace.to(`cocinero-${encargadoId}`).emit('reserva-actualizada', eventData);
        }
        cocinaNamespace.emit('reserva-actualizada', eventData);
      }
      logger.info('Evento reserva-actualizada (reasignación encargado) emitido', {
        reservaId: eventData.reservaId,
        encargadoId,
        cocinaConnected: cocinaNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir reserva-actualizada (reasignación)', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  // ========== FIN PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1 (reasignación) ==========

  // ========== FUNCIONES PARA EMITIR EVENTOS DE PROPINAS ==========

  /**
   * Emitir evento cuando se registra una propina
   * @param {Object} propina - Propina registrada
   */
  global.emitPropinaRegistrada = async (propina) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        propinaId: propina._id?.toString() || propina.propinaId,
        propinaNumber: propina.propinaId,
        mesaId: propina.mesaId?.toString() || propina.mesaId,
        numMesa: propina.numMesa,
        boucherId: propina.boucherId?.toString() || propina.boucherId,
        mozoId: propina.mozoId?.toString() || propina.mozoId,
        nombreMozo: propina.nombreMozo,
        montoPropina: propina.montoPropina,
        tipo: propina.tipo,
        boucherNumber: propina.boucherNumber,
        nota: propina.nota,
        timestamp: timestamp
      };

      // Emitir a namespace admin (dashboard)
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('propina-registrada', eventData);
        logger.debug('Evento propina-registrada emitido a admin', {
          propinaId: eventData.propinaId,
          monto: eventData.montoPropina,
          adminConnected: adminNamespace?.sockets?.size || 0
        });
      }

      // Emitir a namespace mozos (room del mozo específico)
      if (mozosNamespace && mozosNamespace.sockets && propina.mozoId) {
        const roomNameMozo = `mozo-${propina.mozoId}`;
        mozosNamespace.to(roomNameMozo).emit('propina-registrada', eventData);
        logger.debug('Evento propina-registrada emitido a room de mozo', {
          propinaId: eventData.propinaId,
          roomNameMozo,
          mozosConnected: mozosNamespace.sockets.size
        });
      }

      logger.info('Evento propina-registrada emitido', {
        propinaId: eventData.propinaId,
        mozoId: eventData.mozoId,
        monto: eventData.montoPropina,
        mesa: eventData.numMesa
      });
    } catch (error) {
      logger.error('Error al emitir propina-registrada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir evento cuando se actualiza una propina
   * @param {Object} propina - Propina actualizada
   */
  global.emitPropinaActualizada = async (propina) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        propinaId: propina._id?.toString() || propina.propinaId,
        mozoId: propina.mozoId?.toString() || propina.mozoId,
        nombreMozo: propina.nombreMozo,
        montoPropina: propina.montoPropina,
        tipo: propina.tipo,
        boucherId: propina.boucherId?.toString() || propina.boucherId,
        timestamp: timestamp
      };

      adminNamespace.emit('propina-actualizada', eventData);

      logger.info('Evento propina-actualizada emitido', {
        propinaId: eventData.propinaId,
        monto: eventData.montoPropina,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir propina-actualizada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Propina eliminada (soft delete)
   */
  global.emitPropinaEliminada = async (propina) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        return;
      }
      const timestamp = moment().tz('America/Lima').toISOString();
      const eventData = {
        propinaId: propina._id?.toString() || propina.propinaId,
        mozoId: propina.mozoId?.toString() || propina.mozoId,
        nombreMozo: propina.nombreMozo,
        boucherId: propina.boucherId?.toString() || propina.boucherId,
        activo: false,
        timestamp
      };
      adminNamespace.emit('propina-eliminada', eventData);
      logger.info('Evento propina-eliminada emitido', {
        propinaId: eventData.propinaId,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir propina-eliminada', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir actualización de rendimiento de mozo (ventas y propinas)
   * @param {String} mozoId - ID del mozo
   * @param {Object} datos - { ventasHoy, propinasHoy, mesasAtendidas }
   */
  global.emitMozoRendimientoUpdate = async (mozoId, datos = {}) => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        mozoId: mozoId?.toString(),
        ventasHoy: datos.ventasHoy || 0,
        propinasHoy: datos.propinasHoy || 0,
        mesasAtendidas: datos.mesasAtendidas || 0,
        promedioPropina: datos.promedioPropina || 0,
        timestamp: timestamp
      };

      // Emitir a admin
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('mozo-rendimiento-update', eventData);
      }

      // Emitir al mozo específico
      if (mozosNamespace && mozosNamespace.sockets && mozoId) {
        const roomNameMozo = `mozo-${mozoId}`;
        mozosNamespace.to(roomNameMozo).emit('mozo-rendimiento-update', eventData);
      }

      logger.info('Evento mozo-rendimiento-update emitido', {
        mozoId: eventData.mozoId,
        propinasHoy: eventData.propinasHoy,
        ventasHoy: eventData.ventasHoy
      });
    } catch (error) {
      logger.error('Error al emitir mozo-rendimiento-update', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir lista de mozos conectados
   * @param {Object} datos - { conectados, total, mozos }
   */
  global.emitMozosConectados = async (datos = {}) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        conectados: datos.conectados || 0,
        total: datos.total || 0,
        mozos: datos.mozos || [],
        timestamp: timestamp
      };

      adminNamespace.emit('mozos-conectados', eventData);

      logger.info('Evento mozos-conectados emitido', {
        conectados: eventData.conectados,
        total: eventData.total,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir mozos-conectados', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * Emitir alerta de propina inusualmente alta
   * @param {String} mozoId - ID del mozo
   * @param {Number} monto - Monto de la propina
   * @param {Number} porcentajeDelPromedio - Porcentaje respecto al promedio
   */
  global.emitAlertaPropinaAlta = async (mozoId, monto, porcentajeDelPromedio) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets) {
        return;
      }

      const timestamp = moment().tz('America/Lima').toISOString();

      const eventData = {
        mozoId: mozoId?.toString(),
        monto: monto,
        porcentajeDelPromedio: porcentajeDelPromedio,
        mensaje: `Propina de S/ ${monto.toFixed(2)} es ${porcentajeDelPromedio.toFixed(0)}% mayor al promedio`,
        timestamp: timestamp
      };

      adminNamespace.emit('alerta-propina-alta', eventData);

      logger.info('Evento alerta-propina-alta emitido', {
        mozoId: eventData.mozoId,
        monto: eventData.monto,
        porcentajeDelPromedio: eventData.porcentajeDelPromedio,
        adminConnected: adminNamespace?.sockets?.size || 0
      });
    } catch (error) {
      logger.error('Error al emitir alerta-propina-alta', {
        error: error.message,
        stack: error.stack
      });
    }
  };

  /**
   * =========================================================
   * PLAN_PLANTILLA_COMANDAS — Eventos de aprobación y reporte
   * =========================================================
   */

  /**
   * Emitir evento cuando se crea un nuevo ticket de aprobación (comanda completa).
   * Cocina lo recibe en la bandeja unificada; mozos lo reciben para actualizar
   * el estado de la mesa a pendiente_aprobar (verde claro).
   * @param {Object} ticket - TicketAprobacion recién creado
   */
  global.emitTicketAprobacionNuevo = async (ticket) => {
    try {
      const ticketData = ticket && ticket.toObject ? ticket.toObject() : ticket;
      if (!ticketData) return;

      const timestamp = moment().tz('America/Lima').toISOString();
      const fecha = moment().tz('America/Lima').format('YYYY-MM-DD');

      const origen = String(ticketData.origen || '').toLowerCase();
      const eventData = {
        ticket: ticketData,
        mesaId: ticketData.mesa?.toString() || ticketData.mesa?.toString(),
        numMesa: ticketData.numMesa,
        mozoId: ticketData.mozo?.toString() || ticketData.mozo?.toString(),
        tipo: ticketData.tipo || 'comanda_completa',
        origen,
        timestamp,
      };

      // Cocina: bandeja unificada
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.to(`fecha-${fecha}`).emit('ticket-aprobacion-nuevo', eventData);
        cocinaNamespace.emit('ticket-aprobacion-nuevo', eventData);
      }

      // Mozos: alta_comanda no cambia la mesa (sigue en pedido/reservado).
      if (mozosNamespace && mozosNamespace.sockets && ticketData.mesa && origen !== 'alta_comanda') {
        const mesaRoom = `mesa-${ticketData.mesa}`;
        mozosNamespace.to(mesaRoom).emit('ticket-aprobacion-nuevo', eventData);
      }

      // Admin
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('ticket-aprobacion-nuevo', eventData);
      }

      logger.info('Evento ticket-aprobacion-nuevo emitido', {
        ticketId: ticketData._id,
        ticketNumber: ticketData.ticketNumber,
        numMesa: ticketData.numMesa,
      });
    } catch (error) {
      logger.error('Error al emitir ticket-aprobacion-nuevo', { error: error.message });
    }
  };

  /**
   * Emitir evento cuando cocina aprueba una comanda.
   * Mozos ven la mesa pasar de pendiente_aprobar → pagado (verde oscuro).
   * Cocina ve los platos entrar al KDS normal.
   * @param {Object} ticket - TicketAprobacion aprobado
   * @param {Array} platosLiberados - Platos que pasaron de pendiente → pedido
   * @param {String} [mesaEstado] - Estado final de la mesa ('pagado' | 'pendiente_aprobar' | ...)
   *        PLAN_BUG_CONEXION_APROBACION_TICKETS_COCINA: propagar el estado real para que
   *        el evento comanda-actualizada refleje la transición correcta (platos → pagado),
   *        no una transición inventada pendiente → pedido.
   */
  global.emitComandaAprobada = async (ticket, platosLiberados = [], mesaEstado = null) => {
    try {
      const ticketData = ticket && ticket.toObject ? ticket.toObject() : ticket;
      if (!ticketData) return;

      const timestamp = moment().tz('America/Lima').toISOString();
      const fecha = moment().tz('America/Lima').format('YYYY-MM-DD');

      const pagoForzado = ticketData.pagoForzado === true || ticketData.origen === 'forzado';
      const comandaEstadoNuevo = mesaEstado === 'pagado'
        ? 'pagado'
        : (pagoForzado ? (mesaEstado || 'pedido') : 'pendiente_aprobar');
      const eventData = {
        ticketId: ticketData._id,
        ticket: ticketData,
        ticketNumber: ticketData.ticketNumber,
        mesaId: ticketData.mesa?._id ? String(ticketData.mesa._id) : (ticketData.mesa ? String(ticketData.mesa) : null),
        mesa: ticketData.mesa,
        comandas: ticketData.comandas,
        numMesa: ticketData.numMesa,
        tipo: ticketData.tipo || 'comanda_completa',
        mesaEstado,
        pagoForzado,
        origen: ticketData.origen || null,
        aprobadoPorNombre: ticketData.aprobadoPorNombre || null,
        fechaAprobacion: ticketData.fechaAprobacion || timestamp,
        platosLiberados: platosLiberados.map((p) => ({
          comandaId: p.comandaId?.toString(),
          comandaNumber: p.comandaNumber,
          platoId: p.platoId,
          estadoNuevo: p.estadoNuevo,
        })),
        timestamp,
      };

      // Cocina: actualizar bandeja y KDS
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.to(`fecha-${fecha}`).emit('comanda-aprobada', eventData);
        cocinaNamespace.emit('comanda-aprobada', eventData);
      }

      // Mozos: room de mesa + namespace (ComandaDetalle puede no estar en el room)
      if (mozosNamespace && mozosNamespace.sockets) {
        const mesaIdStr = eventData.mesaId
          || (ticketData.mesa?._id ? String(ticketData.mesa._id) : (ticketData.mesa ? String(ticketData.mesa) : null));
        if (mesaIdStr) {
          mozosNamespace.to(`mesa-${mesaIdStr}`).emit('comanda-aprobada', eventData);
        }
        mozosNamespace.emit('comanda-aprobada', eventData);
      }

      // Admin
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('comanda-aprobada', eventData);
      }

      // Emitir comanda-actualizada por cada comanda afectada con la transición REAL.
      // Antes se pasaba 'pendiente' → 'pedido', que era incorrecto: los platos
      // aprobados pasan a 'pagado', no entran al KDS como 'pedido'.
      for (const comandaId of (ticketData.comandas || [])) {
        try {
          if (global.emitComandaActualizada) {
            await global.emitComandaActualizada(
              comandaId.toString(),
              'pendiente',
              comandaEstadoNuevo
            );
          }
        } catch (e) {
          logger.warn('Error emitiendo comanda-actualizada tras aprobación', { error: e.message });
        }
      }

      logger.info('Evento comanda-aprobada emitido', {
        ticketId: ticketData._id,
        ticketNumber: ticketData.ticketNumber,
        numMesa: ticketData.numMesa,
        platosLiberados: platosLiberados.length,
        mesaEstado,
        comandaEstadoNuevo,
      });
    } catch (error) {
      logger.error('Error al emitir comanda-aprobada', { error: error.message });
    }
  };

  /**
   * Emitir evento cuando cocina reporta una comanda (mesa → reportado, rojo).
   * Mozos ven la mesa en rojo con el motivo.
   * @param {String} mesaId - ID de la mesa reportada
   * @param {String} nuevoEstado - 'reportado'
   * @param {String} motivo - Motivo del reporte
   */
  global.emitMesaReportada = async (mesaId, nuevoEstado = 'reportado', motivo = '') => {
    try {
      const timestamp = moment().tz('America/Lima').toISOString();

      const mesa = await mesasModel.findById(mesaId).populate('area');
      if (!mesa) {
        logger.warn('emitMesaReportada: mesa no encontrada', { mesaId });
        return;
      }

      const mesaData = mesa.toObject ? mesa.toObject() : mesa;

      const eventData = {
        mesa: mesaData,
        mesaId: mesaId.toString(),
        numMesa: mesaData.nummesa,
        estado: nuevoEstado,
        motivo: motivo,
        timestamp,
      };

      // Mozos: actualizar mapa (mesa roja)
      if (mozosNamespace && mozosNamespace.sockets) {
        mozosNamespace.to(`mesa-${mesaId}`).emit('mesa-reportada', eventData);
        mozosNamespace.emit('mesa-actualizada', eventData);
      }

      // Cocina: actualizar bandeja
      const fecha = moment().tz('America/Lima').format('YYYY-MM-DD');
      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.to(`fecha-${fecha}`).emit('mesa-reportada', eventData);
      }

      // Admin
      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('mesa-reportada', eventData);
      }

      logger.info('Evento mesa-reportada emitido', {
        mesaId: mesaId.toString(),
        numMesa: mesaData.nummesa,
        estado: nuevoEstado,
        motivo,
      });
    } catch (error) {
      logger.error('Error al emitir mesa-reportada', { error: error.message });
    }
  };

  /**
   * Emitir evento cuando un ticket de aprobación es reportado.
   * Cocina actualiza la bandeja (ticket desaparece de pendientes).
   * @param {Object} ticket - TicketAprobacion reportado
   */
  global.emitTicketReportado = async (ticket) => {
    try {
      const ticketData = ticket && ticket.toObject ? ticket.toObject() : ticket;
      if (!ticketData) return;

      const timestamp = moment().tz('America/Lima').toISOString();
      const fecha = moment().tz('America/Lima').format('YYYY-MM-DD');

      const eventData = {
        ticketId: ticketData._id,
        ticketNumber: ticketData.ticketNumber,
        mesaId: ticketData.mesa?.toString(),
        numMesa: ticketData.numMesa,
        estado: 'reportado',
        motivo: ticketData.motivoReporte || '',
        tipo: ticketData.tipo || 'comanda_completa',
        timestamp,
      };

      if (cocinaNamespace && cocinaNamespace.sockets) {
        cocinaNamespace.to(`fecha-${fecha}`).emit('ticket-reportado', eventData);
      }

      if (adminNamespace && adminNamespace.sockets) {
        adminNamespace.emit('ticket-reportado', eventData);
      }

      logger.info('Evento ticket-reportado emitido', {
        ticketId: ticketData._id,
        ticketNumber: ticketData.ticketNumber,
        numMesa: ticketData.numMesa,
      });
    } catch (error) {
      logger.error('Error al emitir ticket-reportado', { error: error.message });
    }
  };

  /**
   * Emitir evento de actualización de rendimiento de cocineros al dashboard en vivo.
   * Los controllers (procesamientoController, comandaController) ya invocan esta
   * función al tomar/liberar/finalizar platos; el frontend escucha
   * 'rendimiento-cocinero-actualizado' para refrescar el snapshot con debounce.
   * @param {Object} payload - { tipo, comandaId?, platoId?, cocineroId?, ... }
   */
  global.emitRendimientoCocineroActualizado = (payload = {}) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets || adminNamespace.sockets.size === 0) return;

      const eventData = {
        ...payload,
        timestamp: new Date().toISOString(),
      };

      adminNamespace.to('dashboard-cocineros').emit('rendimiento-cocinero-actualizado', eventData);

      logger.debug('Evento rendimiento-cocinero-actualizado emitido', {
        tipo: payload.tipo,
        cocineroId: payload.cocineroId,
        room: 'dashboard-cocineros',
        adminsInRoom: adminNamespace.adapter?.rooms?.get?.('dashboard-cocineros')?.size || 0,
      });
    } catch (error) {
      logger.error('Error al emitir rendimiento-cocinero-actualizado', { error: error.message });
    }
  };

  /**
   * Emitir actualización de rendimiento de mozos (panel en vivo + registro de platos).
   * Room: dashboard-mozos en el namespace /admin.
   */
  global.emitRendimientoMozoActualizado = (payload = {}) => {
    try {
      if (!adminNamespace || !adminNamespace.sockets || adminNamespace.sockets.size === 0) return;

      const eventData = {
        ...payload,
        timestamp: new Date().toISOString(),
      };

      adminNamespace.to('dashboard-mozos').emit('rendimiento-mozo-actualizado', eventData);

      logger.debug('Evento rendimiento-mozo-actualizado emitido', {
        tipo: payload.tipo,
        mozoId: payload.mozoId,
        room: 'dashboard-mozos',
        adminsInRoom: adminNamespace.adapter?.rooms?.get?.('dashboard-mozos')?.size || 0,
      });
    } catch (error) {
      logger.error('Error al emitir rendimiento-mozo-actualizado', { error: error.message });
    }
  };

};

