const mongoose = require('mongoose');

const movimientoCajaChicaSchema = new mongoose.Schema({
    ruc: { type: String, required: true, index: true },
    tipo: { type: String, enum: ['INGRESO', 'EGRESO'], required: true },
    descripcion: { type: String, required: true, trim: true, maxlength: 200 },
    monto: { type: Number, required: true, min: 0.01 },
    moneda: { type: String, enum: ['PEN', 'USD'], default: 'PEN' },
    medio: { type: String, default: 'efectivo' },
    numeroOperacion: { type: String, default: '' },
    fechaDeposito: { type: Date, default: null },
    banco: { type: String, default: '' },
    detalle: { type: String, default: '' },
    proveedor: {
        tipoDoc: { type: String, default: '' },
        numDoc: { type: String, default: '' },
        nombre: { type: String, default: '' },
    },
    comprobanteRef: { type: String, default: '' },
    vendedor: { type: String, default: '' },
    registradoPor: { type: String, default: '' },
    fecha: { type: Date, default: Date.now },
    activo: { type: Boolean, default: true, index: true },
}, { timestamps: true, collection: 'movimientos_caja_chica' });

movimientoCajaChicaSchema.index({ ruc: 1, fecha: -1 });

module.exports = mongoose.models.MovimientoCajaChica || mongoose.model('MovimientoCajaChica', movimientoCajaChicaSchema);
