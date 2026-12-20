'use strict';

/**
 * Exporta todos los datos de Inventario Tabla 2 a una carpeta JSON
 * lista para comprimir e importar en otra PC.
 *
 * Colecciones:
 * - inventario_mapas: t2-productos, t2-recetas, t2-proveedores, tablas (nombres)
 * - inventario_t2_movimientos: movimientos (ingresos/salidas/conteos/correcciones)
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const CLAVES_MAPA = ['t2-productos', 't2-recetas', 't2-proveedores', 'tablas'];

async function main() {
    const uri = process.env.DBLOCAL || 'mongodb://localhost:27017/lasgambusinas';
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const outDir = path.join(__dirname, '..', 'backups', `tabla2-${stamp}`);
    fs.mkdirSync(outDir, { recursive: true });

    await mongoose.connect(uri);
    const db = mongoose.connection.db;

    const mapas = await db.collection('inventario_mapas')
        .find({ clave: { $in: CLAVES_MAPA } })
        .toArray();
    const movimientos = await db.collection('inventario_t2_movimientos')
        .find({})
        .sort({ fecha: 1, _id: 1 })
        .toArray();

    const meta = {
        tipo: 'inventario-tabla2',
        version: 2,
        exportadoEn: new Date().toISOString(),
        base: db.databaseName,
        conteos: {
            mapas: mapas.length,
            productos: (mapas.find((d) => d.clave === 't2-productos')?.mapas || []).length,
            recetas: (mapas.find((d) => d.clave === 't2-recetas')?.mapas || []).length,
            movimientos: movimientos.length
        }
    };

    fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2));
    fs.writeFileSync(path.join(outDir, 'inventario_mapas.json'), JSON.stringify(mapas, null, 2));
    fs.writeFileSync(path.join(outDir, 'inventario_t2_movimientos.json'), JSON.stringify(movimientos, null, 2));
    fs.writeFileSync(path.join(outDir, 'IMPORTAR.txt'), [
        'Copia Inventario Tabla 2 — Las Gambusinas',
        '========================================',
        '',
        'Contenido:',
        '- meta.json',
        '- inventario_mapas.json   (t2-productos, t2-recetas, t2-proveedores, tablas/nombres)',
        '- inventario_t2_movimientos.json',
        '',
        'En la otra PC (backend con Mongo apuntando a su DB):',
        '1) Descomprimir esta carpeta en Backend-LasGambusinas/backups/',
        '2) Desde la raíz del backend:',
        '   node scripts/importar-tabla2.js backups/<esta-carpeta>',
        '',
        'El import reemplaza mapas t2-* / tablas y todos los movimientos T2.',
        ''
    ].join('\n'));

    console.log(JSON.stringify({ outDir, ...meta.conteos }, null, 2));
    await mongoose.disconnect();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
