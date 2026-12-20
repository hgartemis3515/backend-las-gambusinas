'use strict';

const mongoose = require('mongoose');
const path = require('node:path');
const inventario = require('../src/repository/inventarioTabla2.repository');
const { slugClave } = require('../src/utils/inventarioTabla2');
const mapasBackup = require('../backups/tabla2-2026-12-17T15-43-17/inventario_mapas.json');

const PRODUCTOS_TABI = [
    ['Arroz Faraón saco 50 kg', 'abarrotes', 'saco', 'x 50 kg'],
    ['Azúcar blanca', 'abarrotes'],
    ['Azúcar rubia', 'abarrotes'],
    ['Sal marina', 'abarrotes', 'kg', '1 kg'],
    ['Sal fina saco 25 kg', 'abarrotes', 'saco', 'x 25 kg (x 1 kg)'],
    ['Ajinomoto 1 kg', 'abarrotes', 'kg', '1 kg'],
    ['Galleta soda Gourmet', 'abarrotes', 'paq', 'x 12 paq x 0.250 g'],
    ['Leche Gloria tarro azul', 'abarrotes', 'und', 'x 24 und'],
    ['Leche Gloria caja bolsa azul', 'abarrotes', 'und', 'x 12 und'],
    ['Frejol canario', 'menestras'],
    ['Lenteja bebé', 'menestras'],
    ['Alverjita partida', 'menestras'],
    ['Trigo amarillo', 'menestras'],
    ['Trigo pelado (sopa)', 'menestras'],
    ['Morón (sopa)', 'menestras'],
    ['Quinua', 'menestras'],
    ['Carapulcra', 'menestras'],
    ['Garbanzo', 'menestras'],
    ['Mote cusqueño', 'menestras'],
    ['Chuño', 'menestras'],
    ['Maní entero', 'menestras'],
    ['Pasas', 'menestras'],
    ['Anís', 'menestras'],
    ['Pimienta', 'especias'],
    ['Comino', 'especias'],
    ['Ají panca', 'especias'],
    ['Paprika', 'especias'],
    ['Orégano entero', 'especias'],
    ['Orégano molido', 'especias']
].map(([nombre, familia, unidad = 'kg', presentacion = '']) => ({
    clave: slugClave(nombre), nombre, familia, unidad, presentacion, stockMinimo: 0
}));

async function sembrarProveedoresT2() {
    const productos = new Set((await inventario.leerProductosT2()).map(({ clave }) => clave));
    let agregados = 0;
    for (const producto of PRODUCTOS_TABI) {
        if (productos.has(producto.clave)) continue;
        try {
            await inventario.agregarProductoT2(producto);
            agregados += 1;
        } catch (error) {
            if (error.statusCode !== 409) throw error;
        }
    }

    const clavesVigentes = new Set((await inventario.leerProductosT2()).map(({ clave }) => clave));
    const clavesFuerza = mapasBackup.find(({ clave }) => clave === 't2-productos').mapas.map(({ clave }) => clave);
    const proveedores = await inventario.leerProveedoresT2();
    const conteos = [];
    for (const [nombre, clavesBase] of [
        ['Fuerza del Chino Market', clavesFuerza],
        ['Chino Market Tabi', PRODUCTOS_TABI.map(({ clave }) => clave)]
    ]) {
        const actual = proveedores.find((proveedor) => proveedor.nombre === nombre);
        const claves = [...new Set([...(actual?.claves || []), ...clavesBase.filter((clave) => clavesVigentes.has(clave))])];
        if (!actual) await inventario.crearProveedorT2({ nombre, claves });
        else if (claves.length !== actual.claves.length) await inventario.editarProveedorT2(actual.id, { claves });
        conteos.push({ nombre, claves: claves.length });
    }
    return { agregados, existentes: PRODUCTOS_TABI.length - agregados, proveedores: conteos };
}

async function main() {
    if (!process.env.DBLOCAL && !process.env.MONGODB_URI) {
        require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
    }
    const uri = process.env.DBLOCAL || process.env.MONGODB_URI;
    if (!uri) throw new Error('Define DBLOCAL o MONGODB_URI');
    try {
        await mongoose.connect(uri);
        const { agregados, existentes, proveedores } = await sembrarProveedoresT2();
        console.log(`Productos agregados: ${agregados}`);
        console.log(`Productos que ya existían: ${existentes}`);
        for (const { nombre, claves } of proveedores) console.log(`${nombre}: ${claves} claves`);
    } finally {
        await mongoose.disconnect();
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}

module.exports = { sembrarProveedoresT2 };
