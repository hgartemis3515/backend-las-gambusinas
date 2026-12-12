/**
 * Escribe la matriz de disposición de las 2212 filas.
 * node scripts/generarListaReglasSunat.js
 */
const path = require('path');
const { clasificarExcel, guardarMatriz } = require('../src/facturacion/services/matrizReglasSunat');

const XLSX_PATH = path.resolve(__dirname, '../../Reglas de validación - actualizado al 26.08.2026.xlsx');
const OUT = path.resolve(__dirname, '../../Sistema de Facturacion/docs/matriz-reglas-sunat.json');

const matriz = clasificarExcel(XLSX_PATH);
guardarMatriz(OUT, matriz);
console.log(OUT);
console.log(matriz.filas.length, matriz.conteo);
