const SECRETOS_MOZO = ['passwordWeb', 'pinAcceso', 'pushToken', 'pushDeviceId'];

function mozoPublico(m) {
    if (!m || typeof m !== 'object') return m;
    const o = typeof m.toObject === 'function'
        ? m.toObject()
        : (typeof m.toJSON === 'function' ? m.toJSON() : { ...m });
    const pin = o.pinAcceso;
    for (const k of SECRETOS_MOZO) delete o[k];
    o.hasPinCocina = Boolean(String(pin || '').trim());
    return o;
}

function listaMozosPublica(lista) {
    return (Array.isArray(lista) ? lista : []).map(mozoPublico);
}

module.exports = { mozoPublico, listaMozosPublica, SECRETOS_MOZO };
