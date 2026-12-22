const MENSAJE_RESERVA_SOLO_ADMIN = 'Solo un administrador puede editar o eliminar una comanda de reserva.';

function comandaEsDeReserva(comanda) {
    if (!comanda) return false;
    return comanda.origenCreacion === 'reserva'
        || !!comanda.origenReserva
        || comanda.programadaPorReserva === true;
}

function sourceAppDe(req) {
    return String(req.body?.sourceApp || req.headers?.['x-source-app'] || '').toLowerCase();
}

/**
 * Mozos no editan ni eliminan comandas de reserva.
 * Admin (JWT rol admin, dashboard) y cocina conservan su flujo.
 * @returns {boolean} true si ya respondió 403
 */
function rechazarSiMozoTocaReserva(req, res, comanda, resolverForzarAdmin) {
    const lista = Array.isArray(comanda) ? comanda : [comanda];
    if (!lista.some(comandaEsDeReserva)) return false;
    if (typeof resolverForzarAdmin === 'function' && resolverForzarAdmin(req)) return false;
    if (sourceAppDe(req) === 'cocina') return false;
    res.status(403).json({ message: MENSAJE_RESERVA_SOLO_ADMIN });
    return true;
}

module.exports = {
    MENSAJE_RESERVA_SOLO_ADMIN,
    comandaEsDeReserva,
    rechazarSiMozoTocaReserva,
};
