const ClienteCaja = require('../models/clienteCaja.model');
const ProductoCaja = require('../models/productoCaja.model');
const CategoriaCaja = require('../models/categoriaCaja.model');
const UnidadMedida = require('../models/unidadMedida.model');
const Plato = require('../../database/models/plato.model');
const { UNIDADES_SUNAT } = require('../constants/unidadesSunat');
const { leerFilasExcel, validarExcel, libroExcel } = require('./archivosCaja');
const { escaparRegex } = require('./accesoCaja');

function errorCat(mensaje, codigo, statusCode = 422) {
    const err = new Error(mensaje);
    err.codigo = codigo;
    err.statusCode = statusCode;
    return err;
}

function filtroRuc(ruc) {
    return ruc ? { ruc } : {};
}

function codigoAuto(prefijo, n) {
    return `${prefijo}${String(n).padStart(7, '0')}`;
}

async function listarClientes({ ruc, q }) {
    const filtro = { ...filtroRuc(ruc), activo: true };
    if (q) {
        const rx = new RegExp(escaparRegex(q), 'i');
        filtro.$or = [{ nombre: rx }, { numDoc: rx }, { codigo: rx }];
    }
    const docs = await ClienteCaja.find(filtro).sort({ nombre: 1 }).lean();
    return { docs, total: docs.length };
}

async function crearCliente(datos, ruc) {
    const tipoDoc = String(datos.tipoDoc || '').trim();
    const numDoc = String(datos.numDoc || '').trim();
    const nombre = String(datos.nombre || '').trim();
    if (!tipoDoc || !numDoc || !nombre) throw errorCat('Tipo, número y nombre son obligatorios', 'CLIENTE_INVALIDO');
    if (tipoDoc === '1' && !/^\d{8}$/.test(numDoc)) throw errorCat('DNI inválido', 'DNI_INVALIDO');
    if (tipoDoc === '6' && !/^\d{11}$/.test(numDoc)) throw errorCat('RUC inválido', 'RUC_INVALIDO');
    const existe = await ClienteCaja.findOne({ ruc, tipoDoc, numDoc });
    if (existe && existe.activo !== false) throw errorCat('El documento ya está registrado', 'CLIENTE_DUPLICADO', 409);
    const n = (await ClienteCaja.countDocuments({ ruc })) + 1;
    const doc = await ClienteCaja.create({
        ruc,
        codigo: String(datos.codigo || codigoAuto('C', n)).trim(),
        tipoDoc,
        numDoc,
        nombre,
        direccion: String(datos.direccion || '').trim(),
        ubigeo: String(datos.ubigeo || '').trim(),
        email: String(datos.email || '').trim(),
        telefono: String(datos.telefono || '').trim(),
        celular: String(datos.celular || '').trim(),
        detalle: String(datos.detalle || '').trim(),
        activo: true,
    });
    return doc.toObject ? doc.toObject() : doc;
}

async function clientePorId(id, ruc) {
    const doc = await ClienteCaja.findById(id).lean();
    if (!doc || (ruc && doc.ruc !== ruc)) throw errorCat('Cliente no encontrado', 'NO_ENCONTRADO', 404);
    return doc;
}

async function actualizarCliente(id, datos, ruc) {
    const doc = await ClienteCaja.findById(id);
    if (!doc || (ruc && doc.ruc !== ruc)) throw errorCat('Cliente no encontrado', 'NO_ENCONTRADO', 404);
    for (const k of ['nombre', 'direccion', 'ubigeo', 'email', 'telefono', 'celular', 'detalle', 'codigo']) {
        if (datos[k] != null) doc[k] = String(datos[k]).trim();
    }
    await doc.save();
    return doc.toObject ? doc.toObject() : doc;
}

async function desactivarCliente(id, ruc) {
    const doc = await ClienteCaja.findById(id);
    if (!doc || (ruc && doc.ruc !== ruc)) throw errorCat('Cliente no encontrado', 'NO_ENCONTRADO', 404);
    doc.activo = false;
    await doc.save();
    return { id: doc._id, activo: false };
}

async function importarClientes(file, ruc) {
    validarExcel(file);
    const { filas } = await leerFilasExcel(file.buffer, 700);
    let creados = 0;
    let actualizados = 0;
    const errores = [];
    for (let i = 0; i < filas.length; i += 1) {
        const [tipoDoc, numDoc, nombre, direccion, ubigeo, email, telefono, celular, codigo] = filas[i];
        try {
            const existente = await ClienteCaja.findOne({ ruc, tipoDoc, numDoc });
            if (existente) {
                existente.nombre = nombre || existente.nombre;
                if (direccion) existente.direccion = direccion;
                existente.activo = true;
                await existente.save();
                actualizados += 1;
            } else {
                await crearCliente({ tipoDoc, numDoc, nombre, direccion, ubigeo, email, telefono, celular, codigo }, ruc);
                creados += 1;
            }
        } catch (err) {
            errores.push({ fila: i + 2, message: err.message });
        }
    }
    return { creados, actualizados, errores };
}

async function plantillaClientes() {
    return libroExcel('clientes', ['tipoDoc', 'numDoc', 'nombre', 'direccion', 'ubigeo', 'email', 'telefono', 'celular', 'codigo'], []);
}

function sinCosto(doc, verCosto) {
    if (verCosto !== false) return doc;
    const plano = { ...doc };
    delete plano.costo;
    return plano;
}

async function listarProductos({ ruc, q, tipo, verCosto }) {
    const filtro = { ...filtroRuc(ruc), activo: true };
    if (tipo) filtro.tipo = tipo;
    if (q) {
        const rx = new RegExp(escaparRegex(q), 'i');
        filtro.$or = [{ nombre: rx }, { codigo: rx }];
    }
    const docs = (await ProductoCaja.find(filtro).sort({ nombre: 1 }).lean()).map((d) => sinCosto(d, verCosto));
    return { docs, total: docs.length };
}

async function crearProducto(datos, ruc) {
    const codigo = String(datos.codigo || '').trim();
    const nombre = String(datos.nombre || '').trim();
    const precio = Number(datos.precio);
    if (!codigo || !nombre || !(precio >= 0)) throw errorCat('Código, nombre y precio son obligatorios', 'PRODUCTO_INVALIDO');
    const existe = await ProductoCaja.findOne({ ruc, codigo });
    if (existe && existe.activo !== false) throw errorCat('El código ya existe', 'PRODUCTO_DUPLICADO', 409);
    const tipo = datos.tipo === 'servicio' ? 'servicio' : 'producto';
    const doc = await ProductoCaja.create({
        ruc,
        origen: datos.origen || 'propio',
        platoId: datos.platoId || null,
        inventarioClave: datos.inventarioClave || '',
        codigo,
        codigoSunat: datos.codigoSunat || '',
        nombre,
        tipo,
        unidad: tipo === 'servicio' ? 'ZZ' : (datos.unidad || 'NIU'),
        categoriaCodigo: datos.categoriaCodigo || '',
        afectacionIgv: datos.afectacionIgv || '10',
        moneda: datos.moneda === 'USD' ? 'USD' : 'PEN',
        costo: Number(datos.costo || 0),
        precio,
        precioMinimo: Number(datos.precioMinimo || 0),
        precios: Array.isArray(datos.precios) ? datos.precios : [],
        presentaciones: Array.isArray(datos.presentaciones) ? datos.presentaciones : [],
        stock: tipo === 'servicio' ? 0 : Number(datos.stock || 0),
        stockMinimo: Number(datos.stockMinimo || 0),
        destacado: Boolean(datos.destacado),
        activo: true,
    });
    return doc.toObject ? doc.toObject() : doc;
}

async function productoPorId(id, ruc, verCosto) {
    const doc = await ProductoCaja.findById(id).lean();
    if (!doc || (ruc && doc.ruc !== ruc)) throw errorCat('Producto no encontrado', 'NO_ENCONTRADO', 404);
    return sinCosto(doc, verCosto);
}

async function actualizarProducto(id, datos, ruc) {
    const doc = await ProductoCaja.findById(id);
    if (!doc || (ruc && doc.ruc !== ruc)) throw errorCat('Producto no encontrado', 'NO_ENCONTRADO', 404);
    const campos = ['nombre', 'unidad', 'categoriaCodigo', 'afectacionIgv', 'codigoSunat', 'moneda'];
    for (const k of campos) if (datos[k] != null) doc[k] = datos[k];
    for (const k of ['costo', 'precio', 'precioMinimo', 'stock', 'stockMinimo']) {
        if (datos[k] != null) doc[k] = Number(datos[k]);
    }
    if (datos.precios) doc.precios = datos.precios;
    if (datos.presentaciones) doc.presentaciones = datos.presentaciones;
    if (datos.destacado != null) doc.destacado = Boolean(datos.destacado);
    await doc.save();
    return doc.toObject ? doc.toObject() : doc;
}

async function importarProductos(file, ruc, actualizar) {
    validarExcel(file);
    const { filas } = await leerFilasExcel(file.buffer, 500);
    let creados = 0;
    let actualizados = 0;
    const errores = [];
    for (let i = 0; i < filas.length; i += 1) {
        const [codigo, nombre, unidad, precio, costo, tipo] = filas[i];
        try {
            const existente = await ProductoCaja.findOne({ ruc, codigo });
            if (existente) {
                if (!actualizar) throw errorCat('El código ya existe', 'PRODUCTO_DUPLICADO');
                existente.nombre = nombre || existente.nombre;
                if (unidad) existente.unidad = unidad;
                if (precio !== '') existente.precio = Number(precio);
                if (costo !== '') existente.costo = Number(costo);
                await existente.save();
                actualizados += 1;
            } else {
                await crearProducto({ codigo, nombre, unidad, precio: Number(precio), costo: Number(costo || 0), tipo }, ruc);
                creados += 1;
            }
        } catch (err) {
            errores.push({ fila: i + 2, message: err.message });
        }
    }
    return { creados, actualizados, errores };
}

async function plantillaProductos() {
    return libroExcel('productos', ['codigo', 'nombre', 'unidad', 'precio', 'costo', 'tipo'], []);
}

async function listarCategorias({ ruc }) {
    const docs = await CategoriaCaja.find({ ...filtroRuc(ruc), activo: true }).sort({ nombre: 1 }).lean();
    return { docs, total: docs.length };
}

async function crearCategoria(datos, ruc) {
    const codigo = String(datos.codigo || '').trim();
    const nombre = String(datos.nombre || '').trim();
    if (!codigo || !nombre) throw errorCat('Código y nombre son obligatorios', 'CATEGORIA_INVALIDA');
    const existe = await CategoriaCaja.findOne({ ruc, codigo });
    if (existe && existe.activo !== false) throw errorCat('El código ya existe', 'CATEGORIA_DUPLICADA', 409);
    const doc = await CategoriaCaja.create({
        ruc,
        codigo,
        nombre,
        codigoSunat: datos.codigoSunat || '',
        cuentaContable: datos.cuentaContable || '',
        centroCosto: datos.centroCosto || '',
        codigoPresupuesto: datos.codigoPresupuesto || '',
        descripcion: datos.descripcion || '',
        activo: true,
    });
    return doc.toObject ? doc.toObject() : doc;
}

async function actualizarCategoria(id, datos, ruc) {
    const doc = await CategoriaCaja.findById(id);
    if (!doc || (ruc && doc.ruc !== ruc)) throw errorCat('Categoría no encontrada', 'NO_ENCONTRADA', 404);
    for (const k of ['nombre', 'codigoSunat', 'cuentaContable', 'centroCosto', 'codigoPresupuesto', 'descripcion']) {
        if (datos[k] != null) doc[k] = String(datos[k]).trim();
    }
    await doc.save();
    return doc.toObject ? doc.toObject() : doc;
}

async function desactivarCategoria(id, ruc) {
    const usada = await ProductoCaja.findOne({ ruc, categoriaCodigo: (await CategoriaCaja.findById(id).lean())?.codigo, activo: true });
    if (usada) throw errorCat('Hay productos con esta categoría', 'CATEGORIA_EN_USO', 409);
    const doc = await CategoriaCaja.findById(id);
    if (!doc || (ruc && doc.ruc !== ruc)) throw errorCat('Categoría no encontrada', 'NO_ENCONTRADA', 404);
    doc.activo = false;
    await doc.save();
    return { id: doc._id, activo: false };
}

async function listarUnidades() {
    let docs = [];
    try {
        docs = await UnidadMedida.find({ activo: true }).sort({ codigo: 1 }).lean();
    } catch (_) {
        docs = [];
    }
    const porCodigo = new Map(docs.map((u) => [u.codigo, u]));
    const fusion = UNIDADES_SUNAT.map((u) => ({ ...u, ...(porCodigo.get(u.codigo) || {}), activo: true }));
    for (const u of docs) {
        if (!fusion.some((x) => x.codigo === u.codigo)) fusion.push(u);
    }
    return { docs: fusion, total: fusion.length };
}

async function guardarUnidad(datos) {
    const codigo = String(datos.codigo || '').trim().toUpperCase();
    const nombre = String(datos.nombre || '').trim();
    const simbolo = String(datos.simbolo || '').trim();
    if (!codigo || !nombre || !simbolo) throw errorCat('Código, nombre y símbolo son obligatorios', 'UNIDAD_INVALIDA');
    const oficial = UNIDADES_SUNAT.find((u) => u.codigo === codigo);
    if (!oficial && !datos.codigo) throw errorCat('Código de unidad inválido', 'UNIDAD_INVALIDA');
    let doc = await UnidadMedida.findOne({ codigo });
    if (doc) {
        doc.nombre = nombre;
        doc.simbolo = simbolo;
        await doc.save();
    } else {
        doc = await UnidadMedida.create({ codigo, nombre, simbolo, activo: true });
    }
    return doc.toObject ? doc.toObject() : doc;
}

async function destacados({ ruc, verCosto }) {
    const docs = (await ProductoCaja.find({ ...filtroRuc(ruc), activo: true, destacado: true }).lean())
        .map((d) => sinCosto(d, verCosto));
    if (docs.length) return { docs };
    const platos = await Plato.find({}).limit(12).lean();
    return {
        docs: (platos || []).map((p) => ({
            _id: p._id,
            codigo: p.codigo,
            nombre: p.nombre,
            precio: p.precio,
            unidad: 'NIU',
            origen: 'plato',
        })),
    };
}

async function marcarDestacado(id, destacado, ruc) {
    return actualizarProducto(id, { destacado }, ruc);
}

module.exports = {
    listarClientes,
    crearCliente,
    clientePorId,
    actualizarCliente,
    desactivarCliente,
    importarClientes,
    plantillaClientes,
    listarProductos,
    crearProducto,
    productoPorId,
    actualizarProducto,
    importarProductos,
    plantillaProductos,
    listarCategorias,
    crearCategoria,
    actualizarCategoria,
    desactivarCategoria,
    listarUnidades,
    guardarUnidad,
    destacados,
    marcarDestacado,
};
