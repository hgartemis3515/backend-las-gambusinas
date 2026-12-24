const mongoose = require('mongoose');

const precioSchema = new mongoose.Schema({
    nombre: { type: String, required: true, trim: true },
    precio: { type: Number, required: true, min: 0 },
}, { _id: false });

const presentacionSchema = new mongoose.Schema({
    unidad: { type: String, required: true },
    equivalencia: { type: Number, required: true, min: 0.0001 },
    precio: { type: Number, required: true, min: 0 },
}, { _id: false });

const productoCajaSchema = new mongoose.Schema({
    ruc: { type: String, required: true, index: true },
    origen: { type: String, enum: ['plato', 'inventario', 'propio'], default: 'propio' },
    platoId: { type: mongoose.Schema.Types.ObjectId, ref: 'platos', default: null },
    inventarioClave: { type: String, default: '' },
    codigo: { type: String, required: true, trim: true },
    codigoSunat: { type: String, default: '' },
    nombre: { type: String, required: true, trim: true },
    tipo: { type: String, enum: ['producto', 'servicio'], default: 'producto' },
    unidad: { type: String, default: 'NIU' },
    categoriaCodigo: { type: String, default: '' },
    afectacionIgv: { type: String, default: '10' },
    moneda: { type: String, enum: ['PEN', 'USD'], default: 'PEN' },
    costo: { type: Number, default: 0, min: 0 },
    precio: { type: Number, required: true, min: 0 },
    precioMinimo: { type: Number, default: 0, min: 0 },
    precios: { type: [precioSchema], default: [] },
    presentaciones: { type: [presentacionSchema], default: [] },
    stock: { type: Number, default: 0 },
    stockMinimo: { type: Number, default: 0 },
    destacado: { type: Boolean, default: false },
    activo: { type: Boolean, default: true },
}, { timestamps: true, collection: 'productos_caja' });

productoCajaSchema.index({ ruc: 1, codigo: 1 }, { unique: true });

module.exports = mongoose.models.ProductoCaja || mongoose.model('ProductoCaja', productoCajaSchema);
