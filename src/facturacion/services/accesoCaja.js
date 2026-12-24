/**
 * Permisos de sección de caja, RUC del usuario y utilidades de listado.
 * @module facturacion/services/accesoCaja
 */

const { PERMISOS_FUNDAMENTALES } = require('../../database/models/roles.model');
const rolesRepository = require('../../repository/roles.repository');
const Mozos = require('../../database/models/mozos.model');
const { obtenerConfiguracionFiscal } = require('./configuracionFiscal');

const PERMISOS_CAJA = Object.keys(PERMISOS_FUNDAMENTALES).filter((p) => p.startsWith('caja-'));

const SECCIONES_POR_PERMISO = {
    'caja-inicio': ['dashboard', 'notificaciones', 'alertas'],
    'caja-cobro': ['punto-de-venta'],
    'caja-comprobantes': ['ver', 'factura', 'boleta', 'nota-credito', 'nota-debito', 'nota-venta', 'cotizacion', 'resumen-diario', 'contingencia'],
    'caja-guias': ['remitente', 'lista', 'transportista', 'empresas-transporte'],
    'caja-caja': ['caja-chica', 'turnos'],
    'caja-cobranzas': ['por-cobrar', 'por-pagar'],
    'caja-compras': ['compras', 'proveedores'],
    'caja-catalogo': ['clientes', 'productos', 'categorias', 'unidades', 'kardex', 'tienda'],
    'caja-reportes': ['top-clientes', 'top-colaboradores', 'mas-vendidos', 'consolidado'],
    'caja-contabilidad': ['libro-ventas', 'libro-compras', 'detalle-ventas', 'detalle-compras', 'sire-ventas', 'sire-compras'],
    'caja-administracion': ['empresa', 'series', 'perfil', 'usuarios', 'sucursales', 'bancos', 'condiciones-pago'],
    'caja-proveedor': ['contribuyentes', 'cpe-global', 'planes', 'suscripciones', 'personalizar', 'tutoriales', 'web-dominio'],
};

const TODAS_LAS_SECCIONES = Object.values(SECCIONES_POR_PERMISO).flat();

function errorAcceso(mensaje, statusCode) {
    const err = new Error(mensaje);
    err.statusCode = statusCode;
    return err;
}

function soloCaja(lista) {
    return [...new Set((lista || []).filter((p) => typeof p === 'string' && p.startsWith('caja-')))];
}

function personalesCaja(permisos) {
    const salida = [];
    for (const p of permisos || []) {
        if (!p) continue;
        if (typeof p === 'string') {
            if (p.startsWith('caja-')) salida.push(p);
            continue;
        }
        if (p.permitido === false) continue;
        if (String(p.permiso || '').startsWith('caja-')) salida.push(p.permiso);
    }
    return salida;
}

async function fichaDelUsuario(req) {
    const id = req.admin?.id;
    if (!id) throw errorAcceso('Usuario no encontrado', 403);
    let mozo;
    try {
        mozo = await Mozos.findById(id).lean();
    } catch (err) {
        throw errorAcceso('No se pudo leer la ficha', 500);
    }
    if (!mozo) throw errorAcceso('Usuario no encontrado', 403);
    return mozo;
}

async function permisosCajaDelUsuario(req) {
    if (req.admin?.rol === 'admin') return [...PERMISOS_CAJA];
    const acumulados = [...soloCaja(req.admin?.permisos)];
    let mozo;
    try {
        mozo = await rolesRepository.obtenerMozoConRol(req.admin?.id);
    } catch (err) {
        throw errorAcceso('No se pudo leer la ficha', 500);
    }
    if (!mozo) throw errorAcceso('Usuario no encontrado', 403);
    acumulados.push(...soloCaja(mozo.permisosEfectivos));
    acumulados.push(...personalesCaja(mozo.permisos));
    return [...new Set(acumulados)];
}

async function seccionesDelUsuario(req) {
    if (req.admin?.rol === 'admin') return [...TODAS_LAS_SECCIONES];
    const caja = await permisosCajaDelUsuario(req);
    if (caja.length === 0) return [...TODAS_LAS_SECCIONES];
    return caja.flatMap((p) => SECCIONES_POR_PERMISO[p] || []);
}

/**
 * @param {string|string[]} permiso
 * @param {{ soloExplicito?: boolean }} [opciones] Rutas nuevas de administración o proveedor.
 */
function exigirPermisoCaja(permiso, opciones = {}) {
    const requeridos = Array.isArray(permiso) ? permiso : [permiso];
    return async (req, res, next) => {
        try {
            if (req.admin?.rol === 'admin') return next();
            const caja = await permisosCajaDelUsuario(req);
            if (caja.length === 0) {
                if (opciones.soloExplicito) {
                    return res.status(403).json({ error: `No tiene permiso: ${requeridos[0]}` });
                }
                return next();
            }
            if (requeridos.some((p) => caja.includes(p))) return next();
            return res.status(403).json({ error: `No tiene permiso: ${requeridos.join(' o ')}` });
        } catch (err) {
            return res.status(err.statusCode || 500).json({ error: err.message || 'Error de autorización' });
        }
    };
}

async function rucFichaDelUsuario(req) {
    const mozo = await fichaDelUsuario(req);
    // shortcut: al existir una segunda empresa (tanda 6) el ruc pasa a ser obligatorio
    return String(mozo.ruc || '').trim();
}

async function rucDelUsuario(req) {
    const cfg = await obtenerConfiguracionFiscal();
    const emisor = String(cfg?.emisor?.ruc || '').trim();
    const ficha = await rucFichaDelUsuario(req);
    return {
        ruc: ficha,
        emisor,
        filtrar: Boolean(ficha),
        ajeno: Boolean(ficha && emisor && ficha !== emisor),
    };
}

function rucDeLectura(info, siVacio) {
    if (info.filtrar) return info.ruc;
    if (siVacio === 'emisor') return info.emisor;
    return undefined;
}

async function assertDocDelUsuario(doc, req) {
    const info = await rucDelUsuario(req);
    if (info.filtrar && doc.ruc !== info.ruc) {
        throw errorAcceso('Comprobante no encontrado', 404);
    }
}

async function exigirEmisorPropio(req, res, next) {
    try {
        const { ajeno } = await rucDelUsuario(req);
        if (ajeno) {
            return res.status(403).json({ message: 'No puede operar con el emisor configurado', codigo: 'RUC_AJENO' });
        }
        return next();
    } catch (err) {
        return res.status(err.statusCode || 500).json({ message: err.message });
    }
}

async function fichaPermisosRegistro(req) {
    if (req.admin?.rol === 'admin') {
        return { ventas: 'todos', productos: 'todos', verCosto: true, cambiarPrecio: true, venderBajoMinimo: true, anular: true };
    }
    const mozo = await fichaDelUsuario(req);
    const p = mozo.permisosRegistro || {};
    return {
        ventas: p.ventas || 'todos',
        productos: p.productos || 'todos',
        verCosto: p.verCosto !== false,
        cambiarPrecio: p.cambiarPrecio !== false,
        venderBajoMinimo: Boolean(p.venderBajoMinimo),
        anular: p.anular !== false,
    };
}

function exigirRegistroCaja(clave) {
    return async (req, res, next) => {
        try {
            const registro = await fichaPermisosRegistro(req);
            if (registro[clave] === 'prohibir' || registro[clave] === false) {
                return res.status(403).json({ error: `No tiene permiso de registro: ${clave}` });
            }
            return next();
        } catch (err) {
            return res.status(err.statusCode || 500).json({ error: err.message || 'Error de autorización' });
        }
    };
}

function escaparRegex(texto) {
    return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function filtroBusquedaComprobante(q) {
    const limpio = String(q || '').trim();
    if (!limpio) return null;
    const rx = new RegExp(escaparRegex(limpio), 'i');
    return [
        { idCompleto: rx },
        { serie: rx },
        { numero: rx },
        { 'receptor.nombre': rx },
        { 'receptor.numDoc': rx },
    ];
}

module.exports = {
    PERMISOS_CAJA,
    SECCIONES_POR_PERMISO,
    TODAS_LAS_SECCIONES,
    permisosCajaDelUsuario,
    seccionesDelUsuario,
    exigirPermisoCaja,
    rucDelUsuario,
    rucFichaDelUsuario,
    rucDeLectura,
    assertDocDelUsuario,
    exigirEmisorPropio,
    escaparRegex,
    filtroBusquedaComprobante,
    fichaPermisosRegistro,
    exigirRegistroCaja,
};
