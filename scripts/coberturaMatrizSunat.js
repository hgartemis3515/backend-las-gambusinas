/**
 * Clasifica cada fila cubierta de la matriz SUNAT según evidencia en código.
 * node scripts/coberturaMatrizSunat.js [--estricto]
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const MATRIZ = path.resolve(RAIZ, '../Sistema de Facturacion/docs/matriz-reglas-sunat.json');
const VALIDADOR = path.join(RAIZ, 'src/facturacion/services/validarXmlSalon.js');
const PRUEBAS = path.join(RAIZ, 'tests/facturacion');
const EXCEPCIONES = path.join(__dirname, 'coberturaMatrizSunat.construccion.json');
const SALIDA = path.join(RAIZ, 'uploads/sunat-cobertura');
const CLASES = ['probada', 'validador', 'construccion', 'sin-evidencia'];

function extraerCodigosEmitidos(fuente) {
    const texto = String(fuente || '');
    const set = new Set();
    const recoger = (fragmento) => {
        for (const hallado of String(fragmento).matchAll(/['"`](\d{4})['"`]/g)) set.add(hallado[1]);
    };
    for (const hallado of texto.matchAll(/\bcodigo\s*:\s*([^,}\n;]+)/g)) recoger(hallado[1]);
    for (const hallado of texto.matchAll(/\b(?:this\.)?codigo\s*=\s*([^;\n]+)/g)) recoger(hallado[1]);
    return set;
}

function apareceEnPruebas(codigo, fuentesPrueba) {
    const re = new RegExp(`(?<!\\d)${codigo}(?!\\d)`);
    return fuentesPrueba.some((fuente) => re.test(String(fuente)));
}

function clasificarFilas({ matriz, fuenteValidador, fuentesPrueba, excepciones }) {
    const emitidos = extraerCodigosEmitidos(fuenteValidador);
    const excep = excepciones && typeof excepciones === 'object' ? excepciones : {};
    const filas = [];
    for (const fila of matriz.filas || []) {
        if (fila.disposicion !== 'cubierta') continue;
        const codigo = String(fila.codigo || '');
        const enValidador = emitidos.has(codigo);
        const enPrueba = apareceEnPruebas(codigo, fuentesPrueba || []);
        let clase = 'sin-evidencia';
        if (enValidador && enPrueba) clase = 'probada';
        else if (enValidador) clase = 'validador';
        else if (Object.prototype.hasOwnProperty.call(excep, codigo)) clase = 'construccion';
        filas.push({ ...fila, clase });
    }
    return filas;
}

function contarPor(filas, clave) {
    const mapa = {};
    for (const fila of filas) {
        const id = fila[clave];
        if (!mapa[id]) mapa[id] = Object.fromEntries(CLASES.map((c) => [c, 0]));
        mapa[id][fila.clase] += 1;
        mapa[id].total = (mapa[id].total || 0) + 1;
    }
    return mapa;
}

function conteoClases(filas) {
    const conteo = Object.fromEntries(CLASES.map((c) => [c, 0]));
    for (const fila of filas) conteo[fila.clase] += 1;
    conteo.total = filas.length;
    return conteo;
}

function tablaClases(conteo) {
    const lineas = ['Clase            Cantidad'];
    for (const clase of CLASES) lineas.push(`${clase.padEnd(16)} ${String(conteo[clase]).padStart(8)}`);
    lineas.push(`${'total'.padEnd(16)} ${String(conteo.total).padStart(8)}`);
    return lineas.join('\n');
}

function tablaHojas(porHoja) {
    const cab = `${'Hoja'.padEnd(24)} ${CLASES.map((c) => c.padStart(14)).join(' ')} ${'total'.padStart(8)}`;
    const lineas = [cab];
    for (const hoja of Object.keys(porHoja).sort()) {
        const n = porHoja[hoja];
        lineas.push(`${hoja.padEnd(24)} ${CLASES.map((c) => String(n[c]).padStart(14)).join(' ')} ${String(n.total).padStart(8)}`);
    }
    return lineas.join('\n');
}

function markdown(filas, conteo, porHoja) {
    const lineas = [
        '# Cobertura de la matriz SUNAT',
        '',
        `Total cubierta: ${conteo.total}`,
        '',
        '## Por clase',
        '',
        '| Clase | Cantidad |',
        '|---|---:|',
        ...CLASES.map((c) => `| ${c} | ${conteo[c]} |`),
        `| total | ${conteo.total} |`,
        '',
        '## Por hoja',
        '',
        `| Hoja | ${CLASES.join(' | ')} | total |`,
        `|---|${CLASES.map(() => '---:').join('|')}|---:|`,
        ...Object.keys(porHoja).sort().map((hoja) => {
            const n = porHoja[hoja];
            return `| ${hoja} | ${CLASES.map((c) => n[c]).join(' | ')} | ${n.total} |`;
        }),
        '',
        '## Reglas',
        '',
        '| Hoja | Código | Campo | Clase |',
        '|---|---|---|---|',
        ...filas.map((f) => `| ${f.hoja} | ${f.codigo} | ${String(f.campo || '').replace(/\|/g, '/')} | ${f.clase} |`),
        '',
    ];
    return lineas.join('\n');
}

function leerArg(argv, nombre, defecto) {
    const i = argv.indexOf(nombre);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : defecto;
}

function leerPruebas(dir) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
        .filter((nombre) => nombre.endsWith('.test.js'))
        .map((nombre) => fs.readFileSync(path.join(dir, nombre), 'utf8'));
}

function leerExcepciones(ruta) {
    if (!fs.existsSync(ruta)) return {};
    return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

function ejecutar(argv = process.argv.slice(2)) {
    const estricto = argv.includes('--estricto');
    const rutaMatriz = leerArg(argv, '--matriz', MATRIZ);
    const rutaValidador = leerArg(argv, '--validador', VALIDADOR);
    const dirPruebas = leerArg(argv, '--pruebas', PRUEBAS);
    const rutaExcep = leerArg(argv, '--excepciones', EXCEPCIONES);
    const dirSalida = leerArg(argv, '--salida', SALIDA);

    const matriz = JSON.parse(fs.readFileSync(rutaMatriz, 'utf8'));
    const filas = clasificarFilas({
        matriz,
        fuenteValidador: fs.readFileSync(rutaValidador, 'utf8'),
        fuentesPrueba: leerPruebas(dirPruebas),
        excepciones: leerExcepciones(rutaExcep),
    });
    const conteo = conteoClases(filas);
    const porHoja = contarPor(filas, 'hoja');
    const informe = { total: filas.length, conteo, porHoja, filas };

    fs.mkdirSync(dirSalida, { recursive: true });
    fs.writeFileSync(path.join(dirSalida, 'cobertura.json'), `${JSON.stringify(informe, null, 2)}\n`);
    fs.writeFileSync(path.join(dirSalida, 'cobertura.md'), markdown(filas, conteo, porHoja));

    const texto = `${tablaClases(conteo)}\n\n${tablaHojas(porHoja)}\n`;
    process.stdout.write(texto);

    if (estricto && conteo['sin-evidencia'] > 0) return 1;
    return 0;
}

if (require.main === module) {
    process.exitCode = ejecutar();
}

module.exports = {
    extraerCodigosEmitidos,
    clasificarFilas,
    ejecutar,
    CLASES,
};
