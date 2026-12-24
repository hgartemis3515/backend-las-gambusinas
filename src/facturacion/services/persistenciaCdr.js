/**
 * Guarda XML/CDR de comprobantes y lotes RC/RA en disco.
 * @module facturacion/services/persistenciaCdr
 */

const fs = require('fs');
const path = require('path');
const { descomprimir } = require('../providers/zipSunat');

/**
 * @param {string} dir
 * @param {string} nombreArchivo
 * @param {string|Buffer} contenido
 * @returns {string} ruta
 */
function escribirArchivo(dir, nombreArchivo, contenido) {
    fs.mkdirSync(dir, { recursive: true });
    const ruta = path.join(dir, nombreArchivo);
    fs.writeFileSync(ruta, contenido);
    return ruta;
}

/**
 * @param {{ ruc?: string, idCompleto?: string, xml?: { ruta?: string } }} doc
 * @param {string} base64
 * @param {string} [sufijo]
 * @returns {string|null}
 */
function guardarCdr(doc, base64, sufijo = '') {
    if (!base64) return null;
    let xml;
    try {
        xml = descomprimir(Buffer.from(base64, 'base64')).contenido;
    } catch {
        xml = Buffer.from(base64, 'base64');
    }
    const dir = doc.xml?.ruta
        ? path.dirname(doc.xml.ruta)
        : path.join(raizCpe(), doc.ruc || 'sin-ruc');
    return escribirArchivo(dir, `${doc.idCompleto || 'lote'}${sufijo}.xml`, xml);
}

/**
 * @param {string} ruc
 * @param {string} nombreSinExtension
 * @param {string} xml
 * @returns {string}
 */
function raizCpe() {
    return process.env.FACTURACION_CPE_DIR || path.join(process.cwd(), 'uploads', 'cpe');
}

function guardarXmlLote(ruc, nombreSinExtension, xml) {
    const dir = path.join(raizCpe(), ruc || 'sin-ruc', 'lotes');
    return escribirArchivo(dir, `${nombreSinExtension}.xml`, xml);
}

/**
 * Actualiza el lote por ticket con CDR y código SUNAT.
 * @param {string} ticket
 * @param {{ cdrBase64?: string, codigo?: string, descripcion?: string }} resp
 * @param {Object} [deps]
 * @returns {Promise<Object|null>}
 */
async function actualizarLotePorTicket(ticket, resp = {}, deps = {}) {
    if (!ticket) return null;
    const Lote = deps.Lote || require('../models/loteSunat.model');
    const lote = await Lote.findOne({ ticket });
    if (!lote) return null;
    const codigo = String(resp.codigo ?? '');
    const numero = Number(codigo.replace(/\D/g, '') || NaN);
    let cdrRuta = lote.cdrRuta;
    if (resp.cdrBase64) {
        cdrRuta = guardarCdr(
            { ruc: lote.ruc, idCompleto: lote.codigo, xml: lote.xmlRuta ? { ruta: lote.xmlRuta } : null },
            resp.cdrBase64,
            '-cdr',
        ) || cdrRuta;
    }
    let estado = lote.estado;
    if (codigo === '0' || numero >= 4000) estado = 'ACEPTADO';
    else if (numero >= 2000) estado = 'RECHAZADO';
    else if (codigo === '98') estado = 'EN_PROCESO';
    await Lote.updateOne(
        { _id: lote._id },
        {
            $set: {
                cdrRuta,
                codigoRespuesta: codigo || lote.codigoRespuesta,
                estado,
            },
            $inc: { intentos: 1 },
        },
    );
    return Lote.findById(lote._id).lean();
}

module.exports = { guardarCdr, guardarXmlLote, actualizarLotePorTicket, escribirArchivo };
