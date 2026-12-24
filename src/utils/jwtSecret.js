/**
 * JWT_SECRET obligatorio. Sin él no hay sesiones firmadas.
 * @module utils/jwtSecret
 */

function exigirJwtSecret() {
    const secreto = process.env.JWT_SECRET;
    if (secreto == null || String(secreto).trim() === '') {
        const err = new Error('Falta JWT_SECRET: defina la variable de entorno antes de arrancar el servidor');
        err.codigo = 'JWT_SECRET_AUSENTE';
        throw err;
    }
    return String(secreto);
}

function abortarSiFaltaJwt() {
    try {
        return exigirJwtSecret();
    } catch (err) {
        console.error(err.message);
        process.exit(1);
    }
}

module.exports = { exigirJwtSecret, abortarSiFaltaJwt };
