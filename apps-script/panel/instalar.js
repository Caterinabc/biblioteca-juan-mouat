/**
 * Instalación de la planilla. Se ejecuta desde el editor de Apps Script
 * (función "instalar"). Se puede ejecutar todas las veces que haga falta:
 * nunca duplica ni borra datos.
 */

// Pestañas donde puede estar el catálogo original que se importa la primera vez.
var PESTANAS_ORIGEN = ['Sheet1', 'Hoja 1', 'Hoja1'];

// Nombres de columnas del catálogo original -> columnas de Libros.
var COLUMNAS_ORIGEN = {
  numero: 'numero',
  tema: 'categoria',
  'autor o autores': 'autor',
  titulo: 'titulo',
  editorial: 'editorial',
  ano: 'anio',
  'tipo de documento': 'tipo',
  'isbn / issn': 'isbn',
};

function instalar() {
  var ss = abrirPlanilla();
  var informe = [];

  ss.setSpreadsheetTimeZone(ZONA);

  Object.keys(ESQUEMA).forEach(function (nombre) {
    asegurarHoja_(ss, nombre, informe);
  });
  asegurarConfig_(ss, informe);
  importarLibrosDesdeOrigen_(ss, informe);
  asegurarDisparador_(ss, informe);

  var cfg = leerConfig(ss);
  if (!String(cfg.correo_avisos || '').trim()) {
    informe.push('PENDIENTE: escribe el correo de avisos en la pestaña Config (clave correo_avisos).');
  }
  Logger.log(informe.join('\n'));
  return informe;
}

function asegurarHoja_(ss, nombre, informe) {
  var columnas = ESQUEMA[nombre];
  var hoja = ss.getSheetByName(nombre);
  if (!hoja) {
    hoja = ss.insertSheet(nombre);
    informe.push('Pestaña creada: ' + nombre);
  }

  // Encabezados: se escriben los que faltan, sin tocar los existentes.
  var existentes = indiceColumnas(hoja);
  var siguiente = hoja.getLastColumn() + 1;
  columnas.forEach(function (c) {
    if (!existentes[c[0]]) {
      hoja.getRange(1, siguiente).setValue(c[0]);
      existentes[c[0]] = siguiente;
      siguiente++;
      informe.push('Columna agregada: ' + nombre + '.' + c[0]);
    }
  });
  hoja.getRange(1, 1, 1, hoja.getLastColumn()).setFontWeight('bold');
  hoja.setFrozenRows(1);

  // Formatos (los números de libro y de ID quedan como números; ISBN y teléfonos, como texto).
  var filas = Math.max(hoja.getMaxRows() - 1, 1);
  columnas.forEach(function (c) {
    hoja.getRange(2, existentes[c[0]], filas, 1).setNumberFormat(FORMATOS[c[1]]);
  });

  // Listas desplegables.
  var listas = LISTAS[nombre] || {};
  Object.keys(listas).forEach(function (col) {
    var regla = SpreadsheetApp.newDataValidation()
      .requireValueInList(listas[col], true)
      .setAllowInvalid(true)
      .build();
    hoja.getRange(2, existentes[col], filas, 1).setDataValidation(regla);
  });
}

function asegurarConfig_(ss, informe) {
  var hoja = ss.getSheetByName(PESTANAS.CONFIG);
  if (!hoja) {
    hoja = ss.insertSheet(PESTANAS.CONFIG);
    informe.push('Pestaña creada: ' + PESTANAS.CONFIG);
  }
  var enc = indiceColumnas(hoja);
  ['clave', 'valor', 'ayuda'].forEach(function (nombre) {
    if (!enc[nombre]) hoja.getRange(1, hoja.getLastColumn() + 1).setValue(nombre);
  });
  hoja.getRange(1, 1, 1, hoja.getLastColumn()).setFontWeight('bold');
  hoja.setFrozenRows(1);

  var cols = indiceColumnas(hoja);
  var presentes = {};
  leerTabla(hoja).forEach(function (f) { presentes[String(f.clave).trim()] = true; });
  var faltan = CONFIG_BASE.filter(function (c) { return !presentes[c[0]]; });
  if (!faltan.length) return;

  var inicio = hoja.getLastRow() + 1;
  faltan.forEach(function (c, i) {
    hoja.getRange(inicio + i, cols.clave).setValue(c[0]);
    hoja.getRange(inicio + i, cols.valor).setValue(c[1]);
    hoja.getRange(inicio + i, cols.ayuda).setValue(c[2]);
    informe.push('Config agregada: ' + c[0]);
  });
}

/**
 * Primera instalación: copia el catálogo de la pestaña original (Sheet1) a Libros,
 * respetando sus números. Solo si Libros está vacía. No toca ni borra la original.
 */
function importarLibrosDesdeOrigen_(ss, informe) {
  var libros = ss.getSheetByName(PESTANAS.LIBROS);
  var existentes = leerTabla(libros);
  if (existentes.length) {
    informe.push('Libros ya tiene ' + existentes.length + ' filas: no se importa nada.');
    return;
  }
  var origen = null;
  for (var i = 0; i < PESTANAS_ORIGEN.length && !origen; i++) {
    origen = ss.getSheetByName(PESTANAS_ORIGEN[i]);
  }
  if (!origen || origen.getLastRow() < 2) {
    informe.push('No hay pestaña de origen (' + PESTANAS_ORIGEN.join(', ') + '): Libros queda vacía.');
    return;
  }

  var datos = origen.getRange(1, 1, origen.getLastRow(), origen.getLastColumn()).getValues();
  var enc = {};
  datos[0].forEach(function (c, i) {
    var clave = normalizarBusqueda(c);
    if (COLUMNAS_ORIGEN[clave] && !(COLUMNAS_ORIGEN[clave] in enc)) enc[COLUMNAS_ORIGEN[clave]] = i;
  });
  ['numero', 'titulo', 'categoria'].forEach(function (obligatoria) {
    if (!(obligatoria in enc)) {
      throw new Error('La pestaña ' + origen.getName() + ' no tiene la columna necesaria: ' + obligatoria);
    }
  });

  var columnas = ESQUEMA.Libros.map(function (c) { return c[0]; });
  var vistos = {};
  var filas = [];
  var maximo = 0;
  var omitidas = 0;
  var neutralizadas = 0;

  for (var r = 1; r < datos.length; r++) {
    var fila = datos[r];
    var numero = Number(fila[enc.numero]);
    var titulo = String(fila[enc.titulo] == null ? '' : fila[enc.titulo]).trim();
    // Las filas de leyenda o notas del final no tienen número de libro: se ignoran.
    if (!isFinite(numero) || numero < 1 || Math.floor(numero) !== numero || !titulo) {
      if (String(fila[enc.numero]).trim() !== '' || titulo) omitidas++;
      continue;
    }
    if (vistos[numero]) { omitidas++; continue; }
    vistos[numero] = true;
    if (numero > maximo) maximo = numero;

    var salida = columnas.map(function (col) {
      if (col === 'numero') return numero;
      if (col === 'anunciado') return 'si';
      if (!(col in enc)) return '';
      var original = String(fila[enc[col]] == null ? '' : fila[enc[col]]).trim();
      var limpio = limpiarTexto(original, 1000);
      if (limpio !== original) neutralizadas++;
      return limpio;
    });
    filas.push(salida);
  }

  if (!filas.length) {
    informe.push('La pestaña ' + origen.getName() + ' no tiene libros con número.');
    return;
  }

  // Los números quedan en orden; el formato de texto ya está puesto en las columnas.
  filas.sort(function (a, b) { return a[0] - b[0]; });
  libros.getRange(2, 1, filas.length, columnas.length).setValues(filas);
  guardarConfig(ss, 'ultimo_numero_libro', maximo);

  informe.push('Libros importados desde ' + origen.getName() + ': ' + filas.length +
    ' (marcados como ya anunciados). Último número: ' + maximo + '.');
  if (omitidas) informe.push('Filas omitidas (sin número, sin título o repetidas): ' + omitidas + '.');
  if (neutralizadas) informe.push('Textos que empezaban con = + - @ y se protegieron: ' + neutralizadas + '.');
}

function asegurarDisparador_(ss, informe) {
  var ya = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === 'alEditarLibros';
  });
  if (ya) return;
  ScriptApp.newTrigger('alEditarLibros').forSpreadsheet(ss).onEdit().create();
  informe.push('Disparador creado: numera solo los libros nuevos pegados en Libros.');
}
