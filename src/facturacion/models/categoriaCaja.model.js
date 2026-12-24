const mongoose = require('mongoose');

const categoriaCajaSchema = new mongoose.Schema({
    ruc: { type: String, required: true, index: true },
    codigo: { type: String, required: true, trim: true },
    nombre: { type: String, required: true, trim: true },
    codigoSunat: { type: String, default: '' },
    cuentaContable: { type: String, default: '' },
    centroCosto: { type: String, default: '' },
    codigoPresupuesto: { type: String, default: '' },
    descripcion: { type: String, default: '' },
    activo: { type: Boolean, default: true },
}, { timestamps: true, collection: 'categorias_caja' });

categoriaCajaSchema.index({ ruc: 1, codigo: 1 }, { unique: true });

module.exports = mongoose.models.CategoriaCaja || mongoose.model('CategoriaCaja', categoriaCajaSchema);
