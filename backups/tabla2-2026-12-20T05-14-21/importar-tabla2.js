'use strict';

/**
 * Importa un dump de Inventario Tabla 2 creado con exportar-tabla2.js.
 * Reemplaza t2-productos, t2-recetas, t2-proveedores, tablas y todos los movimientos T2.
 *
 * Uso: node scripts/importar-tabla2.js backups/tabla2-YYYY-MM-DDTHH-MM-SS
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const MAPA_PROVEEDORES = 't2-proveedores';
const CLAVES_MAPA = ['t2-productos', 't2-recetas', MAPA_PROVEEDORES, 'tablas'];

async function main() {
    const dirArg = process.argv[2];
    if (!dirArg) {
        console.error('Uso: node scripts/importar-tabla2.js <carpeta-del-dump>');
        process.exit(1);
    }
    const dir = path.resolve(dirArg);
    const metaPath = path.join(dir, 'meta.json');
    const mapasPath = path.join(dir, 'inventario_mapas.json');
    const movsPath = path.join(dir, 'inventario_t2_movimientos.json');
    for (const p of [metaPath, mapasPath, movsPath]) {
        if (!fs.existsSync(p)) {
            console.error('Falta archivo:', p);
            process.exit(1);
        }
    }

    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (meta.tipo !== 'inventario-tabla2') {
        console.error('meta.json no es un dump de Tabla 2');
        process.exit(1);
    }
    const mapas = JSON.parse(fs.readFileSync(mapasPath, 'utf8'));
    const movimientos = JSON.parse(fs.readFileSync(movsPath, 'utf8'));

    const uri = process.env.DBLOCAL || 'mongodb://localhost:27017/lasgambusinas';
    await mongoose.connect(uri);
    const db = mongoose.connection.db;

    // Los respaldos antiguos sin el mapa no contienen información para reemplazarlo.
    const incluyeProveedores = meta.version >= 2 || mapas.some(({ clave }) => clave === MAPA_PROVEEDORES);
    const claves = incluyeProveedores ? CLAVES_MAPA : CLAVES_MAPA.filter((clave) => clave !== MAPA_PROVEEDORES);
    await db.collection('inventario_mapas').deleteMany({ clave: { $in: claves } });
    if (mapas.length) {
        const docs = mapas.map(({ _id, ...rest }) => rest);
        await db.collection('inventario_mapas').insertMany(docs);
    }

    await db.collection('inventario_t2_movimientos').deleteMany({});
    if (movimientos.length) {
        const docs = movimientos.map(({ _id, ...rest }) => ({
            ...rest,
            fecha: rest.fecha ? new Date(rest.fecha) : rest.fecha
        }));
        await db.collection('inventario_t2_movimientos').insertMany(docs);
    }

    console.log(JSON.stringify({
        importadoDesde: dir,
        mapas: mapas.length,
        movimientos: movimientos.length
    }, null, 2));
    await mongoose.disconnect();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
