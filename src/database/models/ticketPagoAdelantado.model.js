const mongoose = require('mongoose');
const moment = require('moment-timezone');
const AutoIncrement = require('mongoose-sequence')(mongoose);

/**
 * Modelo TicketPagoAdelantado (TPA)
 * Representa un ticket de pago adelantado que cocina debe aprobar
 * antes de que los platos para llevar entren al flujo KDS.
 */
const ticketPagoAdelantadoSchema = new mongoose.Schema({
  ticketNumber: {
    type: Number,
  },
  estado: {
    type: String,
    enum: ['pendiente_aprobacion', 'aprobado', 'rechazado'],
    default: 'pendiente_aprobacion',
    index: true,
  },
  cobroPorCantidad: {
    type: Boolean,
    default: false,
  },
  totalCuenta: {
    type: Number,
    default: null,
  },
  // Referencia a comandas incluidas en el ticket
  comandas: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comanda',
  }],
  comandasNumbers: [{
    type: Number,
  }],
  // Mesa y mozo
  mesa: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'mesas',
    required: function requiredMesa() { return this.sinMesa !== true; },
  },
  numMesa: {
    type: Number,
    default: null,
  },
  sinMesa: {
    type: Boolean,
    default: false,
  },
  mozo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'mozos',
    required: true,
  },
  nombreMozo: {
    type: String,
    required: true,
  },
  mozoNombre: {
    type: String,
    default: null,
  },
  // Referencia al pedido (ciclo de servicio)
  pedido: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pedido',
    default: null,
    index: true,
  },
  // Detalle de platos incluidos en el pago adelantado
  platos: [{
    comandaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comanda',
    },
    comandaNumber: Number,
    // _id del subdocumento en comanda.platos[]
    platoLineaId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    eliminado: {
      type: Boolean,
      default: false,
    },
    plato: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'platos',
    },
    platoId: Number,
    nombre: {
      type: String,
      required: true,
    },
    precio: {
      type: Number,
      required: true,
    },
    cantidad: {
      type: Number,
      required: true,
      default: 1,
    },
    subtotal: {
      type: Number,
      required: true,
    },
    tipoServicio: {
      type: String,
      enum: ['mesa', 'para_llevar', 'extra_llevar'],
      default: 'mesa',
    },
    complementosSeleccionados: [{
      grupo: { type: String },
      opcion: { type: String },
      cantidad: { type: Number, default: 1 },
      pronombre: { type: String, default: '', trim: true },
    }],
    notaEspecial: { type: String, default: '' },
    // Estado del plato al momento del PPA (para referencia)
    estadoAlPagoAdelantado: { type: String, default: 'pedido' },
  }],
  // Totales
  subtotal: {
    type: Number,
    required: true,
    default: 0,
  },
  igv: {
    type: Number,
    required: true,
    default: 0,
  },
  total: {
    type: Number,
    required: true,
    default: 0,
  },
  // Monto realmente cobrado (seña). En reservas sin adelanto es 0;
  // `total`/`subtotal` son el valor de los platos para impresión.
  montoCobrado: {
    type: Number,
    default: null,
  },
  saldoReservaCobrado: {
    type: Boolean,
    default: false,
  },
  boucherSaldo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Boucher',
    default: null,
  },
  totalSinDescuento: { type: Number, default: null },
  montoDescuento: { type: Number, default: 0 },
  descuentos: [{
    comandaNumber: { type: Number },
    porcentaje: { type: Number, default: 0 },
    motivo: { type: String },
    monto: { type: Number, default: 0 },
  }],
  // Referencia al boucher/voucher generado
  boucher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Boucher',
    default: null,
  },
  voucherId: {
    type: String,
    default: null,
  },
  // Método de pago
  metodoPago: {
    type: String,
    enum: ['efectivo', 'digital', 'tarjeta'],
    default: 'efectivo',
  },
  // Moneda del cobro (snapshot desde el boucher)
  moneda: { type: String, default: 'PEN' },
  // Snapshot de efectivo (propagado desde el boucher al crear el ticket)
  montoRecibido: { type: Number, default: null },
  vuelto: { type: Number, default: null },
  // Cliente (opcional)
  cliente: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cliente',
    default: null,
  },
  clienteNombre: { type: String, default: null },
  clienteDni: { type: String, default: null },
  // Aprobación
  aprobadoPor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'mozos',
    default: null,
  },
  aprobadoPorNombre: {
    type: String,
    default: null,
  },
  fechaAprobacion: {
    type: Date,
    default: null,
  },
  // Rechazo
  rechazadoPor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'mozos',
    default: null,
  },
  motivoRechazo: {
    type: String,
    default: null,
  },
  fechaRechazo: {
    type: Date,
    default: null,
  },
  // Observaciones generales
  observaciones: {
    type: String,
    default: '',
  },
  // Auditoría
  isActive: {
    type: Boolean,
    default: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'mozos',
    default: null,
  },
  sourceApp: {
    type: String,
    enum: ['mozos', 'cocina', 'admin', 'api'],
    default: 'mozos',
  },
  // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: origen del ticket.
  // 'comanda' = flujo PPA clásico (para_llevar / pago adelantado de comanda en curso).
  // 'reserva' = adelanto de una reserva programada. La bandeja PPA es la misma;
  // el badge RESERVA se muestra cuando origen='reserva'. La aprobación NO activa
  // la cocina (la activación la hace el job a reserva.fechaCocina).
  origen: {
    type: String,
    enum: ['comanda', 'reserva'],
    default: 'comanda',
    index: true,
  },
  reserva: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Reserva',
    default: null,
    index: true,
  },
  // Verificación de cajero antes del cierre de caja
  // - confirmado: la cajera revisó y dio conformidad (reversible hasta ejecutar el cierre)
  // - incluidoEnCierre: ticket ya formó parte de un cierre ejecutado; no vuelve a listarse
  verificacionCierre: {
    confirmado: { type: Boolean, default: false },
    confirmadoPor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'mozos',
      default: null,
    },
    confirmadoPorNombre: { type: String, default: null },
    confirmadoAt: { type: Date, default: null },
    incluidoEnCierre: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CierreCajaRestaurante',
      default: null,
    },
  },
}, {
  timestamps: true,
  setDefaultsOnInsert: true,
});

// Índices
ticketPagoAdelantadoSchema.index({ estado: 1, createdAt: -1 });
ticketPagoAdelantadoSchema.index({ mesa: 1, estado: 1 });
ticketPagoAdelantadoSchema.index({ mozo: 1, createdAt: -1 });
ticketPagoAdelantadoSchema.index({ 'verificacionCierre.incluidoEnCierre': 1, createdAt: -1 });
ticketPagoAdelantadoSchema.index({ 'verificacionCierre.confirmado': 1, createdAt: -1 });

ticketPagoAdelantadoSchema.plugin(AutoIncrement, { id: 'ticketPagoAdelantado_counter', inc_field: 'ticketNumber' });

const ticketPagoAdelantadoModel = mongoose.model('TicketPagoAdelantado', ticketPagoAdelantadoSchema, 'ticketsPagoAdelantado');

module.exports = ticketPagoAdelantadoModel;