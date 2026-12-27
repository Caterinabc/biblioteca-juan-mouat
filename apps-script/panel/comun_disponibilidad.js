// AUTOGENERADO desde apps-script/comun/disponibilidad.js. No lo edites aquí: edita el original y ejecuta "npm run apps:sync".
/**
 * Disponibilidad de copias. Fuente única: apps-script/comun/.
 *
 * - Son copias del mismo libro los registros con igual título, autor e ISBN.
 *   El ISSN solo no basta: lo comparten todos los números de una revista.
 * - Una copia está ocupada si tiene un préstamo sin devolver o una reserva pendiente.
 * - Una reserva vencida sigue pendiente hasta que el personal la cancele.
 */

function claveCopia(libro) {
  function n(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();
  }
  return [n(libro.titulo), n(libro.autor), n(libro.isbn)].join('|');
}

/**
 * Calcula el estado de cada grupo de copias.
 * Devuelve { claves: {numero: clave}, grupos: {clave: {copias:[numeros], libres:[numeros]}} }.
 */
function calcularDisponibilidad(libros, prestamos, reservas) {
  var ocupada = {};
  prestamos.forEach(function (p) {
    var n = Number(p.numero_libro);
    if (isFinite(n) && !aISO(p.fecha_devuelto)) ocupada[n] = true;
  });
  reservas.forEach(function (r) {
    var n = Number(r.numero_libro);
    if (isFinite(n) && String(r.estado).trim().toLowerCase() === 'pendiente') ocupada[n] = true;
  });

  var claves = {};
  var grupos = {};
  libros.forEach(function (l) {
    var n = Number(l.numero);
    if (l.numero === '' || !isFinite(n) || !String(l.titulo == null ? '' : l.titulo).trim()) return;
    var k = claveCopia(l);
    claves[n] = k;
    if (!grupos[k]) grupos[k] = { copias: [], libres: [] };
    grupos[k].copias.push(n);
    if (!ocupada[n]) grupos[k].libres.push(n);
  });
  Object.keys(grupos).forEach(function (k) {
    grupos[k].copias.sort(function (a, b) { return a - b; });
    grupos[k].libres.sort(function (a, b) { return a - b; });
  });
  return { claves: claves, grupos: grupos };
}

/** Copias de un libro: { total, disponibles, libres: [numeros] }. */
function infoCopias(disp, numero) {
  var k = disp.claves[numero];
  var g = k ? disp.grupos[k] : null;
  if (!g) return { total: 0, disponibles: 0, libres: [] };
  return { total: g.copias.length, disponibles: g.libres.length, libres: g.libres.slice() };
}
