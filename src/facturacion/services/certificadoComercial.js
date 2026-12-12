/**
 * Un certificado comercial lo emite una IOFE y SUNAT lo tiene registrado en SOL.
 * Este módulo solo lo distingue de un autofirmado de prueba y de uno vencido.
 * @module facturacion/services/certificadoComercial
 */

const fs = require('fs');
const forge = require('node-forge');
const { cargarCertificado } = require('./firmaService');

function nombreDn(cert, lado) {
    return (cert[lado]?.attributes || [])
        .map((atributo) => `${atributo.shortName || atributo.name}=${atributo.value}`)
        .sort()
        .join('|');
}

function rucEnCertificado(cert) {
    const texto = (cert.subject?.attributes || []).map((atributo) => String(atributo.value || '')).join(' ');
    return (texto.match(/\b[12]\d{10}\b/) || [])[0] || null;
}

/**
 * @param {{ ruta?: string, password?: string, rucEsperado?: string, ahora?: Date }} datos
 * @returns {{ comercial: boolean, faltan: string[], vence: Date|null, ruc: string|null }}
 */
function revisarCertificadoComercial(datos = {}) {
    const ruta = datos.ruta;
    const ahora = datos.ahora || new Date();
    if (!ruta || !fs.existsSync(ruta)) {
        return { comercial: false, faltan: ['certificado'], vence: null, ruc: null };
    }
    let cert;
    try {
        const cargado = cargarCertificado(ruta, datos.password || '');
        cert = forge.pki.certificateFromPem(cargado.certPem);
    } catch {
        return { comercial: false, faltan: ['certificado ilegible'], vence: null, ruc: null };
    }
    const faltan = [];
    if (cert.validity.notAfter < ahora) faltan.push('certificado vencido');
    if (cert.validity.notBefore > ahora) faltan.push('certificado aún no vigente');
    if (nombreDn(cert, 'subject') === nombreDn(cert, 'issuer')) faltan.push('certificado de prueba');
    const ruc = rucEnCertificado(cert);
    if (datos.rucEsperado && ruc && ruc !== datos.rucEsperado) faltan.push('RUC del certificado');
    return { comercial: faltan.length === 0, faltan, vence: cert.validity.notAfter, ruc };
}

module.exports = { revisarCertificadoComercial, rucEnCertificado };
