/**
 * Varias pantallas de cocina piden la misma lista a la vez.
 * Mientras esa lectura sigue en curso, las demás esperan el mismo resultado.
 * Al terminar no se guarda: la siguiente lectura vuelve a consultar.
 */

function crearCargadorListaCocina(cargar) {
  const enCurso = new Map();

  return function cargarListaCocina(fecha, incluirEntregadas) {
    const clave = `${fecha}|${incluirEntregadas ? 1 : 0}`;
    const existente = enCurso.get(clave);
    if (existente) return existente;

    const promesa = Promise.resolve()
      .then(() => cargar(fecha, incluirEntregadas === true))
      .then((data) => ({
        data,
        json: JSON.stringify(data)
      }))
      .finally(() => {
        if (enCurso.get(clave) === promesa) enCurso.delete(clave);
      });

    enCurso.set(clave, promesa);
    return promesa;
  };
}

const cargarListaCocinaCompartida = crearCargadorListaCocina((fecha, incluirEntregadas) => {
  const { listarComandaPorFechaEntregado } = require('../repository/comanda.repository');
  return listarComandaPorFechaEntregado(fecha, true, { incluirEntregadas });
});

module.exports = {
  crearCargadorListaCocina,
  cargarListaCocinaCompartida
};
