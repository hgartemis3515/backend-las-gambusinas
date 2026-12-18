const { MongoClient } = require('mongodb');
const SerieComprobante = require('../src/facturacion/models/serieComprobante.model');
const { revisarCertificadoComercial } = require('../src/facturacion/services/certificadoComercial');
const { destinoProduccion, faltantesEnvioProduccion, URL_PRODUCCION } = require('../src/facturacion/services/configuracionFiscal');
const { consultarPadron } = require('../src/facturacion/services/padronService');
const { formatearNumero, MAX_CORRELATIVO } = require('../src/facturacion/services/serieService');
const { esRucValido } = require('../src/facturacion/services/validacionCliente');

const SERIES = [
    { tipo: '01', serie: 'F001' },
    { tipo: '03', serie: 'B001' },
    { tipo: '07', serie: 'FC01' },
    { tipo: '07', serie: 'BC01' },
];
const VARIABLES_ENVIO = {
    certificado: 'CERT_PATH, CERT_PASSWORD',
    'usuario SOL': 'SUNAT_SOL_USUARIO, SUNAT_SOL_CLAVE',
    padrón: 'FACTURACION_PADRON_URL',
};

function linea(punto, cumple, detalle) {
    return { punto, estado: cumple ? 'OK' : 'FALTA', detalle };
}

function manual(punto, detalle) {
    return { punto, estado: 'MANUAL', detalle };
}

function comprobarCertificado(env, ahora, revisar) {
    const punto = 'Certificado';
    const variables = 'CERT_PATH, CERT_PASSWORD, SUNAT_RUC';
    try {
        const revision = revisar({ ruta: env.CERT_PATH, password: env.CERT_PASSWORD, rucEsperado: env.SUNAT_RUC, ahora });
        const faltan = [...revision.faltan];
        const rucCoincide = esRucValido(env.SUNAT_RUC) && revision.ruc === env.SUNAT_RUC;
        if (!rucCoincide && !faltan.includes('RUC del certificado')) faltan.push('RUC del certificado');
        if (!revision.comercial || !rucCoincide) return linea(punto, false, `${variables} (${faltan.join(', ')})`);
        const vencePronto = revision.vence - ahora < 30 * 86400000;
        return linea(punto, true, `2325 / 2326 (chequeo local)${vencePronto ? '. Aviso: vence en menos de 30 días' : ''}`);
    } catch {
        return linea(punto, false, variables);
    }
}

function comprobarDestino(env) {
    const cumple = destinoProduccion(env)
        && env.SUNAT_AMBIENTE === 'produccion'
        && env.SUNAT_BILL_SERVICE_URL === URL_PRODUCCION
        && env.FACTURACION_PROVEEDOR === 'sunat';
    return linea('Destino de producción', cumple, 'SUNAT_AMBIENTE, SUNAT_BILL_SERVICE_URL, FACTURACION_PROVEEDOR');
}

function comprobarConfiguracion(env) {
    // Revisar los requisitos de producción aunque el destino esté mal configurado.
    const faltan = faltantesEnvioProduccion({ ...env, SUNAT_BILL_SERVICE_URL: URL_PRODUCCION }, { '01': 'F001', '03': 'B001' });
    return linea('Configuración para el envío', faltan.length === 0,
        faltan.length ? faltan.map((falta) => VARIABLES_ENVIO[falta]).join(', ') : 'requisitos locales, incluido usuario SOL secundario (0111 / 0154)');
}

async function comprobarPadron(env, consultar) {
    let ficha;
    if (esRucValido(env.SUNAT_RUC) && env.FACTURACION_PADRON_URL?.trim()) {
        try {
            ficha = await consultar('6', env.SUNAT_RUC);
        } catch {
            // El cliente de padrón puede fallar sin confirmar la ficha del emisor.
        }
    }
    const detalle = ficha?.encontrado ? `RUC ${env.SUNAT_RUC}` : 'SUNAT_RUC, FACTURACION_PADRON_URL (padrón sin confirmación)';
    return [
        linea('RUC activo (2010)', ficha?.encontrado && String(ficha.estado ?? '').trim().toUpperCase() === 'ACTIVO', detalle),
        linea('RUC habido (2011)', ficha?.encontrado && String(ficha.condicion ?? '').trim().toUpperCase() === 'HABIDO', detalle),
    ];
}

async function leerSeries(uri, ruc) {
    // El driver consulta la colección sin inicializar modelos, colecciones ni índices.
    const cliente = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    try {
        return await cliente.db().collection(SerieComprobante.collection.name).find(
            { ruc, $or: SERIES },
            { projection: { _id: 0, serie: 1, tipo: 1, ultimoNumero: 1, activa: 1 } },
        ).toArray();
    } finally {
        await cliente.close();
    }
}

function comprobarSerie(series, { tipo, serie }) {
    const punto = `Serie ${serie}`;
    const actual = series.find((doc) => doc.serie === serie && doc.tipo === tipo);
    if (!actual) return linea(punto, false, 'sin registrar para el RUC');
    if (!actual.activa) return linea(punto, false, 'inactiva');
    const ultimo = actual.ultimoNumero;
    if (!Number.isInteger(ultimo) || ultimo < 0) return linea(punto, false, 'correlativo inválido');
    if (ultimo >= MAX_CORRELATIVO) return linea(punto, false, 'correlativo agotado');
    return linea(punto, ultimo === 0, `próximo ${formatearNumero(ultimo + 1)}`);
}

async function comprobarSeries(env, conSeries, leer) {
    const punto = 'Series F001, B001, FC01 y BC01';
    if (!conSeries) return [manual(punto, 'confirmar próximo 00000001 en Series o ejecutar con --con-series')];
    const uri = env.DBLOCAL || env.MONGODB_URI;
    if (!uri || !esRucValido(env.SUNAT_RUC)) return [linea(punto, false, 'DBLOCAL o MONGODB_URI, SUNAT_RUC')];
    try {
        const series = await leer(uri, env.SUNAT_RUC);
        return SERIES.map((serie) => comprobarSerie(series, serie));
    } catch {
        return [linea(punto, false, 'no se pudo leer la base (DBLOCAL o MONGODB_URI)')];
    }
}

async function evaluarPreflight({ env, ahora, conSeries = false }, deps = {}) {
    const lineas = [
        comprobarCertificado(env, ahora, deps.revisarCertificadoComercial || revisarCertificadoComercial),
        comprobarDestino(env),
        comprobarConfiguracion(env),
        ...await comprobarPadron(env, deps.consultarPadron || consultarPadron),
        ...await comprobarSeries(env, conSeries, deps.leerSeries || leerSeries),
        manual('Certificado registrado en Clave SOL (2325 / 2326)', 'confirmar y anotar'),
        manual('RUC autorizado en SEE del contribuyente (1078)', 'confirmar y anotar'),
        manual('Padrón de tasa 10,5 % (4439)', 'confirmar y anotar si se acepta la observación'),
        manual('Anexo 0000 (3239)', 'confirmar y anotar'),
        manual('Código de producto SUNAT (4331)', 'confirmar y anotar que el RUC no lo exige'),
    ];
    return { lineas, codigoSalida: lineas.some(({ estado }) => estado === 'FALTA') ? 1 : 0 };
}

async function main() {
    require('dotenv').config({ quiet: true });
    const resultado = await evaluarPreflight({
        env: process.env,
        ahora: new Date(),
        conSeries: process.argv.includes('--con-series'),
    });
    for (const { punto, estado, detalle } of resultado.lineas) console.log(`${estado} ${punto} — ${detalle}`);
    process.exitCode = resultado.codigoSalida;
}

if (require.main === module) {
    main().catch(() => {
        console.error('FALTA No se pudo completar el preflight');
        process.exitCode = 1;
    });
}

module.exports = { evaluarPreflight };
