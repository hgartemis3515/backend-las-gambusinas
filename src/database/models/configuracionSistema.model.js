/**
 * Modelo de Configuración del Sistema - Las Gambusinas
 * 
 * Singleton que almacena la configuración global del sistema:
 * - Moneda y precios
 * - IGV y política de impuestos
 * - Datos fiscales del restaurante
 * - Métodos de pago
 * - Configuración de redondeo
 */

const mongoose = require('mongoose');
const moment = require('moment-timezone');

const CONFIGURACION_DEFAULT = {
    // Moneda y precios
    moneda: 'PEN',
    simboloMoneda: 'S/.',
    decimales: 2,
    posicionSimbolo: 'antes', // 'antes' | 'despues'
    // Permitir cobro en USD en la app de mozos (llave maestra del toggle de moneda)
    permitirUsd: false,
    // Tipo de cambio para conversión a USD (cuántos PEN equivale 1 USD)
    tipoCambioUsd: null, // null = no configurado; ej: 3.75
    
    // IGV e impuestos
    igvPorcentaje: 10.5,
    preciosIncluyenIGV: false,
    nombreImpuestoPrincipal: 'IGV',
    
    // Política de redondeo
    politicaRedondeo: 'total', // 'linea' | 'total' | 'banco-peru'
    redondearA: 0.01, // 0.01, 0.05, 0.10, 1.00
    
    // Formato de números
    formatoSeparadores: {
        separadorMiles: ',',
        separadorDecimales: '.'
    },
    
    // Datos fiscales del restaurante
    datosFiscales: {
        nombreComercial: 'San Benito',
        razonSocial: '',
        ruc: '',
        direccionFiscal: '',
        telefono: '',
        email: '',
        logoUrl: '',
        ubigeo: '',
        codigoEstablecimiento: '0000'
    },
    
    // Ubicación y zona horaria
    pais: 'PE',
    zonaHoraria: 'America/Lima',
    idiomaPrincipal: 'es-PE',
    
    // Cargo de servicio (propina automática)
    cargoServicio: {
        activo: false,
        porcentaje: 10,
        incluyeImpuesto: false,
        nombre: 'Servicio'
    },
    
    // Modo de precios
    modoPrecios: 'unico', // 'unico' | 'multi-lista'
    
    // Métodos de pago permitidos
    metodosPago: {
        efectivo: { activo: true, requiereReferencia: false },
        tarjeta: { activo: true, requiereReferencia: true },
        yape: { activo: true, requiereReferencia: true },
        plin: { activo: true, requiereReferencia: true },
        transferencia: { activo: false, requiereReferencia: true }
    },

    // Cobro por dinero (no por plato). Default activo.
    cobroPorCantidad: true,
    
    // Propinas
    propinas: {
        habilitadas: true,
        sugerida: 10,
        obligatoria: false
    },
    
    // Descuentos
    descuentos: {
        habilitados: true,
        maximoSinAutorizacion: 10
    },
    
    // Numeración de comprobantes
    numeracion: {
        prefijoVoucher: '',
        serieBoleta: 'B001',
        serieFactura: 'F001',
        numeracionAutomatica: true
    },
    
    // Configuración de tickets
    tickets: {
        mostrarIGVDesglosado: true,
        mensajePie: 'Gracias por su visita',
        mostrarComplementos: false,
        // Default ON: imprimir nombre de carta, sin guarniciones ni alias de cocina.
        imprimirSoloNombreComercial: true
    },

    // IP de las Epson. Vacío = no sale ese papel.
    // Cocina, panel y mozos leen esto al enviar, eliminar, anular y poner descuento.
    impresoras: {
        cocinaIp: '192.168.50.228',
        cajaIp: '192.168.50.150'
    },
    
    // Horarios de operación
    horarios: {
        horaApertura: '08:00',
        horaCierre: '23:00',
        diasOperacion: ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
    },

    // Mozos (App de Mozos)
    // botonImprimirComanda: habilita/deshabilita TODO lo relacionado con imprimir comanda
    // en la app de mozos (botón en PagosScreen, opción en alert de mesa pagada, etc.).
    // Por defecto desmarcado (false) — los mozos no imprimen comanda hasta que se habilite.
    // permitirEditarEliminarTomadasPorCocina: si false (default), mozos no editan/eliminan
    // comandas o platos con procesandoPor asignado por cocina (cualquier tablero KDS).
    mozos: {
        botonImprimirComanda: false,
        permitirEditarEliminarTomadasPorCocina: false,
        // 0 = entregar al instante al salir de cocina. Default 15 min.
        entregaAutomaticaMinutos: 15,
        // true (default): no mostrar ni contar T. entrega de mozos en comandas.html.
        // T. mozo = solo planificación (armado). La entrega no entra al total del plato.
        ocultarTiempoEntrega: true,
        // true (default): el mozo no elimina plato ni comanda de un para llevar sin pago.
        bloquearEliminarParaLlevarSinPago: true
    },

    // Cocina (App de Cocina + Dashboard)
    // obligarOrdenAsignacion: si true (default), cocineros y supervisor solo pueden finalizar
    // el plato #1 de la cola de cada cocinero (FIFO por procesandoPor.timestamp). Admin siempre puede omitir.
    // solicitudOrdenFueraDeCola: si true (default), al intentar finalizar un #2+ aparece "Solicitar Orden"
    // y se envía petición al Panel de Gestión (App Mozos) y notificación al admin en el Dashboard.
    // Si false, el supervisor puede finalizar #2/#3 sin solicitud (aunque obligarOrdenAsignacion siga en true).
    cocina: {
        obligarOrdenAsignacion: true,
        solicitudOrdenFueraDeCola: true,
        // Escape hatch: si false, la tabla KDS ignora el alias corto del plato
        // y muestra el nombre comercial, sin borrar los alias del catálogo.
        // Ver Cocina siempre usa el alias si existe, sin importar este flag.
        usarNombreCocinaEnTablaKds: true,
        // PLAN GUARNICIONES_SEPARADAS v1.1: separar principal y guarniciones en cocina.
        permitirGuarnicionesSeparadas: true,
        // Si true (default), las guarniciones no entran en la cola #1/#2/#3:
        // se finalizan sin orden de llegada; Ver Cocina no muestra el número.
        deshabilitarOrdenSecuencialGuarniciones: true,
        // PLAN AGRUPACION_GUARNICIONES: si true, una tarjeta por extra (modelo v1.1).
        // Default false = agrupación ON (una tarjeta / un cronómetro por plato).
        deshabilitarAgrupacionGuarniciones: false,
        // Ver Cocina, lista de complementos: fila "G Plato x (1) --- N".
        // Default ON. Si el mozo cambió la preselección, el cambio va debajo.
        vistaCocinaGuarnicionComoPlato: true,
        // Categorías que en la tabla KDS quedan al final (ej. Bebidas).
        sosCategoriasAlFinal: [],
        // No piden autorización para entregar fuera del #1.
        ordenSinAutorizacionCategorias: [],
        ordenSinAutorizacionPlatos: [],
        // Plato asignado (amarillo): true = 1º finalizar (verde), 2º dejar (rojo).
        // false = 1º dejar (rojo), 2º finalizar (verde).
        primerToqueFinalizarAsignado: true,
        // Atajo KDS "Entregar plato entero": finalizar + salida + entrega al comensal.
        // El mozo ve "Entregado" y no usa "Entregar plato". Default ON.
        entregarPlatoEnteroAbsoluto: true,
        // Color del recuadro detrás del nombre del mozo en KDS / tickets.
        // false = cada usuario usa colorPerfil; true = todos usan colorMozoForzado.
        forzarColorMozoUnico: false,
        colorMozoForzado: '#1e3a8a',
        // true = las tablas KDS ignoran el fondo de Vista y alertas y usan colorPerfil.
        ignorarFondoVistaMozo: false,
        // true (default): oculta el botón ANULAR en las tablas KDS de la app de cocina.
        ocultarAnularEnTablasKds: true,
        // true = no imprime el ticket automático de esa impresora (envío mozos y eliminar).
        detenerImpresionCocina: false,
        detenerImpresionCaja: false,
        // true (default): al quitar un plato salen dos tickets (eliminados y restantes).
        // false: un solo ticket, con la línea tachada y una sola letra.
        ticketsBajaPlatoLetras: true,
        // true (default): Ver Comandas solo abre Vista Supervisor; General y Personalizada quedan ocultas.
        ocultarTablasKdsMenosSupervisor: true,
        tiemposGuarnicion: {
            umbralAlertaMultiplo: 1.5,
            umbralCriticaMultiplo: 2,
            tiemposDefault: { rapido: 180, medio: 420, lento: 900 }
        }
    },

    // Seguridad
    seguridad: {
        timeoutInactividadMin: 30,
        sesionesSimultaneas: 3,
        requiere2FA: false,
        auditoriaExtendida: true
    },

    // Clave de 6, 7 u 8 dígitos que desbloquea cualquier pantalla de App Cocina (solo admin la configura)
    pinUniversalCocina: '',
    // 4 combinaciones fijas de 3 dígitos (el admin las elige) + 15 de un solo uso.
    pinsAutorizacionOrden: [],
    pinsAutorizacionOrdenUnicoUso: [],
    
    // Cierre de caja
    cierreCaja: {
        bloquearSinCierreAnterior: false,
        requerirEfectivoInicial: true,
        cierreAutomatico: false,
        horaCierreAutomatico: '04:00',
        etiquetasGrupoTicket: false
    },

    // Cobro directo del rol caja desde la app de mozos.
    caja: {
        cobroDirectoMozos: true,
        autoAprobarCobroCaja: true,
        autoliberarMesas: true
    },

    // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: configuración de reservas desde App Mozos.
    // permitirReservas: llave maestra (si false, no hay flujo de reservas en ningún cliente).
    // permitirCrearDesdeMozos: habilita el botón Reservar de la barra de Inicio.
    // minutosAntesCocina: offset automático horaCocina = horaAtencion - N (default 15).
    // minutosAlertaPreviaCocina: alerta T-N a cocina antes de activar.
    // bloquearMesaAlCrear: si false (recomendado), la mesa solo pasa a 'reservado'
    //   minutosBloqueoMesaAntes antes de la atención (no todo el día).
    // horizonteReservaDias: máxima antelación permitida.
    // ventanaConflictoMinutos: ventana de colisión por mesa (default 120).
    // reservasDesdeMozosV2: feature flag para rollout (default true).
    reservas: {
        permitirReservas: true,
        permitirCrearDesdeMozos: true,
        minutosAntesCocina: 15,
        minutosAlertaPreviaCocina: 10,
        tiempoEsperaDefaultMin: 10,
        bloquearMesaAlCrear: false,
        minutosBloqueoMesaAntes: 45,
        horizonteReservaDias: 14,
        ventanaConflictoMinutos: 120,
        reservasDesdeMozosV2: true
    },

    // SEO y Metadatos
    seo: {
        metaTitle: 'San Benito - Sistema POS',
        metaDescription: 'Sistema de punto de venta para gestión de restaurante. Control de mesas, comandas, pedidos y más.',
        canonicalUrl: '',
        ogTitle: 'San Benito - Restaurante',
        ogDescription: 'Sistema de gestión integral para restaurantes. Control de mesas, comandas y pedidos en tiempo real.',
        ogImage: '',
        ogUrl: '',
        ogType: 'website',
        twitterCard: 'summary_large_image',
        twitterSite: '',
        twitterTitle: 'San Benito - Sistema POS',
        twitterDescription: 'Sistema de punto de venta para gestión de restaurante',
        twitterImage: ''
    },

    // Apariencia del dashboard (etiquetas KPI, labels muted)
    apariencia: {
        colorTextoMuted: '#5a5a7a',
        tamanoTextoMuted: 11,
        grosorTextoMuted: 400
    },

    // Orden del sidebar admin (Principal / Avanzada)
    menuGestion: {
        tituloPrincipal: 'Principal',
        tituloAvanzada: 'Avanzada',
        colorPrincipal: '#d4af37',
        colorAvanzada: '#a0a0b8',
        fondos: {},
        principal: ['dashboard', 'noticias', 'comandas', 'tiposPlato', 'platos', 'mesas', 'bouchers', 'cierre'],
        avanzada: ['areas', 'usuarios', 'mozos', 'cocineros', 'roles', 'clientes', 'auditoria', 'reportes', 'inventario', 'config']
    }
};

const configuracionSistemaSchema = new mongoose.Schema({
    // Identificador único para garantizar singleton
    _id: {
        type: String,
        default: 'configuracion_unica'
    },
    
    // Moneda y precios
    moneda: {
        type: String,
        required: true,
        uppercase: true,
        minlength: 3,
        maxlength: 3,
        default: CONFIGURACION_DEFAULT.moneda
    },
    simboloMoneda: {
        type: String,
        required: true,
        default: CONFIGURACION_DEFAULT.simboloMoneda
    },
    decimales: {
        type: Number,
        required: true,
        min: 0,
        max: 4,
        default: CONFIGURACION_DEFAULT.decimales
    },
    posicionSimbolo: {
        type: String,
        enum: ['antes', 'despues'],
        default: CONFIGURACION_DEFAULT.posicionSimbolo
    },
    // Permitir cobro en USD en la app de mozos (llave maestra del toggle de moneda)
    permitirUsd: {
        type: Boolean,
        default: false
    },
    // Tipo de cambio USD: cuántos PEN equivale 1 USD. null = no configurado.
    tipoCambioUsd: {
        type: Number,
        default: null,
        min: 0
    },
    
    // IGV e impuestos
    igvPorcentaje: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
        default: CONFIGURACION_DEFAULT.igvPorcentaje
    },
    facturacion: {
        limiteBoletaAnonima: { type: Number, default: 700, min: 0 },
        plazoEnvioDias: { type: Number, default: 3, min: 1 },
        modoEnvio: { type: String, enum: ['inmediato', 'diferido', 'solo_firma'], default: 'inmediato' },
    },
    preciosIncluyenIGV: {
        type: Boolean,
        required: true,
        default: CONFIGURACION_DEFAULT.preciosIncluyenIGV
    },
    nombreImpuestoPrincipal: {
        type: String,
        required: true,
        default: CONFIGURACION_DEFAULT.nombreImpuestoPrincipal
    },
    
    // Política de redondeo
    politicaRedondeo: {
        type: String,
        enum: ['linea', 'total', 'banco-peru'],
        default: CONFIGURACION_DEFAULT.politicaRedondeo
    },
    redondearA: {
        type: Number,
        enum: [0.01, 0.05, 0.10, 1.00],
        default: CONFIGURACION_DEFAULT.redondearA
    },
    
    // Formato de números
    formatoSeparadores: {
        separadorMiles: {
            type: String,
            default: CONFIGURACION_DEFAULT.formatoSeparadores.separadorMiles
        },
        separadorDecimales: {
            type: String,
            default: CONFIGURACION_DEFAULT.formatoSeparadores.separadorDecimales
        }
    },
    
    // Datos fiscales del restaurante
    datosFiscales: {
        nombreComercial: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.nombreComercial
        },
        razonSocial: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.razonSocial
        },
        ruc: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.ruc
        },
        direccionFiscal: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.direccionFiscal
        },
        telefono: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.telefono
        },
        email: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.email
        },
        logoUrl: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.logoUrl
        },
        ubigeo: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.ubigeo,
            trim: true,
            maxlength: 6
        },
        codigoEstablecimiento: {
            type: String,
            default: CONFIGURACION_DEFAULT.datosFiscales.codigoEstablecimiento,
            trim: true,
            match: /^$|^\d{4}$/
        }
    },
    
    // Ubicación y zona horaria
    pais: {
        type: String,
        uppercase: true,
        minlength: 2,
        maxlength: 2,
        default: CONFIGURACION_DEFAULT.pais
    },
    zonaHoraria: {
        type: String,
        default: CONFIGURACION_DEFAULT.zonaHoraria
    },
    idiomaPrincipal: {
        type: String,
        default: CONFIGURACION_DEFAULT.idiomaPrincipal
    },
    
    // Cargo de servicio
    cargoServicio: {
        activo: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cargoServicio.activo
        },
        porcentaje: {
            type: Number,
            min: 0,
            max: 100,
            default: CONFIGURACION_DEFAULT.cargoServicio.porcentaje
        },
        incluyeImpuesto: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cargoServicio.incluyeImpuesto
        },
        nombre: {
            type: String,
            default: CONFIGURACION_DEFAULT.cargoServicio.nombre
        }
    },
    
    // Modo de precios
    modoPrecios: {
        type: String,
        enum: ['unico', 'multi-lista'],
        default: CONFIGURACION_DEFAULT.modoPrecios
    },
    
    // Métodos de pago
    metodosPago: {
        efectivo: {
            activo: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.efectivo.activo },
            requiereReferencia: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.efectivo.requiereReferencia }
        },
        tarjeta: {
            activo: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.tarjeta.activo },
            requiereReferencia: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.tarjeta.requiereReferencia }
        },
        yape: {
            activo: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.yape.activo },
            requiereReferencia: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.yape.requiereReferencia }
        },
        plin: {
            activo: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.plin.activo },
            requiereReferencia: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.plin.requiereReferencia }
        },
        transferencia: {
            activo: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.transferencia.activo },
            requiereReferencia: { type: Boolean, default: CONFIGURACION_DEFAULT.metodosPago.transferencia.requiereReferencia }
        }
    },

    cobroPorCantidad: {
        type: Boolean,
        default: CONFIGURACION_DEFAULT.cobroPorCantidad
    },
    
    // Propinas
    propinas: {
        habilitadas: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.propinas.habilitadas
        },
        sugerida: {
            type: Number,
            min: 0,
            max: 100,
            default: CONFIGURACION_DEFAULT.propinas.sugerida
        },
        obligatoria: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.propinas.obligatoria
        }
    },
    
    // Descuentos
    descuentos: {
        habilitados: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.descuentos.habilitados
        },
        maximoSinAutorizacion: {
            type: Number,
            min: 0,
            max: 100,
            default: CONFIGURACION_DEFAULT.descuentos.maximoSinAutorizacion
        }
    },
    
    // Numeración de comprobantes
    numeracion: {
        prefijoVoucher: {
            type: String,
            default: CONFIGURACION_DEFAULT.numeracion.prefijoVoucher
        },
        serieBoleta: {
            type: String,
            default: CONFIGURACION_DEFAULT.numeracion.serieBoleta
        },
        serieFactura: {
            type: String,
            default: CONFIGURACION_DEFAULT.numeracion.serieFactura
        },
        numeracionAutomatica: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.numeracion.numeracionAutomatica
        }
    },
    
    // Configuración de tickets
    tickets: {
        mostrarIGVDesglosado: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.tickets.mostrarIGVDesglosado
        },
        mensajePie: {
            type: String,
            default: CONFIGURACION_DEFAULT.tickets.mensajePie
        },
        mostrarComplementos: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.tickets.mostrarComplementos
        },
        imprimirSoloNombreComercial: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.tickets.imprimirSoloNombreComercial
        }
    },

    impresoras: {
        cocinaIp: {
            type: String,
            default: CONFIGURACION_DEFAULT.impresoras.cocinaIp,
            trim: true
        },
        cajaIp: {
            type: String,
            default: CONFIGURACION_DEFAULT.impresoras.cajaIp,
            trim: true
        }
    },
    
    // Horarios de operación
    horarios: {
        horaApertura: {
            type: String,
            default: CONFIGURACION_DEFAULT.horarios.horaApertura
        },
        horaCierre: {
            type: String,
            default: CONFIGURACION_DEFAULT.horarios.horaCierre
        },
        diasOperacion: [{
            type: String,
            enum: ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
        }]
    },

    // Mozos (App de Mozos) — control de visibilidad de botones en la app
    mozos: {
        // Habilita/deshabilita TODO lo relacionado con imprimir comanda en la app de mozos:
        // botón en PagosScreen, opción en alert de mesa pagada/pendiente_aprobar, reimpresión, etc.
        // Por defecto false (deshabilitado) — los mozos no imprimen comanda hasta activarse.
        botonImprimirComanda: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.mozos.botonImprimirComanda
        },
        permitirEditarEliminarTomadasPorCocina: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.mozos.permitirEditarEliminarTomadasPorCocina
        },
        entregaAutomaticaMinutos: {
            type: Number,
            min: 0,
            max: 180,
            default: CONFIGURACION_DEFAULT.mozos.entregaAutomaticaMinutos
        },
        ocultarTiempoEntrega: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.mozos.ocultarTiempoEntrega
        },
        bloquearEliminarParaLlevarSinPago: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.mozos.bloquearEliminarParaLlevarSinPago
        }
    },

    // Cocina (App de Cocina + Dashboard) — Obligar orden de asignación y Solicitar Orden
    cocina: {
        obligarOrdenAsignacion: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.obligarOrdenAsignacion
        },
        solicitudOrdenFueraDeCola: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.solicitudOrdenFueraDeCola
        },
        // Escape hatch: si false, la tabla KDS ignora el alias corto del plato
        // y muestra el nombre comercial. Ver Cocina siempre usa el alias si existe.
        usarNombreCocinaEnTablaKds: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.usarNombreCocinaEnTablaKds
        },
        // PLAN GUARNICIONES_SEPARADAS v1.1: separar principal y guarniciones en cocina.
        // Default ON (lectura !== false). Si OFF, no hay split, no hay motor de guarniciones.
        permitirGuarnicionesSeparadas: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.permitirGuarnicionesSeparadas
        },
        deshabilitarOrdenSecuencialGuarniciones: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.deshabilitarOrdenSecuencialGuarniciones
        },
        deshabilitarAgrupacionGuarniciones: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.deshabilitarAgrupacionGuarniciones
        },
        vistaCocinaGuarnicionComoPlato: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.vistaCocinaGuarnicionComoPlato
        },
        sosCategoriasAlFinal: { type: [String], default: [] },
        ordenSinAutorizacionCategorias: { type: [String], default: [] },
        ordenSinAutorizacionPlatos: { type: [String], default: [] },
        primerToqueFinalizarAsignado: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.primerToqueFinalizarAsignado
        },
        entregarPlatoEnteroAbsoluto: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.entregarPlatoEnteroAbsoluto
        },
        forzarColorMozoUnico: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.forzarColorMozoUnico
        },
        colorMozoForzado: {
            type: String,
            default: CONFIGURACION_DEFAULT.cocina.colorMozoForzado
        },
        ignorarFondoVistaMozo: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.ignorarFondoVistaMozo
        },
        ocultarAnularEnTablasKds: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.ocultarAnularEnTablasKds
        },
        ocultarTablasKdsMenosSupervisor: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.ocultarTablasKdsMenosSupervisor
        },
        detenerImpresionCocina: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.detenerImpresionCocina
        },
        detenerImpresionCaja: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.detenerImpresionCaja
        },
        ticketsBajaPlatoLetras: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cocina.ticketsBajaPlatoLetras
        },
        // Umbrales de tiempos por local (no hard-codeados). Si una guarnición supera
        // umbralAlertaSeg × tiempoMedioPreparacion → alerta visual en KDS.
        tiemposGuarnicion: {
            umbralAlertaMultiplo: { type: Number, default: 1.5, min: 1 },   // 1.5× el tiempo medio
            umbralCriticaMultiplo: { type: Number, default: 2, min: 1 },   // 2× → borde rojo + prioridad
            // Tiempos default por categoría de guarnición (segundos). Override por guarnicionKey.
            tiemposDefault: {
                rapido: { type: Number, default: 180 },    // papas, ensalada simple
                medio: { type: Number, default: 420 },    // arroz, vegetales salteados
                lento: { type: Number, default: 900 }      // puré, postres elaborados
            }
        }
    },

    // Seguridad
    seguridad: {
        timeoutInactividadMin: {
            type: Number,
            default: CONFIGURACION_DEFAULT.seguridad.timeoutInactividadMin
        },
        sesionesSimultaneas: {
            type: Number,
            default: CONFIGURACION_DEFAULT.seguridad.sesionesSimultaneas
        },
        requiere2FA: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.seguridad.requiere2FA
        },
        auditoriaExtendida: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.seguridad.auditoriaExtendida
        }
    },
    
    // Cierre de caja
    cierreCaja: {
        bloquearSinCierreAnterior: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cierreCaja.bloquearSinCierreAnterior
        },
        requerirEfectivoInicial: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cierreCaja.requerirEfectivoInicial
        },
        cierreAutomatico: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cierreCaja.cierreAutomatico
        },
        horaCierreAutomatico: {
            type: String,
            default: CONFIGURACION_DEFAULT.cierreCaja.horaCierreAutomatico
        },
        etiquetasGrupoTicket: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.cierreCaja.etiquetasGrupoTicket
        }
    },

    caja: {
        cobroDirectoMozos: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.caja.cobroDirectoMozos
        },
        autoAprobarCobroCaja: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.caja.autoAprobarCobroCaja
        },
        autoliberarMesas: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.caja.autoliberarMesas
        }
    },

    // PLAN_RESERVAS_MOZOS_CAJA_KDS v1.1: configuración de reservas desde App Mozos
    reservas: {
        permitirReservas: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.reservas.permitirReservas
        },
        permitirCrearDesdeMozos: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.reservas.permitirCrearDesdeMozos
        },
        minutosAntesCocina: {
            type: Number,
            default: CONFIGURACION_DEFAULT.reservas.minutosAntesCocina,
            min: 0,
            max: 180
        },
        minutosAlertaPreviaCocina: {
            type: Number,
            default: CONFIGURACION_DEFAULT.reservas.minutosAlertaPreviaCocina,
            min: 0,
            max: 120
        },
        tiempoEsperaDefaultMin: {
            type: Number,
            enum: [5, 10, 20],
            default: CONFIGURACION_DEFAULT.reservas.tiempoEsperaDefaultMin
        },
        bloquearMesaAlCrear: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.reservas.bloquearMesaAlCrear
        },
        minutosBloqueoMesaAntes: {
            type: Number,
            default: CONFIGURACION_DEFAULT.reservas.minutosBloqueoMesaAntes,
            min: 0,
            max: 1440
        },
        horizonteReservaDias: {
            type: Number,
            default: CONFIGURACION_DEFAULT.reservas.horizonteReservaDias,
            min: 1,
            max: 365
        },
        ventanaConflictoMinutos: {
            type: Number,
            default: CONFIGURACION_DEFAULT.reservas.ventanaConflictoMinutos,
            min: 15,
            max: 720
        },
        reservasDesdeMozosV2: {
            type: Boolean,
            default: CONFIGURACION_DEFAULT.reservas.reservasDesdeMozosV2
        }
    },

    // SEO y Metadatos
    seo: {
        metaTitle: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.metaTitle,
            maxlength: 60
        },
        metaDescription: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.metaDescription,
            maxlength: 160
        },
        canonicalUrl: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.canonicalUrl
        },
        ogTitle: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.ogTitle,
            maxlength: 60
        },
        ogDescription: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.ogDescription,
            maxlength: 200
        },
        ogImage: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.ogImage
        },
        ogUrl: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.ogUrl
        },
        ogType: {
            type: String,
            enum: ['website', 'article', 'product', 'profile'],
            default: CONFIGURACION_DEFAULT.seo.ogType
        },
        twitterCard: {
            type: String,
            enum: ['summary', 'summary_large_image', 'app', 'player'],
            default: CONFIGURACION_DEFAULT.seo.twitterCard
        },
        twitterSite: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.twitterSite
        },
        twitterTitle: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.twitterTitle,
            maxlength: 70
        },
        twitterDescription: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.twitterDescription,
            maxlength: 200
        },
        twitterImage: {
            type: String,
            default: CONFIGURACION_DEFAULT.seo.twitterImage
        }
    },

    // Apariencia del dashboard admin
    apariencia: {
        colorTextoMuted: {
            type: String,
            default: CONFIGURACION_DEFAULT.apariencia.colorTextoMuted,
            trim: true,
            maxlength: 7,
            match: /^#([0-9A-Fa-f]{6})$/
        },
        tamanoTextoMuted: {
            type: Number,
            default: CONFIGURACION_DEFAULT.apariencia.tamanoTextoMuted,
            min: 8,
            max: 20
        },
        grosorTextoMuted: {
            type: Number,
            default: CONFIGURACION_DEFAULT.apariencia.grosorTextoMuted,
            enum: [400, 500, 600, 700]
        }
    },

    menuGestion: {
        tituloPrincipal: {
            type: String,
            default: CONFIGURACION_DEFAULT.menuGestion.tituloPrincipal,
            trim: true,
            maxlength: 40
        },
        tituloAvanzada: {
            type: String,
            default: CONFIGURACION_DEFAULT.menuGestion.tituloAvanzada,
            trim: true,
            maxlength: 40
        },
        colorPrincipal: {
            type: String,
            default: CONFIGURACION_DEFAULT.menuGestion.colorPrincipal,
            trim: true,
            maxlength: 7,
            match: /^#([0-9A-Fa-f]{6})$/
        },
        colorAvanzada: {
            type: String,
            default: CONFIGURACION_DEFAULT.menuGestion.colorAvanzada,
            trim: true,
            maxlength: 7,
            match: /^#([0-9A-Fa-f]{6})$/
        },
        fondos: {
            type: mongoose.Schema.Types.Mixed,
            default: () => ({})
        },
        principal: {
            type: [String],
            default: () => [...CONFIGURACION_DEFAULT.menuGestion.principal]
        },
        avanzada: {
            type: [String],
            default: () => [...CONFIGURACION_DEFAULT.menuGestion.avanzada]
        }
    },
    
    // Plantilla de voucher personalizable
    voucherPlantilla: {
        logo: { type: String, default: '' },
        restaurante: {
            nombre: { type: String, default: 'SAN BENITO' },
            eslogan: { type: String, default: '* Comidas Típicas y Parrilla *' },
            ruc: { type: String, default: '' },
            direccion: { type: String, default: '' },
            telefono: { type: String, default: '' }
        },
        encabezado: {
            tipoComprobante: { type: String, default: 'BOLETA DE VENTA ELECTRONICA' },
            serie: { type: String, default: 'B001' },
            correlativo: { type: String, default: '' }
        },
        bloques: {
            mostrarEncabezado: { type: Boolean, default: true },
            mostrarDatosPedido: { type: Boolean, default: true },
            mostrarDetalleProductos: { type: Boolean, default: true },
            mostrarTotales: { type: Boolean, default: true },
            mostrarDatosCliente: { type: Boolean, default: true },
            mostrarAgradecimiento: { type: Boolean, default: true }
        },
        campos: {
            mostrarIGV: { type: Boolean, default: true },
            mostrarRC: { type: Boolean, default: false },
            mostrarICBPER: { type: Boolean, default: false },
            mostrarPropina: { type: Boolean, default: false },
            mostrarBloquePromo: { type: Boolean, default: false },
            mostrarQR: { type: Boolean, default: false }
        },
        promo: {
            titulo: { type: String, default: 'CALIFICA Y GANA' },
            mensaje: { type: String, default: 'Escanéa el código QR y participa por grandes premios' },
            qrTamano: { type: Number, default: 70 }
        },
        visibilidad: {
            nombre: { type: Boolean, default: true },
            eslogan: { type: Boolean, default: true },
            ruc: { type: Boolean, default: true },
            direccion: { type: Boolean, default: true },
            telefono: { type: Boolean, default: true },
            voucherId: { type: Boolean, default: true },
            numeroVoucher: { type: Boolean, default: true },
            fechaPedido: { type: Boolean, default: true },
            fechaPago: { type: Boolean, default: true },
            tipo: { type: Boolean, default: true },
            local: { type: Boolean, default: true },
            caja: { type: Boolean, default: true },
            mesero: { type: Boolean, default: true },
            mesa: { type: Boolean, default: true },
            observacion: { type: Boolean, default: true },
            cliente: { type: Boolean, default: true },
            dniCliente: { type: Boolean, default: true },
            totales: { type: Boolean, default: true }
        },
        espaciado: {
            lineHeight: { type: Number, default: 16 },
            tamanoFuente: { type: Number, default: 11 },
            espacioDivider: { type: Number, default: 8 }
        },
        mensajes: {
            agradecimiento: { type: String, default: 'Gracias por ser parte de Nuestra Familia' },
            urlConsulta: { type: String, default: 'https://www.lasgambusinas.com/consulta' }
        },
        etiquetas: {
            voucherId: { type: String, default: 'Voucher ID' },
            numeroVoucher: { type: String, default: 'Nro. Voucher' },
            fechaPedido: { type: String, default: 'Fecha Pedido' },
            fechaPago: { type: String, default: 'Fecha Pago' },
            mesero: { type: String, default: 'Mesero' },
            mesa: { type: String, default: 'Mesa' },
            total: { type: String, default: 'TOTAL' },
            cliente: { type: String, default: 'Cliente' },
            observaciones: { type: String, default: 'Observaciones' }
        }
    },

    // Plantilla de COMANDA (ticket térmico 80mm, NO comprobante fiscal)
    // Logo NO se persiste aquí: se referencia desde voucherPlantilla.logo (GET lo inyecta).
    comandaPlantilla: {
        restaurante: {
            nombre: { type: String, default: 'SAN BENITO' },
            eslogan: { type: String, default: '* Comidas Típicas y Parrilla *' }
        },
        encabezado: {
            titulo: { type: String, default: 'COMANDA' }
        },
        bloques: {
            mostrarEncabezado: { type: Boolean, default: true },
            mostrarDatosComanda: { type: Boolean, default: true },
            mostrarDetalleProductos: { type: Boolean, default: true },
            mostrarTotales: { type: Boolean, default: false },
            mostrarIGV: { type: Boolean, default: false },
            mostrarTotal: { type: Boolean, default: true },
            mostrarDatosCliente: { type: Boolean, default: true },
            mostrarObservaciones: { type: Boolean, default: true },
            // Toggle de precios: si false, la comanda omite precios y total (modo cocina pura)
            mostrarPrecios: { type: Boolean, default: true }
        },
        visibilidad: {
            nombre: { type: Boolean, default: true },
            eslogan: { type: Boolean, default: true },
            comandaNumero: { type: Boolean, default: true },
            fechaPedido: { type: Boolean, default: true },
            mesa: { type: Boolean, default: true },
            mozo: { type: Boolean, default: true },
            area: { type: Boolean, default: true },
            moneda: { type: Boolean, default: true },
            tipoPago: { type: Boolean, default: true },
            cliente: { type: Boolean, default: true },
            dniCliente: { type: Boolean, default: true },
            observaciones: { type: Boolean, default: true },
            total: { type: Boolean, default: true },
            precios: { type: Boolean, default: true }
        },
        espaciado: {
            lineHeight: { type: Number, default: 18 },
            tamanoFuente: { type: Number, default: 13 },
            espacioDivider: { type: Number, default: 8 }
        },
        mensajes: {
            pie: { type: String, default: '' }
        },
        etiquetas: {
            comandaNumero: { type: String, default: 'Comanda' },
            fechaPedido: { type: String, default: 'Fecha pedido' },
            mesa: { type: String, default: 'Mesa' },
            mozo: { type: String, default: 'Mozo' },
            area: { type: String, default: 'Área' },
            moneda: { type: String, default: 'Moneda' },
            tipoPago: { type: String, default: 'Pago' },
            total: { type: String, default: 'TOTAL' },
            cliente: { type: String, default: 'Cliente' },
            dni: { type: String, default: 'DNI' },
            observaciones: { type: String, default: 'Obs' }
        }
    },

    // Estado
    isActive: {
        type: Boolean,
        default: true
    },
    
    // Metadata
    version: {
        type: Number,
        default: 1
    },
    
    ultimaModificacionPor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'mozos',
        default: null
    },
    // true = ya se aplicó el default 1º toque finalizar en plato asignado.
    cicloToqueKdsV2: {
        type: Boolean,
        default: false
    },
    // true = ya se aplicó el default de 15 min de offset cocina en reservas.
    reservasOffsetCocina15: {
        type: Boolean,
        default: false
    },
    pinUniversalCocina: {
        type: String,
        default: ''
    },
    pinsAutorizacionOrden: {
        type: [String],
        default: []
    },
    pinsAutorizacionOrdenUnicoUso: {
        type: [String],
        default: []
    },
    /** Opciones de caja (régimen, stock, precio mínimo, modo de envío, logos). Aditivo. */
    facturacionCaja: {
        regimen: { type: String, default: '' },
        modoEnvio: { type: String, default: 'enviar' },
        reglasStock: {
            restringir: { type: Boolean, default: false }
        },
        precioMinimo: { type: Boolean, default: false },
        logos: { type: mongoose.Schema.Types.Mixed, default: () => ({}) }
    }
}, {
    timestamps: true,
    strict: true
});

// Índice para garantizar que solo exista un documento
// Singleton: Mongo ya indexa `_id` por defecto; no redefinir.
// configuracionSistemaSchema.index({ _id: 1 }, { unique: true });

// Método estático para obtener la configuración (crea una si no existe)
configuracionSistemaSchema.statics.obtenerConfiguracion = async function() {
    let config = await this.findById('configuracion_unica');
    
    if (!config) {
        config = await this.create({
            _id: 'configuracion_unica',
            ...CONFIGURACION_DEFAULT,
            cicloToqueKdsV2: true,
            horarios: {
                ...CONFIGURACION_DEFAULT.horarios,
                diasOperacion: CONFIGURACION_DEFAULT.horarios.diasOperacion
            }
        });
        console.log('✅ Configuración del sistema creada con valores por defecto');
        return config;
    }

    if (config.cicloToqueKdsV2 !== true) {
        const updated = await this.findOneAndUpdate(
            { _id: 'configuracion_unica', cicloToqueKdsV2: { $ne: true } },
            { $set: { cicloToqueKdsV2: true, 'cocina.primerToqueFinalizarAsignado': true } },
            { new: true }
        );
        if (updated) {
            config = updated;
            console.log('✅ Ciclo toque KDS asignado: 1º finalizar (verde), 2º dejar (rojo)');
            try {
                const redisCache = require('../../utils/redisCache');
                await redisCache.invalidateCustom('configuracion', 'sistema');
                await redisCache.invalidateCustom('facturacion', 'fiscal');
            } catch (_) { /* no bloquear lectura */ }
        }
    }

    if (config.reservasOffsetCocina15 !== true) {
        const updatedOff = await this.findOneAndUpdate(
            { _id: 'configuracion_unica', reservasOffsetCocina15: { $ne: true } },
            { $set: { reservasOffsetCocina15: true, 'reservas.minutosAntesCocina': 15 } },
            { new: true }
        );
        if (updatedOff) {
            config = updatedOff;
            console.log('✅ Reservas: offset cocina actualizado a 15 minutos');
            try {
                const redisCache = require('../../utils/redisCache');
                await redisCache.invalidateCustom('configuracion', 'sistema');
                await redisCache.invalidateCustom('facturacion', 'fiscal');
            } catch (_) { /* no bloquear lectura */ }
        }
    }

    return config;
};

// Método para formatear un monto según la configuración
configuracionSistemaSchema.methods.formatearMonto = function(monto) {
    const montoFormateado = Number(monto).toFixed(this.decimales);
    const partes = montoFormateado.split('.');
    const enteros = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, this.formatoSeparadores.separadorMiles);
    const decimales = partes[1] || '';
    
    const montoConFormato = decimales 
        ? `${enteros}${this.formatoSeparadores.separadorDecimales}${decimales}`
        : enteros;
    
    return this.posicionSimbolo === 'antes' 
        ? `${this.simboloMoneda} ${montoConFormato}`
        : `${montoConFormato} ${this.simboloMoneda}`;
};

// Método para calcular totales con IGV
configuracionSistemaSchema.methods.calcularTotales = function(subtotalPlatos) {
    const igvFactor = this.igvPorcentaje / 100;
    
    let subtotalSinIGV, igv, total, subtotalConIGV;
    
    if (this.preciosIncluyenIGV) {
        // Los precios ya incluyen IGV
        subtotalConIGV = subtotalPlatos;
        igv = subtotalConIGV * (igvFactor / (1 + igvFactor));
        subtotalSinIGV = subtotalConIGV - igv;
        total = subtotalConIGV;
    } else {
        // Los precios NO incluyen IGV (modo clásico)
        subtotalSinIGV = subtotalPlatos;
        igv = subtotalSinIGV * igvFactor;
        total = subtotalSinIGV + igv;
        subtotalConIGV = total;
    }
    
    // Aplicar redondeo
    const redondear = (valor) => {
        switch (this.politicaRedondeo) {
            case 'banco-peru':
                // Redondeo bancario (a par más cercano)
                const multiplicador = 1 / this.redondearA;
                return Math.round(valor * multiplicador) / multiplicador;
            case 'total':
            case 'linea':
            default:
                // Redondeo estándar
                return Math.round(valor * Math.pow(10, this.decimales)) / Math.pow(10, this.decimales);
        }
    };
    
    return {
        subtotalSinIGV: redondear(subtotalSinIGV),
        igv: redondear(igv),
        total: redondear(total),
        subtotalConIGV: redondear(subtotalConIGV),
        igvPorcentaje: this.igvPorcentaje,
        preciosIncluyenIGV: this.preciosIncluyenIGV,
        nombreImpuesto: this.nombreImpuestoPrincipal
    };
};

// Pre-save hook para incrementar versión
configuracionSistemaSchema.pre('save', function(next) {
    if (!this.isNew) {
        this.version += 1;
    }
    next();
});

// Exportar modelo y configuración por defecto
const ConfiguracionSistema = mongoose.model('ConfiguracionSistema', configuracionSistemaSchema, 'configuracion_sistema');

module.exports = ConfiguracionSistema;
module.exports.CONFIGURACION_DEFAULT = CONFIGURACION_DEFAULT;
