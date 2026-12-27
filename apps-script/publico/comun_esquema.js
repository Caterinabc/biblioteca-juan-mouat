// AUTOGENERADO desde apps-script/comun/esquema.js. No lo edites aquí: edita el original y ejecuta "npm run apps:sync".
/**
 * Esquema de la planilla y utilidades puras.
 * Fuente única: apps-script/comun/. Se copia a los dos proyectos con
 * `npm run apps:sync`. No edites las copias (comun_*.js) a mano.
 */

var ZONA = 'America/Santiago';

var PESTANAS = {
  LIBROS: 'Libros',
  PERSONAS: 'Personas',
  PRESTAMOS: 'Prestamos',
  RESERVAS: 'Reservas',
  CONSULTAS: 'Consultas',
  HISTORIAL: 'Historial',
  CONFIG: 'Config',
};

// Cada columna: [nombre, tipo]. Tipos: num, txt, fecha, fechahora.
var ESQUEMA = {
  Libros: [
    ['numero', 'num'], ['titulo', 'txt'], ['autor', 'txt'], ['categoria', 'txt'],
    ['editorial', 'txt'], ['anio', 'txt'], ['tipo', 'txt'], ['isbn', 'txt'],
    ['anunciado', 'txt'],
  ],
  Personas: [
    ['correo', 'txt'], ['nombre', 'txt'], ['telefono', 'txt'], ['quiere_avisos', 'txt'],
  ],
  Prestamos: [
    ['id', 'num'], ['numero_libro', 'num'], ['correo', 'txt'],
    ['fecha_salida', 'fecha'], ['fecha_devolucion', 'fecha'],
    ['fecha_devuelto', 'fecha'], ['ultimo_recordatorio', 'fecha'],
  ],
  Reservas: [
    ['id', 'num'], ['numero_libro', 'num'], ['correo', 'txt'], ['nombre', 'txt'],
    ['fecha_reserva', 'fechahora'], ['retirar_hasta', 'fecha'], ['estado', 'txt'],
    ['confirmacion_enviada', 'txt'],
  ],
  Consultas: [
    ['id', 'num'], ['numero_libro', 'num'], ['correo', 'txt'],
    ['fecha', 'fechahora'], ['estado', 'txt'],
  ],
  Historial: [
    ['fecha', 'fechahora'], ['quien', 'txt'], ['accion', 'txt'],
  ],
};

var FORMATOS = {
  num: '0',
  txt: '@',
  fecha: 'yyyy-mm-dd',
  fechahora: 'yyyy-mm-dd hh:mm',
};

// Listas desplegables (validación de datos) por pestaña y columna.
var LISTAS = {
  Personas: { quiere_avisos: ['si', 'no'] },
  Reservas: { estado: ['pendiente', 'retirada', 'cancelada'], confirmacion_enviada: ['si', 'no'] },
  Consultas: { estado: ['pendiente', 'avisada'] },
  Libros: { anunciado: ['si', 'no'] },
};

// Marcadores de datos que faltan. Se muestran tal cual para que se note que faltan.
var MARCADOR_DIRECCION = '[DIRECCIÓN PENDIENTE]';
var MARCADOR_MAPS = '[ENLACE A MAPS PENDIENTE]';

// Dominios de correo personal: sirven para avisar que el correo es provisional.
var DOMINIOS_PERSONALES = ['gmail.com', 'googlemail.com', 'hotmail.com', 'outlook.com', 'live.com', 'yahoo.com', 'icloud.com'];

// Claves de la pestaña Config: [clave, valor por defecto, ayuda].
var CONFIG_BASE = [
  ['dias_prestamo', 30, 'Días de préstamo al registrar un préstamo.'],
  ['dias_retiro', 5, 'Días que tiene una persona para retirar su reserva.'],
  ['correo_avisos', '', 'Recibe las reservas y consultas, y es el correo de respuesta de los correos a lectores. Correo provisional: cámbialo antes de publicar si es personal.'],
  ['url_catalogo', 'https://caterinabc.github.io/biblioteca-juan-mouat/', 'Dirección del catálogo público (se usa en los correos).'],
  ['direccion', MARCADOR_DIRECCION, 'Dirección para retirar y devolver libros. Se muestra en el sitio y en el correo de reserva.'],
  ['enlace_maps', MARCADOR_MAPS, 'Enlace de Google Maps de la dirección.'],
  ['ultimo_numero_libro', 0, 'Lo mantiene el sistema. No lo bajes: los números de libro nunca se reutilizan.'],
];

// ---------- Utilidades de texto ----------

function tipoDe_(v) {
  return Object.prototype.toString.call(v);
}

function esFecha_(v) {
  return tipoDe_(v) === '[object Date]' && !isNaN(v.getTime());
}

function normalizarCorreo(v) {
  return String(v == null ? '' : v).trim().toLowerCase();
}

function esCorreo(v) {
  var s = normalizarCorreo(v);
  // Debe empezar con letra o número: así nunca empieza con = + - @ (fórmulas).
  return s.length <= 254 && /^[a-z0-9][^\s@]*@[^\s@]+\.[^\s@]+$/.test(s);
}

/** True si el correo es de un dominio personal (gmail, hotmail...), con o sin "+etiqueta". */
function esCorreoPersonal(v) {
  var s = normalizarCorreo(v);
  var d = s.slice(s.lastIndexOf('@') + 1);
  return s.indexOf('@') > 0 && DOMINIOS_PERSONALES.indexOf(d) !== -1;
}

/** Evita que un texto se ejecute como fórmula al abrirlo en la planilla o exportarlo. */
function neutralizar(v) {
  var s = String(v == null ? '' : v);
  return /^[\s]*[=+\-@]/.test(s) || /^[\t\r]/.test(s) ? "'" + s : s;
}

/** Texto libre seguro: sin caracteres de control, con largo máximo y sin fórmulas. */
function limpiarTexto(v, max) {
  var s = String(v == null ? '' : v)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (max && s.length > max) s = s.slice(0, max);
  return neutralizar(s);
}

function quitarAcentos(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizarBusqueda(s) {
  return quitarAcentos(s).toLowerCase().trim();
}

// ---------- Fechas (siempre en la zona America/Santiago) ----------

function pad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

/** Devuelve 'yyyy-MM-dd' desde una fecha de la planilla o un texto; '' si no se entiende. */
function aISO(v) {
  if (esFecha_(v)) return Utilities.formatDate(v, ZONA, 'yyyy-MM-dd');
  var s = String(v == null ? '' : v).trim();
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (m) return m[3] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[1]);
  return '';
}

function hoyISO() {
  return Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd');
}

function ahoraTexto() {
  return Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm');
}

/** Suma días a una fecha ISO sin depender de la zona horaria del servidor. */
function sumarDias(iso, n) {
  var p = iso.split('-');
  var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

/** Días desde a hasta b (positivo si b es posterior). */
function diasEntre(aIso, bIso) {
  var a = aIso.split('-');
  var b = bIso.split('-');
  return Math.round(
    (Date.UTC(+b[0], +b[1] - 1, +b[2]) - Date.UTC(+a[0], +a[1] - 1, +a[2])) / 86400000
  );
}

/** Fecha de la planilla (medianoche de Santiago) desde 'yyyy-MM-dd'. */
function isoADate(iso) {
  var p = iso.split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]);
}

var MESES_ = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** '2026-03-05' -> '5 de marzo'. */
function fechaLarga(iso) {
  var p = String(iso || '').split('-');
  if (p.length !== 3) return '';
  return +p[2] + ' de ' + MESES_[+p[1] - 1];
}
