const mongoose = require('mongoose');

test('T1-04 una ficha sin ruc no serializa ruc vacio', () => {
    const Mozos = jest.requireActual('../../src/database/models/mozos.model');
    const doc = new Mozos({ name: 'Ana', DNI: 1, phoneNumber: 1 });
    const json = doc.toJSON();
    expect(json.ruc).toBeUndefined();
});

test('S7 crearMozo no graba el ruc que llega en el body', async () => {
    jest.resetModules();
    const creado = [];
    jest.doMock('../../src/database/models/mozos.model', () => ({
        create: async (data) => { creado.push({ ...data }); return data; },
        find: async () => creado,
    }));
    jest.doMock('../../src/utils/jsonSync', () => ({ syncJsonFile: async () => {} }));
    const { crearMozo } = require('../../src/repository/mozos.repository');
    await crearMozo({ name: 'Ana', DNI: 1, phoneNumber: 1, ruc: '20100000001' });
    expect(creado[0].ruc).toBeUndefined();
});

afterAll(async () => {
    await mongoose.disconnect().catch(() => {});
});
