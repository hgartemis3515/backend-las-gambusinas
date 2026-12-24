const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { clasificarFilas, extraerCodigosEmitidos } = require('../../scripts/coberturaMatrizSunat');

const SCRIPT = path.resolve(__dirname, '../../scripts/coberturaMatrizSunat.js');

const MATRIZ = {
    total: 6,
    conteo: { cubierta: 5, 'no-aplica': 1 },
    filas: [
        { hoja: 'Factura2_0', campo: 'UBL', tag: '', validacion: '', retorno: 'ERROR', codigo: '9001', mensaje: '', disposicion: 'cubierta', cita: 'validarXmlSalon' },
        { hoja: 'Factura2_0', campo: 'ID', tag: '', validacion: '', retorno: 'ERROR', codigo: '9002', mensaje: '', disposicion: 'cubierta', cita: 'validarXmlSalon' },
        { hoja: 'Boleta2_0', campo: 'Serie', tag: '', validacion: '', retorno: 'ERROR', codigo: '9003', mensaje: '', disposicion: 'cubierta', cita: 'validarXmlSalon' },
        { hoja: 'Boleta2_0', campo: 'RUC', tag: '', validacion: '', retorno: 'ERROR', codigo: '9004', mensaje: '', disposicion: 'cubierta', cita: 'validarXmlSalon' },
        { hoja: 'Firma', campo: 'Hash', tag: '', validacion: '', retorno: 'ERROR', codigo: '9005', mensaje: '', disposicion: 'cubierta', cita: 'validarXmlSalon' },
        { hoja: 'General', campo: 'ZIP', tag: '', validacion: '', retorno: 'ERROR', codigo: '9001', mensaje: '', disposicion: 'no-aplica', cita: 'zip' },
    ],
};

const VALIDADOR = `
errores.push({ codigo: '9001', mensaje: 'sin prueba' });
errores.push({ codigo: flag ? '9002' : '9006', mensaje: 'ternario' });
this.codigo = errores[0]?.codigo || '9005';
`;

const PRUEBA = "expect(() => validar()).toThrow(/9002/);";

let carpeta;

beforeEach(() => {
    carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'cobertura-sunat-'));
});

afterEach(() => {
    fs.rmSync(carpeta, { recursive: true, force: true });
});

function escribirFuentes({ excepciones = {}, prueba = PRUEBA } = {}) {
    const matriz = path.join(carpeta, 'matriz.json');
    const validador = path.join(carpeta, 'validarXmlSalon.js');
    const pruebas = path.join(carpeta, 'pruebas');
    const excep = path.join(carpeta, 'excepciones.json');
    const salida = path.join(carpeta, 'salida');
    fs.writeFileSync(matriz, JSON.stringify(MATRIZ));
    fs.writeFileSync(validador, VALIDADOR);
    fs.mkdirSync(pruebas);
    fs.writeFileSync(path.join(pruebas, 'ejemplo.test.js'), prueba);
    fs.writeFileSync(excep, JSON.stringify(excepciones));
    return { matriz, validador, pruebas, excep, salida };
}

function correr(args) {
    return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
}

test('extrae codigo emitido y literal equivalente en ternario', () => {
    const codigos = extraerCodigosEmitidos(VALIDADOR);
    expect(codigos.has('9001')).toBe(true);
    expect(codigos.has('9002')).toBe(true);
    expect(codigos.has('9006')).toBe(true);
    expect(codigos.has('9005')).toBe(true);
    expect(codigos.has('9004')).toBe(false);
});

test('clasifica las cuatro clases y omite filas que no son cubierta', () => {
    const filas = clasificarFilas({
        matriz: MATRIZ,
        fuenteValidador: VALIDADOR,
        fuentesPrueba: [PRUEBA],
        excepciones: { 9003: 'ublBuilder.js:10 — la serie del salón siempre sale bien' },
    });
    expect(filas.map((f) => `${f.codigo}:${f.clase}`)).toEqual([
        '9001:validador',
        '9002:probada',
        '9003:construccion',
        '9004:sin-evidencia',
        '9005:validador',
    ]);
});

test('el archivo de excepciones convierte sin-evidencia en construccion', () => {
    const filas = clasificarFilas({
        matriz: MATRIZ,
        fuenteValidador: VALIDADOR,
        fuentesPrueba: [PRUEBA],
        excepciones: {
            9003: 'ublBuilder.js:10 — la serie del salón siempre sale bien',
            9004: 'ublBuilder.js:20 — el RUC siempre sale bien',
        },
    });
    expect(filas.find((f) => f.codigo === '9004').clase).toBe('construccion');
    expect(filas.find((f) => f.codigo === '9003').clase).toBe('construccion');
});

test('el CLI escribe json y md, imprime tablas y sale 0 aunque haya sin-evidencia', () => {
    const fuentes = escribirFuentes();
    const r = correr([
        '--matriz', fuentes.matriz,
        '--validador', fuentes.validador,
        '--pruebas', fuentes.pruebas,
        '--excepciones', fuentes.excep,
        '--salida', fuentes.salida,
    ]);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/validador/);
    expect(r.stdout).toMatch(/probada/);
    expect(r.stdout).toMatch(/sin-evidencia/);
    expect(r.stdout).toMatch(/Factura2_0/);
    expect(r.stdout).toMatch(/Boleta2_0/);
    const json = JSON.parse(fs.readFileSync(path.join(fuentes.salida, 'cobertura.json'), 'utf8'));
    expect(json.filas).toHaveLength(5);
    expect(fs.readFileSync(path.join(fuentes.salida, 'cobertura.md'), 'utf8')).toMatch(/9004/);
});

test('--estricto sale 1 si queda alguna sin-evidencia', () => {
    const fuentes = escribirFuentes();
    const r = correr([
        '--estricto',
        '--matriz', fuentes.matriz,
        '--validador', fuentes.validador,
        '--pruebas', fuentes.pruebas,
        '--excepciones', fuentes.excep,
        '--salida', fuentes.salida,
    ]);
    expect(r.status).toBe(1);
});

test('--estricto sale 0 cuando las excepciones cubren el resto', () => {
    const fuentes = escribirFuentes({
        excepciones: {
            9003: 'ublBuilder.js:10 — la serie del salón siempre sale bien',
            9004: 'ublBuilder.js:20 — el RUC siempre sale bien',
        },
    });
    const r = correr([
        '--estricto',
        '--matriz', fuentes.matriz,
        '--validador', fuentes.validador,
        '--pruebas', fuentes.pruebas,
        '--excepciones', fuentes.excep,
        '--salida', fuentes.salida,
    ]);
    expect(r.status).toBe(0);
});
