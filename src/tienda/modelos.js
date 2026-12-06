const mongoose = require('mongoose');

const vitrinaSchema = new mongoose.Schema({
    platoId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true, index: true },
    descripcion: { type: String, default: '', maxlength: 2000 },
    imagenUrl: { type: String, default: '', maxlength: 500 },
    ancho: { type: Number, default: 0 },
    alto: { type: Number, default: 0 },
    visible: { type: Boolean, default: true },
    alergenos: { type: String, default: '', maxlength: 500 },
}, { timestamps: true });

const productoSchema = new mongoose.Schema({
    nombre: { type: String, required: true, trim: true, maxlength: 250 },
    descripcion: { type: String, default: '', maxlength: 2000 },
    precio: { type: Number, required: true, min: 0.01 },
    imagenUrl: { type: String, default: '', maxlength: 500 },
    ancho: { type: Number, default: 0 },
    alto: { type: Number, default: 0 },
    activo: { type: Boolean, default: true },
}, { timestamps: true });

const pedidoSchema = new mongoose.Schema({
    codigo: { type: String, required: true, unique: true, index: true },
    lineas: { type: Array, required: true },
    totalCentimos: { type: Number, required: true },
    baseCentimos: { type: Number, required: true },
    igvCentimos: { type: Number, required: true },
    tasaIgv: { type: Number, required: true },
    moneda: { type: String, default: 'PEN' },
    tipo: { type: String, required: true },
    receptor: { type: Object, required: true },
    descripcionCargo: { type: String, required: true },
    estado: { type: String, enum: ['pendiente', 'pagado'], default: 'pendiente' },
    culqiCargoId: { type: String, default: '' },
    medioInterno: { type: String, default: '' },
    medioSunat: { type: String, default: '' },
    comprobanteEstado: { type: String, default: 'no_emitido' },
    comprobante: {
        tipo: { type: String, default: '' },
        serie: { type: String, default: '' },
        numero: { type: String, default: '' },
    },
}, { timestamps: true });

const reclamacionSchema = new mongoose.Schema({
    codigo: { type: String, required: true, unique: true, index: true },
    tipo: { type: String, enum: ['reclamo', 'queja'], required: true },
    consumidor: { type: Object, required: true },
    bien: { type: String, default: '' },
    monto: { type: String, default: '' },
    detalle: { type: String, required: true, maxlength: 4000 },
    pedidoConsumidor: { type: String, required: true, maxlength: 2000 },
    estado: { type: String, default: 'pendiente' },
}, { timestamps: true });

module.exports = {
    VitrinaPlato: mongoose.models.VitrinaPlato || mongoose.model('VitrinaPlato', vitrinaSchema),
    ProductoTienda: mongoose.models.ProductoTienda || mongoose.model('ProductoTienda', productoSchema),
    PedidoTienda: mongoose.models.PedidoTienda || mongoose.model('PedidoTienda', pedidoSchema),
    ReclamacionTienda: mongoose.models.ReclamacionTienda || mongoose.model('ReclamacionTienda', reclamacionSchema),
};
