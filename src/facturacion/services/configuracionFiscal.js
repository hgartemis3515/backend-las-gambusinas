/**
 * Configuración fiscal derivada de `configuracionSistema` + variables de entorno.
 * El RUC y los datos del restaurante guardados en configuración tienen prioridad
 * sobre el RUC de pruebas de SUNAT, para que boleta y factura salgan a nombre del local.
 * @module facturacion/services/configuracionFiscal
 */

const ConfiguracionSistema = require('../../database/models/configuracionSistema.model');
const { esRucValido } = require('./validacionCliente');

/**
 * @typedef {Object} ConfiguracionFiscal
 * @property {{ruc: string, razonSocial: string, nombreComercial: string, direccion: string, telefono: string, email: string, logoUrl: string, ubigeo: string, codigoEstablecimiento: string}} emisor
 * @property {number} tasaIgv
 * @property {boolean} preciosIncluyenIGV
 * @property {{'01': string, '03': string}} series
 * @property {number} limiteBoletaAnonima
 * @property {number} plazoEnvioDias
 * @property {string} afectacionCortesia
 * @property {boolean} listoParaEmitir
 */

function texto(...valores) {
    for (const valor of valores) {
        const limpio = String(valor ?? '').trim();
        if (limpio) return limpio;
    }
    return '';
}

function codigoEstablecimiento(valor) {
    const digitos = String(valor ?? '').replace(/\D/g, '');
    return /^\d{4}$/.test(digitos) ? digitos : '0000';
}

/**
 * Arma el emisor a partir del documento de configuración.
 * Si no hay razón social, usa el nombre comercial para no bloquear la emisión.
 * @param {Object} [cfg]
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {ConfiguracionFiscal}
 */
function armarConfiguracionFiscal(cfg = {}, env = process.env) {
    const df = cfg.datosFiscales || {};
    const rucConfigurado = texto(df.ruc);
    const ruc = esRucValido(rucConfigurado) ? rucConfigurado : texto(env.SUNAT_RUC);
    const nombreComercial = texto(df.nombreComercial);
    const razonSocial = texto(
        df.razonSocial,
        nombreComercial,
        env.SUNAT_RAZON_SOCIAL,
        env.SUNAT_AMBIENTE === 'beta' ? 'EMPRESA DEMO' : '',
    );
    const emisor = {
        ruc,
        razonSocial,
        nombreComercial,
        direccion: texto(df.direccionFiscal),
        telefono: texto(df.telefono),
        email: texto(df.email),
        logoUrl: texto(df.logoUrl),
        ubigeo: texto(df.ubigeo, env.FACTURACION_UBIGEO),
        codigoEstablecimiento: codigoEstablecimiento(texto(df.codigoEstablecimiento, env.FACTURACION_COD_ESTABLECIMIENTO)),
    };
    return {
        emisor,
        tasaIgv: Number(cfg.igvPorcentaje ?? env.IGV_PORCENTAJE ?? 10.5),
        preciosIncluyenIGV: cfg.preciosIncluyenIGV ?? true,
        series: {
            '01': cfg.numeracion?.serieFactura || 'F001',
            '03': cfg.numeracion?.serieBoleta || 'B001',
        },
        limiteBoletaAnonima: Number(cfg.facturacion?.limiteBoletaAnonima ?? env.FACTURACION_LIMITE_BOLETA_ANONIMA ?? 700),
        topeDescuentoPct: Number(cfg.facturacion?.topeDescuentoPct ?? env.FACTURACION_TOPE_DESCUENTO_PCT ?? 10),
        plazoEnvioDias: Number(cfg.facturacion?.plazoEnvioDias ?? env.FACTURACION_PLAZO_ENVIO_DIAS ?? 3),
        afectacionCortesia: env.FACTURACION_AFECTACION_CORTESIA || '15',
        padronTasaEspecial: env.FACTURACION_PADRON_TASA_ESPECIAL === '01',
        listoParaEmitir: esRucValido(emisor.ruc) && Boolean(emisor.razonSocial),
        modoEnvio: ['firmar', 'enviar', 'guardar'].includes(cfg.facturacionCaja?.modoEnvio)
            ? cfg.facturacionCaja.modoEnvio
            : 'enviar',
    };
}

const URL_PRODUCCION = 'https://e-factura.sunat.gob.pe/ol-ti-itcpfegem/billService';

function destinoProduccion(env = process.env) {
    const url = texto(env.SUNAT_BILL_SERVICE_URL);
    if (url) return url.startsWith('https://e-factura.sunat.gob.pe/');
    return env.SUNAT_AMBIENTE === 'produccion';
}

function assertSunatBeta(env = process.env) {
    if (!destinoProduccion(env)) return;
    const err = new Error('SUNAT solo está habilitado en beta');
    err.codigo = 'SUNAT_SOLO_BETA';
    err.statusCode = 422;
    throw err;
}

/**
 * Piezas que impiden el envío a producción. En beta o mock no bloquea.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {{'01'?: string, '03'?: string}} [series]
 * @returns {string[]}
 */
function faltantesEnvioProduccion(env = process.env, series = {}) {
    if (!destinoProduccion(env)) return [];
    const faltan = [];
    if (!texto(env.CERT_PATH) || !texto(env.CERT_PASSWORD)) faltan.push('certificado');
    const usuario = texto(env.SUNAT_SOL_USUARIO);
    if (!usuario || usuario.toUpperCase() === 'MODDATOS' || !texto(env.SUNAT_SOL_CLAVE)) faltan.push('usuario SOL');
    if (!texto(series['01']) || !texto(series['03'])) faltan.push('series');
    if (!texto(env.FACTURACION_PADRON_URL)) faltan.push('padrón');
    return faltan;
}

const FISCAL_TTL = 300;

/** @returns {Promise<ConfiguracionFiscal>} */
async function obtenerConfiguracionFiscal() {
    const redisCache = require('../../utils/redisCache');
    const hit = await redisCache.getCustom('facturacion', 'fiscal');
    if (hit) return hit;
    const cfg = await ConfiguracionSistema.obtenerConfiguracion();
    const fiscal = armarConfiguracionFiscal(cfg);
    await redisCache.setCustom('facturacion', 'fiscal', fiscal, FISCAL_TTL);
    return fiscal;
}

async function invalidarConfiguracionFiscal() {
    const redisCache = require('../../utils/redisCache');
    await redisCache.invalidateCustom('facturacion', 'fiscal');
}

module.exports = {
    obtenerConfiguracionFiscal,
    armarConfiguracionFiscal,
    invalidarConfiguracionFiscal,
    faltantesEnvioProduccion,
    destinoProduccion,
    assertSunatBeta,
    URL_PRODUCCION,
};
