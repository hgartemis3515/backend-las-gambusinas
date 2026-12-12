/**
 * ZIP de un solo XML en la raíz, compatible con el Java de SUNAT.
 * @module facturacion/providers/zipSunat
 */

const AdmZip = require('adm-zip');

/** @param {string} nombre nombre de archivo, sin carpetas */
function nombreEnRaiz(nombre) {
    const limpio = String(nombre).replace(/\\/g, '/').split('/').pop();
    if (!limpio || limpio.includes('..')) throw new Error('Nombre de archivo ZIP inválido');
    return limpio;
}

/** @param {string} nombre @param {string|Buffer} contenido @returns {Buffer} */
function comprimir(nombre, contenido) {
    const zip = new AdmZip();
    const data = Buffer.isBuffer(contenido) ? contenido : Buffer.from(contenido, 'utf8');
    zip.addFile(nombreEnRaiz(nombre), data);
    return zip.toBuffer();
}

/** @param {Buffer} buffer @param {string} nombreXml */
function exigirZipValido(buffer, nombreXml) {
    let zip;
    try {
        zip = new AdmZip(buffer);
    } catch {
        const error = new Error('El archivo ZIP está corrupto');
        error.codigo = '0156';
        throw error;
    }
    const archivos = zip.getEntries().filter((item) => !item.isDirectory);
    if (!archivos.length) {
        const error = new Error('El archivo ZIP no contiene el XML');
        error.codigo = '0157';
        throw error;
    }
    if (archivos.length > 1) {
        const error = new Error('El archivo ZIP tiene más de un XML');
        error.codigo = '0158';
        throw error;
    }
    if (!archivos[0].getData().length) {
        const error = new Error('El XML dentro del ZIP está vacío');
        error.codigo = '0160';
        throw error;
    }
    if (archivos[0].entryName !== nombreXml) {
        const error = new Error('El nombre del XML no coincide con el ZIP');
        error.codigo = '0161';
        throw error;
    }
}

/** @param {Buffer} buffer @returns {{ nombre: string, contenido: Buffer }} */
function descomprimir(buffer) {
    const zip = new AdmZip(buffer);
    const entry = zip.getEntries().find((item) => !item.isDirectory);
    if (!entry) throw new Error('ZIP de SUNAT vacío');
    return { nombre: entry.entryName, contenido: entry.getData() };
}

module.exports = { comprimir, descomprimir, exigirZipValido, nombreEnRaiz };
