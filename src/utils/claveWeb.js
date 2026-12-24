const crypto = require('crypto');

function hashClaveWeb(plana) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(String(plana), salt, 32).toString('hex');
    return `scrypt$${salt}$${hash}`;
}

function esHashScrypt(guardada) {
    const parts = String(guardada || '').split('$');
    return parts.length === 3
        && parts[0] === 'scrypt'
        && /^[0-9a-f]{32}$/i.test(parts[1])
        && /^[0-9a-f]{64}$/i.test(parts[2]);
}

function verificarClaveWeb(guardada, plana) {
    if (!guardada || plana == null) return false;
    const dada = String(plana);
    if (esHashScrypt(guardada)) {
        const parts = String(guardada).split('$');
        const computed = crypto.scryptSync(dada, parts[1].toLowerCase(), 32);
        const expected = Buffer.from(parts[2], 'hex');
        if (computed.length !== expected.length) return false;
        return crypto.timingSafeEqual(computed, expected);
    }
    return String(guardada) === dada;
}

module.exports = { hashClaveWeb, verificarClaveWeb, esHashScrypt };
