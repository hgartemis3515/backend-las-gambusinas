/**
 * Consulta de padrón RUC/DNI. Si no hay servicio o no responde, el cajero escribe a mano.
 * @module facturacion/services/padronService
 */

const { esRucValido, esDniValido, ErrorCliente } = require('./validacionCliente');

/**
 * @param {string} tipo Catálogo 06: 1 DNI, 6 RUC
 * @param {string} numero
 * @param {{ fetchImpl?: typeof fetch }} [deps]
 */
async function consultarPadron(tipo, numero, deps = {}) {
    const tipoDoc = String(tipo || '');
    const numDoc = String(numero || '').trim();
    if (tipoDoc === '1' && !esDniValido(numDoc)) throw new ErrorCliente('DNI inválido (8 dígitos)', 'DNI_INVALIDO');
    if (tipoDoc === '6' && !esRucValido(numDoc)) throw new ErrorCliente('RUC inválido (11 dígitos y dígito verificador)', 'RUC_INVALIDO');
    if (tipoDoc !== '1' && tipoDoc !== '6') throw new ErrorCliente('El padrón consulta DNI o RUC', 'TIPO_PADRON');

    const vacio = {
        tipoDoc,
        numDoc,
        nombre: '',
        direccion: '',
        estado: null,
        condicion: null,
        validacionPadron: 'pendiente',
        encontrado: false,
    };
    const base = process.env.FACTURACION_PADRON_URL;
    if (!base) return vacio;

    const fetchImpl = deps.fetchImpl || fetch;
    try {
        const res = await fetchImpl(urlPadron(base, tipoDoc, numDoc), {
            signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return vacio;
        const data = await res.json();
        if (data && data.success === false) return vacio;
        const nombre = nombreDe(tipoDoc, data);
        const direccion = direccionDe(data);
        const ficha = {
            tipoDoc,
            numDoc,
            nombre,
            direccion,
            estado: data.estado || null,
            condicion: data.condicion || null,
            validacionPadron: 'pendiente',
            encontrado: Boolean(nombre),
        };
        if (!nombre) return ficha;
        ficha.validacionPadron = tipoDoc === '1' || fiscalOk(data) ? 'ok' : 'pendiente';
        return ficha;
    } catch {
        return vacio;
    }
}

/** apisperu: /api/v1/dni|ruc/{numero}?token=. Otro padrón: /{tipo}/{numero}. */
function urlPadron(base, tipoDoc, numDoc) {
    const raiz = String(base).replace(/\/$/, '');
    if (/dniruc\.apisperu\.com/i.test(raiz)) {
        const url = new URL(`${raiz}/${tipoDoc === '1' ? 'dni' : 'ruc'}/${numDoc}`);
        const token = process.env.FACTURACION_PADRON_TOKEN;
        if (token) url.searchParams.set('token', token);
        return url;
    }
    return `${raiz}/${tipoDoc}/${numDoc}`;
}

function nombreDe(tipoDoc, data) {
    if (tipoDoc === '1') {
        return [data.nombres, data.apellidoPaterno, data.apellidoMaterno]
            .map((parte) => String(parte || '').trim())
            .filter(Boolean)
            .join(' ');
    }
    return String(data.razonSocial || data.nombre || data.nombreComercial || '').trim();
}

function direccionDe(data) {
    const texto = String(data.direccion || '').trim();
    if (!texto || texto === '-' || texto === '--') return '';
    return texto;
}

/** Un padrón caído o un RUC no habido no rechaza el cobro: queda pendiente. */
function fiscalOk(data) {
    const estado = String(data.estado || 'ACTIVO').toUpperCase();
    const condicion = String(data.condicion || 'HABIDO').toUpperCase();
    return estado === 'ACTIVO' && condicion === 'HABIDO';
}

module.exports = { consultarPadron };
