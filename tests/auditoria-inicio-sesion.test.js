const { armarRegistroInicioSesion } = require('../src/utils/auditoriaInicioSesion');

describe('inicio de sesión en auditoría', () => {
  test('cada dispositivo queda en su propio registro, con hora y app', () => {
    const req = {
      ip: '192.168.1.20',
      headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) Chrome/120.0' },
      body: { deviceId: 'tab-cocina-2', deviceName: 'Samsung Tab', plataforma: 'web' },
    };
    const a = armarRegistroInicioSesion(req, {
      usuarioId: '507f1f77bcf86cd799439011',
      nombre: 'Martha',
      rol: 'martha',
      app: 'cocina',
    });
    const b = armarRegistroInicioSesion({
      ...req,
      body: { deviceId: 'cel-mozo-9', deviceName: 'Xiaomi Redmi', plataforma: 'android' },
    }, {
      usuarioId: '507f1f77bcf86cd799439011',
      nombre: 'Martha',
      rol: 'martha',
      app: 'mozos',
    });
    expect(a.accion).toBe('usuario_autenticado');
    expect(a.deviceId).toBe('tab-cocina-2');
    expect(b.deviceId).toBe('cel-mozo-9');
    expect(a.deviceId).not.toBe(b.deviceId);
    expect(a.metadata.resumen).toBe('App Cocina · Samsung Tab');
    expect(b.metadata.appNombre).toBe('App Mozos');
    expect(a.timestamp).toBeInstanceOf(Date);
    expect(a.ip).toBe('192.168.1.20');
    const cierre = armarRegistroInicioSesion(req, {
      usuarioId: '507f1f77bcf86cd799439011',
      nombre: 'Martha',
      rol: 'martha',
      app: 'backend',
      accion: 'usuario_desconectado',
    });
    expect(cierre.accion).toBe('usuario_desconectado');
    expect(cierre.metadata.appNombre).toBe('Backend');
    expect(cierre.deviceId).toBe('tab-cocina-2');
  });
});
