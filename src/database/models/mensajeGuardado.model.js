'use strict';

const mongoose = require('mongoose');

const mensajeGuardadoSchema = new mongoose.Schema({
    nombre: { type: String, default: '', maxlength: 80, trim: true },
    titulo: { type: String, default: '', maxlength: 120, trim: true },
    cuerpoHtml: { type: String, default: '' },
    imagenes: { type: [String], default: [] },
    autor: {
        id: { type: String, default: '' },
        nombre: { type: String, default: '' },
        rol: { type: String, default: '' },
    },
}, { timestamps: true });

mensajeGuardadoSchema.index({ updatedAt: -1 });

module.exports = mongoose.model('MensajeGuardado', mensajeGuardadoSchema, 'noticias_guardadas');
