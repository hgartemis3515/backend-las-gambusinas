const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../public/comandas.html'), 'utf8');

describe('tabla de comandas: columna ID/Grupo', () => {
  test('la celda ID/Grupo no fuerza nowrap y limita el ancho', () => {
    expect(html.includes('max-width: 17.5rem')).toBe(true);
    expect(html.includes('<td class="cmd-col-id px-3 py-2.5 align-top">')).toBe(true);
    expect(html.includes('<!-- ID / Grupo -->\n <td class="px-3 py-2.5 align-top whitespace-nowrap">')).toBe(false);
  });

  test('las etiquetas del grupo se acomodan en varias líneas', () => {
    expect(html.includes('flex-wrap: wrap')).toBe(true);
    expect(html.includes('class="cmd-grupo-etiquetas text-white font-bold text-sm leading-snug"')).toBe(true);
    expect(html.includes('class="cmd-grupo-toggle"')).toBe(true);
  });
});
