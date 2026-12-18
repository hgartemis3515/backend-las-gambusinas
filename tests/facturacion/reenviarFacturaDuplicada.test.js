const { reenviar } = require('../../scripts/reenviarFacturaDuplicada');

const PROD = { SUNAT_AMBIENTE: 'produccion' };
const RUTA = 'uploads/cpe/20123456789/20123456789-01-F001-00000001.xml';
const base = (extra = {}) => ({
    argv: [RUTA, '--confirmo-produccion'],
    env: PROD,
    existe: () => true,
    leer: () => '<xml/>',
    crearSunat: () => ({ sendBill: async () => ({ codigo: '0' }) }),
    ...extra,
});

describe('reenviarFacturaDuplicada', () => {
    test('sin --confirmo-produccion no envía', async () => {
        const sendBill = jest.fn();
        await expect(reenviar(base({ argv: [RUTA], crearSunat: () => ({ sendBill }) }))).rejects.toThrow('--confirmo-produccion');
        expect(sendBill).not.toHaveBeenCalled();
    });

    test('en beta no envía', async () => {
        const sendBill = jest.fn();
        await expect(reenviar(base({ env: { SUNAT_AMBIENTE: 'beta' }, crearSunat: () => ({ sendBill }) }))).rejects.toThrow('producción');
        expect(sendBill).not.toHaveBeenCalled();
    });

    test('solo acepta facturas del sistema', async () => {
        await expect(reenviar(base({ argv: ['x/20123456789-03-B001-00000001.xml', '--confirmo-produccion'] }))).rejects.toThrow('no es una factura');
    });

    test('reenvía con el mismo nombre y devuelve el 1033 del SOAP Fault', async () => {
        const sendBill = jest.fn(async () => {
            const e = new Error('El comprobante fue registrado previamente con otros datos');
            e.codigo = '1033';
            throw e;
        });
        const r = await reenviar(base({ crearSunat: () => ({ sendBill }) }));
        expect(sendBill).toHaveBeenCalledWith('20123456789-01-F001-00000001', '<xml/>');
        expect(r.codigo).toBe('1033');
    });
});
