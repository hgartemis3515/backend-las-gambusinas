/**
 * Prueba de duplicado del primer día real (paso 5 del plan): reenvía a producción
 * el XML firmado de una factura YA ACEPTADA, con el mismo nombre, para ver el 1033.
 * No toca la base ni el comprobante; solo imprime el código y guarda la respuesta aparte.
 * Uso (solo el encargado, con el .env de producción):
 *   npm run prueba:duplicado -- <ruta del XML firmado en uploads/cpe/<ruc>/> --confirmo-produccion
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { destinoProduccion } = require('../src/facturacion/services/configuracionFiscal');

const NOMBRE_FACTURA = /^\d{11}-01-F[A-Z0-9]{3}-\d{1,8}$/;

/** @param {{ argv: string[], env: NodeJS.ProcessEnv, crearSunat: () => { sendBill: Function }, existe?: Function, leer?: Function }} d */
async function reenviar({ argv, env, crearSunat, existe = fs.existsSync, leer = (r) => fs.readFileSync(r, 'utf8') }) {
    if (!argv.includes('--confirmo-produccion')) throw new Error('Falta --confirmo-produccion');
    if (!destinoProduccion(env)) throw new Error('Esta prueba solo tiene sentido en producción (el beta no compara duplicados)');
    const ruta = argv.find((a) => !a.startsWith('--'));
    if (!ruta || !existe(ruta)) throw new Error('Indique la ruta del XML firmado de una factura aceptada');
    const nombre = path.basename(ruta, '.xml');
    if (!NOMBRE_FACTURA.test(nombre)) throw new Error(`El archivo no es una factura del sistema: ${nombre}`);
    try {
        const cdr = await crearSunat().sendBill(nombre, leer(ruta));
        return { nombre, codigo: String(cdr.codigo), descripcion: cdr.descripcion || '' };
    } catch (error) {
        // SUNAT devuelve el duplicado como SOAP Fault: sendBill lanza con el código en error.codigo.
        return { nombre, codigo: String(error.codigo || 'ERROR'), descripcion: error.message };
    }
}

if (require.main === module) {
    const SunatDirecto = require('../src/facturacion/providers/sunatDirecto');
    reenviar({ argv: process.argv.slice(2), env: process.env, crearSunat: () => new SunatDirecto({ persistirLote: false }) })
        .then((r) => {
            const dir = path.join(process.cwd(), 'uploads', 'cpe', 'prueba-duplicado');
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, `${r.nombre}-${Date.now()}.json`), JSON.stringify(r, null, 2));
            console.log(`${r.nombre} → ${r.codigo} ${r.descripcion}`);
            console.log(r.codigo === '1033' ? '[OK] SUNAT detecta el duplicado' : '[REVISAR] Se esperaba 1033. Anótelo y no siga emitiendo.');
            process.exit(r.codigo === '1033' ? 0 : 1);
        })
        .catch((err) => {
            console.error(err.message);
            process.exit(1);
        });
}

module.exports = { reenviar };
