/**
 * Endpoints tanda 2b: caja chica, catálogo, administración y rankings.
 * @module facturacion/controllers/cajaT2bController
 */

const express = require('express');
const multer = require('multer');
const mongoose = require('mongoose');
const { adminAuth } = require('../../middleware/adminAuth');
const {
    exigirPermisoCaja,
    exigirEmisorPropio,
    exigirRegistroCaja,
    rucDelUsuario,
    rucDeLectura,
    fichaPermisosRegistro,
    permisosCajaDelUsuario,
} = require('../services/accesoCaja');
const caja = require('../services/cajaChicaService');
const catalogo = require('../services/catalogoCajaService');
const admin = require('../services/adminCajaService');
const rankings = require('../services/rankingsCajaService');
const { consultarPadron } = require('../services/padronService');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

function subirArchivo(req, res, next) {
    upload.single('archivo')(req, res, (err) => {
        if (err && err.code === 'LIMIT_FILE_SIZE') {
            return res.status(422).json({ message: 'El archivo supera 2 MB', codigo: 'ARCHIVO_GRANDE' });
        }
        if (err) return responderError(res, err);
        return next();
    });
}

function responderError(res, err) {
    const status = err.statusCode || 500;
    res.status(status).json({ message: err.message, codigo: err.codigo || err.name });
}

async function contexto(req) {
    const info = await rucDelUsuario(req);
    const ruc = rucDeLectura(info, 'emisor') || info.emisor;
    return { info, ruc, vendedor: req.admin?.name || '', usuarioId: req.admin?.id, rol: req.admin?.rol };
}

async function verCostoCatalogo(req) {
    const registro = await fichaPermisosRegistro(req);
    if (req.admin?.rol === 'admin') return registro.verCosto;
    const caja = await permisosCajaDelUsuario(req);
    if (caja.length === 0 || caja.includes('caja-catalogo')) return registro.verCosto;
    return false;
}

function idOk(id) {
    return mongoose.isValidObjectId(id) || String(id).startsWith('mov-') || String(id).startsWith('id-') || String(id).length > 0;
}

router.get('/facturacion/caja-chica/matriz', adminAuth, exigirPermisoCaja('caja-caja'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        const { desde, hasta } = caja.rangoFechas(req.query);
        res.json(await caja.matrizCaja({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, desde, hasta, vendedor: req.query.vendedor, moneda: req.query.moneda || 'PEN' }));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/caja-chica/documentos', adminAuth, exigirPermisoCaja('caja-caja'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        const { desde, hasta } = caja.rangoFechas(req.query);
        res.json(await caja.detalleDocumentos({
            ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, desde, hasta,
            vendedor: req.query.vendedor, moneda: req.query.moneda || 'PEN', tipo: req.query.tipo, medio: req.query.medio,
        }));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/caja-chica/abonos', adminAuth, exigirPermisoCaja('caja-caja'), async (req, res) => {
    try {
        res.json({ docs: [], total: 0 });
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/caja-chica/movimientos', adminAuth, exigirPermisoCaja('caja-caja'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        const { desde, hasta } = caja.rangoFechas(req.query);
        res.json(await caja.listarMovimientos({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, desde, hasta, moneda: req.query.moneda }));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/caja-chica/movimientos', adminAuth, exigirPermisoCaja('caja-caja'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        const doc = await caja.crearMovimiento(req.body || {}, { ruc: ctx.ruc, vendedor: ctx.vendedor });
        res.status(201).json(doc);
    } catch (err) { responderError(res, err); }
});

router.delete('/facturacion/caja-chica/movimientos/:id', adminAuth, exigirPermisoCaja('caja-caja'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await caja.bajaMovimiento(req.params.id, ctx.info.filtrar ? ctx.info.ruc : undefined));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/caja-chica/movimientos/:id/ticket', adminAuth, exigirPermisoCaja('caja-caja'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        const pdf = await caja.ticketMovimiento(req.params.id, ctx.info.filtrar ? ctx.info.ruc : undefined);
        res.setHeader('Content-Type', 'application/pdf');
        res.send(pdf);
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/caja-chica/liquidacion.pdf', adminAuth, exigirPermisoCaja('caja-caja'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        const { desde, hasta } = caja.rangoFechas(req.query);
        const pdf = await caja.pdfLiquidacion({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, desde, hasta, vendedor: req.query.vendedor, moneda: req.query.moneda || 'PEN' });
        res.setHeader('Content-Type', 'application/pdf');
        res.send(pdf);
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/caja-chica/liquidacion', adminAuth, exigirPermisoCaja('caja-caja'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        const { desde, hasta } = caja.rangoFechas(req.query);
        res.json(await caja.liquidacion({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, desde, hasta, vendedor: req.query.vendedor, moneda: req.query.moneda || 'PEN' }));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/pos/destacados', adminAuth, exigirPermisoCaja('caja-cobro'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        const registro = await fichaPermisosRegistro(req);
        res.json(await catalogo.destacados({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, verCosto: registro.verCosto }));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/pos/destacados/:id', adminAuth, exigirPermisoCaja(['caja-cobro', 'caja-catalogo']), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.marcarDestacado(req.params.id, req.body?.destacado !== false, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/pos/clientes', adminAuth, exigirPermisoCaja('caja-cobro'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.listarClientes({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, q: req.query.q }));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/padron/:tipo/:numero', adminAuth, exigirPermisoCaja(['caja-cobro', 'caja-comprobantes', 'caja-catalogo']), async (req, res) => {
    try {
        res.json(await consultarPadron(req.params.tipo, req.params.numero));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/clientes/plantilla', adminAuth, exigirPermisoCaja('caja-catalogo'), async (req, res) => {
    try {
        const buf = await catalogo.plantillaClientes();
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buf);
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/clientes/importar', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirEmisorPropio, subirArchivo, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.importarClientes(req.file, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/clientes', adminAuth, exigirPermisoCaja(['caja-catalogo', 'caja-comprobantes', 'caja-cobro']), async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.listarClientes({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, q: req.query.q }));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/clientes', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.status(201).json(await catalogo.crearCliente(req.body || {}, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/clientes/:id', adminAuth, exigirPermisoCaja(['caja-catalogo', 'caja-comprobantes', 'caja-cobro']), async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.clientePorId(req.params.id, ctx.info.filtrar ? ctx.info.ruc : undefined));
    } catch (err) { responderError(res, err); }
});

router.put('/facturacion/clientes/:id', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.actualizarCliente(req.params.id, req.body || {}, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.delete('/facturacion/clientes/:id', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.desactivarCliente(req.params.id, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/productos/plantilla', adminAuth, exigirPermisoCaja('caja-catalogo'), async (req, res) => {
    try {
        const buf = await catalogo.plantillaProductos();
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buf);
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/productos/importar', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirRegistroCaja('productos'), exigirEmisorPropio, subirArchivo, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.importarProductos(req.file, ctx.ruc, false));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/productos/actualizar', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirRegistroCaja('productos'), exigirEmisorPropio, subirArchivo, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.importarProductos(req.file, ctx.ruc, true));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/productos', adminAuth, exigirPermisoCaja(['caja-catalogo', 'caja-comprobantes', 'caja-cobro']), async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.listarProductos({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, q: req.query.q, tipo: req.query.tipo, verCosto: await verCostoCatalogo(req) }));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/productos', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirRegistroCaja('productos'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.status(201).json(await catalogo.crearProducto(req.body || {}, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/productos/:id', adminAuth, exigirPermisoCaja(['caja-catalogo', 'caja-comprobantes', 'caja-cobro']), async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.productoPorId(req.params.id, ctx.info.filtrar ? ctx.info.ruc : undefined, await verCostoCatalogo(req)));
    } catch (err) { responderError(res, err); }
});

router.put('/facturacion/productos/:id', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirRegistroCaja('productos'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.actualizarProducto(req.params.id, req.body || {}, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/categorias', adminAuth, exigirPermisoCaja('caja-catalogo'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.listarCategorias({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined }));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/categorias', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.status(201).json(await catalogo.crearCategoria(req.body || {}, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.put('/facturacion/categorias/:id', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.actualizarCategoria(req.params.id, req.body || {}, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.delete('/facturacion/categorias/:id', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await catalogo.desactivarCategoria(req.params.id, ctx.ruc));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/unidades', adminAuth, exigirPermisoCaja(['caja-catalogo', 'caja-cobro']), async (req, res) => {
    try {
        res.json(await catalogo.listarUnidades());
    } catch (err) { responderError(res, err); }
});

router.put('/facturacion/unidades/:codigo', adminAuth, exigirPermisoCaja('caja-catalogo'), exigirEmisorPropio, async (req, res) => {
    try {
        res.json(await catalogo.guardarUnidad({ ...(req.body || {}), codigo: req.params.codigo }));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/empresa', adminAuth, exigirPermisoCaja('caja-administracion'), exigirEmisorPropio, async (req, res) => {
    try {
        res.json(await admin.leerEmpresa());
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/empresa', adminAuth, exigirPermisoCaja('caja-administracion'), exigirEmisorPropio, async (req, res) => {
    try {
        res.json(await admin.guardarEmpresa(req.body || {}));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/empresa/logo', adminAuth, exigirPermisoCaja('caja-administracion'), exigirEmisorPropio, subirArchivo, async (req, res) => {
    try {
        res.json(await admin.guardarLogo(req.file));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/perfil', adminAuth, async (req, res) => {
    try {
        res.json(await admin.leerPerfil(req.admin.id));
    } catch (err) { responderError(res, err); }
});

router.put('/facturacion/perfil', adminAuth, async (req, res) => {
    try {
        res.json(await admin.guardarPerfil(req.admin.id, req.body || {}));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/perfil/clave', adminAuth, async (req, res) => {
    try {
        res.json(await admin.cambiarClave(req.admin.id, req.body || {}));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/perfil/foto', adminAuth, subirArchivo, async (req, res) => {
    try {
        res.json(await admin.guardarFotoPerfil(req.admin.id, req.file));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/usuarios', adminAuth, exigirPermisoCaja('caja-administracion'), async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await admin.listarUsuarios({ ruc: ctx.info.filtrar ? ctx.info.ruc : undefined }));
    } catch (err) { responderError(res, err); }
});

router.post('/facturacion/usuarios', adminAuth, exigirPermisoCaja('caja-administracion'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        const { permisosCajaDelUsuario } = require('../services/accesoCaja');
        const permisosCaja = await permisosCajaDelUsuario(req);
        res.status(201).json(await admin.crearUsuario(req.body || {}, {
            ruc: ctx.info.filtrar ? ctx.info.ruc : ctx.ruc,
            emisor: ctx.info.emisor,
            rol: ctx.rol,
            permisosCaja,
        }));
    } catch (err) { responderError(res, err); }
});

router.put('/facturacion/usuarios/:id', adminAuth, exigirPermisoCaja('caja-administracion'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        const { permisosCajaDelUsuario } = require('../services/accesoCaja');
        const permisosCaja = await permisosCajaDelUsuario(req);
        res.json(await admin.actualizarUsuario(req.params.id, req.body || {}, {
            ruc: ctx.info.filtrar ? ctx.info.ruc : undefined,
            usuarioId: ctx.usuarioId,
            rol: ctx.rol,
            permisosCaja,
        }));
    } catch (err) { responderError(res, err); }
});

router.delete('/facturacion/usuarios/:id', adminAuth, exigirPermisoCaja('caja-administracion'), exigirEmisorPropio, async (req, res) => {
    try {
        const ctx = await contexto(req);
        res.json(await admin.desactivarUsuario(req.params.id, { ruc: ctx.info.filtrar ? ctx.info.ruc : undefined, usuarioId: ctx.usuarioId }));
    } catch (err) { responderError(res, err); }
});

async function optsRanking(req) {
    const ctx = await contexto(req);
    const { desde, hasta } = rankings.rangoFechas(req.query);
    const registro = await fichaPermisosRegistro(req);
    return {
        ruc: ctx.info.filtrar ? ctx.info.ruc : undefined,
        desde, hasta,
        vendedor: req.query.vendedor,
        moneda: req.query.moneda,
        top: req.query.top,
        verCosto: registro.verCosto !== false,
    };
}

router.get('/facturacion/rankings/clientes/excel', adminAuth, exigirPermisoCaja('caja-reportes'), async (req, res) => {
    try {
        const buf = await rankings.excelRanking('clientes', await optsRanking(req));
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buf);
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/rankings/clientes/:numDoc', adminAuth, exigirPermisoCaja('caja-reportes'), async (req, res) => {
    try {
        res.json(await rankings.detalleCliente(req.params.numDoc, await optsRanking(req)));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/rankings/clientes', adminAuth, exigirPermisoCaja('caja-reportes'), async (req, res) => {
    try {
        res.json(await rankings.topClientes(await optsRanking(req)));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/rankings/colaboradores/excel', adminAuth, exigirPermisoCaja('caja-reportes'), async (req, res) => {
    try {
        const buf = await rankings.excelRanking('colaboradores', await optsRanking(req));
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buf);
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/rankings/colaboradores/:vendedor', adminAuth, exigirPermisoCaja('caja-reportes'), async (req, res) => {
    try {
        res.json(await rankings.detalleColaborador(req.params.vendedor, await optsRanking(req)));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/rankings/colaboradores', adminAuth, exigirPermisoCaja('caja-reportes'), async (req, res) => {
    try {
        res.json(await rankings.topColaboradores(await optsRanking(req)));
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/rankings/mas-vendidos/excel', adminAuth, exigirPermisoCaja('caja-reportes'), async (req, res) => {
    try {
        const buf = await rankings.excelRanking('mas-vendidos', await optsRanking(req));
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buf);
    } catch (err) { responderError(res, err); }
});

router.get('/facturacion/rankings/mas-vendidos', adminAuth, exigirPermisoCaja('caja-reportes'), async (req, res) => {
    try {
        res.json(await rankings.masVendidos(await optsRanking(req)));
    } catch (err) { responderError(res, err); }
});

module.exports = router;
