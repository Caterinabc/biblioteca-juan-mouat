// AUTOGENERADO desde apps-script/comun/correos.js. No lo edites aquí: edita el original y ejecuta "npm run apps:sync".
/**
 * Textos de los correos. Todos en un solo lugar para editarlos fácilmente.
 * Textos provisionales: se revisarán juntos antes de publicar.
 * Fuente única: apps-script/comun/.
 */

var NOMBRE_BIBLIOTECA = 'Biblioteca Juan Mouat';

function primerNombre(nombre) {
  return String(nombre || '').trim().split(/\s+/)[0] || '';
}

function correoReserva(d) {
  // d: { nombre, titulo, retirar_hasta (ISO), direccion, enlace_maps }
  return {
    asunto: 'Reserva confirmada: “' + d.titulo + '”',
    cuerpo:
      'Hola, ' + primerNombre(d.nombre) + ':\n\n' +
      'Reservaste “' + d.titulo + '”. Puedes retirarlo en la biblioteca hasta el ' + fechaLarga(d.retirar_hasta) + '.\n\n' +
      'Dónde: ' + d.direccion + '\n' +
      'Ver en Google Maps: ' + d.enlace_maps + '\n\n' +
      'Si no puedes venir, responde a este correo para cancelar la reserva.\n\n' +
      NOMBRE_BIBLIOTECA,
  };
}

function correoRecordatorio(d) {
  // d: { nombre, titulo, fecha_devolucion (ISO), atrasado }
  var linea = d.atrasado
    ? 'El plazo para devolver “' + d.titulo + '” venció el ' + fechaLarga(d.fecha_devolucion) + '. ¿Puedes traerlo esta semana?'
    : 'Te recordamos que “' + d.titulo + '” se devuelve el ' + fechaLarga(d.fecha_devolucion) + '.';
  return {
    asunto: 'Devolución de “' + d.titulo + '”',
    cuerpo:
      'Hola, ' + primerNombre(d.nombre) + ':\n\n' + linea + '\n\n' +
      'Si necesitas más tiempo, responde a este correo y vemos cómo extenderlo.\n\n' +
      NOMBRE_BIBLIOTECA,
  };
}

function correoNovedades(d) {
  // d: { libros: [{titulo, autor}], url_catalogo }
  var lista = d.libros.map(function (l) { return '• ' + l.titulo + ', de ' + l.autor; }).join('\n');
  return {
    asunto: 'Libros nuevos en la Biblioteca Juan Mouat',
    cuerpo:
      'Hola:\n\nLlegaron libros nuevos a la Biblioteca Juan Mouat:\n\n' + lista + '\n\n' +
      'Puedes verlos en el catálogo en línea: ' + d.url_catalogo + '\n' +
      'Si no quieres recibir más avisos, responde a este correo.\n\n' +
      NOMBRE_BIBLIOTECA,
  };
}

// Avisos para el personal (llegan a correo_avisos).
function correoAvisoReserva(d) {
  // d: { titulo, numero, nombre, correo, retirar_hasta }
  return {
    asunto: 'Nueva reserva: “' + d.titulo + '”',
    cuerpo:
      d.nombre + ' (' + d.correo + ') reservó “' + d.titulo + '” (copia n.º ' + d.numero + ').\n' +
      'Debe retirarla hasta el ' + fechaLarga(d.retirar_hasta) + '.\n\n' +
      'Se registra en el panel, pestaña Reservas.',
  };
}

function correoAvisoEspera(d) {
  // d: { titulo, correo }
  return {
    asunto: 'Nueva persona en espera: “' + d.titulo + '”',
    cuerpo:
      d.correo + ' pidió que le avisemos cuando vuelva “' + d.titulo + '”.\n\n' +
      'Se registra en el panel, pestaña En espera.',
  };
}
