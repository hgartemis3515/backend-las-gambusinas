'use strict';

const mongoose = require('mongoose');

const inventarioTabla2MovimientoSchema = new mongoose.Schema({
    clave: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80,
        match: /^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/
    },
    nombre: { type: String, required: true, trim: true, maxlength: 80 },
    clase: { type: String, required: true, enum: ['ingreso', 'salida', 'conteo', 'correccion'] },
    cantidad: { type: Number, required: true },
    motivo: { type: String, trim: true, maxlength: 200, default: '' },
    loteId: { type: String },
    proveedorId: { type: String },
    proveedor: { type: String, trim: true, maxlength: 80 },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'mozos', default: null },
    fecha: { type: Date, required: true, default: Date.now }
}, { collection: 'inventario_t2_movimientos' });

inventarioTabla2MovimientoSchema.index({ clave: 1, fecha: 1 });
inventarioTabla2MovimientoSchema.index({ fecha: -1 });
inventarioTabla2MovimientoSchema.index({ loteId: 1 }, { sparse: true });

module.exports = mongoose.model('inventario_t2_movimientos', inventarioTabla2MovimientoSchema);
