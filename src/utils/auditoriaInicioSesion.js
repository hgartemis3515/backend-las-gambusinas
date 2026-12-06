const APPS = {
  cocina: 'App Cocina',
  mozos: 'App Mozos',
  backend: 'Backend',
};

function resumirAgente(ua) {
  const s = String(ua || '');
  if (/iPad/i.test(s)) return 'iPad';
  if (/iPhone/i.test(s)) return 'iPhone';
  if (/Android/i.test(s)) return 'Android';
  if (/Edg\//i.test(s)) return 'Edge';
  if (/Chrome\//i.test(s)) return 'Chrome';
  if (/Firefox\//i.test(s)) return 'Firefox';
  if (/Safari\//i.test(s)) return 'Safari';
  return 'Navegador';
}

function ipDe(req) {
  const fwd = req?.headers?.['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req?.ip || req?.socket?.remoteAddress || null;
}

function armarRegistroInicioSesion(req, { usuarioId, nombre, rol, app, accion } = {}) {
  const ua = req?.headers?.['user-agent'] || null;
  const deviceId = String(req?.body?.deviceId || req?.headers?.['x-device-id'] || '').trim().slice(0, 120) || null;
  const dispositivo = String(req?.body?.deviceName || req?.body?.dispositivo || '').trim().slice(0, 160)
    || resumirAgente(ua);
  const plataforma = String(req?.body?.plataforma || '').trim().slice(0, 40) || null;
  const appNombre = APPS[app] || String(app || 'App');
  const hora = new Date();
  return {
    accion: accion === 'usuario_desconectado' ? 'usuario_desconectado' : 'usuario_autenticado',
    entidadTipo: 'mozo',
    entidadId: usuarioId || null,
    usuario: usuarioId || null,
    usuarioNombre: nombre || null,
    ip: ipDe(req),
    deviceId,
    timestamp: hora,
    metadata: {
      app: app || null,
      appNombre,
      dispositivo,
      plataforma,
      rol: rol || null,
      userAgent: ua,
      resumen: [appNombre, dispositivo].filter(Boolean).join(' · '),
    },
  };
}

async function guardarRegistroSesion(req, datos, fallo) {
  try {
    if (!datos?.usuarioId) return;
    const AuditoriaAcciones = require('../database/models/auditoriaAcciones.model');
    await AuditoriaAcciones.create(armarRegistroInicioSesion(req, datos));
  } catch (error) {
    console.error(fallo, error.message);
  }
}

async function registrarInicioSesion(req, datos) {
  return guardarRegistroSesion(req, { ...datos, accion: 'usuario_autenticado' }, 'No se pudo registrar el inicio de sesión:');
}

async function registrarCierreSesion(req, datos) {
  return guardarRegistroSesion(req, { ...datos, accion: 'usuario_desconectado' }, 'No se pudo registrar el cierre de sesión:');
}

module.exports = {
  resumirAgente,
  armarRegistroInicioSesion,
  registrarInicioSesion,
  registrarCierreSesion,
};
