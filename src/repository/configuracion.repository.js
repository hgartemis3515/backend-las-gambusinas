/**
 * Repository de Configuración del Sistema - Las Gambusinas
 * 
 * Maneja todas las operaciones de base de datos para la configuración
 */

const ConfiguracionSistema = require('../database/models/configuracionSistema.model');
const redisCache = require('../utils/redisCache');
const logger = require('../utils/logger');
const { normalizarMenuGestion } = require('../utils/menuGestion');

const CACHE_KEY_PREFIX = 'configuracion';
const CACHE_KEY = 'configuracion:sistema';
const CACHE_TTL = 300; // 5 minutos

const CAMPOS_MONEDA = new Set([
    'igvPorcentaje',
    'preciosIncluyenIGV',
    'moneda',
    'simboloMoneda',
    'nombreImpuestoPrincipal',
    'decimales',
    'posicionSimbolo',
    'politicaRedondeo',
    'redondearA',
    'permitirUsd',
    'tipoCambioUsd'
]);

function normalizarIpImpresora(valor, etiqueta) {
    const s = String(valor ?? '').trim();
    if (!s) return '';
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
    const partes = m ? m.slice(1).map(Number) : [];
    if (!m || partes.some((n) => n > 255)) {
        throw new Error(`La IP de la impresora de ${etiqueta} debe ser IPv4 o quedar vacía.`);
    }
    return partes.join('.');
}

const hayCambioMoneda = (datos) => {
    if (!datos || typeof datos !== 'object') return false;
    return Object.keys(datos).some((k) => CAMPOS_MONEDA.has(k));
};

const invalidarCacheCalculosPrecios = () => {
    try {
        require('../utils/calculosPrecios').invalidarCacheLocal();
    } catch (error) {
        logger.warn('No se pudo invalidar caché local de cálculos de precios', {
            error: error.message
        });
    }
};

const emitirConfiguracionMonedaActualizada = (config) => {
    const io = global.io;
    if (!io?.of || !config) return;
    const payload = {
        configuracion: {
            igvPorcentaje: config.igvPorcentaje,
            preciosIncluyenIGV: config.preciosIncluyenIGV,
            moneda: config.moneda,
            simboloMoneda: config.simboloMoneda,
            nombreImpuestoPrincipal: config.nombreImpuestoPrincipal,
            decimales: config.decimales,
            posicionSimbolo: config.posicionSimbolo,
            politicaRedondeo: config.politicaRedondeo,
            redondearA: config.redondearA
        }
    };
    try {
        io.of('/mozos').emit('configuracion-moneda-actualizada', payload);
        io.of('/cocina').emit('configuracion-moneda-actualizada', payload);
        io.of('/admin').emit('configuracion-moneda-actualizada', payload);
    } catch (error) {
        logger.warn('No se pudo emitir configuracion-moneda-actualizada', {
            error: error.message
        });
    }
};

const APARIENCIA_DEFAULT = {
    colorTextoMuted: '#5a5a7a',
    tamanoTextoMuted: 11,
    grosorTextoMuted: 400
};

const extraerAparienciaNormalizada = (ap) => {
    if (!ap || typeof ap !== 'object') {
        throw new Error('Los datos de apariencia deben ser un objeto');
    }
    const out = {};
    if (ap.colorTextoMuted !== undefined) {
        const s = String(ap.colorTextoMuted).trim();
        if (!/^#([0-9A-Fa-f]{6})$/.test(s)) {
            throw new Error('El color de texto muted debe ser un hex de 6 dígitos (ej: #5a5a7a)');
        }
        out.colorTextoMuted = s.toLowerCase();
    }
    if (ap.tamanoTextoMuted !== undefined) {
        const n = Math.round(Number(ap.tamanoTextoMuted));
        if (!Number.isFinite(n) || n < 8 || n > 20) {
            throw new Error('El tamaño de etiquetas debe ser un entero entre 8 y 20 px');
        }
        out.tamanoTextoMuted = n;
    }
    if (ap.grosorTextoMuted !== undefined) {
        const w = Number(ap.grosorTextoMuted);
        if (![400, 500, 600, 700].includes(w)) {
            throw new Error('El grosor de etiquetas debe ser 400, 500, 600 o 700');
        }
        out.grosorTextoMuted = w;
    }
    if (Object.keys(out).length === 0) {
        throw new Error('No se proporcionaron datos de apariencia');
    }
    return out;
};

const persistirMenuGestion = async (menu) => {
    const normalizado = normalizarMenuGestion(menu);
    await ConfiguracionSistema.updateOne(
        { _id: 'configuracion_unica' },
        {
            $set: {
                'menuGestion.tituloPrincipal': normalizado.tituloPrincipal,
                'menuGestion.tituloAvanzada': normalizado.tituloAvanzada,
                'menuGestion.colorPrincipal': normalizado.colorPrincipal,
                'menuGestion.colorAvanzada': normalizado.colorAvanzada,
                'menuGestion.fondos': normalizado.fondos,
                'menuGestion.principal': normalizado.principal,
                'menuGestion.avanzada': normalizado.avanzada
            }
        }
    );
    return normalizado;
};

const aparienciaDesdeDoc = (config) => {
    const raw = config && config.apariencia;
    if (!raw) return { ...APARIENCIA_DEFAULT };
    const obj = typeof raw.toObject === 'function' ? raw.toObject() : raw;
    return {
        colorTextoMuted: obj.colorTextoMuted || APARIENCIA_DEFAULT.colorTextoMuted,
        tamanoTextoMuted: obj.tamanoTextoMuted != null ? obj.tamanoTextoMuted : APARIENCIA_DEFAULT.tamanoTextoMuted,
        grosorTextoMuted: obj.grosorTextoMuted != null ? obj.grosorTextoMuted : APARIENCIA_DEFAULT.grosorTextoMuted
    };
};

/**
 * Obtiene la configuración activa del sistema
 * Si no existe, crea una con valores por defecto
 * Utiliza caché para optimizar lecturas
 * 
 * @returns {Promise<Object>} Configuración del sistema
 */
const obtenerConfiguracion = async () => {
    try {
        // Intentar obtener del caché
        const cachedConfig = await redisCache.getCustom(CACHE_KEY_PREFIX, 'sistema');
        if (cachedConfig) {
            logger.debug('Configuración obtenida del caché');
            return {
                ...cachedConfig,
                menuGestion: normalizarMenuGestion(cachedConfig.menuGestion)
            };
        }

        // Obtener de la base de datos
        let config = await ConfiguracionSistema.obtenerConfiguracion();
        
        // Convertir a objeto plano
        const configPlain = config.toObject();
        delete configPlain.pinUniversalCocina;
        configPlain.menuGestion = normalizarMenuGestion(configPlain.menuGestion);
        
        // Guardar en caché
        await redisCache.setCustom(CACHE_KEY_PREFIX, 'sistema', configPlain, CACHE_TTL);
        
        return configPlain;
    } catch (error) {
        logger.error('Error al obtener configuración:', { error: error.message });
        throw error;
    }
};

/** Lectura directa de Mongo (plantillas): no usar Redis para no devolver una versión vieja. */
const obtenerConfiguracionSinCache = async () => {
    const config = await ConfiguracionSistema.obtenerConfiguracion();
    const plain = config.toObject();
    delete plain.pinUniversalCocina;
    plain.menuGestion = normalizarMenuGestion(plain.menuGestion);
    return plain;
};

/**
 * Actualiza la configuración del sistema
 * Invalida el caché automáticamente
 * 
 * @param {Object} nuevosDatos - Nuevos datos de configuración
 * @param {string} modificadoPor - ID del usuario que modifica
 * @returns {Promise<Object>} Configuración actualizada
 */
const actualizarConfiguracion = async (nuevosDatos, modificadoPor = null) => {
    try {
        // Validar que los datos sean un objeto
        if (!nuevosDatos || typeof nuevosDatos !== 'object') {
            throw new Error('Los datos de configuración deben ser un objeto válido');
        }

        // Campos que no se pueden modificar directamente
        const camposProtegidos = ['_id', 'createdAt', 'updatedAt', 'version', '__v'];
        
        // Filtrar campos protegidos
        const datosFiltrados = {};
        for (const [key, value] of Object.entries(nuevosDatos)) {
            if (!camposProtegidos.includes(key) && key !== 'pinUniversalCocina' && key !== 'pinsAutorizacionOrden' && key !== 'pinsAutorizacionOrdenUnicoUso') {
                datosFiltrados[key] = value;
            }
        }

        // Validaciones específicas
        if (datosFiltrados.igvPorcentaje !== undefined) {
            if (datosFiltrados.igvPorcentaje < 0 || datosFiltrados.igvPorcentaje > 100) {
                throw new Error('El porcentaje de IGV debe estar entre 0 y 100');
            }
        }

        if (datosFiltrados.decimales !== undefined) {
            const d = parseInt(datosFiltrados.decimales, 10);
            if (!Number.isInteger(d) || d < 0 || d > 4) {
                throw new Error('Los decimales deben ser un número entero entre 0 y 4');
            }
            datosFiltrados.decimales = d;
        }

        if (datosFiltrados.moneda !== undefined) {
            if (typeof datosFiltrados.moneda !== 'string' || datosFiltrados.moneda.length !== 3) {
                throw new Error('La moneda debe ser un código de 3 caracteres (ej: PEN, USD)');
            }
            datosFiltrados.moneda = datosFiltrados.moneda.toUpperCase();
        }

        // 🔥 Normalizar permitirUsd / tipoCambioUsd SOLO si vienen en el payload.
        // Un PUT de plantilla (comanda/voucher) no debe anular el tipo de cambio.
        const vienePermitirUsd = Object.prototype.hasOwnProperty.call(nuevosDatos, 'permitirUsd');
        const vieneTipoCambio = Object.prototype.hasOwnProperty.call(nuevosDatos, 'tipoCambioUsd');

        if (vienePermitirUsd) {
            datosFiltrados.permitirUsd = datosFiltrados.permitirUsd === true || datosFiltrados.permitirUsd === 'true';
        }

        if (vieneTipoCambio) {
            if (datosFiltrados.tipoCambioUsd !== undefined && datosFiltrados.tipoCambioUsd !== null && datosFiltrados.tipoCambioUsd !== '') {
                const tc = Number(datosFiltrados.tipoCambioUsd);
                if (Number.isNaN(tc) || tc <= 0) {
                    throw new Error('El tipo de cambio USD debe ser un número mayor a 0 (o vacío para deshabilitar)');
                }
                datosFiltrados.tipoCambioUsd = tc;
            } else {
                datosFiltrados.tipoCambioUsd = null;
            }
        }

        if (vienePermitirUsd && datosFiltrados.permitirUsd === false) {
            datosFiltrados.tipoCambioUsd = null;
        }

        if (datosFiltrados.cocina && typeof datosFiltrados.cocina === 'object') {
            const { sanitizarColorMozoForzado } = require('../utils/colorPerfilMozo');
            if (datosFiltrados.cocina.colorMozoForzado !== undefined) {
                datosFiltrados.cocina.colorMozoForzado = sanitizarColorMozoForzado(
                    datosFiltrados.cocina.colorMozoForzado
                );
            }
            if (datosFiltrados.cocina.forzarColorMozoUnico !== undefined) {
                datosFiltrados.cocina.forzarColorMozoUnico = datosFiltrados.cocina.forzarColorMozoUnico === true;
            }
            if (datosFiltrados.cocina.ignorarFondoVistaMozo !== undefined) {
                datosFiltrados.cocina.ignorarFondoVistaMozo = datosFiltrados.cocina.ignorarFondoVistaMozo === true;
            }
            if (datosFiltrados.cocina.ocultarAnularEnTablasKds !== undefined) {
                datosFiltrados.cocina.ocultarAnularEnTablasKds = datosFiltrados.cocina.ocultarAnularEnTablasKds === true;
            }
            if (datosFiltrados.cocina.ocultarTablasKdsMenosSupervisor !== undefined) {
                datosFiltrados.cocina.ocultarTablasKdsMenosSupervisor = datosFiltrados.cocina.ocultarTablasKdsMenosSupervisor === true;
            }
            if (datosFiltrados.cocina.detenerImpresionCocina !== undefined) {
                datosFiltrados.cocina.detenerImpresionCocina = datosFiltrados.cocina.detenerImpresionCocina === true;
            }
            if (datosFiltrados.cocina.detenerImpresionCaja !== undefined) {
                datosFiltrados.cocina.detenerImpresionCaja = datosFiltrados.cocina.detenerImpresionCaja === true;
            }
            if (datosFiltrados.cocina.ticketsBajaPlatoLetras !== undefined) {
                datosFiltrados.cocina.ticketsBajaPlatoLetras = datosFiltrados.cocina.ticketsBajaPlatoLetras === true;
            }
        }

        if (datosFiltrados.impresoras && typeof datosFiltrados.impresoras === 'object') {
            const next = {};
            if (datosFiltrados.impresoras.cocinaIp !== undefined) {
                next.cocinaIp = normalizarIpImpresora(datosFiltrados.impresoras.cocinaIp, 'cocina');
            }
            if (datosFiltrados.impresoras.cajaIp !== undefined) {
                next.cajaIp = normalizarIpImpresora(datosFiltrados.impresoras.cajaIp, 'caja');
            }
            datosFiltrados.impresoras = next;
        }

        if (datosFiltrados.apariencia && typeof datosFiltrados.apariencia === 'object') {
            const patch = extraerAparienciaNormalizada(datosFiltrados.apariencia);
            datosFiltrados.apariencia = {
                ...APARIENCIA_DEFAULT,
                ...patch
            };
        }

        let menuNormalizado = null;
        if (datosFiltrados.menuGestion !== undefined) {
            menuNormalizado = normalizarMenuGestion(datosFiltrados.menuGestion);
            delete datosFiltrados.menuGestion;
        }

        if (datosFiltrados.caja && typeof datosFiltrados.caja === 'object') {
            const caja = { ...datosFiltrados.caja };
            if (Object.prototype.hasOwnProperty.call(caja, 'cobroDirectoMozos')) {
                caja.cobroDirectoMozos = caja.cobroDirectoMozos === true;
            }
            if (Object.prototype.hasOwnProperty.call(caja, 'autoAprobarCobroCaja')) {
                caja.autoAprobarCobroCaja = caja.autoAprobarCobroCaja === true;
            }
            datosFiltrados.caja = caja;
        }

        if (menuNormalizado) {
            await persistirMenuGestion(menuNormalizado);
        }

        // Actualizar la configuración
        let config;
        try {
            config = await ConfiguracionSistema.findByIdAndUpdate(
                'configuracion_unica',
                {
                    $set: {
                        ...datosFiltrados,
                        ultimaModificacionPor: modificadoPor
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    upsert: true
                }
            );
        } catch (error) {
            await invalidarCache();
            throw error;
        }

        if (datosFiltrados.cocina && typeof datosFiltrados.cocina === 'object') {
            const parada = {};
            if (datosFiltrados.cocina.detenerImpresionCocina !== undefined) {
                parada['cocina.detenerImpresionCocina'] = datosFiltrados.cocina.detenerImpresionCocina === true;
            }
            if (datosFiltrados.cocina.detenerImpresionCaja !== undefined) {
                parada['cocina.detenerImpresionCaja'] = datosFiltrados.cocina.detenerImpresionCaja === true;
            }
            if (datosFiltrados.cocina.ticketsBajaPlatoLetras !== undefined) {
                parada['cocina.ticketsBajaPlatoLetras'] = datosFiltrados.cocina.ticketsBajaPlatoLetras === true;
            }
            if (Object.keys(parada).length) {
                await ConfiguracionSistema.updateOne({ _id: 'configuracion_unica' }, { $set: parada });
            }
        }

        if (datosFiltrados.impresoras && typeof datosFiltrados.impresoras === 'object') {
            const ips = {};
            if (datosFiltrados.impresoras.cocinaIp !== undefined) {
                ips['impresoras.cocinaIp'] = datosFiltrados.impresoras.cocinaIp;
            }
            if (datosFiltrados.impresoras.cajaIp !== undefined) {
                ips['impresoras.cajaIp'] = datosFiltrados.impresoras.cajaIp;
            }
            if (Object.keys(ips).length) {
                await ConfiguracionSistema.updateOne({ _id: 'configuracion_unica' }, { $set: ips });
            }
        }

        if (menuNormalizado) {
            await persistirMenuGestion(menuNormalizado);
        }

        const fresco = await ConfiguracionSistema.findById('configuracion_unica');
        const plain = fresco ? fresco.toObject() : config.toObject();
        delete plain.pinUniversalCocina;
        plain.menuGestion = normalizarMenuGestion(menuNormalizado || plain.menuGestion);

        await invalidarCache();
        invalidarCacheCalculosPrecios();
        try {
            await redisCache.setCustom(CACHE_KEY_PREFIX, 'sistema', plain, CACHE_TTL);
        } catch (error) {
            logger.warn('No se pudo refrescar la caché de configuración', { error: error.message });
        }
        if (hayCambioMoneda(nuevosDatos)) {
            emitirConfiguracionMonedaActualizada(config);
        }

        logger.info('Configuración actualizada exitosamente', {
            camposModificados: Object.keys(datosFiltrados),
            menuGestion: !!menuNormalizado,
            modificadoPor
        });

        // Debug auditable: cambios al flag de alias en tabla KDS (escape hatch)
        if (datosFiltrados.cocina && typeof datosFiltrados.cocina === 'object'
            && datosFiltrados.cocina.usarNombreCocinaEnTablaKds !== undefined) {
            logger.debug('Flag cocina.usarNombreCocinaEnTablaKds actualizado', {
                valor: datosFiltrados.cocina.usarNombreCocinaEnTablaKds,
                modificadoPor
            });
        }

        return plain;
    } catch (error) {
        logger.error('Error al actualizar configuración:', { error: error.message });
        throw error;
    }
};

/**
 * Actualiza solo apariencia del dashboard (color/tamaño/grosor de etiquetas).
 * Usa save() del documento para no perder el subdocumento con strict/update.
 */
const actualizarApariencia = async (apariencia) => {
    try {
        const patch = extraerAparienciaNormalizada(apariencia);
        const config = await ConfiguracionSistema.obtenerConfiguracion();
        const merged = { ...aparienciaDesdeDoc(config), ...patch };
        const updated = await ConfiguracionSistema.findByIdAndUpdate(
            'configuracion_unica',
            { $set: { apariencia: merged } },
            { new: true, runValidators: true }
        );
        await invalidarCache();
        logger.info('Apariencia del dashboard actualizada', { apariencia: merged });
        return updated.toObject();
    } catch (error) {
        logger.error('Error al actualizar apariencia:', { error: error.message });
        throw error;
    }
};

/**
 * Invalida el caché de configuración
 * Debe llamarse después de cualquier actualización
 */
const invalidarCache = async () => {
    try {
        await redisCache.invalidateCustom(CACHE_KEY_PREFIX, 'sistema');
        await redisCache.invalidateCustom('facturacion', 'fiscal');
        logger.debug('Caché de configuración invalidado');
    } catch (error) {
        // No lanzar error si falla la invalidación del caché
        logger.warn('Error al invalidar caché de configuración:', { error: error.message });
    }
};

/**
 * Obtiene solo la configuración de moneda y precios
 * Útil para cálculos rápidos
 * 
 * @returns {Promise<Object>} Configuración de moneda y precios
 */
const obtenerConfiguracionMoneda = async () => {
    try {
        const config = await obtenerConfiguracion();
        
        return {
            moneda: config.moneda,
            simboloMoneda: config.simboloMoneda,
            decimales: config.decimales,
            posicionSimbolo: config.posicionSimbolo,
            permitirUsd: config.permitirUsd === true,
            tipoCambioUsd: config.tipoCambioUsd ?? null,
            simboloUsd: '$',
            igvPorcentaje: config.igvPorcentaje,
            preciosIncluyenIGV: config.preciosIncluyenIGV,
            nombreImpuestoPrincipal: config.nombreImpuestoPrincipal,
            politicaRedondeo: config.politicaRedondeo,
            redondearA: config.redondearA,
            formatoSeparadores: config.formatoSeparadores,
            cobroPorCantidad: config.cobroPorCantidad !== false,
        };
    } catch (error) {
        logger.error('Error al obtener configuración de moneda:', { error: error.message });
        throw error;
    }
};

/**
 * Obtiene solo los datos fiscales del restaurante
 * Útil para generación de comprobantes
 * 
 * @returns {Promise<Object>} Datos fiscales
 */
const obtenerDatosFiscales = async () => {
    try {
        const config = await obtenerConfiguracion();
        
        return {
            ...config.datosFiscales,
            ruc: config.datosFiscales.ruc,
            pais: config.pais,
            zonaHoraria: config.zonaHoraria
        };
    } catch (error) {
        logger.error('Error al obtener datos fiscales:', { error: error.message });
        throw error;
    }
};

/**
 * Obtiene los métodos de pago activos
 * 
 * @returns {Promise<Object>} Métodos de pago configurados
 */
const obtenerMetodosPago = async () => {
    try {
        const config = await obtenerConfiguracion();
        
        return Object.entries(config.metodosPago)
            .filter(([_, datos]) => datos.activo)
            .reduce((acc, [metodo, datos]) => {
                acc[metodo] = datos;
                return acc;
            }, {});
    } catch (error) {
        logger.error('Error al obtener métodos de pago:', { error: error.message });
        throw error;
    }
};

/**
 * Verifica si un método de pago está habilitado
 * 
 * @param {string} metodo - Nombre del método de pago
 * @returns {Promise<boolean>}
 */
const metodoPagoHabilitado = async (metodo) => {
    try {
        const config = await obtenerConfiguracion();
        const metodoLower = metodo.toLowerCase();
        
        if (!config.metodosPago[metodoLower]) {
            return false;
        }
        
        return config.metodosPago[metodoLower].activo === true;
    } catch (error) {
        logger.error('Error al verificar método de pago:', { error: error.message });
        return false;
    }
};

/**
 * Calcula totales de un boucher usando la configuración actual
 * 
 * @param {number} subtotalPlatos - Suma de precio * cantidad de todos los platos
 * @param {Object} opciones - Opciones adicionales (descuento, propina, etc.)
 * @returns {Promise<Object>} Totales calculados
 */
const calcularTotalesBoucher = async (subtotalPlatos, opciones = {}) => {
    try {
        const config = await obtenerConfiguracion();
        
        // Calcular IGV y totales básicos
        const igvFactor = config.igvPorcentaje / 100;
        let subtotalSinIGV, igv, total, subtotalConIGV;
        
        if (config.preciosIncluyenIGV) {
            subtotalConIGV = subtotalPlatos;
            igv = subtotalConIGV * (igvFactor / (1 + igvFactor));
            subtotalSinIGV = subtotalConIGV - igv;
            total = subtotalConIGV;
        } else {
            subtotalSinIGV = subtotalPlatos;
            igv = subtotalSinIGV * igvFactor;
            total = subtotalSinIGV + igv;
            subtotalConIGV = total;
        }
        
        // Aplicar descuento si existe
        let descuentoMonto = 0;
        if (opciones.descuentoPorcentaje && opciones.descuentoPorcentaje > 0) {
            descuentoMonto = subtotalSinIGV * (opciones.descuentoPorcentaje / 100);
            subtotalSinIGV -= descuentoMonto;
            // Recalcular IGV y total
            igv = subtotalSinIGV * igvFactor;
            total = subtotalSinIGV + igv;
            subtotalConIGV = total;
        }
        
        // Aplicar cargo de servicio si está activo
        let cargoServicio = 0;
        if (config.cargoServicio.activo && !opciones.sinCargoServicio) {
            const baseCalculo = config.cargoServicio.incluyeImpuesto ? total : subtotalSinIGV;
            cargoServicio = baseCalculo * (config.cargoServicio.porcentaje / 100);
            total += cargoServicio;
        }
        
        // Aplicar propina si existe
        let propina = 0;
        if (opciones.propinaPorcentaje && opciones.propinaPorcentaje > 0) {
            propina = total * (opciones.propinaPorcentaje / 100);
            total += propina;
        }
        
        // Función de redondeo
        const redondear = (valor) => {
            const factor = Math.pow(10, config.decimales);
            
            switch (config.politicaRedondeo) {
                case 'banco-peru':
                    // Redondeo bancario
                    const multiplicador = 1 / config.redondearA;
                    return Math.round(valor * multiplicador) / multiplicador;
                default:
                    return Math.round(valor * factor) / factor;
            }
        };
        
        return {
            subtotalSinIGV: redondear(subtotalSinIGV),
            igv: redondear(igv),
            total: redondear(total),
            subtotalConIGV: redondear(subtotalConIGV),
            descuento: redondear(descuentoMonto),
            cargoServicio: redondear(cargoServicio),
            propina: redondear(propina),
            // Metadata
            igvPorcentaje: config.igvPorcentaje,
            preciosIncluyenIGV: config.preciosIncluyenIGV,
            nombreImpuesto: config.nombreImpuestoPrincipal,
            moneda: config.moneda,
            simboloMoneda: config.simboloMoneda,
            decimales: config.decimales
        };
    } catch (error) {
        logger.error('Error al calcular totales:', { error: error.message });
        throw error;
    }
};

/**
 * Formatea un monto según la configuración de moneda
 * 
 * @param {number} monto - Monto a formatear
 * @returns {Promise<string>} Monto formateado
 */
const formatearMonto = async (monto) => {
    try {
        const config = await obtenerConfiguracion();
        const montoFormateado = Number(monto).toFixed(config.decimales);
        const partes = montoFormateado.split('.');
        const enteros = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, config.formatoSeparadores.separadorMiles);
        const decimales = partes[1] || '';
        
        const montoConFormato = decimales 
            ? `${enteros}${config.formatoSeparadores.separadorDecimales}${decimales}`
            : enteros;
        
        return config.posicionSimbolo === 'antes' 
            ? `${config.simboloMoneda} ${montoConFormato}`
            : `${montoConFormato} ${config.simboloMoneda}`;
    } catch (error) {
        // Fallback si falla
        return `S/. ${Number(monto).toFixed(2)}`;
    }
};

module.exports = {
    obtenerConfiguracion,
    obtenerConfiguracionSinCache,
    actualizarConfiguracion,
    actualizarApariencia,
    invalidarCache,
    obtenerConfiguracionMoneda,
    obtenerDatosFiscales,
    obtenerMetodosPago,
    metodoPagoHabilitado,
    calcularTotalesBoucher,
    formatearMonto
};
