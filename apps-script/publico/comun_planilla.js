// AUTOGENERADO desde apps-script/comun/planilla.js. No lo edites aquí: edita el original y ejecuta "npm run apps:sync".
/**
 * Acceso a la planilla. Fuente única: apps-script/comun/.
 * El ID de la planilla NO está en el código: vive en las propiedades del
 * proyecto (Configuración del proyecto > Propiedades de la secuencia de comandos).
 */

function abrirPlanilla() {
  var id = PropertiesService.getScriptProperties().getProperty('PLANILLA_ID');
  if (!id) {
    throw new Error(
      'Falta la propiedad PLANILLA_ID. Agrégala en Configuración del proyecto, ' +
      'Propiedades de la secuencia de comandos.'
    );
  }
  return SpreadsheetApp.openById(id);
}

/** Mapa nombre de columna -> número de columna (desde 1) según la fila 1. */
function indiceColumnas(hoja) {
  var n = hoja.getLastColumn();
  var mapa = {};
  if (n < 1) return mapa;
  var enc = hoja.getRange(1, 1, 1, n).getValues()[0];
  for (var i = 0; i < enc.length; i++) {
    var nombre = String(enc[i]).trim();
    if (nombre && !(nombre in mapa)) mapa[nombre] = i + 1;
  }
  return mapa;
}

/** Lee una pestaña como lista de objetos. Cada objeto trae _fila (número de fila real). */
function leerTabla(hoja) {
  var ultima = hoja.getLastRow();
  var cols = hoja.getLastColumn();
  if (ultima < 2 || cols < 1) return [];
  var datos = hoja.getRange(1, 1, ultima, cols).getValues();
  var enc = datos[0].map(function (c) { return String(c).trim(); });
  var filas = [];
  for (var r = 1; r < datos.length; r++) {
    var fila = datos[r];
    var vacia = true;
    for (var c = 0; c < fila.length; c++) {
      if (fila[c] !== '' && fila[c] !== null) { vacia = false; break; }
    }
    if (vacia) continue;
    var o = { _fila: r + 1 };
    for (var k = 0; k < enc.length; k++) {
      if (enc[k]) o[enc[k]] = fila[k];
    }
    filas.push(o);
  }
  return filas;
}

/** Config como objeto { clave: valor }. */
function leerConfig(ss) {
  var hoja = (ss || abrirPlanilla()).getSheetByName(PESTANAS.CONFIG);
  var cfg = {};
  if (!hoja) return cfg;
  leerTabla(hoja).forEach(function (f) { cfg[String(f.clave).trim()] = f.valor; });
  return cfg;
}

function configNumero(cfg, clave, porDefecto) {
  var n = Number(cfg[clave]);
  return isFinite(n) && n > 0 ? Math.floor(n) : porDefecto;
}

/** Cambia el valor de una clave de Config. Devuelve true si existía. */
function guardarConfig(ss, clave, valor) {
  var hoja = ss.getSheetByName(PESTANAS.CONFIG);
  var fila = leerTabla(hoja).filter(function (f) { return String(f.clave).trim() === clave; })[0];
  if (!fila) return false;
  var col = indiceColumnas(hoja).valor;
  hoja.getRange(fila._fila, col).setValue(valor);
  return true;
}

/**
 * Agrega una fila al final de una pestaña, ubicando cada valor por el nombre de su columna.
 * Una sola escritura. Los formatos (texto, fecha) vienen de las columnas ya preparadas por instalar().
 * Devuelve el número de fila.
 */
function agregarFila(hoja, valores) {
  var cols = indiceColumnas(hoja);
  var ancho = hoja.getLastColumn();
  var fila = Math.max(hoja.getLastRow(), 1) + 1;
  if (fila > hoja.getMaxRows()) hoja.insertRowsAfter(hoja.getMaxRows(), 200);
  var datos = [];
  for (var i = 0; i < ancho; i++) datos.push('');
  Object.keys(valores).forEach(function (nombre) {
    if (cols[nombre]) datos[cols[nombre] - 1] = valores[nombre];
  });
  hoja.getRange(fila, 1, 1, ancho).setValues([datos]);
  return fila;
}

function siguienteId(filas) {
  var m = 0;
  filas.forEach(function (f) {
    var n = Number(f.id);
    if (isFinite(n) && n > m) m = n;
  });
  return m + 1;
}
