const path = require('path');
const { clasificarExcel, DISPOSICIONES } = require('../../src/facturacion/services/matrizReglasSunat');

const XLSX = path.resolve(__dirname, '../../../Reglas de validación - actualizado al 26.08.2026.xlsx');

describe('matriz de las 2212 reglas', () => {
    const matriz = clasificarExcel(XLSX);

    test('cuenta 1384 ERROR y 828 OBSERV', () => {
        expect(matriz.filas).toHaveLength(2212);
        expect(matriz.filas.filter((fila) => fila.retorno === 'ERROR')).toHaveLength(1384);
        expect(matriz.filas.filter((fila) => fila.retorno === 'OBSERV')).toHaveLength(828);
    });

    test('cada fila tiene una disposición y la suma cuadra', () => {
        const conteo = {};
        for (const fila of matriz.filas) {
            expect(DISPOSICIONES).toContain(fila.disposicion);
            if (fila.disposicion === 'no-aplica' || fila.disposicion === 'credito-diferido') {
                expect(fila.cita.length).toBeGreaterThan(8);
            }
            conteo[fila.disposicion] = (conteo[fila.disposicion] || 0) + 1;
        }
        expect(Object.values(conteo).reduce((a, b) => a + b, 0)).toBe(2212);
    });

    test('una fila de detracción no queda cubierta', () => {
        const det = matriz.filas.find((fila) => /detrac/i.test(`${fila.campo} ${fila.validacion}`));
        expect(det).toBeTruthy();
        expect(det.disposicion).toBe('no-aplica');
    });
});
