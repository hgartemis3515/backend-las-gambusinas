const mongoose = require('mongoose');
const moment = require('moment-timezone');
const AutoIncrement = require('mongoose-sequence')(mongoose);

const comandaSchema = new mongoose.Schema({
    mozos: { type: mongoose.Schema.Types.ObjectId, ref: 'mozos' },
    mesas: { type: mongoose.Schema.Types.ObjectId, ref: 'mesas' },
    sinMesa: { type: Boolean, default: false },
    cliente: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Cliente',
        default: null // Se asigna automáticamente al confirmar pago
    },
    // ========== FASE A1: CAMPOS DESNORMALIZADOS PARA LECTURA RÁPIDA ==========
    // Estos campos se actualizan al crear/modificar la comanda para evitar populate en listados
    mozoNombre: { type: String, default: null },           // Ej: "Juan Pérez"
    mesaNumero: { type: Number, default: null },            // Ej: 15
    areaNombre: { type: String, default: null },            // Ej: "Terraza"
    clienteNombre: { type: String, default: null },         // Ej: "María García"
    // Resumen de platos para listados ligeros
    totalPlatos: { type: Number, default: 0 },              // Total de items en la comanda
    platosActivos: { type: Number, default: 0 },            // Platos no eliminados/anulados
    // ==========================================================================
    // Referencia al Pedido que agrupa esta comanda (se asigna automáticamente al crear)
    pedido: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Pedido',
        default: null,
        index: true
    },
    dividedFrom: {
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Comanda',
        default: null // Para rastrear si esta comanda fue dividida
    },
    platos: [{
        plato: { type: mongoose.Schema.Types.ObjectId, ref: 'platos' },
        platoId: { type: Number }, // ID numérico del plato para búsqueda alternativa
        estado: { 
            type: String, 
            default: 'pedido',
            enum: ['pendiente', 'pedido', 'en_espera', 'recoger', 'salio', 'entregado', 'pagado'],
            validate: {
                validator: function(v) {
                    return ['pendiente', 'pedido', 'en_espera', 'recoger', 'salio', 'entregado', 'pagado'].includes(v);
                },
                message: 'El estado del plato debe ser: pendiente, pedido, en_espera, recoger, salio, entregado o pagado'
            }
        },
        // NUEVO: Timestamps de transiciones de estado
        tiempos: {
            pedido: { type: Date, default: () => moment.tz("America/Lima").toDate() },
            en_espera: Date,
            recoger: Date,
            salio: Date,
            entregado: Date,
            pagado: Date
        },
        // Complementos seleccionados por el mozo para este plato
        // NUEVA ESTRUCTURA v2.0: Soporte para cantidades por opción
        // NUEVA ESTRUCTURA v3.0: Snapshot de precio unitario del extra al momento del pedido
        complementosSeleccionados: [{
            grupo: { type: String },   // Ej: "Proteína"
            opcion: { type: String },  // Ej: "Pollo" (catálogo; no concatenar la variación)
            variacion: { type: String, default: '', trim: true }, // Ej: "Limón" (Ensalada Limón)
            cantidad: { type: Number, default: 1, min: 1 },  // Cantidad de esta opción (nuevo campo v2.0)
            // v3.0: precio unitario del extra al momento del pedido (snapshot).
            // 0 o ausente en comandas legacy → no suma.
            precio: { type: Number, default: 0, min: 0 },
            // Nombre corto para cocina (snapshot del catálogo).
            pronombre: { type: String, default: '', trim: true },
            // Snapshot: se ve en tabla KDS aunque la vista oculte guarniciones.
            forzarVisibleTablaKds: { type: Boolean, default: false },
            // PLAN GUARNICIONES_SEPARADAS v1.1: la guarnición (complemento) es una
            // unidad de trabajo de cocina independiente del plato padre. Estos campos
            // viven en el subdoc; el plato padre sigue siendo fuente de verdad para
            // mozos/caja (salio/entregado/pagado no cambian por esto).
            // Cocinero que está preparando esta guarnición (no el del plato padre).
            procesandoPor: {
                cocineroId: { type: mongoose.Schema.Types.ObjectId, ref: 'mozos', default: null },
            nombre: { type: String, default: null },
            alias: { type: String, default: null },
            pronombre: { type: String, default: '', trim: true },
            timestamp: { type: Date, default: null }
            },
            // Cocinero que terminó la guarnición (para reportes/atribución).
            procesadoPor: {
                cocineroId: { type: mongoose.Schema.Types.ObjectId, ref: 'mozos', default: null },
                nombre: { type: String, default: null },
                alias: { type: String, default: null },
                pronombre: { type: String, default: '', trim: true },
                timestamp: { type: Date, default: null },
                tomadoEn: { type: Date, default: null }
            },
            // Cómo se asignó la guarnición (auto/manual/supervisor/overflow/batch).
            asignacionMeta: {
                origen: { type: String, default: null, enum: ['auto', 'manual', 'supervisor', 'overflow', 'batch', null] },
                regla: { type: String, default: null, enum: ['guarnicion', 'grupo', 'estacion', 'batch', null] },
                // Si se asignó como parte de un lote, id estable del batch (para agrupar en KDS).
                batchId: { type: String, default: null },
                grupoId: { type: String, default: null },
                timestamp: { type: Date, default: null }
            },
            // Estado de cocina de la guarnición. NO mueve platos[].estado ni el flujo mozo.
            // v1: solo pedido → en_espera → recoger. P2: cancelado / en_emplatado (no usados en v1).
            estadoCocina: {
                type: String,
                default: 'pedido',
                enum: ['pedido', 'en_espera', 'recoger']
            },
            // Snapshot de metadata de la regla de guarnición al momento del pedido
            // (para que la tarjeta se pinte igual aunque luego se edite la regla).
            criticaEmplatado: { type: Boolean, default: false },     // ¿debe llegar al pase con el principal?
            estacionRecomendada: { type: String, default: null, trim: true }, // 'fritura' | 'plancha' | ...
            tiempoMedioPreparacion: { type: Number, default: null, min: 0 }   // segundos
        }],
        // v3.0: Campos desnormalizados para cálculo rápido de totales y resumen de impresión.
        // Se rellenan al crear/editar comanda desde la configuración del plato.
        // Si ausentes (comandas legacy) → fallback a plato.precio * cantidad.
        precioBase: { type: Number, default: null },             // plato.precio al crear
        extraComplementos: { type: Number, default: 0 },          // Σ (precio × cantidad) por plato
        precioUnitario: { type: Number, default: null },          // base + extra
        totalUnidadesComplementos: { type: Number, default: 0 },  // Σ cantidad de complementos
        // v3.0: snapshot de flags del plato al momento de la comanda (para impresión consistente)
        mostrarResumenComplementos: { type: Boolean, default: false },
        // Snapshot: complementos como detalle del principal (no unidad KDS aparte).
        // Sin default: comandas viejas caen al catálogo populado.
        complementosUnidosAlPlato: { type: Boolean },
        ocultarCronometroCocina: { type: Boolean },
        juntarGuarnicionesEntreVariantes: { type: Boolean },
        numeroSerie: { type: String, default: '', trim: true },
        kdsEstiloCompacto: { type: Boolean },
        kdsEtiquetaColorFondo: { type: String, default: '', trim: true },
        kdsEtiquetaColorLetra: { type: String, default: '', trim: true },
        resumenComplementosImpresion: {
            mostrarCantidad: { type: Boolean, default: true },
            mostrarMontoExtra: { type: Boolean, default: true }
        },
        // Nota especial para este plato (ej: "Sin sal, extra limón")
        notaEspecial: { type: String, default: '' },
        clienteNombreLinea: { type: String, default: null, trim: true, maxlength: 60 },
        clienteNombreLinea: { type: String, default: null, trim: true, maxlength: 60 },
        // Tipo de servicio del plato: 'mesa' | 'para_llevar' | 'extra_llevar'
        // extra_llevar: para llevar sobre comanda de mesa, sin PPA; KDS "EXTRA CLIENTE".
        // Comandas antiguas sin este campo se interpretan como 'mesa'.
        tipoServicio: {
            type: String,
            enum: ['mesa', 'para_llevar', 'extra_llevar'],
            default: 'mesa'
        },
        // Slug del tipo de menú elegido en Mozos al agregar el plato (Carta, Cena, …).
        // Independiente de `plato.tipos` del catálogo: el mismo plato pedido en otro tipo no hereda esta marca.
        tipoPedido: {
            type: String,
            default: null,
            trim: true,
            lowercase: true
        },
        // Nombre del plato al pedir. El ticket de para llevar no espera el populate.
        nombre: {
            type: String,
            default: '',
            trim: true,
            maxlength: 160
        },
        // Snapshot MIX / variación de nombre: lo que cocina debe ver.
        nombreCocinaPedido: {
            type: String,
            default: '',
            trim: true,
            maxlength: 80
        },
        variantePlato: {
            grupo: { type: String, default: '', trim: true },
            opcion: { type: String, default: '', trim: true },
            pronombre: { type: String, default: '', trim: true },
            anexaNombre: { type: Boolean, default: false }
        },
        // 🔥 AUDITORÍA: Campos para tracking de eliminación
        eliminado: { 
            type: Boolean, 
            default: false,
            index: true
        },
        eliminadoPor: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'mozos',
            default: null
        },
        eliminadoPorNombre: {
            type: String,
            default: null,
            trim: true,
            maxlength: 120
        },
        eliminadoAt: { 
            type: Date, 
            default: null
        },
        eliminadoRazon: { 
            type: String, 
            default: null
        },
        estadoAlEliminar: { type: String, default: null },
        generoDesperdicio: { type: Boolean, default: false },
        // 🔥 ANULACIÓN DESDE COCINA: Campos para tracking de anulación
        anulado: { 
            type: Boolean, 
            default: false,
            index: true
        },
        anuladoPor: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'mozos',
            default: null
        },
        anuladoAt: { 
            type: Date, 
            default: null
        },
        anuladoRazon: { 
            type: String, 
            default: null
        },
        anuladoSourceApp: {
            type: String,
            enum: ['mozos', 'cocina', 'admin', 'api'],
            default: null
        },
        estadoAlAnular: { type: String, default: null },
        tipoAnulacion: { 
            type: String, 
            enum: ['producto_roto', 'insumo_agotado', 'error_preparacion', 'cliente_cancelo', 'otro', null],
            default: null
        },
        // ========== TEMA 4: PROCESAMIENTO CON IDENTIFICACIÓN DE COCINERO ==========
        // Indica qué cocinero está actualmente preparando este plato
        procesandoPor: {
            cocineroId: { 
                type: mongoose.Schema.Types.ObjectId, 
                ref: 'mozos',
                default: null 
            },
            nombre: { type: String, default: null },      // Nombre completo
            alias: { type: String, default: null },       // Alias del cocinero
            pronombre: { type: String, default: '', trim: true },
            timestamp: { type: Date, default: null }      // Cuándo tomó el plato
        },
        // Indica qué cocinero terminó de preparar este plato
        procesadoPor: {
            cocineroId: { 
                type: mongoose.Schema.Types.ObjectId, 
                ref: 'mozos',
                default: null 
            },
            nombre: { type: String, default: null },
            alias: { type: String, default: null },
            pronombre: { type: String, default: '', trim: true },
            timestamp: { type: Date, default: null },
            // Momento en que el cocinero TOMÓ el plato (se copia al finalizar; timestamp = listo).
            tomadoEn: { type: Date, default: null }
        },
        // Quién realmente marcó "listo" el plato (supervisor override). Vacío si lo hace el cocinero titular.
        // rol: String libre — en producción hay roles custom (ej. "martha") además de admin/supervisor/cocinero.
        // Un enum estricto hacía fallar comanda.save() en aprobación de pagos (500) tras reclamar el ticket.
        finalizadoPor: {
            usuarioId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'mozos',
                default: null
            },
            nombre: { type: String, default: null },
            rol: { type: String, default: null },
            timestamp: { type: Date, default: null }
        },
        // ========== ASIGNACIÓN AUTOMÁTICA DE PLATOS ==========
        // Metadata de cómo fue asignado el plato a un cocinero (auto/manual/overflow)
        asignacionMeta: {
            origen: {
                type: String,
                default: null,
                enum: ['auto', 'manual', 'supervisor', 'overflow', 'temporal', 'temporal_turno', null]
            },
            regla: {
                type: String,
                default: null,
                enum: ['plato', 'categoria', 'zona', null]
            },
            timestamp: { type: Date, default: null }
        },
        // PLAN OBLIGAR_ORDEN_ASIGNACION_KDS_SUPERVISOR
        // Override one-shot: si true, el siguiente finalizar puede saltar la regla de orden #1
        // (generado al aprobar una "Solicitar Orden"). Se consume al finalizar.
        overrideOrdenCola: {
            type: Boolean,
            default: false
        },
        // ========== TEMA 5: ATRIBUCIÓN DE ENTREGA POR MOZO ==========
        // Quién confirmó la entrega del plato al comensal (estado 'entregado').
        // Fallback para datos legacy: usar comanda.mozos + comanda.mozoNombre.
        entregaAutomatica: { type: Boolean, default: false },
        entregadoPor: {
            mozoId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'mozos',
                default: null
            },
            nombre: { type: String, default: null },
            // String libre: roles del sistema incluyen cajero/capitanMozos y roles custom.
            rol: { type: String, default: null },
            timestamp: { type: Date, default: null }
        },
        // ========== PAGO ADELANTADO (PPA) ==========
        pagoAdelantado: {
            requerido: { type: Boolean, default: false },
            cobrado: { type: Boolean, default: false },
            ticketId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'TicketPagoAdelantado',
                default: null,
            },
            estadoTicket: {
                type: String,
                enum: [null, 'pendiente_aprobacion', 'aprobado', 'rechazado'],
                default: null,
            },
            boucherId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Boucher',
                default: null,
            },
        },
        // PLAN_USO_G: 1 línea = 1 si la receta G ≠ marcas del catálogo al pedir
        cambioGuarnicionPreseleccion: { type: Boolean, default: false },
        guarnicionesMarcaSnapshot: [{
            grupo: { type: String, trim: true },
            opcion: { type: String, trim: true },
            cantidad: { type: Number, default: 1, min: 1 },
            _id: false,
        }],
        guarnicionesCambio: {
            salieron: [{
                grupo: { type: String, trim: true },
                opcion: { type: String, trim: true },
                cantidad: { type: Number, default: 1, min: 1 },
                _id: false,
            }],
            entraron: [{
                grupo: { type: String, trim: true },
                opcion: { type: String, trim: true },
                cantidad: { type: Number, default: 1, min: 1 },
                _id: false,
            }],
        },
    }],
    cantidades: {
        type: [Number],
        default: function () {
            return new Array(this.platos.length).fill(1);
        }
    },
    observaciones: String,
    numeroSerie: { type: String, default: '', trim: true },
    // PLAN GUARNICIONES_SEPARADAS v1.1 §5: etiquetas operativas de prioridad.
    // Aplican a la comanda entera; el motor de guarniciones y el de platos las leen
    // para poner la unidad de trabajo al frente de la cola. No cambian estados.
    etiquetasPrioridad: {
        vip: { type: Boolean, default: false },           // mesa/comanda VIP
        refire: { type: Boolean, default: false },        // reposición por plato mal hecho
        tiempoLimitado: { type: Boolean, default: false }, // promo/cupón con tiempo
        // Texto libre para mostrar en KDS (ej: "VIP - Mesa 5", "Re-fire Juan").
        etiquetaTexto: { type: String, default: '', trim: true }
    },
    status: {
        type: String,
        default: 'en_espera',
        enum: ['en_espera', 'recoger', 'salio', 'entregado', 'pagado', 'cancelado', 'pendiente_aprobar', 'completado'],
        validate: {
            validator: function(v) {
                return ['en_espera', 'recoger', 'salio', 'entregado', 'pagado', 'cancelado', 'pendiente_aprobar', 'completado'].includes(v);
            },
            message: 'El status de la comanda debe ser: en_espera, recoger, salio, entregado, pagado, cancelado, pendiente_aprobar o completado'
        }
    },
    IsActive: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: () => {
            return moment.tz("America/Lima").toDate();
        }
    },
    updatedAt: {
        type: Date,
        default: () => {
            return moment.tz("America/Lima").toDate();
        }
    },
    comandaNumber: {
        type: Number
    },
    /** Número visible: 1…n dentro del día operativo 04:00–04:00 Lima. */
    numeroComandaDia: {
        type: Number,
        default: null
    },
    /** 1…n del mozo en el mismo día operativo. No se reasigna. */
    numeroComandaMozo: {
        type: Number,
        default: null
    },
    /** Revisiones de ticket (baja de plato / descuento). 0 = sin letra. */
    revisionTicket: {
        type: Number,
        default: 0,
        min: 0
    },
    /** Foto de cada letra (#1, #1b, #1c) para reimprimir. */
    historialLetrasTicket: [{
        revision: { type: Number, default: 0 },
        tipo: { type: String, enum: ['original', 'eliminados', 'restantes'] },
        letrero: { type: String, default: '' },
        sinTotal: { type: Boolean, default: false },
        total: { type: Number, default: null },
        creadoAt: { type: Date, default: Date.now },
        usuarioNombre: { type: String, default: null },
        motivo: { type: String, default: null },
        datos: { type: mongoose.Schema.Types.Mixed, default: null },
    }],
    /** YYYY-MM-DD del día operativo al que pertenece numeroComandaDia. */
    diaOperativo: {
        type: String,
        default: null
    },
    /** Secuencial diario del ticket de cliente (para llevar / sin mesa). Null si no aplica. */
    numeroTicketCliente: {
        type: Number,
        default: null
    },
    /** Nombre opcional que reemplaza al código en KDS e impresión. El número se conserva. */
    clienteNombreParaLlevar: {
        type: String,
        default: null,
        trim: true
    },
    // Timestamps de cambios de estado
    tiempoEnEspera: {
        type: Date,
        default: null
    },
    // Armado en app Mozos: t0 local → POST. Nivel comanda, no plato.
    armadoIniciadoEn: {
        type: Date,
        default: null
    },
    armadoEnviadoEn: {
        type: Date,
        default: null
    },
    tiempoArmadoSegundos: {
        type: Number,
        default: null,
        min: 0
    },
    tiempoArmadoAcumuladoSegundos: {
        type: Number,
        default: null,
        min: 0
    },
    tiempoRecoger: {
        type: Date,
        default: null
    },
    tiempoSalio: {
        type: Date,
        default: null
    },
    tiempoEntregado: {
        type: Date,
        default: null
    },
    tiempoPagado: {
        type: Date,
        default: null
    },
    // Campos de auditoría
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'mozos',
        default: null
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'mozos',
        default: null
    },
    deviceId: {
        type: String,
        default: null
    },
    sourceApp: {
        type: String,
        enum: ['mozos', 'cocina', 'admin', 'api', 'sistema', 'dashboard'],
        default: null
    },
    historialEstados: [{
        status: { type: String },
        statusAnterior: { type: String },
        timestamp: { type: Date, default: () => moment.tz("America/Lima").toDate() },
        usuario: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'mozos',
            default: null,
            required: false
        },
        accion: { type: String },
        deviceId: { type: String, default: null },
        sourceApp: { type: String, enum: ['mozos', 'cocina', 'admin', 'api', 'sistema', 'dashboard'], default: null },
        motivo: { type: String, default: null }
    }],
    // Soft-delete: el documento queda en Mongo; el registro oficial es auditoría.
    // Debe estar en el schema: si no, Mongoose (strict) descarta el $set y
    // reportes/mozos/cocineros siguen contando la comanda.
    eliminada: {
        type: Boolean,
        default: false,
        index: true
    },
    fechaEliminacion: {
        type: Date,
        default: null
    },
    motivoEliminacion: {
        type: String,
        default: null
    },
    eliminadaPor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'mozos',
        default: null
    },
    /** Nombre ya resuelto. El listado en vivo no depende del populate de eliminadaPor. */
    eliminadaPorNombre: {
        type: String,
        default: null
    },
    historialPlatos: [{
        platoId: { type: Number },
        nombreOriginal: { type: String },
        cantidadOriginal: { type: Number },
        cantidadFinal: { type: Number },
        /** Unidades dadas de baja. En una baja parcial (5 → 3) es 2, no la línea entera. */
        cantidadEliminada: { type: Number, default: null },
        /** Índice de la línea en platos[] al momento de la baja. */
        lineaIndex: { type: Number, default: null },
        estado: { 
            type: String,
            enum: ['activo', 'eliminado', 'modificado', 'eliminado-completo', 'anulado'],
            default: 'activo'
        },
        timestamp: { type: Date, default: Date.now },
        usuario: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'mozos',
            default: null
        },
        usuarioNombre: { type: String, default: null },
        motivo: { type: String, default: null },
        // Campos específicos para anulación desde cocina
        anuladoPor: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'mozos', 
            default: null 
        },
        anuladoSourceApp: { 
            type: String, 
            enum: ['mozos', 'cocina', 'admin', 'api', null], 
            default: null 
        },
        tipoAnulacion: { type: String, default: null }
    }],
    precioTotalOriginal: {
        type: Number,
        default: 0
    },
    precioTotal: {
        type: Number,
        default: 0,
        index: true
    },
    version: {
        type: Number,
        default: 1,
        index: true
    },
    // Campo para prevenir duplicación en cierres de caja
    incluidoEnCierre: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'CierreCajaRestaurante',
        default: null,
        index: true
    },
    // v5.5: Campo de prioridad para ordenamiento en cocina
    prioridadOrden: {
        type: Number,
        default: 0,
        index: true
    },
    // ========== TEMA 4: PROCESAMIENTO CON IDENTIFICACIÓN DE COCINERO (NIVEL COMANDA) ==========
    // Indica qué cocinero está procesando TODA la comanda (cuando se toma completa)
    procesandoPor: {
        cocineroId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'mozos',
            default: null 
        },
        nombre: { type: String, default: null },
        alias: { type: String, default: null },
        pronombre: { type: String, default: '', trim: true },
        timestamp: { type: Date, default: null }
    },
    // Indica qué cocinero completó TODA la comanda
    procesadoPor: {
        cocineroId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'mozos',
            default: null 
        },
        nombre: { type: String, default: null },
        alias: { type: String, default: null },
        pronombre: { type: String, default: '', trim: true },
        timestamp: { type: Date, default: null }
    },
    // ========== DESCUENTOS: Campos para gestión de descuentos (solo admin/supervisor) ==========
    descuento: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
        validate: {
            validator: function(v) {
                const n = Number(v);
                return Number.isFinite(n) && n >= 0 && n <= 100;
            },
            message: 'El descuento debe estar entre 0 y 100'
        }
    },
    motivoDescuento: {
        type: String,
        default: null
    },
    descuentoAplicadoPor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'mozos',
        default: null
    },
    descuentoAplicadoAt: {
        type: Date,
        default: null
    },
    totalCalculado: {
        type: Number,
        default: 0,
        index: true
    },
    totalSinDescuento: {
        type: Number,
        default: 0
    },
    montoDescuento: {
        type: Number,
        default: 0
    },
    descuentoMontoFijo: {
        type: Number,
        default: null
    },
    // ========== FIN DESCUENTOS ==========
    // ========== RESERVAS: Referencia a la reserva de origen ==========
    origenReserva: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Reserva',
        default: null,
        index: true
    },
    // ========== FIN RESERVAS ==========
    // ========== PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: comanda programada por reserva ==========
    // Mientras true, la comanda NO aparece en la cola operativa del KDS (solo en
    // el tab "Reservadas"). El job de activacion (fechaCocina) la pone en false,
    // pasa los platos a 'pedido' y setea prioridadOrden=Date.now() para que entre
    // arriba en la cola (criterio KDS v5.5). No cambia el enum de status de comanda.
    programadaPorReserva: {
        type: Boolean,
        default: false,
        index: true
    },
    // Fecha en la que el job debe activar la comanda (snapshot de reserva.fechaCocina).
    fechaCocinaProgramada: {
        type: Date,
        default: null,
        index: true
    },
    // Snapshot de reserva.fechaReserva (hora de atención al cliente) para el KDS.
    fechaAtencionReserva: {
        type: Date,
        default: null
    },
    // ========== FIN PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1 ==========
    // ========== CREAR COMANDA DESDE DASHBOARD ==========
    // Origen de creación de la comanda (auditoría y reportes)
    origenCreacion: {
        type: String,
        enum: ['mozos', 'dashboard', 'reserva', 'sistema'],
        default: 'mozos'
    },
    // Usuario del dashboard que creó la comanda (auditoría). mozos sigue siendo el mozo asignado a retirar.
    createdByDashboard: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'mozos',
        default: null
    },
    // Omitir pago: al entregar todos los platos, la comanda se cierra automáticamente como 'pagado'
    // sin pasar por boucher/caja. Idempotente: si pagoOmitido.aplicado === true, no se vuelve a aplicar.
    omitirPago: {
        type: Boolean,
        default: false,
        index: true
    },
    // PLAN_METODO_PRUEBA_ADMIN: comanda de prueba del admin. Platos con precio 0,
    // sin cobro (omitirPago) y etiqueta PRUEBA en KDS, tickets y panel.
    esPrueba: {
        type: Boolean,
        default: false,
        index: true
    },
    // Omitir orden de entrega (KDS): permite finalizar platos sin respetar cola #1..#N
    // ni pedir "Solicitar Orden". Pensado para comandas creadas desde dashboard.
    omitirOrdenEntrega: {
        type: Boolean,
        default: false,
        index: true
    },
    // Metadata del pago omitido (visible en detalle de comanda + auditoría)
    pagoOmitido: {
        motivo: { type: String, default: null },                 // texto libre: "Consumo interno", "Restaurante X"
        referenciaExterna: { type: String, default: null },       // opcional: nombre del otro restaurante, convenio
        usuarioId: {                                               // quién activó omitirPago al crear
            type: mongoose.Schema.Types.ObjectId,
            ref: 'mozos',
            default: null
        },
        fechaActivacion: { type: Date, default: null },            // momento en que se activó la opción al crear
        aplicado: { type: Boolean, default: false },               // true cuando el auto-pago se ejecutó
        aplicadoEn: { type: Date, default: null },                 // momento del auto-pago al entregar
        entregadoPorMozo: {                                        // mozo que disparó la última entrega (si disponible)
            type: mongoose.Schema.Types.ObjectId,
            ref: 'mozos',
            default: null
        }
    }
    // ========== FIN CREAR COMANDA DESDE DASHBOARD ==========
}, { setDefaultsOnInsert: true });

// ========== FASE A1: ÍNDICES COMPUESTOS OPTIMIZADOS (Patrón ESR: Equality-Sort-Range) ==========

// ÍNDICE 1: Comandas del día para cocina (CRÍTICO - endpoint más usado)
// Query: listarComandaPorFechaEntregado
// Filtros: createdAt (rango), status, IsActive
// Sort: prioridadOrden, createdAt, comandaNumber
comandaSchema.index(
    { IsActive: 1, status: 1, createdAt: -1 },
    { name: 'idx_comanda_cocina_fecha' }
);

// ÍNDICE 2: Comandas activas por mesa (para pagos y estado de mesa)
// Query: getComandasParaPagar, validaciones de mesa
comandaSchema.index(
    { mesas: 1, IsActive: 1, status: 1 },
    { name: 'idx_comanda_mesa_activa' }
);

// ÍNDICE 3: Comandas por fecha general (mozos y dashboard)
// Query: listarComandaPorFecha
comandaSchema.index(
    { createdAt: -1, IsActive: 1 },
    { name: 'idx_comanda_fecha_general' }
);

// ÍNDICE 4: Para filtrado de eliminadas y activas (limpieza y auditoría)
comandaSchema.index(
    { IsActive: 1, eliminada: 1 },
    { name: 'idx_comanda_activa_eliminada' }
);

// ÍNDICE 5: Para ordenamiento por prioridad en cocina
comandaSchema.index(
    { IsActive: 1, status: 1, prioridadOrden: -1, createdAt: -1 },
    { name: 'idx_comanda_prioridad_cocina' }
);

// ÍNDICE 6: Métricas de rendimiento por cocinero (procesadoPor + recoger)
comandaSchema.index(
    { 'platos.procesadoPor.cocineroId': 1, 'platos.tiempos.recoger': -1 },
    { name: 'idx_platos_rendimiento_cocinero' }
);

// ÍNDICE 7: Platos en curso por cocinero (procesandoPor + estado activo)
comandaSchema.index(
    { 'platos.procesandoPor.cocineroId': 1, 'platos.estado': 1 },
    { name: 'idx_platos_en_curso_cocinero' }
);

comandaSchema.index(
    { mozos: 1, 'platos.cambioGuarnicionPreseleccion': 1, createdAt: -1 },
    { name: 'idx_comanda_uso_g_mozo', partialFilterExpression: { eliminada: { $ne: true } } }
);

comandaSchema.index(
    { diaOperativo: 1, numeroComandaDia: 1 },
    { name: 'idx_comanda_numero_dia' }
);

comandaSchema.index(
    { diaOperativo: 1, mozos: 1, numeroComandaMozo: 1 },
    { name: 'idx_comanda_numero_mozo' }
);

// ========== FIN ÍNDICES FASE A1 ==========

comandaSchema.plugin(AutoIncrement, { inc_field: 'comandaNumber' });

comandaSchema.pre('save', async function (next) {
    try {
        if (this.isNew && this.numeroComandaDia == null) {
            const { asignarNumeroDiaEnDoc } = require('../../utils/numeroComandaDia');
            await asignarNumeroDiaEnDoc(this);
        }
        if (this.numeroComandaMozo == null && (this.isNew || this.isModified('mozos'))) {
            const { asignarNumeroMozoEnDoc } = require('../../utils/numeroComandaMozo');
            await asignarNumeroMozoEnDoc(this);
        }
        const recortarNombreCliente = (v) => {
            if (typeof v !== 'string') return null;
            const t = v.trim().slice(0, 60);
            return t || null;
        };
        if (this.isNew || this.isModified('clienteNombre') || this.isModified('clienteNombreParaLlevar')) {
            const nombre = recortarNombreCliente(this.clienteNombre) || recortarNombreCliente(this.clienteNombreParaLlevar);
            this.clienteNombre = nombre;
            this.clienteNombreParaLlevar = nombre;
        }
        if (this.isModified('platos') && Array.isArray(this.platos)) {
            this.platos.forEach((p) => {
                if (!p) return;
                p.clienteNombreLinea = recortarNombreCliente(p.clienteNombreLinea);
            });
        }
        if (this.isNew && this.numeroTicketCliente == null) {
            const { asignarTicketClienteEnDoc } = require('../../utils/numeroTicketCliente');
            await asignarTicketClienteEnDoc(this);
        }
        return next();
    } catch (err) {
        return next(err);
    }
});

comandaSchema.pre('save', async function (next) {
    // Validar que platos y cantidades tengan la misma longitud
    if (this.isNew || this.isModified('platos')) {
        if (this.platos && this.platos.length > 0) {
            if (!this.cantidades || this.cantidades.length === 0) {
                this.cantidades = new Array(this.platos.length).fill(1);
            } else if (this.platos.length !== this.cantidades.length) {
                // Rechazar si no coinciden (no corregir automáticamente)
                const error = new Error(`Desincronización: ${this.platos.length} platos pero ${this.cantidades.length} cantidades. Deben coincidir.`);
                error.name = 'ValidationError';
                return next(error);
            }
            this.cantidades = this.cantidades.map(cantidad => cantidad == null ? 1 : cantidad);
        }
    }
    
    // Calcular precioTotal automáticamente si hay platos.
    // PRUEBA no tiene valor: el 0 no se reemplaza por el precio de la carta.
    if (this.esPrueba === true && this.platos && this.platos.length > 0) {
        for (const platoItem of this.platos) {
            platoItem.precioBase = 0;
            platoItem.extraComplementos = 0;
            platoItem.totalUnidadesComplementos = 0;
            platoItem.precioUnitario = 0;
            platoItem.precio = 0;
        }
        this.precioTotal = 0;
        this.precioTotalOriginal = 0;
        this.totalSinDescuento = 0;
        this.totalCalculado = 0;
        this.montoDescuento = 0;
        this.descuento = 0;
        this.descuentoMontoFijo = 0;
    }
    if ((this.isNew || this.isModified('platos') || this.isModified('cantidades')) && this.platos && this.platos.length > 0) {
        try {
            const platoModel = mongoose.model('platos');
            let precioTotal = 0;

            const resolverPrecioLinea = async (platoItem) => {
                if (platoItem.precioUnitario != null && Number.isFinite(Number(platoItem.precioUnitario))) {
                    return Number(platoItem.precioUnitario);
                }
                if (platoItem.plato && typeof platoItem.plato === 'object' && platoItem.plato.precio) {
                    return platoItem.plato.precio;
                }
                if (platoItem.plato) {
                    const plato = await platoModel.findById(platoItem.plato);
                    if (plato && plato.precio) return plato.precio;
                }
                return 0;
            };

            for (let i = 0; i < this.platos.length; i++) {
                const platoItem = this.platos[i];
                if (platoItem.eliminado || platoItem.anulado) continue;
                const cantidad = this.cantidades[i] || 1;
                precioTotal += (await resolverPrecioLinea(platoItem)) * cantidad;
            }

            this.precioTotal = precioTotal;

            if (this.isNew && !this.precioTotalOriginal) {
                this.precioTotalOriginal = precioTotal;
            }

            const calculosPrecios = require('../../utils/calculosPrecios');
            const { calcularTotalesConDescuento } = require('../../utils/descuentoComanda');
            const configMoneda = await calculosPrecios.getConfigMonedaCached();

            if (precioTotal <= 0) {
                this.totalSinDescuento = 0;
                this.totalCalculado = 0;
                this.montoDescuento = 0;
            } else if (this.descuento > 0 || Number(this.descuentoMontoFijo) > 0) {
                const calc = calcularTotalesConDescuento(precioTotal, {
                    porcentaje: this.descuento,
                    monto: this.descuentoMontoFijo
                }, configMoneda);
                this.descuento = calc.descuentoNum;
                this.totalSinDescuento = calc.totalSinDescuento;
                this.totalCalculado = calc.totalCalculado;
                this.montoDescuento = calc.montoDescuento;
                this.precioTotal = calc.precioTotal;
            } else {
                const tot = calculosPrecios.calcularTotales(precioTotal, configMoneda);
                this.totalSinDescuento = tot.total;
                this.totalCalculado = tot.total;
                this.montoDescuento = 0;
            }
        } catch (error) {
            // Si hay error al calcular, continuar sin precioTotal
            console.warn('⚠️ Error al calcular precioTotal:', error.message);
        }
    }
    
    // Actualizar updatedAt en cada modificación
    if (!this.isNew) {
        this.updatedAt = moment.tz("America/Lima").toDate();
    }
    
    next();
});

function firmaVentaComanda(doc) {
    const platos = (doc && doc.platos || []).map((p) => {
        const id = p && p.plato && p.plato._id ? p.plato._id : (p && p.plato);
        return [
            String(id || ''),
            Number(p && p.cantidad) || 0,
            p && p.anulado ? 1 : 0,
            p && p.eliminado ? 1 : 0,
            JSON.stringify(p && p.complementosSeleccionados || [])
        ].join('~');
    }).join('|');
    const cants = (doc && doc.cantidades || []).join(',');
    const st = String(doc && doc.status || '');
    const cancelada = st === 'cancelado' || st === 'cancelada' ? 'X' : '';
    const baja = doc && doc.fechaEliminacion ? '1' : '0';
    return platos + '#' + cants + '#' + cancelada + '#' + baja;
}

function updateTocaStock(update) {
    if (!update || typeof update !== 'object') return false;
    const fields = [];
    Object.keys(update).forEach((k) => {
        if (k.startsWith('$') && update[k] && typeof update[k] === 'object' && !Array.isArray(update[k])) {
            Object.keys(update[k]).forEach((field) => fields.push(field));
        } else if (!k.startsWith('$')) {
            fields.push(k);
        }
    });
    const blob = JSON.stringify(update);
    return fields.some((field) => {
        if (field === 'cantidades' || field === 'fechaEliminacion' || field === 'platos') return true;
        if (field === 'status') return /cancelad/.test(blob);
        if (!String(field).startsWith('platos')) return false;
        return /anulado|eliminado|cantidad|complementosSeleccionados/.test(field);
    });
}

function avisarStockVenta() {
    try {
        require('../utils/inventarioStockAviso').marcarStock();
    } catch (error) {
        /* el pedido no depende de este aviso */
    }
}

comandaSchema.post('init', function () {
    if (!this.$locals) this.$locals = {};
    this.$locals.firmaVenta = firmaVentaComanda(this);
});

comandaSchema.pre('save', function (next) {
    if (!this.$locals) this.$locals = {};
    const ahora = firmaVentaComanda(this);
    this.$locals.avisarStock = this.isNew || this.$locals.firmaVenta !== ahora;
    this.$locals.firmaPendiente = ahora;
    next();
});

comandaSchema.post('save', function () {
    if (this.$locals) this.$locals.firmaVenta = this.$locals.firmaPendiente || firmaVentaComanda(this);
    if (this.$locals && this.$locals.avisarStock) avisarStockVenta();
});

['findOneAndUpdate', 'updateOne', 'updateMany', 'findOneAndDelete', 'deleteOne'].forEach((op) => {
    comandaSchema.pre(op, function (next) {
        const borra = op === 'findOneAndDelete' || op === 'deleteOne';
        if (borra || updateTocaStock(this.getUpdate && this.getUpdate())) this._avisarStock = true;
        next();
    });
    comandaSchema.post(op, function () {
        if (this._avisarStock) avisarStockVenta();
    });
});

const comandaModel = mongoose.model('Comanda', comandaSchema);

module.exports = comandaModel;
