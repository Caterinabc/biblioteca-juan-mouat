/**
 * API pública del catálogo. Corre como quien la publica y sin pedir inicio de sesión.
 *
 * Solo hay dos puertas: doGet (catálogo) y doPost (reservar y pedir aviso).
 * NUNCA devuelve nombres, correos, teléfonos ni quién tiene un libro.
 *
 * Los envíos (POST) llegan como texto con JSON (Content-Type text/plain) para evitar
 * la verificación previa de CORS, que Apps Script no responde.
 */

var LIMITE_POR_CORREO = 3;      // intentos por correo en la ventana
var LIMITE_GLOBAL = 40;         // intentos de todo el sitio en la ventana
var VENTANA_SEGUNDOS = 600;     // 10 minutos
var MAX_CUERPO = 4000;          // caracteres
var ESPERA_BLOQUEO_MS = 20000;
var CAMPO_TRAMPA = 'sitio_web'; // campo oculto del formulario: las personas lo dejan vacío

// ---------- Puertas de entrada ----------

function doGet() {
  return responder_(protegido_(catalogo_));
}

function doPost(e) {
  return responder_(protegido_(function () {
    var texto = e && e.postData && e.postData.contents ? String(e.postData.contents) : '';
    if (!texto || texto.length > MAX_CUERPO) return fallo_('datos_invalidos');
    var datos;
    try {
      datos = JSON.parse(texto);
    } catch (err) {
      return fallo_('datos_invalidos');
    }
    if (!datos || typeof datos !== 'object') return fallo_('datos_invalidos');
    if (datos.accion === 'reservar') return reservar_(datos);
    if (datos.accion === 'avisar') return avisar_(datos);
    return fallo_('datos_invalidos');
  }));
}

function responder_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fallo_(codigo) {
  return { ok: false, codigo: codigo };
}

/** Cualquier error inesperado se registra en el servidor y se responde sin detalles. */
function protegido_(fn) {
  try {
    return fn();
  } catch (err) {
    console.error(err && err.stack ? err.stack : String(err));
    return fallo_('error');
  }
}

// ---------- Catálogo ----------

function leerDatos_(ss) {
  return {
    libros: leerTabla(ss.getSheetByName(PESTANAS.LIBROS)),
    prestamos: leerTabla(ss.getSheetByName(PESTANAS.PRESTAMOS)),
    reservas: leerTabla(ss.getSheetByName(PESTANAS.RESERVAS)),
  };
}

function catalogo_() {
  var ss = abrirPlanilla();
  var d = leerDatos_(ss);
  var cfg = leerConfig(ss);
  var disp = calcularDisponibilidad(d.libros, d.prestamos, d.reservas);

  var libros = [];
  d.libros.forEach(function (l) {
    var numero = Number(l.numero);
    if (l.numero === '' || !isFinite(numero) || !String(l.titulo == null ? '' : l.titulo).trim()) return;
    var c = infoCopias(disp, numero);
    libros.push({
      numero: numero,
      titulo: String(l.titulo),
      autor: String(l.autor == null ? '' : l.autor),
      categoria: String(l.categoria == null ? '' : l.categoria),
      editorial: String(l.editorial == null ? '' : l.editorial),
      anio: String(l.anio == null ? '' : l.anio),
      tipo: String(l.tipo == null ? '' : l.tipo),
      isbn: String(l.isbn == null ? '' : l.isbn),
      copias: c.total,
      disponibles: c.disponibles,
    });
  });

  return {
    ok: true,
    // Solo datos de la biblioteca. Nunca el correo de avisos: puede ser personal.
    config: {
      dias_prestamo: configNumero(cfg, 'dias_prestamo', 30),
      dias_retiro: configNumero(cfg, 'dias_retiro', 5),
      direccion: textoConfig_(cfg.direccion, MARCADOR_DIRECCION),
      enlace_maps: textoConfig_(cfg.enlace_maps, MARCADOR_MAPS),
    },
    libros: libros,
  };
}

function textoConfig_(valor, marcador) {
  var s = String(valor == null ? '' : valor).trim();
  return s || marcador;
}

// ---------- Reservar ----------

function reservar_(d) {
  var numero = Number(d.numero);
  var nombre = limpiarTexto(d.nombre, 80);
  var correo = normalizarCorreo(d.correo);
  if (!isFinite(numero) || numero < 1 || Math.floor(numero) !== numero) return fallo_('datos_invalidos');
  if (nombre.length < 2 || !esCorreo(correo)) return fallo_('datos_invalidos');

  // Campo trampa: un bot lo llena. Se responde como si todo hubiera salido bien, sin guardar nada.
  if (String(d[CAMPO_TRAMPA] || '').trim()) return { ok: true, retirar_hasta: hoyISO(), correo_enviado: false };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(ESPERA_BLOQUEO_MS)) return fallo_('ocupado');
  try {
    if (!dentroDelLimite_(correo)) return fallo_('demasiados');

    var ss = abrirPlanilla();
    var datos = leerDatos_(ss);
    var cfg = leerConfig(ss);
    var libro = datos.libros.filter(function (l) { return Number(l.numero) === numero; })[0];
    if (!libro) return fallo_('no_encontrado');

    // La disponibilidad se vuelve a comprobar aquí, con el bloqueo tomado.
    var disp = calcularDisponibilidad(datos.libros, datos.prestamos, datos.reservas);
    var c = infoCopias(disp, numero);
    if (!c.disponibles) return fallo_('sin_copias');

    var clave = disp.claves[numero];
    var yaReservo = datos.reservas.some(function (r) {
      return String(r.estado).trim().toLowerCase() === 'pendiente' &&
        normalizarCorreo(r.correo) === correo && disp.claves[Number(r.numero_libro)] === clave;
    });
    if (yaReservo) return fallo_('repetido');

    var copia = c.libres.indexOf(numero) !== -1 ? numero : c.libres[0];
    var retirarHasta = sumarDias(hoyISO(), configNumero(cfg, 'dias_retiro', 5));
    var hoja = ss.getSheetByName(PESTANAS.RESERVAS);
    var fila = agregarFila(hoja, {
      id: siguienteId(datos.reservas),
      numero_libro: copia,
      correo: correo,
      nombre: nombre,
      fecha_reserva: new Date(),
      retirar_hasta: isoADate(retirarHasta),
      estado: 'pendiente',
      confirmacion_enviada: '',
    });

    registrarPersona_(ss, correo, nombre);
    registrarHistorial_(ss, 'Sitio web', 'Reserva de “' + libro.titulo + '” por ' + nombre + ' (copia ' + copia + ')');

    // Correos: si fallan, la reserva se mantiene y el panel lo marca.
    var respuesta = correoValido_(cfg.correo_avisos) ? String(cfg.correo_avisos).trim() : '';
    var texto = correoReserva({
      nombre: nombre,
      titulo: String(libro.titulo),
      retirar_hasta: retirarHasta,
      direccion: textoConfig_(cfg.direccion, MARCADOR_DIRECCION),
      enlace_maps: textoConfig_(cfg.enlace_maps, MARCADOR_MAPS),
    });
    var enviado = enviarCorreo_(correo, texto.asunto, texto.cuerpo, respuesta);
    var col = indiceColumnas(hoja).confirmacion_enviada;
    if (col) hoja.getRange(fila, col).setValue(enviado ? 'si' : 'no');

    if (respuesta) {
      var aviso = correoAvisoReserva({
        titulo: String(libro.titulo), numero: copia, nombre: nombre, correo: correo, retirar_hasta: retirarHasta,
      });
      enviarCorreo_(respuesta, aviso.asunto, aviso.cuerpo, '');
    }
    return { ok: true, retirar_hasta: retirarHasta, correo_enviado: enviado };
  } finally {
    lock.releaseLock();
  }
}

// ---------- Avísame cuando vuelva ----------

function avisar_(d) {
  var numero = Number(d.numero);
  var correo = normalizarCorreo(d.correo);
  if (!isFinite(numero) || numero < 1 || Math.floor(numero) !== numero) return fallo_('datos_invalidos');
  if (!esCorreo(correo)) return fallo_('datos_invalidos');
  if (String(d[CAMPO_TRAMPA] || '').trim()) return { ok: true };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(ESPERA_BLOQUEO_MS)) return fallo_('ocupado');
  try {
    if (!dentroDelLimite_(correo)) return fallo_('demasiados');

    var ss = abrirPlanilla();
    var datos = leerDatos_(ss);
    var cfg = leerConfig(ss);
    var libro = datos.libros.filter(function (l) { return Number(l.numero) === numero; })[0];
    if (!libro) return fallo_('no_encontrado');

    var disp = calcularDisponibilidad(datos.libros, datos.prestamos, datos.reservas);
    // "Avísame" existe solo cuando no queda ninguna copia.
    if (infoCopias(disp, numero).disponibles) return fallo_('hay_copias');

    var hoja = ss.getSheetByName(PESTANAS.CONSULTAS);
    var consultas = leerTabla(hoja);
    var clave = disp.claves[numero];
    var yaPedido = consultas.some(function (c) {
      return String(c.estado).trim().toLowerCase() === 'pendiente' &&
        normalizarCorreo(c.correo) === correo && disp.claves[Number(c.numero_libro)] === clave;
    });
    if (yaPedido) return { ok: true };

    agregarFila(hoja, {
      id: siguienteId(consultas),
      numero_libro: numero,
      correo: correo,
      fecha: new Date(),
      estado: 'pendiente',
    });
    registrarPersona_(ss, correo, '');
    registrarHistorial_(ss, 'Sitio web', 'Aviso pedido para “' + libro.titulo + '” (' + correo + ')');

    if (correoValido_(cfg.correo_avisos)) {
      var aviso = correoAvisoEspera({ titulo: String(libro.titulo), correo: correo });
      enviarCorreo_(String(cfg.correo_avisos).trim(), aviso.asunto, aviso.cuerpo, '');
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ---------- Apoyo ----------

/** Límite de intentos por correo y en total. Se llama con el bloqueo tomado. */
function dentroDelLimite_(correo) {
  var cache = CacheService.getScriptCache();
  var claves = ['rl:global', 'rl:' + correo.slice(0, 200)];
  var maximos = [LIMITE_GLOBAL, LIMITE_POR_CORREO];
  for (var i = 0; i < claves.length; i++) {
    if ((Number(cache.get(claves[i])) || 0) >= maximos[i]) return false;
  }
  claves.forEach(function (k) {
    cache.put(k, String((Number(cache.get(k)) || 0) + 1), VENTANA_SEGUNDOS);
  });
  return true;
}

function correoValido_(v) {
  return esCorreo(v);
}

function registrarPersona_(ss, correo, nombre) {
  var hoja = ss.getSheetByName(PESTANAS.PERSONAS);
  var existente = leerTabla(hoja).filter(function (p) { return normalizarCorreo(p.correo) === correo; })[0];
  if (!existente) {
    agregarFila(hoja, { correo: correo, nombre: nombre, telefono: '', quiere_avisos: 'no' });
  } else if (nombre && !String(existente.nombre || '').trim()) {
    hoja.getRange(existente._fila, indiceColumnas(hoja).nombre).setValue(nombre);
  }
}

function registrarHistorial_(ss, quien, accion) {
  agregarFila(ss.getSheetByName(PESTANAS.HISTORIAL), {
    fecha: new Date(),
    quien: quien,
    accion: limpiarTexto(accion, 300),
  });
}

/** Envía un correo si hay cupo diario. Devuelve true solo si salió. */
function enviarCorreo_(para, asunto, cuerpo, responderA) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return false;
    var opciones = { to: para, subject: asunto, body: cuerpo, name: NOMBRE_BIBLIOTECA };
    if (responderA) opciones.replyTo = responderA;
    MailApp.sendEmail(opciones);
    return true;
  } catch (err) {
    console.error('No se pudo enviar el correo: ' + (err && err.message));
    return false;
  }
}
