'use strict';

const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const router = express.Router();
const { adminAuth, checkPermission, JWT_SECRET } = require('../middleware/adminAuth');
const repo = require('../repository/noticias.repository');
const { ymdOperativo } = require('../utils/diaOperativoRestaurante');
const logger = require('../utils/logger');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'noticias');
if (!fs.existsSync(UPLOAD_DIR)) {
    try { fs.mkdirSync(UPLOAD_DIR, { recursive: true }); } catch (_) { /* ya existe */ }
}

const MIME_IMG = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const upload = multer({
    storage: multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
        filename: (_req, file, cb) => {
            const mime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
            const ext = MIME_IMG[mime] || 'jpg';
            cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`);
        },
    }),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const mime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
        if (MIME_IMG[mime]) return cb(null, true);
        cb(new Error('Solo JPEG, PNG o WebP'));
    },
});

function requireJwt(req, res, next) {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'Token no proporcionado' });
    try {
        const decoded = jwt.verify(header.slice(7), JWT_SECRET);
        req.usuario = decoded;
        next();
    } catch (_) {
        return res.status(401).json({ error: 'Token inválido o expirado' });
    }
}

function puedePublicar(req, res, next) {
    const rol = req.admin?.rol;
    if (rol === 'admin' || rol === 'supervisor' || rol === 'cajero') return next();
    return checkPermission('publicar-noticias')(req, res, next);
}

// Código de un solo uso para abrir noticias en HTTPS sin pedir la clave otra vez.
const puentesSesion = new Map();

function guardarPuente(token) {
    const ahora = Date.now();
    for (const [k, v] of puentesSesion) {
        if (v.exp <= ahora) puentesSesion.delete(k);
    }
    const code = crypto.randomBytes(24).toString('hex');
    puentesSesion.set(code, { token, exp: ahora + 60_000 });
    return code;
}

function emitirDirigido(evento, payload, destino = {}) {
    const io = global.io;
    if (!io) return;
    const aviso = { ...payload, ...destino };
    const cocina = io.of('/cocina');
    const mozos = io.of('/mozos');
    try {
        const alcance = destino.cocinaAlcance || 'todas';
        const lista = destino.destinos || ['cocina'];
        if (lista.includes('caja') || alcance === 'caja') {
            cocina.emit(evento, { ...aviso, canal: 'caja' });
        }
        if (lista.includes('cocina') && alcance !== 'caja') {
            if (alcance === 'kds' || alcance === 'todas') {
                cocina.emit(evento, { ...aviso, canal: alcance === 'kds' ? 'kds' : 'todas' });
            }
            if (alcance === 'pantallas') {
                const pantallas = (destino.pantallas || [])
                    .map((n) => Number(n))
                    .filter((n) => Number.isFinite(n));
                if (pantallas.length) {
                    const cocinaCocineroIds = [...new Set((destino.cocinaCocineroIds || aviso.cocinaCocineroIds || []).map(String).filter(Boolean))];
                    cocina.emit(evento, { ...aviso, canal: 'pantallas', pantallas, cocinaCocineroIds });
                }
            }
        }
        const quienes = destino.mozosAlcance || 'todos';
        if ((destino.destinos || ['mozos']).includes('mozos')) {
            if (quienes === 'algunos') {
                (destino.mozoIds || []).forEach((id) => mozos.to(`mozo-${id}`).emit(evento, aviso));
            } else if (quienes !== 'ninguno') {
                mozos.emit(evento, aviso);
            }
        }
    } catch (error) {
        logger.warn('No se avisó la noticia', { error: error.message });
    }
}

function emitirNoticia(accion = 'creada', noticia = null, body = {}) {
    const payload = {
        fechaOperativa: ymdOperativo(),
        accion,
        noticiaId: noticia?._id ? String(noticia._id) : null,
        titulo: noticia?.titulo || '',
        cuerpoHtml: noticia?.cuerpoHtml || '',
        segundosEnPantalla: noticia?.segundosEnPantalla || 15,
        segundosSalirMozos: Number.isFinite(Number(noticia?.segundosSalirMozos)) ? Number(noticia.segundosSalirMozos) : 6,
        destinos: noticia?.destinos || ['cocina', 'mozos'],
        cocinaAlcance: noticia?.cocinaAlcance || 'todas',
        pantallas: (noticia?.pantallas && noticia.pantallas.length) ? noticia.pantallas : (body.pantallas || []),
        cocinaCocineroIds: (body.cocinaCocineroIds || noticia?.cocinaCocineroIds || []).map(String).filter(Boolean),
        mozosAlcance: noticia?.mozosAlcance || 'todos',
        mozoIds: noticia?.mozoIds || [],
    };
    emitirDirigido('noticia-publicada', payload, payload);
}

function emitirAvisoTemporal(aviso) {
    emitirDirigido('noticia-temporal', aviso, aviso);
}

function autorDe(req) {
    return { id: req.admin?.id, nombre: req.admin?.name, rol: req.admin?.rol };
}

router.post('/noticias/puente-sesion', adminAuth, (req, res) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Token no proporcionado' });
    res.json({ code: guardarPuente(token) });
});

router.post('/noticias/puente-sesion/canje', (req, res) => {
    const code = String(req.body?.code || '');
    const item = code ? puentesSesion.get(code) : null;
    if (code) puentesSesion.delete(code);
    if (!item || item.exp <= Date.now() || !item.token) {
        return res.status(401).json({ error: 'Enlace vencido' });
    }
    res.json({ token: item.token });
});

router.get('/noticias/top-semana', requireJwt, async (req, res) => {
    try {
        res.set('Cache-Control', 'no-store');
        res.json(await repo.topSemana());
    } catch (error) {
        logger.error('Error TOP semana', { error: error.message });
        res.status(500).json({ error: 'No se pudo calcular el TOP' });
    }
});

router.get('/noticias/hoy', requireJwt, async (req, res) => {
    try {
        res.set('Cache-Control', 'no-store');
        const data = await repo.listarHoy();
        const app = req.usuario?.app;
        const id = String(req.usuario?.id || req.usuario?._id || '');
        data.noticias = (data.noticias || []).filter((n) => {
            const dest = n.destinos?.length ? n.destinos : ['cocina', 'mozos'];
            if (app === 'cocina') {
                const vista = String(req.query.destino || '');
                const esCaja = dest.includes('caja') || n.cocinaAlcance === 'caja';
                const esCocina = dest.includes('cocina') && n.cocinaAlcance !== 'caja';
                if (vista === 'caja') return esCaja;
                if (vista === 'cocina') return esCocina;
                return esCaja || esCocina;
            }
            if (!dest.includes('mozos')) return false;
            if ((n.mozosAlcance || 'todos') === 'algunos') return (n.mozoIds || []).map(String).includes(id);
            return true;
        });
        res.json(data);
    } catch (error) {
        logger.error('Error noticias de hoy', { error: error.message });
        res.status(500).json({ error: 'No se pudieron leer las noticias' });
    }
});

router.get('/noticias/mozos-activos', adminAuth, puedePublicar, async (req, res) => {
    try {
        res.set('Cache-Control', 'no-store');
        res.json({ ids: await repo.idsMozosActivosHoy() });
    } catch (error) {
        logger.error('Error mozos activos', { error: error.message });
        res.status(500).json({ error: 'No se pudo leer quién está activo' });
    }
});

router.get('/noticias', adminAuth, puedePublicar, async (req, res) => {
    try {
        res.json({ noticias: await repo.listarArchivo() });
    } catch (error) {
        logger.error('Error archivo de noticias', { error: error.message });
        res.status(500).json({ error: 'No se pudo leer el archivo' });
    }
});

router.post('/noticias/imagen', adminAuth, puedePublicar, (req, res) => {
    upload.single('imagen')(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message || 'Imagen no válida' });
        if (!req.file) return res.status(400).json({ error: 'Falta la imagen' });
        res.json({ url: `/uploads/noticias/${req.file.filename}` });
    });
});

router.post('/noticias/temporal', adminAuth, puedePublicar, (req, res) => {
    try {
        const aviso = repo.prepararTemporal(req.body, autorDe(req));
        emitirDirigido('noticia-temporal', aviso, aviso);
        res.json({ enviado: true });
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo enviar' });
    }
});

router.get('/noticias/en-pantalla', requireJwt, async (req, res) => {
    try {
        res.set('Cache-Control', 'no-store');
        let avisos = await repo.listarEnPantalla();
        const app = req.usuario?.app;
        const id = String(req.usuario?.id || req.usuario?._id || '');
        avisos = avisos.filter((n) => {
            const dest = n.destinos?.length ? n.destinos : ['cocina', 'mozos'];
            if (app === 'cocina') {
                const vista = String(req.query.destino || '');
                const esCaja = dest.includes('caja') || n.cocinaAlcance === 'caja';
                const esCocina = dest.includes('cocina') && n.cocinaAlcance !== 'caja';
                if (vista === 'caja') return esCaja;
                if (vista === 'cocina') return esCocina;
                return esCaja || esCocina;
            }
            if (!dest.includes('mozos')) return false;
            if ((n.mozosAlcance || 'todos') === 'algunos') return (n.mozoIds || []).map(String).includes(id);
            return true;
        });
        res.json({ avisos });
    } catch (error) {
        logger.error('Error avisos en pantalla', { error: error.message });
        res.status(500).json({ error: 'No se pudieron leer los avisos' });
    }
});

router.get('/noticias/programadas', adminAuth, puedePublicar, async (req, res) => {
    try {
        res.set('Cache-Control', 'no-store');
        res.json({ programadas: await repo.listarProgramadas() });
    } catch (error) {
        logger.error('Error al listar noticias programadas', { error: error.message });
        res.status(500).json({ error: 'No se pudo leer lo programado' });
    }
});

router.post('/noticias/programadas', adminAuth, puedePublicar, async (req, res) => {
    try {
        const item = await repo.programarNoticia(req.body, autorDe(req));
        res.status(201).json(item);
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo programar' });
    }
});

router.delete('/noticias/programadas/:id', adminAuth, puedePublicar, async (req, res) => {
    try {
        res.json(await repo.cancelarProgramada(req.params.id));
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo cancelar' });
    }
});

router.patch('/noticias/programadas/:id/reintentar', adminAuth, puedePublicar, async (req, res) => {
    try {
        res.json(await repo.reintentarProgramada(req.params.id));
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo reintentar' });
    }
});

router.get('/noticias/guardados', adminAuth, puedePublicar, async (req, res) => {
    try {
        res.set('Cache-Control', 'no-store');
        res.json({ guardados: await repo.listarGuardados() });
    } catch (error) {
        logger.error('Error al listar mensajes guardados', { error: error.message });
        res.status(500).json({ error: 'No se pudieron leer los mensajes guardados' });
    }
});

router.post('/noticias/guardados', adminAuth, puedePublicar, async (req, res) => {
    try {
        const item = await repo.crearGuardado(req.body, autorDe(req));
        res.status(201).json(item);
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo guardar' });
    }
});

router.put('/noticias/guardados/:id', adminAuth, puedePublicar, async (req, res) => {
    try {
        res.json(await repo.actualizarGuardado(req.params.id, req.body));
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo actualizar' });
    }
});

router.delete('/noticias/guardados/:id', adminAuth, puedePublicar, async (req, res) => {
    try {
        res.json(await repo.eliminarGuardado(req.params.id));
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo quitar' });
    }
});

router.post('/noticias', adminAuth, puedePublicar, async (req, res) => {
    try {
        const noticia = await repo.crearNoticia(req.body, autorDe(req));
        emitirNoticia('creada', noticia, req.body);
        res.status(201).json(noticia);
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo publicar' });
    }
});

router.put('/noticias/:id', adminAuth, puedePublicar, async (req, res) => {
    try {
        const noticia = await repo.actualizarNoticia(req.params.id, req.body);
        emitirNoticia('editada', noticia, req.body);
        res.json(noticia);
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo guardar' });
    }
});

router.post('/noticias/:id/reenviar', adminAuth, puedePublicar, async (req, res) => {
    try {
        const aviso = await repo.reenviarNoticia(req.params.id);
        emitirAvisoTemporal(aviso);
        res.json({ reenviado: true });
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo reenviar' });
    }
});

router.patch('/noticias/:id/retirar', adminAuth, puedePublicar, async (req, res) => {
    try {
        const noticia = await repo.retirarNoticia(req.params.id);
        emitirNoticia('retirada', noticia);
        res.json(noticia);
    } catch (error) {
        res.status(error.status || 500).json({ error: error.message || 'No se pudo retirar' });
    }
});

module.exports = router;
module.exports.invalidarTopSemana = repo.invalidarTopSemana;
module.exports.emitirNoticia = emitirNoticia;
module.exports.emitirAvisoTemporal = emitirAvisoTemporal;
