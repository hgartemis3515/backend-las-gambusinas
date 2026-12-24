const mongoose = require('mongoose');

const unidadMedidaSchema = new mongoose.Schema({
    codigo: { type: String, required: true, unique: true, trim: true, uppercase: true },
    nombre: { type: String, required: true, trim: true },
    simbolo: { type: String, required: true, trim: true },
    activo: { type: Boolean, default: true },
}, { timestamps: true, collection: 'unidades_medida' });

module.exports = mongoose.models.UnidadMedida || mongoose.model('UnidadMedida', unidadMedidaSchema);
