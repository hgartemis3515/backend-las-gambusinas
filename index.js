require('dotenv').config({ path: require('path').join(__dirname, '.env') });
require('./src/utils/jwtSecret').abortarSiFaltaJwt();
const { whenConnected } = require('./src/database/database');
const express = require('express');
const compression = require('compression');
const http = require('http');
const os = require('os');
const { Server } = require('socket.io');
const logger = require('./src/utils/logger');

// FASE 5: Inicializar Redis Cache (opcional - funciona sin Redis)
const redisCache = require('./src/utils/redisCache');
// Inicializar Redis de forma asíncrona sin bloquear el inicio
// Solo un log inicial si Redis está deshabilitado o no disponible
setImmediate(() => {
  redisCache.init().catch(() => {
    // Error ya manejado internamente con un solo log
  });
});

const mesasRoutes = require('./src/controllers/mesasController')
const mozosRoutes = require('./src/controllers/mozosController')
const platoRoutes = require('./src/controllers/platoController')
const categoriaPlatoRoutes = require('./src/controllers/categoriaPlatoController')
const comandaRoutes = require('./src/controllers/comandaController')
const areaRoutes = require('./src/controllers/areaController')
const boucherRoutes = require('./src/controllers/boucherController')
const clientesRoutes = require('./src/controllers/clientesController')
const auditoriaRoutes = require('./src/controllers/auditoriaController')
const cierreCajaRoutes = require('./src/controllers/cierreCajaController')
const cierreCajaRestauranteRoutes = require('./src/controllers/cierreCajaRestauranteController')
const adminRoutes = require('./src/controllers/adminController')
const notificacionesRoutes = require('./src/controllers/notificacionesController')
const mensajesRoutes = require('./src/controllers/mensajesController')
const alertasRoutes = require('./src/controllers/alertasController')
const reportesRoutes = require('./src/controllers/reportesController')
const inventarioRoutes = require('./src/controllers/inventarioController')
const inventarioTabla2Routes = require('./src/controllers/inventarioTabla2Controller')
const rolesRoutes = require('./src/controllers/rolesController')
const configuracionRoutes = require('./src/controllers/configuracionController')
const archivoCajaRoutes = require('./src/controllers/archivoCajaController')
const pedidoRoutes = require('./src/controllers/pedidoController')
const cocinerosRoutes = require('./src/controllers/cocinerosController')
const zonaRoutes = require('./src/controllers/zonaController')
// TEMA 4: Controller para procesamiento con identificación de cocinero
const procesamientoRoutes = require('./src/controllers/procesamientoController')
// RESERVAS: Controller para gestión de reservas
const reservaRoutes = require('./src/controllers/reservaController')
// RESERVAS: Servicio de timeouts para expiración automática
const timeoutService = require('./src/services/timeoutService')
// PROPINAS: Controller para gestión de propinas de mozos
const propinaRoutes = require('./src/controllers/propinaController')
// METAS MOZOS: Controller para gestión de metas de mozos
const metasMozosRoutes = require('./src/controllers/metaMozoController')
// COMPLEMENTOS PLANTILLA: Controller para biblioteca de complementos reutilizables
const complementosPlantillaRoutes = require('./src/controllers/complementoPlantillaController')
// TIPOS DE PLATO: Controller para catálogo maestro de tipos de menú (configurable)
const tiposPlatoRoutes = require('./src/controllers/tipoPlatoController')
// PAGOS ADELANTADOS (PPA): Controller para tickets de pago adelantado
const pagoAdelantadoRoutes = require('./src/controllers/pagoAdelantadoController')
// APROBACIÓN DE COMANDAS: Controller para bandeja de aprobación (comandas + PPA)
const aprobacionRoutes = require('./src/controllers/aprobacionController')
const impresionEposRoutes = require('./src/controllers/impresionEposController')
// VISTA COCINA: Controller para Vistas de Cocina y Pantallas de cocina (monitores pasivos TV)
const vistaCocinaRoutes = require('./src/controllers/vistaCocinaController')
const sosCocinerasRoutes = require('./src/controllers/sosCocinerasController')
const noticiasRoutes = require('./src/controllers/noticiasController')
// ASIGNACIÓN AUTOMÁTICA DE PLATOS: Controller para config global + reglas
const asignacionAutomaticaRoutes = require('./src/controllers/asignacionAutomaticaController')
const asignacionAutomaticaGuarnicionesRoutes = require('./src/controllers/asignacionAutomaticaGuarnicionesController')
const { adminAuth } = require('./src/middleware/adminAuth')

const app = express();
app.use(compression({
  filter: (req, res) => !req.url.startsWith('/socket.io') && compression.filter(req, res),
}));
const server = http.createServer(app);
const port = process.env.PORT || 3000;
const path = require('path');

// Configurar orígenes permitidos desde variables de entorno
const getAllowedOrigins = () => {
  const port = String(process.env.PORT || 3000);
  const altPort = String(Number(port) + 1);
  const origins = new Set();

  if (process.env.ALLOWED_ORIGINS) {
    process.env.ALLOWED_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .forEach((origin) => origins.add(origin));
  }

  origins.add(`http://localhost:${port}`);
  origins.add(`http://127.0.0.1:${port}`);
  if (altPort !== port) {
    origins.add(`http://localhost:${altPort}`);
    origins.add(`http://127.0.0.1:${altPort}`);
  }

  const serverIp = process.env.IP?.trim();
  if (serverIp) {
    origins.add(`http://${serverIp}:${port}`);
    if (altPort !== port) {
      origins.add(`http://${serverIp}:${altPort}`);
    }
  }

  // Detectar automáticamente las IPs IPv4 LAN del equipo que está encendiendo el backend
  const netIfaces = os.networkInterfaces();
  Object.values(netIfaces).forEach((ifaceList) => {
    (ifaceList || []).forEach((iface) => {
      if (iface && iface.family === 'IPv4' && !iface.internal && iface.address) {
        origins.add(`http://${iface.address}:${port}`);
        if (altPort !== port) {
          origins.add(`http://${iface.address}:${altPort}`);
        }
      }
    });
  });

  // Fallback para desarrollo en otras redes locales
  [
    'http://192.168.18.11:3000',
    'http://192.168.18.11:3001',
    'http://192.168.18.127:3000',
    'http://192.168.18.127:3001'
  ].forEach((origin) => origins.add(origin));

  return Array.from(origins);
};

const allowedOrigins = getAllowedOrigins();
logger.info('Orígenes CORS permitidos:', { origins: allowedOrigins });

const isPrivateLanHost = (hostname) => {
  if (!hostname) return false;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  return false;
};

/** Express y Socket.io: sin Origin (app nativa) + lista + Expo Metro / LAN. */
const isCorsOriginAllowed = (origin) => {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    const { hostname } = new URL(origin);
    return isPrivateLanHost(hostname);
  } catch {
    return false;
  }
};

async function cablearRedisAdapter(io) {
  if (process.env.REDIS_ENABLED === 'false') return;
  let pub;
  let sub;
  try {
    const Redis = require('ioredis');
    const { createAdapter } = require('@socket.io/redis-adapter');
    const url = process.env.REDIS_URL;
    pub = url
      ? new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false })
      : new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
      });
    sub = pub.duplicate();
    const callar = () => {};
    pub.on('error', callar);
    sub.on('error', callar);
    await Promise.race([
      Promise.all([pub.ping(), sub.ping()]),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
    ]);
    io.adapter(createAdapter(pub, sub));
    logger.info('Socket.io usando adaptador Redis');
  } catch (error) {
    logger.info('Socket.io sin adaptador Redis', { error: error.message });
    try { pub && pub.disconnect(); } catch (_) { /* noop */ }
    try { sub && sub.disconnect(); } catch (_) { /* noop */ }
  }
}

// Configurar Socket.io con CORS (misma política que Express: apps nativas / Expo Go)
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isCorsOriginAllowed(origin)) {
        return callback(null, true);
      }
      logger.warn('Socket CORS bloqueado para origin:', { origin });
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true
  },
  transports: ['websocket', 'polling']
});

// Exportar io para usar en controladores
global.io = io;

// Configurar namespaces
const cocinaNamespace = io.of('/cocina');
const mozosNamespace = io.of('/mozos');
const adminNamespace = io.of('/admin');
// Namespace para el Gambusinas Monitor Hub (Electron en la PC de monitores).
// El Hub se conecta aqui (salida, sin firewall inbound) y recibe los layouts
// que la App Cocina envia via /api/hub/import.
const hubNamespace = io.of('/hub');
global.hubNamespace = hubNamespace;

// Configurar eventos Socket.io
require('./src/socket/events')(io, cocinaNamespace, mozosNamespace, adminNamespace);

var cors = require('cors');

// Configurar CORS para permitir conexiones desde la app móvil
app.use(cors({
  origin: (origin, callback) => {
    // Permitir requests sin origin (mobile apps, Postman, etc.)
    if (!origin) {
      return callback(null, true);
    }

    if (isCorsOriginAllowed(origin)) {
      callback(null, true);
    } else {
      logger.warn('CORS bloqueado para origin:', { origin, allowedOrigins });
      callback(null, false);
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Id', 'X-Device-Id', 'X-Source-App'],
  credentials: true
}));

// FASE 7: Security Headers (Helmet.js)
const helmet = require('helmet');
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false, // Deshabilitar defaults para control total
    directives: {
      'default-src': ["'self'"],
      'script-src': [
        "'self'",
        "'unsafe-inline'",
        "'unsafe-eval'",
        "https://cdn.jsdelivr.net",
        "https://*.cdn.jsdelivr.net",
        "https://cdnjs.cloudflare.com",
        "https://*.cdnjs.cloudflare.com",
        "https://cdn.socket.io",
        "https://*.cdn.socket.io",
        "https://cdn.tailwindcss.com",
        "https://unpkg.com",
        "https://*.unpkg.com"
      ],
      'script-src-attr': ["'unsafe-inline'"], // Permitir onclick inline
      'style-src': [
        "'self'",
        "'unsafe-inline'",
        "https://fonts.googleapis.com",
        "https://cdnjs.cloudflare.com",
        "https://*.cdnjs.cloudflare.com",
        "https://unpkg.com",
        "https://*.unpkg.com",
        "https://maxst.icons8.com"
      ],
      'connect-src': [
        "'self'",
        "ws:",      // WebSockets
        "wss:",     // WebSockets seguros
        "https://cdn.socket.io",
        "https://cdnjs.cloudflare.com",
        "https://unpkg.com",
        "https://cdn.jsdelivr.net"  // Chart.js source maps
      ],
      'img-src': [
        "'self'",
        "data:",
        "blob:",
        "https:"
      ],
      'font-src': [
        "'self'",
        "https:",
        "data:",
        "https://fonts.gstatic.com"
      ],
      'worker-src': ["'self'", "blob:"],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false, // Necesario para Socket.io
  // Cocina y mozos abren las fotos desde otro origen (otro puerto o el WebView).
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// FASE 7: Correlation ID Middleware (Request Tracing)
app.use(logger.correlationMiddleware);

app.use(express.json({ limit: '10mb' }));

// Antes de los routers que exigen token en todo /api (notificaciones, mensajes…).
// Si no, cocina y el panel leen 401 y siguen imprimiendo.
app.get('/api/configuracion/impresion-automatica', async (req, res) => {
  try {
    const configuracionRepository = require('./src/repository/configuracion.repository');
    const cfg = await configuracionRepository.obtenerConfiguracionSinCache();
    const c = cfg?.cocina || {};
    const imp = cfg?.impresoras || {};
    const ipGuardada = (valor, fallback) => (
      valor === undefined || valor === null ? fallback : String(valor).trim()
    );
    res.set('Cache-Control', 'no-store');
    res.json({
      success: true,
      detenerImpresionCocina: c.detenerImpresionCocina === true,
      detenerImpresionCaja: c.detenerImpresionCaja === true,
      ipCocina: ipGuardada(imp.cocinaIp, '192.168.50.228'),
      ipCaja: ipGuardada(imp.cajaIp, '192.168.50.150'),
    });
  } catch (error) {
    logger.error('Error al leer parada de impresión', { error: error.message });
    res.status(500).json({ success: false });
  }
});

// Montar rutas de API individualmente
app.use('/api', mesasRoutes);
app.use('/api', mozosRoutes);
app.use('/api', propinaRoutes);
app.use('/api', metasMozosRoutes);
app.use('/api', platoRoutes);
app.use('/api', categoriaPlatoRoutes);
app.use('/api', comandaRoutes);
app.use('/api', pedidoRoutes);
app.use('/api', areaRoutes);
app.use('/api', boucherRoutes);
app.use('/api', clientesRoutes);
app.use('/api', auditoriaRoutes);
app.use('/api', cierreCajaRoutes);
app.use('/api', cierreCajaRestauranteRoutes);
app.use('/api', adminRoutes);
app.use('/api', notificacionesRoutes);
app.use('/api', mensajesRoutes);
app.use('/api', alertasRoutes);
app.use('/api', reportesRoutes);
app.use('/api', inventarioRoutes);
app.use('/api', inventarioTabla2Routes);
app.use('/api', rolesRoutes);
app.use('/api', configuracionRoutes);
app.use('/api', archivoCajaRoutes);
app.use('/api', cocinerosRoutes);
app.use('/api', zonaRoutes);
app.use('/api', procesamientoRoutes);
app.use('/api', reservaRoutes);
app.use('/api', complementosPlantillaRoutes);
app.use('/api', tiposPlatoRoutes);
app.use('/api', pagoAdelantadoRoutes);
app.use('/api', aprobacionRoutes);
app.use('/api', impresionEposRoutes);
app.use('/api', vistaCocinaRoutes);
app.use('/api', sosCocinerasRoutes);
app.use('/api', noticiasRoutes);
app.use('/api', asignacionAutomaticaRoutes);
app.use('/api', asignacionAutomaticaGuarnicionesRoutes);
// Rutas siempre montadas. Si no, la consola recibe 404 en /api/facturacion/*.
// FACTURACION_HABILITADA solo enciende la emisión del boucher y los workers.
require('./src/facturacion').montarFacturacion(app, logger);
app.use('/api', require('./src/tienda/controller'));

// Proxy al Gambusinas Monitor Hub (Electron en la PC de monitores, PC independiente).
// La App Cocina POSTea a /api/hub/import (con auth) y el backend emite el layout
// por socket al Hub, que se conecto al namespace /hub (conexion saliente, sin
// firewall inbound en la PC de monitores).
app.post('/api/hub/import', require('./src/middleware/adminAuth').adminAuth, async (req, res) => {
  const payload = {
    source: 'appcocina',
    profileName: req.body?.profileName || `Cocina ${new Date().toLocaleString()}`,
    slots: req.body?.slots || [],
    ...(typeof req.body?.authBundle === 'string' && req.body.authBundle
      ? { authBundle: req.body.authBundle }
      : {}),
  };
  const sent = hubNamespace.emit('hub:layout', payload);
  logger.info(`[hub-proxy] layout emitido a ${hubNamespace.sockets.size} cliente(s) del Hub (emit=${sent})`, {
    slots: payload.slots.length,
  });
  if (!sent) {
    return res.status(502).json({
      error: 'El Monitor Hub no está conectado a este backend. Abre el Hub en la PC de los monitores, pulsa "Configurar servidor…" y pon la URL de este backend, luego "Verificar" hasta que el punto quede verde.',
    });
  }
  res.json({ ok: true, slots: payload.slots.length, clients: hubNamespace.sockets.size });
});

// Servir archivos estáticos desde la carpeta public
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders(res, filePath) {
    const base = path.basename(filePath);
    if (filePath.includes(`${path.sep}assets${path.sep}`) && /\.[0-9a-f]{8,}\./i.test(base)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (base === 'inventario.html') {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store');
    }
  },
}));
// Audios de alertas: /sounds/alertas/*.mp3 servidos estáticamente
app.use('/sounds/alertas', express.static(path.join(__dirname, 'public', 'sounds', 'alertas'), {
  setHeaders(res) { res.setHeader('Cache-Control', 'public, max-age=86400'); },
}));

// Mensajería: servir audios de notas de voz subidos
const cacheDia = (res) => { res.setHeader('Cache-Control', 'public, max-age=86400'); };
app.use('/uploads/mensajes', express.static(path.join(__dirname, 'uploads', 'mensajes'), { setHeaders: cacheDia }));
app.use('/uploads/categorias', express.static(path.join(__dirname, 'uploads', 'categorias'), { setHeaders: cacheDia }));
app.use('/uploads/caja', express.static(process.env.FACTURACION_CAJA_DIR || path.join(__dirname, 'uploads', 'caja'), { setHeaders: cacheDia }));
app.use('/uploads/noticias', express.static(path.join(__dirname, 'uploads', 'noticias'), {
  setHeaders(res) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  },
}));
app.use('/uploads/tienda', express.static(path.join(__dirname, 'uploads', 'tienda'), {
  setHeaders(res) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  },
}));

// Ruta raíz: mostrar el dashboard multi-página (mismo que index.html)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Ruta para el panel de administración (sin protección)
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Ruta de login (pública) — diseño según pencil-new.pen
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});
app.get('/dashboard/login.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// ============================================
// RUTAS DEL DASHBOARD MULTI-PÁGINA
// Catch-all para navegación directa a cada página
// ============================================
const dashboardPages = [
  'index', 'mesas', 'usuarios', 'platos', 'comandas',
  'bouchers', 'clientes', 'auditoria', 'cierre-caja',
  'reportes', 'configuracion', 'areas', 'roles', 'mozos',
  'tipos-de-platos', 'cocineros'
];

// Rutas sin extensión (ej: /mesas)
dashboardPages.forEach(page => {
  if (page === 'index') return; // La raíz ya está manejada arriba
  app.get(`/${page}`, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', `${page}.html`));
  });
});

// Rutas con extensión .html (ej: /mesas.html) - para compatibilidad
dashboardPages.forEach(page => {
  app.get(`/${page}.html`, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', `${page}.html`));
  });
});

// Servir assets del dashboard (públicos)
app.use('/dashboard/assets', express.static(path.join(__dirname, 'public', 'dashboard', 'assets')));

// Proteger solo las rutas HTML del dashboard (no assets)
app.get('/dashboard', (req, res, next) => {
  // Verificar token desde query o cookie (para navegación directa)
  const token = req.query.token || 
                (req.headers.cookie && req.headers.cookie.match(/adminToken=([^;]+)/)?.[1]);
  
  if (token) {
    req.headers.authorization = `Bearer ${token}`;
  }
  
  // Si no hay token, redirigir a login
  if (!req.headers.authorization) {
    return res.redirect('/login');
  }
  
  // Usar middleware de autenticación
  adminAuth(req, res, next);
}, (req, res) => {
  // Dashboard completo (todo en una página) — archivo en dashboard/
  res.sendFile(path.join(__dirname, 'public', 'dashboard', 'lasgambusinas-dashboard.html'));
});

// Versión de cliente: reinicio del proceso (bootId) o cambio de assets del panel
const { getClientVersion } = require('./src/utils/clientVersion');
app.get('/api/client-version', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(getClientVersion());
});

// FASE 7: Health Check Endpoint Enterprise Grade (Deep Health Checks)
app.get('/health', async (req, res) => {
  const startTime = Date.now();
  const healthStatus = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.APP_VERSION || '1.0.0-fase7',
    uptime: Math.round(process.uptime()),
    serverIP: process.env.IP || null,
    serverUrl: process.env.IP && port ? `http://${process.env.IP}:${port}` : null,
    services: {}
  };

  try {
    const os = require('os');
    const mongoose = require('mongoose');
    const redisCache = require('./src/utils/redisCache');
    const fs = require('fs').promises;

    // ============================================
    // MongoDB Health Check (Deep)
    // ============================================
    try {
      const mongoStart = Date.now();
      const dbState = mongoose.connection.readyState;
      const mongoLatency = Date.now() - mongoStart;
      
      let mongoStatus = 'down';
      let replicaSetStatus = 'unknown';
      let connections = 0;
      
      if (dbState === 1) { // Connected
        mongoStatus = 'up';
        connections = mongoose.connection.db?.serverConfig?.s?.pool?.totalConnectionCount || 0;
        
        // Verificar replica set si está configurado
        try {
          const admin = mongoose.connection.db.admin();
          const replStatus = await admin.command({ replSetGetStatus: 1 }).catch(() => null);
          if (replStatus) {
            replicaSetStatus = replStatus.members?.some(m => m.stateStr === 'PRIMARY') ? 'healthy' : 'degraded';
          }
        } catch (e) {
          replicaSetStatus = 'not-configured';
        }
      }
      
      healthStatus.services.mongodb = {
        status: mongoStatus,
        latency: `${mongoLatency}ms`,
        connections: connections,
        replicaSet: replicaSetStatus,
        readyState: dbState
      };
    } catch (error) {
      healthStatus.services.mongodb = {
        status: 'error',
        error: error.message
      };
      healthStatus.status = 'degraded';
    }

    // ============================================
    // Redis Health Check (Deep)
    // ============================================
    try {
      const redisStart = Date.now();
      const cacheStats = await redisCache.getStats();
      const redisLatency = Date.now() - redisStart;
      
      healthStatus.services.redis = {
        status: cacheStats.enabled ? 'up' : 'disabled',
        latency: `${redisLatency}ms`,
        type: cacheStats.type || 'memory',
        hitRate: cacheStats.stats?.hitRate || '0%',
        hits: cacheStats.stats?.hits || 0,
        misses: cacheStats.stats?.misses || 0,
        memory: cacheStats.memorySize || 0
      };
      
      if (!cacheStats.enabled && process.env.NODE_ENV === 'production') {
        healthStatus.status = 'degraded';
      }
    } catch (error) {
      healthStatus.services.redis = {
        status: 'error',
        error: error.message
      };
      healthStatus.status = 'degraded';
    }

    // ============================================
    // WebSocket Health Check
    // ============================================
    try {
      const websocketStats = {
        cocina: global.io?.of('/cocina')?.sockets?.size || 0,
        mozos: global.io?.of('/mozos')?.sockets?.size || 0,
        admin: global.io?.of('/admin')?.sockets?.size || 0,
        total: (global.io?.of('/cocina')?.sockets?.size || 0) + 
               (global.io?.of('/mozos')?.sockets?.size || 0) +
               (global.io?.of('/admin')?.sockets?.size || 0)
      };
      
      healthStatus.services.websockets = websocketStats;
    } catch (error) {
      healthStatus.services.websockets = {
        status: 'error',
        error: error.message
      };
    }

    // ============================================
    // System Resources Health Check
    // ============================================
    try {
      const memUsage = process.memoryUsage();
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;
      
      const cpuUsage = process.cpuUsage();
      const cpuPercent = ((cpuUsage.user + cpuUsage.system) / 1000000 / process.uptime() * 100).toFixed(2);
      
      healthStatus.services.system = {
        cpu: {
          usage: `${cpuPercent}%`,
          cores: os.cpus().length,
          loadAverage: os.loadavg().map(l => l.toFixed(2))
        },
        memory: {
          used: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
          total: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
          rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
          systemTotal: `${Math.round(totalMem / 1024 / 1024)}MB`,
          systemUsed: `${Math.round(usedMem / 1024 / 1024)}MB`,
          systemFree: `${Math.round(freeMem / 1024 / 1024)}MB`,
          usagePercent: `${Math.round((usedMem / totalMem) * 100)}%`
        },
        disk: {
          // Verificar espacio en disco (si es posible)
          status: 'ok' // Simplificado, puede mejorarse con diskusage
        }
      };
      
      // Alertar si memoria > 80%
      if ((usedMem / totalMem) > 0.8) {
        healthStatus.status = 'degraded';
        healthStatus.warnings = healthStatus.warnings || [];
        healthStatus.warnings.push('High memory usage detected');
      }
    } catch (error) {
      healthStatus.services.system = {
        status: 'error',
        error: error.message
      };
    }

    // ============================================
    // Platos por tipo y categoría (stats menú)
    // ============================================
    try {
      const platoModel = require('./src/database/models/plato.model');
      const platosPorTipo = await platoModel.aggregate([
        { $group: { _id: '$tipo', count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]);
      const platosPorCategoria = await platoModel.aggregate([
        { $group: { _id: '$categoria', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 20 }
      ]);
      const distinctNombres = await platoModel.distinct('nombreLower');
      const platosUnicos = distinctNombres.filter(Boolean).length;
      const platosTotal = await platoModel.countDocuments();
      healthStatus.services.platos = {
        porTipo: platosPorTipo.reduce((acc, x) => { acc[x._id] = x.count; return acc; }, {}),
        porCategoria: platosPorCategoria.length,
        topCategorias: platosPorCategoria.slice(0, 5).map(c => ({ nombre: c._id, count: c.count })),
        platos_unicos: platosUnicos,
        platos_total: platosTotal
      };
    } catch (error) {
      healthStatus.services.platos = { status: 'error', error: error.message };
    }

    // ============================================
    // Response Time
    // ============================================
    healthStatus.responseTime = `${Date.now() - startTime}ms`;
    
    // Si algún servicio crítico está down, cambiar status
    if (healthStatus.services.mongodb?.status === 'down') {
      healthStatus.status = 'error';
    }

    const statusCode = healthStatus.status === 'ok' ? 200 : 
                      healthStatus.status === 'degraded' ? 200 : 503;
    
    res.status(statusCode).json(healthStatus);
  } catch (error) {
    logger.error('Health check failed', { error: error.message, stack: error.stack });
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error.message,
      responseTime: `${Date.now() - startTime}ms`
    });
  }
});

// FASE 7: Metrics Endpoint (Prometheus Format)
app.get('/metrics', async (req, res) => {
  try {
    const os = require('os');
    const mongoose = require('mongoose');
    const redisCache = require('./src/utils/redisCache');
    
    const memUsage = process.memoryUsage();
    const cacheStats = await redisCache.getStats();
    
    // Prometheus metrics format
    const metrics = [
      `# HELP nodejs_uptime_seconds Uptime in seconds`,
      `# TYPE nodejs_uptime_seconds gauge`,
      `nodejs_uptime_seconds ${process.uptime()}`,
      ``,
      `# HELP nodejs_memory_heap_used_bytes Heap memory used in bytes`,
      `# TYPE nodejs_memory_heap_used_bytes gauge`,
      `nodejs_memory_heap_used_bytes ${memUsage.heapUsed}`,
      ``,
      `# HELP nodejs_memory_heap_total_bytes Heap memory total in bytes`,
      `# TYPE nodejs_memory_heap_total_bytes gauge`,
      `nodejs_memory_heap_total_bytes ${memUsage.heapTotal}`,
      ``,
      `# HELP nodejs_memory_rss_bytes Resident set size in bytes`,
      `# TYPE nodejs_memory_rss_bytes gauge`,
      `nodejs_memory_rss_bytes ${memUsage.rss}`,
      ``,
      `# HELP mongodb_connections_active Active MongoDB connections`,
      `# TYPE mongodb_connections_active gauge`,
      `mongodb_connections_active ${mongoose.connection.db?.serverConfig?.s?.pool?.totalConnectionCount || 0}`,
      ``,
      `# HELP redis_cache_hits_total Total Redis cache hits`,
      `# TYPE redis_cache_hits_total counter`,
      `redis_cache_hits_total ${cacheStats.stats?.hits || 0}`,
      ``,
      `# HELP redis_cache_misses_total Total Redis cache misses`,
      `# TYPE redis_cache_misses_total counter`,
      `redis_cache_misses_total ${cacheStats.stats?.misses || 0}`,
      ``,
      `# HELP websocket_connections_total Total WebSocket connections`,
      `# TYPE websocket_connections_total gauge`,
      `websocket_connections_total ${(global.io?.of('/cocina')?.sockets?.size || 0) + (global.io?.of('/mozos')?.sockets?.size || 0)}`,
      ``
    ].join('\n');
    
    res.set('Content-Type', 'text/plain');
    res.send(metrics);
  } catch (error) {
    logger.error('Metrics endpoint failed', { error: error.message });
    res.status(500).send(`# ERROR: ${error.message}\n`);
  }
});

// No abrir HTTP hasta que MongoDB responda (evita API “media viva” sin BD)
whenConnected.then(async () => {
await cablearRedisAdapter(io);
try {
  const { backfillNumeroComandaDia } = require('./src/utils/numeroComandaDia');
  const numeracion = await backfillNumeroComandaDia();
  if (numeracion?.asignadas) {
    logger.info('Numeración diaria de comandas asignada', numeracion);
  }
  const { backfillNumeroComandaMozoHoy } = require('./src/utils/numeroComandaMozo');
  const numeracionMozo = await backfillNumeroComandaMozoHoy();
  if (numeracionMozo?.asignadas) {
    logger.info('Numeración de comandas por mozo asignada', numeracionMozo);
  }
  const { backfillNumeroTicketClienteHoy } = require('./src/utils/numeroTicketCliente');
  const numeracionTicket = await backfillNumeroTicketClienteHoy();
  if (numeracionTicket?.asignadas) {
    logger.info('Ticket de cliente (para llevar) asignado', numeracionTicket);
  }
} catch (error) {
  logger.error('Error al numerar comandas del día', { error: error.message });
}
// Escuchar en todas las interfaces de red (0.0.0.0) para permitir conexiones desde otros dispositivos
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ Puerto ${port} en uso. Cierra el otro proceso o cambia PORT en .env.\n`);
  } else {
    console.error('\n❌ Error al iniciar el servidor HTTP:', err.message || err, '\n');
  }
  process.exit(1);
});
// HTTPS adicional (puerto 3443 por defecto) para que el navegador permita el
// micrófono (dictado en noticias.html). El HTTP de siempre sigue igual.
if (process.env.HTTPS_ENABLED !== 'false') {
  try {
    const https = require('https');
    const { obtenerCredenciales, ipsLocales } = require('./src/utils/httpsLocal');
    const httpsPort = Number(process.env.HTTPS_PORT || 3443);
    const httpsServer = https.createServer(obtenerCredenciales(), app);
    io.attach(httpsServer);
    httpsServer.on('error', (err) => {
      logger.warn('HTTPS no disponible', { error: err.message, port: httpsPort });
    });
    httpsServer.listen(httpsPort, '0.0.0.0', () => {
      const urls = ipsLocales().map((ip) => `https://${ip}:${httpsPort}`);
      logger.info('Servidor HTTPS iniciado (micrófono habilitado)', { urls });
      console.log('🔒 HTTPS (para micrófono): ' + urls.join('  '));
    });
  } catch (err) {
    logger.warn('No se pudo iniciar HTTPS', { error: err.message });
  }
}

server.listen(port, '0.0.0.0', async ()=> {
  // ========== RESERVAS: Rehidratar timeouts al iniciar ==========
  try {
    logger.info('Rehidratando timeouts de reservas...');
    const resultado = await timeoutService.rehidratarTimeouts();
    logger.info('Rehidratacion completada', resultado);
  } catch (error) {
    logger.error('Error al rehidratar timeouts de reservas', { error: error.message });
  }
  try {
    const entregaAutomaticaSalioService = require('./src/services/entregaAutomaticaSalioService');
    entregaAutomaticaSalioService.iniciarBarridoEntregaAutomatica();
    const noticiasImagenesTemporales = require('./src/services/noticiasImagenesTemporales');
    noticiasImagenesTemporales.iniciarBarridoImagenesNoticia();
    const noticiasProgramadas = require('./src/services/noticiasProgramadas.service');
    noticiasProgramadas.iniciarBarridoNoticiasProgramadas();
  } catch (error) {
    logger.error('Error al iniciar barrido de entrega automática', { error: error.message });
  }
  // ========== FIN REHIDRATACION RESERVAS ==========
  
  logger.info('Servidor iniciado', {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    allowedOrigins
  });

  // ========== SEED TIPOS DE PLATO ==========
  try {
    const { seedTiposPlato } = require('./src/utils/seedTiposPlato');
    await seedTiposPlato();
  } catch (e) {
    logger.warn('Seed tipos de plato omitido', { error: e.message });
  }
  // ========== FIN SEED TIPOS DE PLATO ==========

  try {
    const { exportarCatalogoCartaAJson } = require('./src/utils/catalogoCartaPersistencia');
    const counts = await exportarCatalogoCartaAJson(null, { inmediato: true });
    logger.info('Catálogo de platos sincronizado a data/*.json', counts);
  } catch (e) {
    logger.warn('Sync catálogo carta al arranque omitido', { error: e.message });
  }
  
  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🚀 SERVIDOR INICIADO EXITOSAMENTE');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('');
  console.log('📡 Accesible desde:');
  console.log('   • Local:      http://localhost:' + port);
  const lanIp = process.env.IP || '192.168.18.11';
  console.log('   • Red local:  http://' + lanIp + ':' + port);
  console.log('');
  console.log('🔌 WebSockets activos:');
  console.log('   • /cocina  - App Cocina');
  console.log('   • /mozos   - App Mozos');
  console.log('   • /admin   - Dashboard Admin');
  console.log('');
  console.log('📅 Sistema de Reservas: ACTIVO');
  console.log('');
  console.log('🌐 Orígenes CORS permitidos:');
  allowedOrigins.forEach(origin => console.log('   • ' + origin));
  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('');
});
}).catch(() => {
  // process.exit(1) ya se ejecutó en database.js
});
