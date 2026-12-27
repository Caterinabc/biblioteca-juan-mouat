/**
 * Numeración de libros. Los números nunca se reutilizan: el último usado
 * queda guardado en Config (ultimo_numero_libro) y solo sube.
 */

/** Reparte el siguiente número a cada fila de Libros que tiene título pero no número. */
function asignarNumeros() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = abrirPlanilla();
    var hoja = ss.getSheetByName(PESTANAS.LIBROS);
    var filas = leerTabla(hoja);
    var cfg = leerConfig(ss);
    var maximo = Number(cfg.ultimo_numero_libro) || 0;
    var sinNumero = [];

    filas.forEach(function (f) {
      var n = Number(f.numero);
      if (f.numero !== '' && isFinite(n)) {
        if (n > maximo) maximo = n;
      } else if (String(f.titulo == null ? '' : f.titulo).trim()) {
        sinNumero.push(f);
      }
    });
    if (!sinNumero.length) return 0;

    var col = indiceColumnas(hoja).numero;
    sinNumero.forEach(function (f) {
      maximo++;
      // Se escribe solo la celda del número: no se pisa nada más de la fila.
      hoja.getRange(f._fila, col).setValue(maximo);
    });
    guardarConfig(ss, 'ultimo_numero_libro', maximo);
    return sinNumero.length;
  } finally {
    lock.releaseLock();
  }
}

/** Disparador instalable: se ejecuta cuando alguien edita o pega en la planilla. */
function alEditarLibros(e) {
  if (!e || !e.range) return;
  if (e.range.getSheet().getName() !== PESTANAS.LIBROS) return;
  asignarNumeros();
}
