const mongoose = require('mongoose');

const clienteCajaSchema = new mongoose.Schema({
    ruc: { type: String, required: true, index: true },
    codigo: { type: String, required: true, trim: true },
    tipoDoc: { type: String, required: true, trim: true },
    numDoc: { type: String, required: true, trim: true },
    nombre: { type: String, required: true, trim: true },
    direccion: { type: String, default: '' },
    ubigeo: { type: String, default: '' },
    email: { type: String, default: '' },
    telefono: { type: String, default: '' },
    celular: { type: String, default: '' },
    detalle: { type: String, default: '' },
    activo: { type: Boolean, default: true },
}, { timestamps: true, collection: 'clientes_caja' });

clienteCajaSchema.index({ ruc: 1, tipoDoc: 1, numDoc: 1 }, { unique: true });
clienteCajaSchema.index({ ruc: 1, codigo: 1 }, { unique: true });

module.exports = mongoose.models.ClienteCaja || mongoose.model('ClienteCaja', clienteCajaSchema);
