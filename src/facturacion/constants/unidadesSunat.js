/**
 * Catálogo 03 SUNAT (unidades de medida) — códigos de uso frecuente en restaurante y comercio.
 * @module facturacion/constants/unidadesSunat
 */

const UNIDADES_SUNAT = Object.freeze([
    { codigo: 'NIU', nombre: 'Unidad (bienes)', simbolo: 'NIU' },
    { codigo: 'ZZ', nombre: 'Unidad (servicios)', simbolo: 'ZZ' },
    { codigo: 'KGM', nombre: 'Kilogramo', simbolo: 'kg' },
    { codigo: 'GRM', nombre: 'Gramo', simbolo: 'g' },
    { codigo: 'LTR', nombre: 'Litro', simbolo: 'L' },
    { codigo: 'MLT', nombre: 'Mililitro', simbolo: 'ml' },
    { codigo: 'MTR', nombre: 'Metro', simbolo: 'm' },
    { codigo: 'BX', nombre: 'Caja', simbolo: 'caja' },
    { codigo: 'PK', nombre: 'Paquete', simbolo: 'pq' },
    { codigo: 'DZN', nombre: 'Docena', simbolo: 'doc' },
    { codigo: 'CEN', nombre: 'Ciento', simbolo: 'cto' },
    { codigo: 'GLL', nombre: 'Galón', simbolo: 'gal' },
    { codigo: 'TNE', nombre: 'Tonelada', simbolo: 't' },
    { codigo: 'HUR', nombre: 'Hora', simbolo: 'h' },
    { codigo: 'DAY', nombre: 'Día', simbolo: 'd' },
    { codigo: 'MON', nombre: 'Mes', simbolo: 'mes' },
    { codigo: 'SET', nombre: 'Juego', simbolo: 'jgo' },
    { codigo: 'PR', nombre: 'Par', simbolo: 'par' },
    { codigo: 'BO', nombre: 'Botella', simbolo: 'bot' },
    { codigo: 'BG', nombre: 'Bolsa', simbolo: 'bol' },
    { codigo: 'CA', nombre: 'Lata', simbolo: 'lata' },
    { codigo: 'BJ', nombre: 'Balde', simbolo: 'bal' },
    { codigo: 'SA', nombre: 'Saco', simbolo: 'saco' },
    { codigo: 'KT', nombre: 'Kit', simbolo: 'kit' },
]);

const TIPOS_DOC_IDENTIDAD = Object.freeze([
    { codigo: '0', nombre: 'Sin documento' },
    { codigo: '1', nombre: 'DNI' },
    { codigo: '4', nombre: 'Carnet de extranjería' },
    { codigo: '6', nombre: 'RUC' },
    { codigo: '7', nombre: 'Pasaporte' },
    { codigo: 'A', nombre: 'Cédula diplomática' },
    { codigo: 'B', nombre: 'Documento identidad país residencia' },
    { codigo: 'C', nombre: 'TIN' },
    { codigo: 'D', nombre: 'IN' },
    { codigo: 'E', nombre: 'TAM' },
    { codigo: 'F', nombre: 'PTP' },
]);

const REGIMENES = Object.freeze(['NRUS', 'RER', 'RMT', 'RG']);
const MODOS_ENVIO = Object.freeze(['firmar', 'enviar', 'guardar']);

module.exports = { UNIDADES_SUNAT, TIPOS_DOC_IDENTIDAD, REGIMENES, MODOS_ENVIO };
