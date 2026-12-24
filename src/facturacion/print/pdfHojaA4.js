/**
 * Hoja A4 real del comprobante (595 x 842 pt).
 * @module facturacion/print/pdfHojaA4
 */

const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { datosTicket } = require('./vistaComprobante');

const ANCHO = 595;
const ALTO = 842;
const MARGEN = 40;
const CUERPO = ANCHO - MARGEN * 2;
const PIE_Y = ALTO - 56;

function nuevaPagina(doc) {
    doc.addPage({ size: [ANCHO, ALTO], margin: 0 });
    return MARGEN;
}

/**
 * @param {Object} comprobante
 * @returns {Promise<Buffer>}
 */
async function generarPdfHojaA4(comprobante) {
    const vista = datosTicket(comprobante);
    const qr = await QRCode.toBuffer(vista.qrTexto || vista.serie || 'cpe', { width: 180, margin: 0 });
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: [ANCHO, ALTO], margin: 0, autoFirstPage: true });
        const trozos = [];
        doc.on('data', (c) => trozos.push(c));
        doc.on('end', () => resolve(Buffer.concat(trozos)));
        doc.on('error', reject);
        let y = MARGEN;

        const asegurar = (alto) => {
            if (y + alto > PIE_Y) y = nuevaPagina(doc);
        };
        const texto = (str, size, bold, opts = {}) => {
            doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor('#000');
            const h = doc.heightOfString(String(str), { width: opts.width || CUERPO, align: opts.align || 'left' });
            asegurar(h + 2);
            doc.text(String(str), opts.x || MARGEN, y, { width: opts.width || CUERPO, align: opts.align || 'left' });
            y += h + 2;
        };

        for (const linea of vista.cabecera) texto(linea.texto, linea.bold ? 14 : 10, Boolean(linea.bold), { align: 'center' });
        y += 8;
        texto(vista.titulo, 13, true, { align: 'center' });
        texto(vista.serie, 12, true, { align: 'center' });
        y += 6;
        for (const f of vista.filas) texto(`${f.k} ${f.v}`, 10, false);
        y += 8;
        asegurar(18);
        doc.font('Helvetica-Bold').fontSize(9);
        doc.text('Cant.', MARGEN, y, { width: 40 });
        doc.text('Descripción', MARGEN + 44, y, { width: 280 });
        doc.text('Precio', MARGEN + 330, y, { width: 80, align: 'right' });
        doc.text('Importe', MARGEN + 414, y, { width: CUERPO - 414, align: 'right' });
        y += 16;
        doc.font('Helvetica').fontSize(9);
        for (const it of vista.items) {
            const h = Math.max(14, doc.heightOfString(it.desc, { width: 280 }) + 2);
            asegurar(h);
            doc.font('Helvetica').fontSize(9);
            doc.text(it.cant, MARGEN, y, { width: 40 });
            doc.text(it.desc, MARGEN + 44, y, { width: 280 });
            doc.text(it.precio, MARGEN + 330, y, { width: 80, align: 'right' });
            doc.text(it.importe, MARGEN + 414, y, { width: CUERPO - 414, align: 'right' });
            y += h;
        }
        y += 10;
        for (const t of vista.totalesFilas) texto(`${t.label} ${t.monto}`, t.fuerte ? 12 : 10, Boolean(t.fuerte), { align: 'right' });
        if (vista.letras) texto(vista.letras, 9, false);
        asegurar(110);
        doc.image(qr, MARGEN, y, { width: 90 });
        y += 98;
        for (const linea of vista.pie) texto(linea, 8, false);
        doc.end();
    });
}

module.exports = { generarPdfHojaA4, ANCHO, ALTO };
