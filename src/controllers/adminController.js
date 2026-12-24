/**
 * ADMIN CONTROLLER
 * Endpoints para autenticación administrativa
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { autenticarMozo, obtenerMozosPorId } = require('../repository/mozos.repository');
const rolesRepository = require('../repository/roles.repository');
const { JWT_SECRET, adminAuth } = require('../middleware/adminAuth');
const logger = require('../utils/logger');
const { esPinCocinaValido, normalizarPinCocina, PIN_COCINA_MIN, PIN_COCINA_MAX } = require('../utils/pinCocina');
const { resolverExpiryJwtMozos } = require('../utils/jwtMozosExpiry');
const { registrarInicioSesion, registrarCierreSesion } = require('../utils/auditoriaInicioSesion');

function urlPublicaAppCocina() {
    const envUrl = process.env.APP_COCINA_PUBLIC_URL;
    if (!envUrl) return null;
    return String(envUrl).replace(/\/$/, '');
}

function encodeHubAuthHash(token, usuario) {
    const slim = JSON.stringify({
        token,
        usuario: {
            id: usuario.id,
            _id: usuario.id,
            name: usuario.name,
            rol: usuario.rol,
            permisos: usuario.permisos || [],
            reglas: usuario.reglas || []
        }
    });
    const b64 = Buffer.from(slim, 'utf8').toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return `#hubAuth=${b64}`;
}

function emitirSesionCocina(mozoConRol, fallback = {}) {
    const id = mozoConRol._id || fallback.id;
    const name = mozoConRol.name || fallback.name;
    const rolUsuario = mozoConRol.rol || fallback.rol;
    const permisos = mozoConRol.permisosEfectivos || fallback.permisos || [];
    const reglas = mozoConRol.reglasEfectivas || fallback.reglas || [];
    const token = jwt.sign(
        {
            id,
            name,
            DNI: mozoConRol.DNI || fallback.DNI,
            rol: rolUsuario,
            permisos,
            reglas,
            app: 'cocina',
            sesionPersistente: true
        },
        JWT_SECRET,
        { expiresIn: process.env.COCINA_JWT_EXPIRY || '30d' }
    );
    const usuario = {
        id,
        name,
        rol: rolUsuario,
        permisos,
        reglas,
        hasPinCocina: esPinCocinaValido(String(mozoConRol.pinAcceso || '').trim()),
    };
    return {
        token,
        usuario,
        hubAuthHash: encodeHubAuthHash(token, usuario)
    };
}

/**
 * POST /api/admin/auth/logout
 * Cierre de sesión de App Cocina, App Mozos o el backend. Una fila por dispositivo.
 */
router.post('/admin/auth/logout', async (req, res) => {
    try {
        const authHeader = req.headers.authorization || '';
        let decoded = null;
        if (authHeader.startsWith('Bearer ')) {
            try {
                decoded = jwt.verify(authHeader.substring(7), JWT_SECRET);
            } catch (e) {
                decoded = null;
            }
        }
        const app = ['cocina', 'mozos', 'backend'].includes(req.body?.app) ? req.body.app : 'backend';
        if (decoded?.id) {
            await registrarCierreSesion(req, {
                usuarioId: decoded.id,
                nombre: decoded.name,
                rol: decoded.rol,
                app,
            });
        }
        res.json({ ok: true });
    } catch (error) {
        res.json({ ok: true });
    }
});

/**
 * POST /api/admin/auth
 * Autenticar administrador (mozo con rol admin/supervisor)
 */
router.post('/admin/auth', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Usuario y contraseña son requeridos' });
        }
        
        const passwordDigits = String(password).replace(/\D/g, '');
        let mozo = null;
        if (passwordDigits.length >= 6) {
            mozo = await autenticarMozo(username, passwordDigits);
        }
        if (!mozo) {
            const { autenticarPasswordWeb } = require('../repository/mozos.repository');
            mozo = await autenticarPasswordWeb(username, password);
        }
        if (!mozo) {
            if (passwordDigits.length < 6 && String(password).length < 6) {
                return res.status(400).json({ error: 'Contraseña inválida' });
            }
            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }
        
        // Obtener información completa del rol y permisos
        const mozoConRol = await rolesRepository.obtenerMozoConRol(mozo._id);
        
        // Determinar el rol (usar el de BD o default)
        const rol = mozoConRol?.rol || mozo.rol || 'mozos';
        const permisos = mozoConRol?.permisosEfectivos || rolesRepository.PERMISOS_POR_ROL_SISTEMA[rol] || [];
        const reglas = mozoConRol?.reglasEfectivas || [];

        // Verificar si tiene acceso al dashboard (admin, supervisor o rol con gestión)
        const tieneAccesoDashboard = rol === 'admin'
            || rol === 'supervisor'
            || rol === 'cajero'
            || permisos.includes('gestionar-roles')
            || permisos.includes('ver-reportes')
            || permisos.includes('ver-inventario')
            || permisos.includes('ver-auditoria');

        if (!tieneAccesoDashboard) {
            logger.warn('Intento de acceso al dashboard sin permisos', {
                username,
                rol,
                mozoId: mozo._id
            });
            return res.status(403).json({ 
                error: 'No tiene permisos para acceder al dashboard administrativo',
                rol: rol
            });
        }
        
        // Generar token JWT con información de rol y permisos
        const token = jwt.sign(
            {
                id: mozo._id,
                name: mozo.name,
                DNI: mozo.DNI,
                rol: rol,
                permisos: permisos,
                reglas: reglas
            },
            JWT_SECRET,
            {
                expiresIn: process.env.ADMIN_JWT_EXPIRY || '7d' // Token admin válido 7 días (refrescable via /admin/auth/refresh)
            }
        );
        
        logger.info('Usuario autenticado en dashboard', {
            mozoId: mozo._id,
            name: mozo.name,
            rol: rol
        });

        await registrarInicioSesion(req, {
            usuarioId: mozo._id,
            nombre: mozo.name,
            rol,
            app: 'backend',
        });
        
        res.json({
            token,
            usuario: {
                id: mozo._id,
                name: mozo.name,
                DNI: mozo.DNI,
                rol: rol,
                permisos: permisos,
                reglas: reglas
            }
        });
        
    } catch (error) {
        logger.error('Error en autenticación admin', { 
            error: error.message,
            stack: error.stack 
        });
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

/**
 * POST /api/admin/auth/refresh
 * Renueva el token JWT del panel admin (dashboard) antes o despues de expirar.
 * Ventana de gracia: acepta el token expirado y emite uno nuevo si el usuario sigue activo.
 * Esto evita que cocineros.html / admin.html pierdan acceso cada 24h sin re-login manual.
 */
router.post('/admin/auth/refresh', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Token no proporcionado' });
        }
        const token = authHeader.substring(7);

        // Verificar permitiendo decodificar aun si ya expiro (ventana de gracia)
        let decoded;
        try {
            decoded = jwt.verify(token, JWT_SECRET);
        } catch (err) {
            if (err.name === 'TokenExpiredError') {
                decoded = jwt.verify(token, JWT_SECRET, { ignoreExpiration: true });
            } else {
                throw err;
            }
        }

        if (!decoded || !decoded.id) {
            return res.status(401).json({ error: 'Token inválido' });
        }

        const mozoConRol = await rolesRepository.obtenerMozoConRol(decoded.id);
        if (!mozoConRol) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        if (mozoConRol.activo === false) {
            return res.status(403).json({ error: 'Usuario inactivo' });
        }

        const rol = mozoConRol.rol || decoded.rol || 'mozos';
        const permisos = mozoConRol.permisosEfectivos || decoded.permisos || [];
        const reglas = mozoConRol.reglasEfectivas || [];

        const nuevoToken = jwt.sign(
            {
                id: decoded.id,
                name: mozoConRol.name || decoded.name,
                DNI: mozoConRol.DNI || decoded.DNI,
                rol,
                permisos,
                reglas
            },
            JWT_SECRET,
            { expiresIn: process.env.ADMIN_JWT_EXPIRY || '7d' }
        );

        logger.info('Token admin renovado', { mozoId: decoded.id, name: mozoConRol.name, rol });

        res.json({
            token: nuevoToken,
            usuario: {
                id: decoded.id,
                name: mozoConRol.name || decoded.name,
                DNI: mozoConRol.DNI || decoded.DNI,
                rol,
                permisos,
                reglas
            }
        });
    } catch (error) {
        logger.error('Error al renovar token admin', { error: error.message });
        res.status(401).json({ error: 'No se pudo renovar la sesión' });
    }
});

/**
 * GET /api/admin/verify
 * Verificar si el token es válido y retornar información del usuario con permisos
 */
router.get('/admin/verify', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Token no proporcionado' });
        }
        
        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        
        // Obtener información actualizada del usuario con permisos
        const mozoConRol = await rolesRepository.obtenerMozoConRol(decoded.id);
        
        if (!mozoConRol) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        // Verificar si el usuario está activo
        if (mozoConRol.activo === false) {
            return res.status(403).json({ error: 'Usuario inactivo' });
        }
        
        res.json({
            valid: true,
            usuario: {
                id: decoded.id,
                name: decoded.name,
                rol: mozoConRol.rol,
                permisos: mozoConRol.permisosEfectivos,
                activo: mozoConRol.activo
            }
        });
        
    } catch (error) {
        logger.error('Error en verificación de token', { 
            error: error.message 
        });
        res.status(401).json({ error: 'Token inválido o expirado' });
    }
});

/**
 * GET /api/admin/perfil
 * Obtener perfil completo del usuario autenticado
 */
router.get('/admin/perfil', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Token no proporcionado' });
        }
        
        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        
        const mozoConRol = await rolesRepository.obtenerMozoConRol(decoded.id);
        
        if (!mozoConRol) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        res.json({
            success: true,
            data: mozoConRol
        });
        
    } catch (error) {
        logger.error('Error al obtener perfil', { 
            error: error.message 
        });
        res.status(401).json({ error: 'Token inválido o expirado' });
    }
});

/**
 * POST /api/admin/mozos/auth
 * Autenticación para App Mozos (retorna rol y permisos)
 */
router.post('/admin/mozos/auth', async (req, res) => {
    try {
        const username = String(req.body?.username ?? '').trim();
        const password = String(req.body?.password ?? '').trim();
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Usuario y DNI son requeridos' });
        }

        const dniDigits = password.replace(/\D/g, '');
        if (dniDigits.length < 6) {
            return res.status(400).json({ error: 'La contraseña debe tener al menos 6 dígitos' });
        }

        const mozo = await autenticarMozo(username, dniDigits);
        
        if (!mozo) {
            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }
        
        // Obtener información completa del rol y permisos
        const mozoConRol = await rolesRepository.obtenerMozoConRol(mozo._id);
        
        // Verificar si está activo
        if (mozoConRol?.activo === false) {
            return res.status(403).json({ error: 'Usuario inactivo' });
        }
        
        const rol = mozoConRol?.rol || 'mozos';
        const permisos = mozoConRol?.permisosEfectivos || rolesRepository.PERMISOS_POR_ROL[rol] || [];
        const rememberMe = req.body?.rememberMe === true || req.body?.rememberMe === 'true';
        const expiresIn = resolverExpiryJwtMozos(rememberMe);

        // 12h por turno; Recordarme = 7 días en este dispositivo
        const token = jwt.sign(
            {
                id: mozo._id,
                name: mozo.name,
                DNI: mozo.DNI,
                rol: rol,
                permisos: permisos,
                app: 'mozos',
                rememberMe
            },
            JWT_SECRET,
            { expiresIn }
        );
        
        logger.info('Usuario autenticado en App Mozos', {
            mozoId: mozo._id,
            name: mozo.name,
            rol: rol,
            expiresIn,
            rememberMe
        });

        await registrarInicioSesion(req, {
            usuarioId: mozo._id,
            nombre: mozo.name,
            rol,
            app: 'mozos',
        });
        
        res.json({
            token,
            expiresIn,
            rememberMe,
            usuario: {
                id: mozo._id,
                name: mozo.name,
                DNI: mozo.DNI,
                phoneNumber: mozo.phoneNumber,
                rol: rol,
                permisos: permisos,
                prefsApp: mozo.prefsApp || {}
            }
        });
        
    } catch (error) {
        logger.error('Error en autenticación App Mozos', { 
            error: error.message 
        });
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

/**
 * POST /api/admin/cocina/auth
 * Autenticación para App Cocina (usuario + contraseña/DNI)
 */
router.post('/admin/cocina/auth', async (req, res) => {
    try {
        const { username, password, dni } = req.body;
        
        // Log de depuración
        console.log('[Cocina Auth] Request recibido:', { username, password, dni });
        
        // Soportar tanto el formato nuevo (username + password) como el anterior (solo dni)
        let dniNumber;
        let mozo;
        
        if (username && password) {
            const passwordDigits = String(password).replace(/\D/g, '');
            if (passwordDigits.length < 6) {
                return res.status(400).json({ error: 'Contraseña inválida' });
            }
            mozo = await autenticarMozo(username, passwordDigits);
            
            if (!mozo) {
                return res.status(401).json({ error: 'Credenciales incorrectas' });
            }
        } else if (dni) {
            // Formato anterior: solo DNI (mantener retrocompatibilidad)
            dniNumber = parseInt(dni, 10);
            
            if (isNaN(dniNumber) || dniNumber <= 0) {
                return res.status(400).json({ error: 'DNI inválido' });
            }
            
            // Buscar mozo por DNI
            mozo = await obtenerMozosPorId(dniNumber);
            
            if (!mozo) {
                // Intentar buscar por campo DNI
                const mozosModel = require('../database/models/mozos.model');
                mozo = await mozosModel.findOne({ DNI: dniNumber });
                
                if (!mozo) {
                    return res.status(401).json({ error: 'DNI no registrado' });
                }
            }
        } else {
            return res.status(400).json({ error: 'Usuario y contraseña son requeridos' });
        }
        
        // Obtener información del rol
        const mozoConRol = await rolesRepository.obtenerMozoConRol(mozo._id);

        // Determinar el rol (usar el de BD o verificar si es admin por nombre)
        const rolUsuario = mozoConRol?.rol || (username?.toLowerCase() === 'admin' ? 'admin' : null);

        if (mozoConRol?.activo === false) {
            return res.status(403).json({ error: 'Usuario inactivo' });
        }

        // Permiso de acceso al app de cocina
        const permisos = mozoConRol?.permisosEfectivos || rolesRepository.PERMISOS_POR_ROL_SISTEMA[rolUsuario] || [];
        const reglas = mozoConRol?.reglasEfectivas || rolesRepository.REGLAS_POR_ROL_SISTEMA[rolUsuario] || [];
        const tienePermisoCocina = rolUsuario === 'admin'
            || rolUsuario === 'supervisor'
            || rolUsuario === 'cocinero'
            || permisos.includes('ver-comandas-cocina');

        if (!tienePermisoCocina) {
            return res.status(403).json({
                error: 'No tiene permisos para acceder a la App Cocina',
                rol: rolUsuario || 'sin rol'
            });
        }

        const token = jwt.sign(
            {
                id: mozo._id,
                name: mozo.name,
                DNI: mozo.DNI,
                rol: rolUsuario,
                permisos: permisos,
                reglas: reglas,
                app: 'cocina',
                sesionPersistente: true
            },
            JWT_SECRET,
            { expiresIn: process.env.COCINA_JWT_EXPIRY || '30d' }
        );

        logger.info('Usuario autenticado en App Cocina', {
            mozoId: mozo._id,
            name: mozo.name,
            rol: rolUsuario
        });

        await registrarInicioSesion(req, {
            usuarioId: mozo._id,
            nombre: mozo.name,
            rol: rolUsuario,
            app: 'cocina',
        });

        res.json({
            token,
            usuario: {
                id: mozo._id,
                name: mozo.name,
                rol: rolUsuario,
                permisos: permisos,
                reglas: reglas,
                hasPinCocina: esPinCocinaValido(String(mozo.pinAcceso || '').trim()),
            }
        });
        
    } catch (error) {
        logger.error('Error en autenticación App Cocina', { 
            error: error.message 
        });
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

/**
 * POST /api/admin/cocina/auth/sso
 * Emite JWT de App Cocina para el usuario ya autenticado en el dashboard (sin re-login).
 */
router.post('/admin/cocina/auth/sso', adminAuth, async (req, res) => {
    try {
        const mozoConRol = await rolesRepository.obtenerMozoConRol(req.admin.id);
        if (!mozoConRol) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        if (mozoConRol.activo === false) {
            return res.status(403).json({ error: 'Usuario inactivo' });
        }

        const rolUsuario = mozoConRol.rol || req.admin.rol;
        const permisos = mozoConRol.permisosEfectivos || req.admin.permisos || [];
        const tienePermisoCocina = rolUsuario === 'admin'
            || rolUsuario === 'supervisor'
            || rolUsuario === 'cocinero'
            || permisos.includes('ver-comandas-cocina');

        if (!tienePermisoCocina) {
            return res.status(403).json({
                error: 'No tiene permisos para acceder a la App Cocina',
                rol: rolUsuario || 'sin rol'
            });
        }

        const sesion = emitirSesionCocina(mozoConRol, req.admin);
        const cocinaUrl = urlPublicaAppCocina();

        logger.info('SSO dashboard → App Cocina', {
            mozoId: mozoConRol._id,
            name: mozoConRol.name,
            rol: rolUsuario
        });

        res.json({
            ...sesion,
            ...(cocinaUrl ? { cocinaUrl } : {})
        });
    } catch (error) {
        logger.error('Error en SSO App Cocina', { error: error.message });
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

/**
 * GET /api/admin/auth/me
 * Obtener información del usuario autenticado (para topbar y perfil)
 */
router.get('/admin/auth/me', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Token no proporcionado' });
        }
        
        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        
        const mozoConRol = await rolesRepository.obtenerMozoConRol(decoded.id);
        
        if (!mozoConRol) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        // Separar nombre y apellido
        const nombreCompleto = mozoConRol.name || '';
        const partes = nombreCompleto.trim().split(/\s+/);
        const nombre = partes[0] || '';
        const apellido = partes.slice(1).join(' ') || '';
        
        res.json({
            success: true,
            usuario: {
                id: decoded.id,
                nombre: nombre,
                apellido: apellido,
                email: mozoConRol.email || '',
                telefono: mozoConRol.telefono || '',
                rol: {
                    nombre: mozoConRol.rol || 'Usuario',
                    permisos: mozoConRol.permisosEfectivos || []
                },
                foto: mozoConRol.foto || null,
                area: mozoConRol.area?.nombre || 'General',
                fechaIngreso: mozoConRol.createdAt || null,
                activo: mozoConRol.activo !== false
            }
        });
        
    } catch (error) {
        logger.error('Error al obtener usuario actual', { 
            error: error.message 
        });
        res.status(401).json({ error: 'Token inválido o expirado' });
    }
});

/**
 * PUT /api/admin/auth/perfil
 * Actualizar perfil del usuario autenticado
 */
router.put('/admin/auth/perfil', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Token no proporcionado' });
        }
        
        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        
        const { nombre, apellido, email, telefono, dosFactores } = req.body;
        
        // Actualizar en la base de datos
        const Mozo = require('../database/models/mozos.model');
        const nombreCompleto = `${nombre || ''} ${apellido || ''}`.trim();
        
        const actualizado = await Mozo.findByIdAndUpdate(
            decoded.id,
            {
                name: nombreCompleto || decoded.name,
                email: email || '',
                telefono: telefono || '',
                dosFactores: dosFactores || false
            },
            { new: true }
        );
        
        if (!actualizado) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        logger.info('Perfil actualizado', { mozoId: decoded.id });
        
        res.json({
            success: true,
            message: 'Perfil actualizado correctamente',
            usuario: {
                nombre: nombre,
                apellido: apellido,
                email: email,
                telefono: telefono,
                dosFactores: dosFactores
            }
        });
        
    } catch (error) {
        logger.error('Error al actualizar perfil', { 
            error: error.message 
        });
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

/**
 * POST /api/admin/usuarios/perfil/foto
 * Subir foto de perfil
 */
router.post('/admin/usuarios/perfil/foto', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Token no proporcionado' });
        }
        
        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        
        // Aquí iría la lógica de subida de archivo
        // Por ahora retornamos un placeholder
        const fotoUrl = `/uploads/perfil/${decoded.id}.jpg`;
        
        // Actualizar en BD
        const Mozo = require('../database/models/mozos.model');
        await Mozo.findByIdAndUpdate(decoded.id, { foto: fotoUrl });
        
        logger.info('Foto de perfil actualizada', { mozoId: decoded.id });
        
        res.json({
            success: true,
            fotoUrl: fotoUrl,
            message: 'Foto de perfil actualizada'
        });
        
    } catch (error) {
        logger.error('Error al subir foto de perfil', { 
            error: error.message 
        });
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

/**
 * POST /api/admin/cocina/auth/refresh
 * Renueva el token JWT de la App Cocina (sesion persistente)
 * Acepta el token actual (aunque este proximo a expirar) y emite uno nuevo.
 */
router.post('/admin/cocina/auth/refresh', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Token no proporcionado' });
        }

        const token = authHeader.substring(7);

        // Verificar el token permitiendo decodificar aun si ya expiro (ventana de gracia)
        let decoded;
        try {
            decoded = jwt.verify(token, JWT_SECRET);
        } catch (err) {
            if (err.name === 'TokenExpiredError') {
                decoded = jwt.verify(token, JWT_SECRET, { ignoreExpiration: true });
            } else {
                throw err;
            }
        }

        if (!decoded || decoded.app !== 'cocina') {
            return res.status(401).json({ error: 'Token no pertenece a la App Cocina' });
        }

        const mozoConRol = await rolesRepository.obtenerMozoConRol(decoded.id);

        if (!mozoConRol) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        if (mozoConRol.activo === false) {
            return res.status(403).json({ error: 'Usuario inactivo' });
        }

        const rolUsuario = mozoConRol.rol || decoded.rol;
        const permisos = mozoConRol.permisosEfectivos || decoded.permisos || [];
        const reglas = mozoConRol.reglasEfectivas || decoded.reglas || [];

        const nuevoToken = jwt.sign(
            {
                id: decoded.id,
                name: mozoConRol.name || decoded.name,
                DNI: mozoConRol.DNI || decoded.DNI,
                rol: rolUsuario,
                permisos: permisos,
                reglas: reglas,
                app: 'cocina',
                sesionPersistente: true
            },
            JWT_SECRET,
            { expiresIn: process.env.COCINA_JWT_EXPIRY || '30d' }
        );

        logger.info('Token renovado para App Cocina', {
            mozoId: decoded.id,
            name: mozoConRol.name,
            rol: rolUsuario
        });

        res.json({
            token: nuevoToken,
            usuario: {
                id: decoded.id,
                name: mozoConRol.name || decoded.name,
                rol: rolUsuario,
                permisos: permisos,
                reglas: reglas
            }
        });
    } catch (error) {
        logger.error('Error al renovar token de App Cocina', { error: error.message });
        res.status(401).json({ error: 'No se pudo renovar la sesion' });
    }
});

/**
 * POST /api/admin/cocina/desbloquear-pantalla
 * Valida la clave de 6, 7 u 8 dígitos del usuario o la clave universal de admin.
 */
router.post('/admin/cocina/desbloquear-pantalla', adminAuth, async (req, res) => {
    try {
        if (req.admin?.app && req.admin.app !== 'cocina') {
            return res.status(403).json({ error: 'Solo aplica a la App Cocina' });
        }
        const pin = normalizarPinCocina(req.body?.pin);
        if (!esPinCocinaValido(pin)) {
            return res.status(400).json({ error: `La clave debe tener entre ${PIN_COCINA_MIN} y ${PIN_COCINA_MAX} dígitos` });
        }

        const mozosModel = require('../database/models/mozos.model');
        const yo = await mozosModel.findById(req.admin.id).select('pinAcceso activo rol').lean();
        if (!yo || yo.activo === false) {
            return res.status(403).json({ error: 'Usuario inactivo' });
        }

        const mio = String(yo.pinAcceso || '').trim();
        if (mio && mio === pin) {
            return res.json({ success: true });
        }

        const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
        const cfg = await ConfiguracionSistema.obtenerConfiguracion();
        const universal = String(cfg?.pinUniversalCocina || '').trim();
        if (universal && universal === pin) {
            return res.json({ success: true, via: 'universal' });
        }

        if (!mio) {
            return res.status(400).json({
                error: `Este usuario no tiene clave de ${PIN_COCINA_MIN} a ${PIN_COCINA_MAX} dígitos. Configúrala en Usuarios.`,
            });
        }
        return res.status(401).json({ error: 'Clave incorrecta' });
    } catch (error) {
        logger.error('Error al desbloquear pantalla cocina', { error: error.message });
        return res.status(500).json({ error: 'No se pudo verificar la clave' });
    }
});

function esAdminToken(admin) {
    return String(admin?.rol || '').toLowerCase() === 'admin';
}

/**
 * GET /api/admin/cocina/clave-universal
 * Clave de 6, 7 u 8 dígitos compartida por todos los admin (abre cualquier bloqueo).
 */
router.get('/admin/cocina/clave-universal', adminAuth, async (req, res) => {
    try {
        if (!esAdminToken(req.admin)) {
            return res.status(403).json({ error: 'Solo el admin puede ver la clave universal' });
        }
        const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
        const cfg = await ConfiguracionSistema.obtenerConfiguracion();
        return res.json({
            success: true,
            pin: String(cfg?.pinUniversalCocina || '')
        });
    } catch (error) {
        logger.error('Error al leer clave universal cocina', { error: error.message });
        return res.status(500).json({ error: 'No se pudo leer la clave universal' });
    }
});

/**
 * PUT /api/admin/cocina/clave-universal
 * Misma clave para todos los admin. Vacío la borra.
 */
router.put('/admin/cocina/clave-universal', adminAuth, async (req, res) => {
    try {
        if (!esAdminToken(req.admin)) {
            return res.status(403).json({ error: 'Solo el admin puede configurar la clave universal' });
        }
        const pin = normalizarPinCocina(req.body?.pin);
        if (pin && !esPinCocinaValido(pin)) {
            return res.status(400).json({ error: `La clave universal debe tener entre ${PIN_COCINA_MIN} y ${PIN_COCINA_MAX} dígitos o quedar vacía` });
        }
        const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
        const cfg = await ConfiguracionSistema.obtenerConfiguracion();
        cfg.pinUniversalCocina = pin || '';
        await cfg.save();
        try {
            const redisCache = require('../utils/redisCache');
            await redisCache.invalidateCustom('configuracion', 'sistema');
            await redisCache.invalidateCustom('facturacion', 'fiscal');
        } catch (_) { /* cache opcional */ }
        logger.info('Clave universal cocina actualizada', { adminId: req.admin.id, configurada: !!pin });
        return res.json({ success: true, pin: pin || '' });
    } catch (error) {
        logger.error('Error al guardar clave universal cocina', { error: error.message });
        return res.status(500).json({ error: 'No se pudo guardar la clave universal' });
    }
});

function normalizarPin3(raw) {
    return String(raw || '').replace(/\D/g, '').slice(0, 3);
}

function esPin3(pin) {
    return /^\d{3}$/.test(pin);
}

function normalizarPinsFijos(lista) {
    const out = [];
    const seen = new Set();
    for (const raw of Array.isArray(lista) ? lista : []) {
        const pin = normalizarPin3(raw);
        if (!esPin3(pin) || seen.has(pin)) continue;
        seen.add(pin);
        out.push(pin);
    }
    return out;
}

function generarPinsUnicoUso(excluir, cantidad = 15) {
    const banned = new Set(excluir || []);
    const set = new Set();
    let guard = 0;
    while (set.size < cantidad && guard < 8000) {
        guard += 1;
        const pin = String(Math.floor(Math.random() * 1000)).padStart(3, '0');
        if (banned.has(pin) || set.has(pin)) continue;
        set.add(pin);
    }
    return [...set];
}

async function invalidarCacheConfiguracion() {
    try {
        const redisCache = require('../utils/redisCache');
        await redisCache.invalidateCustom('configuracion', 'sistema');
        await redisCache.invalidateCustom('facturacion', 'fiscal');
    } catch (_) { /* cache opcional */ }
}

function pinsAutorizacionRespuesta(cfg) {
    return {
        success: true,
        pins: Array.isArray(cfg.pinsAutorizacionOrden) ? cfg.pinsAutorizacionOrden : [],
        pinsUnicoUso: Array.isArray(cfg.pinsAutorizacionOrdenUnicoUso) ? cfg.pinsAutorizacionOrdenUnicoUso : []
    };
}

/**
 * GET /api/admin/cocina/pins-autorizacion-orden
 * 4 combinaciones fijas + códigos de un solo uso. Solo admin.
 */
router.get('/admin/cocina/pins-autorizacion-orden', adminAuth, async (req, res) => {
    try {
        if (!esAdminToken(req.admin)) {
            return res.status(403).json({ error: 'Solo el admin puede ver las combinaciones' });
        }
        const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
        const cfg = await ConfiguracionSistema.obtenerConfiguracion();
        return res.json(pinsAutorizacionRespuesta(cfg));
    } catch (error) {
        logger.error('Error al leer combinaciones de autorización', { error: error.message });
        return res.status(500).json({ error: 'No se pudieron leer las combinaciones' });
    }
});

/**
 * PUT /api/admin/cocina/pins-autorizacion-orden
 * Body { pins: ['123','456','789','012'] } guarda 4 fijos.
 * Body { regenerarUnicoUso: true } crea 15 códigos aleatorios de un solo uso.
 */
router.put('/admin/cocina/pins-autorizacion-orden', adminAuth, async (req, res) => {
    try {
        if (!esAdminToken(req.admin)) {
            return res.status(403).json({ error: 'Solo el admin puede cambiar las combinaciones' });
        }
        const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
        const cfg = await ConfiguracionSistema.obtenerConfiguracion();
        const quiereFijos = Array.isArray(req.body?.pins);
        const quiereUnico = req.body?.regenerarUnicoUso === true || req.body?.regenerar === true;
        if (!quiereFijos && !quiereUnico) {
            return res.status(400).json({ error: 'Envíe pins (4 fijos) o regenerarUnicoUso' });
        }
        if (quiereFijos) {
            const pins = normalizarPinsFijos(req.body.pins);
            if (pins.length !== 4) {
                return res.status(400).json({ error: 'Debe elegir 4 combinaciones distintas de 3 dígitos' });
            }
            cfg.pinsAutorizacionOrden = pins;
        }
        if (quiereUnico) {
            const fijos = Array.isArray(cfg.pinsAutorizacionOrden) ? cfg.pinsAutorizacionOrden : [];
            cfg.pinsAutorizacionOrdenUnicoUso = generarPinsUnicoUso(fijos, 15);
        }
        await cfg.save();
        await invalidarCacheConfiguracion();
        logger.info('Combinaciones de autorización actualizadas', {
            adminId: req.admin.id,
            fijos: quiereFijos,
            unicoUso: quiereUnico
        });
        return res.json(pinsAutorizacionRespuesta(cfg));
    } catch (error) {
        logger.error('Error al guardar combinaciones de autorización', { error: error.message });
        return res.status(500).json({ error: 'No se pudieron guardar las combinaciones' });
    }
});

/**
 * POST /api/admin/cocina/autorizar-orden
 * La app de cocina envía 3 dígitos. No devuelve las combinaciones.
 * Los 4 fijos se reutilizan; los de un solo uso se consumen.
 */
router.post('/admin/cocina/autorizar-orden', adminAuth, async (req, res) => {
    try {
        if (req.admin?.app && req.admin.app !== 'cocina' && !esAdminToken(req.admin)) {
            return res.status(403).json({ error: 'Solo aplica a la App Cocina' });
        }
        const pin = normalizarPin3(req.body?.pin);
        if (!esPin3(pin)) {
            return res.status(400).json({ success: false, error: 'La combinación debe tener 3 dígitos' });
        }
        const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
        const cfg = await ConfiguracionSistema.obtenerConfiguracion();
        const fijos = Array.isArray(cfg.pinsAutorizacionOrden) ? cfg.pinsAutorizacionOrden : [];
        if (fijos.includes(pin)) {
            return res.json({ success: true });
        }
        const unicos = Array.isArray(cfg.pinsAutorizacionOrdenUnicoUso) ? cfg.pinsAutorizacionOrdenUnicoUso.slice() : [];
        const idx = unicos.indexOf(pin);
        if (idx < 0) {
            return res.status(403).json({ success: false, error: 'Combinación incorrecta' });
        }
        unicos.splice(idx, 1);
        cfg.pinsAutorizacionOrdenUnicoUso = unicos;
        await cfg.save();
        await invalidarCacheConfiguracion();
        return res.json({ success: true, unicoUso: true });
    } catch (error) {
        logger.error('Error al autorizar orden', { error: error.message });
        return res.status(500).json({ success: false, error: 'No se pudo verificar la combinación' });
    }
});

module.exports = router;

