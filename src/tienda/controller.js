const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const mongoose = require('mongoose');
const Plato = require('../database/models/plato.model');
const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
const { adminAuth } = require('../middleware/adminAuth');
const { armarConfiguracionFiscal } = require('../facturacion/services/configuracionFiscal');
const { consultarPadron } = require('../facturacion/services/padronService');
const { ErrorCliente } = require('../facturacion/services/validacionCliente');
const { armarVenta, textoSinControl } = require('./pedido');
const { emitir } = require('../facturacion/services/emisionService');
const sharp = require('sharp');
const { VitrinaPlato, ProductoTienda, PedidoTienda, ReclamacionTienda } = require('./modelos');

const router = express.Router();
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'tienda');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
    storage: multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
        filename: (_req, file, cb) => {
            const mime = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
            const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime] || 'jpg';
            cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`);
        },
    }),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const mime = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
        if (['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return cb(null, true);
        return cb(new Error('Solo JPEG, PNG o WebP'));
    },
});

function fallo(res, error) {
    const status = error.statusCode || (error instanceof ErrorCliente ? 422 : 500);
    res.status(status).json({ error: error.message || 'Error', codigo: error.codigo || 'ERROR' });
}

function idValido(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

function cartaPublica(plato, vitrina) {
    return {
        id: String(plato._id),
        nombre: plato.nombre,
        descripcion: (vitrina && vitrina.descripcion) || plato.descripcion || '',
        imagenUrl: (vitrina && vitrina.imagenUrl) || '',
        ancho: (vitrina && vitrina.ancho) || 0,
        alto: (vitrina && vitrina.alto) || 0,
        alergenos: (vitrina && vitrina.alergenos) || '',
        categoria: plato.categoria || '',
        categorias: plato.categorias || [],
    };
}

async function documentoConfig() {
    return ConfiguracionSistema.findOne().lean();
}

async function fiscal() {
    return armarConfiguracionFiscal((await documentoConfig()) || {});
}

function emisorPublico(cfg, doc) {
    const llave = String(process.env.CULQI_PUBLIC_KEY || '');
    const h = doc && doc.horarios ? doc.horarios : {};
    const apertura = String(h.horaApertura || '').trim();
    const cierre = String(h.horaCierre || '').trim();
    return {
        nombreComercial: cfg.emisor.nombreComercial || 'SAN BENITO',
        razonSocial: cfg.emisor.razonSocial || '',
        ruc: cfg.emisor.ruc || '',
        direccion: cfg.emisor.direccion || '',
        telefono: cfg.emisor.telefono || '',
        email: cfg.emisor.email || '',
        tasaIgv: cfg.tasaIgv,
        limiteBoletaAnonima: cfg.limiteBoletaAnonima,
        culqiPublicKey: llave.startsWith('pk_') ? llave : '',
        moneda: 'PEN',
        horario: apertura && cierre ? {
            apertura,
            cierre,
            dias: Array.isArray(h.diasOperacion) ? h.diasOperacion : [],
        } : null,
    };
}

router.get('/tienda/emisor', async (_req, res) => {
    try {
        const doc = await documentoConfig();
        res.json(emisorPublico(armarConfiguracionFiscal(doc || {}), doc || {}));
    } catch (error) {
        fallo(res, error);
    }
});

router.get('/tienda/carta', async (_req, res) => {
    try {
        const platos = await Plato.find({ isActive: true }).select('nombre descripcion categoria categorias').sort({ nombre: 1 }).lean();
        const vitrinas = await VitrinaPlato.find({ platoId: { $in: platos.map((p) => p._id) } }).lean();
        const porId = new Map(vitrinas.map((v) => [String(v.platoId), v]));
        const carta = platos
            .filter((p) => {
                const v = porId.get(String(p._id));
                return !v || v.visible !== false;
            })
            .map((p) => cartaPublica(p, porId.get(String(p._id))));
        res.json(carta);
    } catch (error) {
        fallo(res, error);
    }
});

router.get('/tienda/carta/:id', async (req, res) => {
    try {
        if (!idValido(req.params.id)) return res.status(404).json({ error: 'Plato no encontrado' });
        const plato = await Plato.findOne({ _id: req.params.id, isActive: true }).select('nombre descripcion categoria categorias').lean();
        if (!plato) return res.status(404).json({ error: 'Plato no encontrado' });
        const vitrina = await VitrinaPlato.findOne({ platoId: plato._id }).lean();
        if (vitrina && vitrina.visible === false) return res.status(404).json({ error: 'Plato no encontrado' });
        res.json(cartaPublica(plato, vitrina));
    } catch (error) {
        fallo(res, error);
    }
});

function productoPublico(p) {
    return {
        id: String(p._id),
        nombre: p.nombre,
        descripcion: p.descripcion || '',
        precio: p.precio,
        imagenUrl: p.imagenUrl || '',
        ancho: p.ancho || 0,
        alto: p.alto || 0,
    };
}

router.get('/tienda/productos', async (_req, res) => {
    try {
        const lista = await ProductoTienda.find({ activo: true }).sort({ nombre: 1 }).lean();
        res.json(lista.map(productoPublico));
    } catch (error) {
        fallo(res, error);
    }
});

router.get('/tienda/productos/:id', async (req, res) => {
    try {
        if (!idValido(req.params.id)) return res.status(404).json({ error: 'Producto no encontrado' });
        const producto = await ProductoTienda.findOne({ _id: req.params.id, activo: true }).lean();
        if (!producto) return res.status(404).json({ error: 'Producto no encontrado' });
        res.json(productoPublico(producto));
    } catch (error) {
        fallo(res, error);
    }
});

router.get('/tienda/admin/carta', adminAuth, async (_req, res) => {
    try {
        const platos = await Plato.find({ isActive: true }).select('nombre descripcion categoria precio').sort({ nombre: 1 }).lean();
        const vitrinas = await VitrinaPlato.find({ platoId: { $in: platos.map((p) => p._id) } }).lean();
        const porId = new Map(vitrinas.map((v) => [String(v.platoId), v]));
        res.json(platos.map((p) => {
            const v = porId.get(String(p._id));
            return {
                id: String(p._id),
                nombre: p.nombre,
                categoria: p.categoria || '',
                precioSalon: p.precio,
                descripcion: v ? v.descripcion : (p.descripcion || ''),
                imagenUrl: v ? v.imagenUrl : '',
                ancho: v ? v.ancho : 0,
                alto: v ? v.alto : 0,
                alergenos: v ? v.alergenos : '',
                visible: v ? v.visible !== false : true,
            };
        }));
    } catch (error) {
        fallo(res, error);
    }
});

router.put('/tienda/vitrina/:platoId', adminAuth, async (req, res) => {
    try {
        if (!idValido(req.params.platoId)) return res.status(404).json({ error: 'Plato no encontrado' });
        const plato = await Plato.findOne({ _id: req.params.platoId, isActive: true }).select('_id').lean();
        if (!plato) return res.status(404).json({ error: 'Plato no encontrado' });
        const body = req.body || {};
        const vitrina = await VitrinaPlato.findOneAndUpdate(
            { platoId: plato._id },
            {
                descripcion: String(body.descripcion || body.descripcionPublica || '').slice(0, 2000),
                imagenUrl: String(body.imagenUrl || '').slice(0, 500),
                ancho: Math.max(0, Math.round(Number(body.ancho) || 0)),
                alto: Math.max(0, Math.round(Number(body.alto) || 0)),
                alergenos: String(body.alergenos || '').slice(0, 500),
                visible: body.visible !== false,
            },
            { upsert: true, new: true },
        ).lean();
        res.json({
            id: String(plato._id),
            descripcion: vitrina.descripcion,
            imagenUrl: vitrina.imagenUrl,
            alergenos: vitrina.alergenos,
            visible: vitrina.visible,
        });
    } catch (error) {
        fallo(res, error);
    }
});

router.get('/tienda/admin/productos', adminAuth, async (_req, res) => {
    try {
        const lista = await ProductoTienda.find().sort({ updatedAt: -1 }).lean();
        res.json(lista.map((p) => ({ ...productoPublico(p), activo: p.activo })));
    } catch (error) {
        fallo(res, error);
    }
});

function datosProducto(body) {
    const nombre = textoSinControl(body.nombre, 'El nombre');
    if (nombre.length < 3 || nombre.length > 250) {
        throw new ErrorCliente('El nombre del producto tiene entre 3 y 250 caracteres', 'NOMBRE_PRODUCTO');
    }
    const precio = Number(body.precio);
    if (!Number.isFinite(precio) || precio < 0.01) {
        throw new ErrorCliente('El precio con IGV debe ser mayor a cero', 'PRECIO_INVALIDO');
    }
    return {
        nombre,
        descripcion: String(body.descripcion || '').slice(0, 2000),
        precio: Math.round(precio * 100) / 100,
        imagenUrl: String(body.imagenUrl || '').slice(0, 500),
        ancho: Math.max(0, Math.round(Number(body.ancho) || 0)),
        alto: Math.max(0, Math.round(Number(body.alto) || 0)),
        activo: body.activo !== false,
    };
}

router.post('/tienda/admin/productos', adminAuth, async (req, res) => {
    try {
        const creado = await ProductoTienda.create(datosProducto(req.body || {}));
        res.status(201).json({ ...productoPublico(creado), activo: creado.activo });
    } catch (error) {
        fallo(res, error);
    }
});

router.put('/tienda/admin/productos/:id', adminAuth, async (req, res) => {
    try {
        if (!idValido(req.params.id)) return res.status(404).json({ error: 'Producto no encontrado' });
        const producto = await ProductoTienda.findByIdAndUpdate(req.params.id, datosProducto(req.body || {}), { new: true }).lean();
        if (!producto) return res.status(404).json({ error: 'Producto no encontrado' });
        res.json({ ...productoPublico(producto), activo: producto.activo });
    } catch (error) {
        fallo(res, error);
    }
});

router.post('/tienda/imagen', adminAuth, (req, res) => {
    upload.single('imagen')(req, res, async (error) => {
        try {
            if (error) return res.status(400).json({ error: error.message, codigo: 'IMAGEN' });
            if (!req.file) return res.status(400).json({ error: 'Falta la imagen', codigo: 'IMAGEN' });
            const entrada = req.file.path;
            const nombre = `${path.basename(req.file.filename, path.extname(req.file.filename))}.webp`;
            const salida = path.join(UPLOAD_DIR, nombre);
            const info = await sharp(entrada)
                .rotate()
                .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
                .webp({ quality: 72 })
                .toFile(salida);
            if (path.resolve(entrada) !== path.resolve(salida)) fs.unlink(entrada, () => {});
            res.json({ imagenUrl: `/uploads/tienda/${nombre}`, ancho: info.width, alto: info.height });
        } catch (err) {
            res.status(500).json({ error: err.message || 'No se pudo aligerar la imagen', codigo: 'IMAGEN' });
        }
    });
});

router.post('/tienda/pedidos', async (req, res) => {
    try {
        const body = req.body || {};
        const ids = (body.items || []).map((i) => i.productoId).filter(idValido);
        const productos = await ProductoTienda.find({ _id: { $in: ids } }).lean();
        const cfg = await fiscal();
        const venta = armarVenta({
            productos,
            items: body.items,
            cliente: body.cliente,
            comprobante: body.comprobante,
            tasaIgv: cfg.tasaIgv,
            limiteBoletaAnonima: cfg.limiteBoletaAnonima,
        });
        let aviso = '';
        if (venta.receptor.tipoDoc === '6') {
            const padron = await consultarPadron('6', venta.receptor.numDoc);
            if (padron.encontrado && padron.validacionPadron !== 'ok') {
                aviso = 'El RUC figura como no activo o no habido. El comprobante puede salir con observación.';
            }
            if (padron.nombre && !venta.receptor.nombre) venta.receptor.nombre = padron.nombre;
        }
        const pedido = await PedidoTienda.create({
            codigo: `P${crypto.randomBytes(4).toString('hex')}`,
            ...venta,
        });
        res.status(201).json({
            codigo: pedido.codigo,
            totalCentimos: pedido.totalCentimos,
            descripcionCargo: pedido.descripcionCargo,
            moneda: 'PEN',
            estado: pedido.estado,
            comprobanteEstado: pedido.comprobanteEstado,
            aviso,
        });
    } catch (error) {
        fallo(res, error);
    }
});

function mediosPago(cargo) {
    const tipo = String(cargo?.source?.iin?.card_type || cargo?.iin?.card_type || '').toLowerCase();
    const yape = cargo?.source?.object === 'token' && String(cargo.source?.type || '').includes('yape');
    if (yape) return { interno: 'yape', sunat: '008' };
    if (tipo.includes('debito') || tipo.includes('débito')) return { interno: 'tarjeta_debito', sunat: '005' };
    return { interno: 'tarjeta_credito', sunat: '006' };
}

async function emitirPedido(pedido) {
    if (pedido.comprobanteEstado === 'emitido' && pedido.comprobante?.serie) return;
    const resultado = await emitir({
        tipo: pedido.tipo,
        cliente: {
            tipoDoc: pedido.receptor.tipoDoc,
            numDoc: pedido.receptor.numDoc,
            nombre: pedido.receptor.nombre,
            direccion: pedido.receptor.direccion,
            email: pedido.receptor.email,
        },
        items: (pedido.lineas || []).map((linea) => ({
            descripcion: linea.nombre,
            unidad: linea.unidad || 'NIU',
            cantidad: linea.cantidad,
            precioUnitario: (linea.precioCentimos / 100).toFixed(2),
            tipoAfectacionIgv: linea.afectacion || '10',
        })),
        formaPago: { tipo: 'Contado' },
        pagos: [{
            medio: pedido.medioInterno || 'tarjeta_credito',
            monto: (pedido.totalCentimos / 100).toFixed(2),
            transaccion: pedido.culqiCargoId,
        }],
        origen: { pedido: pedido.codigo },
        cajero: 'tienda-web',
        terminal: 'WEB',
    });
    const doc = resultado.comprobante || {};
    pedido.comprobante = { tipo: doc.tipo || pedido.tipo, serie: doc.serie || '', numero: String(doc.numero || '') };
    pedido.comprobanteEstado = pedido.comprobante.serie ? 'emitido' : 'pendiente_emision';
}

router.post('/tienda/culqi/cargo', async (req, res) => {
    try {
        const secreto = String(process.env.CULQI_SECRET_KEY || '');
        if (!secreto.startsWith('sk_')) {
            return res.status(503).json({
                error: 'El cobro queda pendiente de conectar el backend',
                codigo: 'CULQI_NO_CONFIGURADO',
            });
        }
        const codigo = String(req.body?.codigo || '');
        const token = String(req.body?.token || '');
        if (!/^P[a-f0-9]{8}$/.test(codigo) || token.length < 8) {
            return res.status(422).json({ error: 'Pedido o token inválido', codigo: 'CARGO_INVALIDO' });
        }
        const pedido = await PedidoTienda.findOne({ codigo });
        if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });
        if (pedido.estado === 'pagado') {
            if (pedido.comprobanteEstado !== 'emitido') {
                try { await emitirPedido(pedido); await pedido.save(); } catch { pedido.comprobanteEstado = 'pendiente_emision'; }
            }
            return res.json({
                codigo: pedido.codigo,
                estado: 'pagado',
                comprobanteEstado: pedido.comprobanteEstado,
                comprobante: pedido.comprobante,
                medioSunat: pedido.medioSunat,
            });
        }
        const respuesta = await fetch('https://api.culqi.com/v2/charges', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${secreto}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                amount: pedido.totalCentimos,
                currency_code: 'PEN',
                email: pedido.receptor.email,
                source_id: token,
                description: pedido.descripcionCargo,
                capture: true,
                metadata: { pedido: pedido.codigo },
            }),
        });
        const cargo = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok || cargo.outcome?.type !== 'venta_exitosa') {
            const mensaje = cargo.user_message || cargo.merchant_message || 'Culqi no confirmó el pago';
            return res.status(402).json({ error: mensaje, codigo: cargo.type === 'authentication_3ds' ? 'REQUIERE_3DS' : 'CARGO_RECHAZADO', culqi: cargo.object || '' });
        }
        const medios = mediosPago(cargo);
        pedido.estado = 'pagado';
        pedido.culqiCargoId = String(cargo.id || '');
        pedido.medioInterno = medios.interno;
        pedido.medioSunat = medios.sunat;
        try {
            await emitirPedido(pedido);
        } catch {
            pedido.comprobanteEstado = 'pendiente_emision';
        }
        await pedido.save();
        res.json({
            codigo: pedido.codigo,
            estado: 'pagado',
            comprobanteEstado: pedido.comprobanteEstado,
            comprobante: pedido.comprobante,
            medioSunat: pedido.medioSunat,
        });
    } catch (error) {
        fallo(res, error);
    }
});

router.get('/tienda/pedidos/:codigo', async (req, res) => {
    try {
        const pedido = await PedidoTienda.findOne({ codigo: req.params.codigo }).lean();
        if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });
        res.json({
            codigo: pedido.codigo,
            estado: pedido.estado,
            comprobanteEstado: pedido.comprobanteEstado,
            totalCentimos: pedido.totalCentimos,
            moneda: pedido.moneda,
            lineas: (pedido.lineas || []).map((l) => ({
                nombre: l.nombre,
                cantidad: l.cantidad,
                precioCentimos: l.precioCentimos,
            })),
            tipo: pedido.tipo,
            comprobanteEstado: pedido.comprobanteEstado,
            comprobante: pedido.comprobante?.serie ? pedido.comprobante : null,
        });
    } catch (error) {
        fallo(res, error);
    }
});

router.post('/tienda/reclamaciones', async (req, res) => {
    try {
        const body = req.body || {};
        const tipo = body.tipo === 'queja' ? 'queja' : body.tipo === 'reclamo' ? 'reclamo' : '';
        const nombre = textoSinControl(body.nombre, 'El nombre');
        const detalle = String(body.detalle || '').trim();
        const pedidoConsumidor = String(body.pedido || '').trim();
        if (!tipo || nombre.length < 3 || detalle.length < 10 || pedidoConsumidor.length < 5) {
            throw new ErrorCliente('Completa tipo, nombre, detalle y pedido del consumidor', 'RECLAMO_INCOMPLETO');
        }
        const hoja = await ReclamacionTienda.create({
            codigo: `HR${crypto.randomBytes(4).toString('hex')}`,
            tipo,
            consumidor: {
                nombre,
                domicilio: String(body.domicilio || '').slice(0, 200),
                documento: String(body.documento || '').slice(0, 20),
                telefono: String(body.telefono || '').slice(0, 20),
                correo: String(body.correo || '').slice(0, 50),
                apoderado: String(body.apoderado || '').slice(0, 200),
            },
            bien: String(body.bien || '').slice(0, 250),
            monto: String(body.monto || '').slice(0, 20),
            detalle: detalle.slice(0, 4000),
            pedidoConsumidor: pedidoConsumidor.slice(0, 2000),
        });
        res.status(201).json({
            codigo: hoja.codigo,
            tipo: hoja.tipo,
            creadoEn: hoja.createdAt,
            plazo: '15 días hábiles improrrogables',
        });
    } catch (error) {
        fallo(res, error);
    }
});

module.exports = router;
