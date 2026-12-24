const Mozos = require('../../database/models/mozos.model');
const ConfiguracionSistema = require('../../database/models/configuracionSistema.model');
const { PERMISOS_CAJA } = require('./accesoCaja');
const { REGIMENES, MODOS_ENVIO } = require('../constants/unidadesSunat');
const { guardarImagen } = require('./archivosCaja');
const { invalidarConfiguracionFiscal, obtenerConfiguracionFiscal } = require('./configuracionFiscal');
const { hashClaveWeb, verificarClaveWeb } = require('../../utils/claveWeb');

const ROLES_CAJA = new Set(['cajero']);

function errorAdm(mensaje, codigo, statusCode = 422) {
    const err = new Error(mensaje);
    err.codigo = codigo;
    err.statusCode = statusCode;
    return err;
}

function permisosLista(raw) {
    const lista = Array.isArray(raw) ? raw : [];
    return [...new Set(lista.map((p) => (typeof p === 'string' ? p : p.permiso)).filter((p) => PERMISOS_CAJA.includes(p)))];
}

function claveActualCoincide(mozo, actual) {
    const dada = String(actual || '');
    if (mozo.passwordWeb) return verificarClaveWeb(mozo.passwordWeb, dada);
    const dni = String(mozo.DNI || '').replace(/\D/g, '');
    return Boolean(dni && dni === dada.replace(/\D/g, ''));
}

function fichaPublica(u) {
    return {
        id: u._id,
        name: u.name,
        email: u.email,
        rol: u.rol,
        ruc: u.ruc || '',
        activo: u.activo !== false,
        permisos: u.permisos || [],
        permisosRegistro: u.permisosRegistro || {},
    };
}

function exigirMismoRuc(mozo, ctx) {
    if (!mozo) throw errorAdm('Usuario no encontrado', 'NO_ENCONTRADO', 404);
    if (ctx.ruc && mozo.ruc !== ctx.ruc) throw errorAdm('Usuario no encontrado', 'NO_ENCONTRADO', 404);
}

function permisosDelCreador(ctx) {
    if (ctx.rol === 'admin') return [...PERMISOS_CAJA];
    return permisosLista(ctx.permisosCaja || []);
}

function assertPermisosAsignables(permisos, ctx) {
    const propios = new Set(permisosDelCreador(ctx));
    if (permisos.some((p) => !propios.has(p))) {
        throw errorAdm('No puede asignar un permiso que no tiene', 'PERMISO_AJENO', 403);
    }
}

async function leerEmpresa() {
    const cfg = await ConfiguracionSistema.obtenerConfiguracion();
    const fiscal = await obtenerConfiguracionFiscal();
    const extra = cfg.facturacionCaja || {};
    return {
        ...fiscal,
        regimen: extra.regimen || fiscal.regimen || '',
        modoEnvio: extra.modoEnvio || 'enviar',
        reglasStock: extra.reglasStock || { restringir: false },
        precioMinimo: Boolean(extra.precioMinimo),
        logos: extra.logos || { principal: cfg.datosFiscales?.logoUrl || '' },
    };
}

async function guardarEmpresa(datos) {
    const cfg = await ConfiguracionSistema.obtenerConfiguracion();
    cfg.facturacionCaja = cfg.facturacionCaja || {};
    if (datos.regimen != null) {
        if (!REGIMENES.includes(datos.regimen)) throw errorAdm('Régimen inválido', 'REGIMEN_INVALIDO');
        cfg.facturacionCaja.regimen = datos.regimen;
    }
    if (datos.modoEnvio != null) {
        if (!MODOS_ENVIO.includes(datos.modoEnvio)) throw errorAdm('Modo de envío inválido', 'MODO_INVALIDO');
        cfg.facturacionCaja.modoEnvio = datos.modoEnvio;
    }
    if (datos.reglasStock != null) {
        cfg.facturacionCaja.reglasStock = { restringir: Boolean(datos.reglasStock.restringir) };
    }
    if (datos.precioMinimo != null) cfg.facturacionCaja.precioMinimo = Boolean(datos.precioMinimo);
    if (typeof cfg.markModified === 'function') cfg.markModified('facturacionCaja');
    await cfg.save();
    await invalidarConfiguracionFiscal();
    return leerEmpresa();
}

async function guardarLogo(file) {
    const img = guardarImagen(file, 'logo');
    const cfg = await ConfiguracionSistema.obtenerConfiguracion();
    cfg.datosFiscales = cfg.datosFiscales || {};
    cfg.datosFiscales.logoUrl = img.url;
    cfg.facturacionCaja = cfg.facturacionCaja || {};
    cfg.facturacionCaja.logos = { ...(cfg.facturacionCaja.logos || {}), principal: img.url };
    if (typeof cfg.markModified === 'function') {
        cfg.markModified('datosFiscales');
        cfg.markModified('facturacionCaja');
    }
    await cfg.save();
    await invalidarConfiguracionFiscal();
    return { logoUrl: img.nombre };
}

async function leerPerfil(id) {
    const mozo = await Mozos.findById(id).lean();
    if (!mozo) throw errorAdm('Usuario no encontrado', 'NO_ENCONTRADO', 404);
    return {
        id: mozo._id,
        name: mozo.name,
        nombres: mozo.nombres,
        apellidos: mozo.apellidos,
        email: mozo.email,
        fotoUrl: mozo.fotoUrl || '',
        ruc: mozo.ruc || '',
    };
}

async function guardarPerfil(id, datos) {
    const mozo = await Mozos.findById(id);
    if (!mozo) throw errorAdm('Usuario no encontrado', 'NO_ENCONTRADO', 404);
    if (datos.nombres != null) mozo.nombres = String(datos.nombres).trim();
    if (datos.apellidos != null) mozo.apellidos = String(datos.apellidos).trim();
    if (datos.email != null) mozo.email = String(datos.email).trim();
    if (datos.name != null) mozo.name = String(datos.name).trim();
    await mozo.save();
    return leerPerfil(id);
}

async function cambiarClave(id, { actual, nueva }) {
    const mozo = await Mozos.findById(id);
    if (!mozo) throw errorAdm('Usuario no encontrado', 'NO_ENCONTRADO', 404);
    if (!claveActualCoincide(mozo, actual)) throw errorAdm('La clave actual no coincide', 'CLAVE_ACTUAL');
    const nuevaLimpia = String(nueva || '');
    if (nuevaLimpia.length < 6) throw errorAdm('La clave nueva debe tener al menos 6 caracteres', 'CLAVE_NUEVA');
    mozo.passwordWeb = hashClaveWeb(nuevaLimpia);
    await mozo.save();
    return { ok: true };
}

async function guardarFotoPerfil(id, file) {
    const img = guardarImagen(file, `perfil-${id}`);
    const mozo = await Mozos.findById(id);
    if (!mozo) throw errorAdm('Usuario no encontrado', 'NO_ENCONTRADO', 404);
    mozo.fotoUrl = img.url;
    await mozo.save();
    return { fotoUrl: img.url };
}

async function listarUsuarios({ ruc }) {
    const filtro = ruc ? { ruc } : {};
    const docs = await Mozos.find(filtro).lean();
    return {
        docs: docs.map(fichaPublica),
    };
}

async function crearUsuario(datos, ctx) {
    if (datos.ruc && ctx.ruc && String(datos.ruc) !== String(ctx.ruc)) {
        throw errorAdm('No puede crear usuarios de otra empresa', 'RUC_AJENO', 403);
    }
    const ruc = ctx.ruc || datos.ruc || ctx.emisor;
    const name = String(datos.name || '').trim();
    if (!name) throw errorAdm('Nombre requerido', 'USUARIO_INVALIDO');
    const rol = datos.rol || 'cajero';
    if (!ROLES_CAJA.has(rol)) throw errorAdm('Rol no permitido en caja', 'ROL_INVALIDO');
    const lista = permisosLista(datos.permisos);
    assertPermisosAsignables(lista, ctx);
    const permisos = lista.map((permiso) => ({ permiso, permitido: true }));
    const creado = await Mozos.create({
        name,
        nombres: datos.nombres || name,
        apellidos: datos.apellidos || '',
        DNI: Number(datos.DNI),
        phoneNumber: Number(datos.phoneNumber || 0),
        email: datos.email || '',
        rol,
        ruc,
        permisos,
        permisosRegistro: datos.permisosRegistro || {},
        passwordWeb: datos.password ? hashClaveWeb(datos.password) : '',
        activo: true,
    });
    return fichaPublica(creado.toObject ? creado.toObject() : creado);
}

function permisosActuales(mozo) {
    return permisosLista(mozo.permisos);
}

async function actualizarUsuario(id, datos, ctx) {
    const mozo = await Mozos.findById(id);
    exigirMismoRuc(mozo, ctx);
    if (datos.ruc && ctx.ruc && String(datos.ruc) !== String(ctx.ruc)) {
        throw errorAdm('No puede asignar otra empresa', 'RUC_AJENO', 403);
    }
    if (String(id) === String(ctx.usuarioId) && (datos.permisos || datos.permisosRegistro)) {
        throw errorAdm('No puede ampliar sus propios permisos', 'PERMISO_PROPIO', 403);
    }
    if (datos.permisos) assertPermisosAsignables(permisosLista(datos.permisos), ctx);
    if (datos.name != null) mozo.name = String(datos.name).trim();
    if (datos.email != null) mozo.email = String(datos.email).trim();
    if (datos.permisos) mozo.permisos = permisosLista(datos.permisos).map((permiso) => ({ permiso, permitido: true }));
    if (datos.permisosRegistro) mozo.permisosRegistro = datos.permisosRegistro;
    if (datos.ruc != null && ctx.rol === 'admin') mozo.ruc = String(datos.ruc).trim();
    await mozo.save();
    return fichaPublica(mozo.toObject ? mozo.toObject() : mozo);
}

async function desactivarUsuario(id, ctx) {
    if (String(id) === String(ctx.usuarioId)) throw errorAdm('No puede desactivarse a sí mismo', 'USUARIO_PROPIO', 403);
    const mozo = await Mozos.findById(id);
    exigirMismoRuc(mozo, ctx);
    mozo.activo = false;
    await mozo.save();
    return { id: mozo._id, activo: false };
}

module.exports = {
    leerEmpresa,
    guardarEmpresa,
    guardarLogo,
    leerPerfil,
    guardarPerfil,
    cambiarClave,
    guardarFotoPerfil,
    listarUsuarios,
    crearUsuario,
    actualizarUsuario,
    desactivarUsuario,
};
