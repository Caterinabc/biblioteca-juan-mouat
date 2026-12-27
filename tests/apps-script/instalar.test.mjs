import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearEntorno, ARCHIVOS_PANEL } from './entorno.mjs'

const ENC_ORIGEN = ['Numero', 'Color', 'Tema', 'Autor o autores', 'Titulo', 'Editorial', 'año', 'Tipo de documento', 'ISBN / ISSN']

// Imita Sheet1 del catálogo real: libros con número, y al final filas de leyenda sin número.
const ORIGEN = [
  ENC_ORIGEN,
  [1, '', 'Antropología', 'Gavin Menzies', '1421: The Year China Discovered the World', 'Bantam Books', 2003, 'Libro', '0-553-81522-9'],
  [2, '', 'Antropología', 'Stephen Belcher (ed.)', 'African Myths of Origin', 'Penguin Classics', 2005, 'Libro', '978-0-14-044945-7'],
  [3, '', 'Antropología', 'Peter Gose', 'Aguas mortíferas', '', '', 'Libro', ''],
  [5, '', 'Historia', 'Alguien', '=HYPERLINK("http://malo.example","clic")', 'Ed', 1999, 'Libro', ''],
  ['', '', '', '', '', '', '', '', ''],
  ['', '', 'Dato pendiente de verificar con el ejemplar.', '', '', '', '', '', ''],
  ['', '', 'Arqueologia (rosa claro)', '', '', '', '', '', ''],
]

function entorno() {
  const e = crearEntorno({ archivos: ARCHIVOS_PANEL })
  e.ss.sembrar('Sheet1', ORIGEN)
  return e
}

const tabla = (e, nombre) => {
  const f = e.ss.getSheetByName(nombre).filas()
  const [enc, ...datos] = f
  return datos.map((r) => Object.fromEntries(enc.map((c, i) => [c, r[i]])))
}

test('instalar crea las 7 pestañas con sus columnas', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  const esperado = {
    Libros: ['numero', 'titulo', 'autor', 'categoria', 'editorial', 'anio', 'tipo', 'isbn', 'anunciado'],
    Personas: ['correo', 'nombre', 'telefono', 'quiere_avisos'],
    Prestamos: ['id', 'numero_libro', 'correo', 'fecha_salida', 'fecha_devolucion', 'fecha_devuelto', 'ultimo_recordatorio'],
    Reservas: ['id', 'numero_libro', 'correo', 'nombre', 'fecha_reserva', 'retirar_hasta', 'estado', 'confirmacion_enviada'],
    Consultas: ['id', 'numero_libro', 'correo', 'fecha', 'estado'],
    Historial: ['fecha', 'quien', 'accion'],
  }
  for (const [nombre, cols] of Object.entries(esperado)) {
    assert.deepEqual(e.ss.getSheetByName(nombre).filas()[0], cols, nombre)
  }
  const cfg = tabla(e, 'Config').map((f) => f.clave)
  assert.deepEqual(cfg, ['dias_prestamo', 'dias_retiro', 'correo_avisos', 'url_catalogo', 'direccion', 'enlace_maps', 'ultimo_numero_libro'])
  assert.equal(e.ss.zona, 'America/Santiago')
})

test('importa solo libros con número, conserva números y los marca anunciados', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  const libros = tabla(e, 'Libros')
  assert.deepEqual(libros.map((l) => l.numero), [1, 2, 3, 5])
  assert.ok(libros.every((l) => l.anunciado === 'si'))
  assert.equal(libros[0].titulo, '1421: The Year China Discovered the World')
  assert.equal(libros[0].categoria, 'Antropología')
  assert.equal(libros[0].isbn, '0-553-81522-9')
  assert.equal(libros[0].anio, '2003')
  // El último número queda guardado (aunque falte el 4).
  assert.equal(tabla(e, 'Config').find((f) => f.clave === 'ultimo_numero_libro').valor, 5)
})

test('un texto que empieza con = no se convierte en fórmula', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  assert.equal(e.ss.getSheetByName('Libros').formulasInyectadas, 0)
  const malo = tabla(e, 'Libros').find((l) => l.numero === 5)
  assert.ok(malo.titulo.startsWith("'="), malo.titulo)
})

test('ISBN, año y teléfonos quedan como texto; los números como número', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  const col = (hoja, nombre) => e.ss.getSheetByName(hoja).filas()[0].indexOf(nombre) + 1
  const fmt = (hoja, nombre) => e.ss.getSheetByName(hoja).formatos.get(col(hoja, nombre))
  assert.equal(fmt('Libros', 'isbn'), '@')
  assert.equal(fmt('Libros', 'anio'), '@')
  assert.equal(fmt('Personas', 'telefono'), '@')
  assert.equal(fmt('Libros', 'numero'), '0')
  assert.equal(fmt('Prestamos', 'fecha_salida'), 'yyyy-mm-dd')
  assert.equal(fmt('Reservas', 'fecha_reserva'), 'yyyy-mm-dd hh:mm')
})

test('instalar se puede repetir sin duplicar ni borrar datos', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  // Alguien trabaja en la planilla.
  const libros = e.ss.getSheetByName('Libros')
  libros.poner(2, 2, 'Título corregido a mano')
  const cfg = e.ss.getSheetByName('Config')
  const filaCorreo = cfg.filas().findIndex((r) => r[0] === 'correo_avisos') + 1
  cfg.poner(filaCorreo, 2, 'avisos@ejemplo.cl')
  e.ss.getSheetByName('Personas').poner(2, 1, 'ana@ejemplo.cl')

  const antes = JSON.stringify(['Libros', 'Config', 'Personas', 'Sheet1'].map((n) => e.ss.getSheetByName(n).filas()))
  e.ejecutar('instalar()')
  e.ejecutar('instalar()')
  const despues = JSON.stringify(['Libros', 'Config', 'Personas', 'Sheet1'].map((n) => e.ss.getSheetByName(n).filas()))
  assert.equal(despues, antes)
  assert.deepEqual(e.disparadores, ['alEditarLibros'], 'un solo disparador')
})

test('instalar no toca la pestaña original', () => {
  const e = entorno()
  const antes = JSON.stringify(e.ss.getSheetByName('Sheet1').filas())
  e.ejecutar('instalar()')
  assert.equal(JSON.stringify(e.ss.getSheetByName('Sheet1').filas()), antes)
})

test('sin PLANILLA_ID explica qué falta', () => {
  const e = crearEntorno({ archivos: ARCHIVOS_PANEL, planillaId: '' })
  assert.throws(() => e.ejecutar('instalar()'), /PLANILLA_ID/)
})

test('numera los libros nuevos pegados sin número y nunca reutiliza números', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  const libros = e.ss.getSheetByName('Libros')
  const ultima = libros.getLastRow()
  // Dos libros pegados sin número, con una fila vacía en medio.
  libros.poner(ultima + 1, 2, 'Libro nuevo A')
  libros.poner(ultima + 3, 2, 'Libro nuevo B')
  assert.equal(e.ejecutar('asignarNumeros()'), 2)
  const numeros = () => tabla(e, 'Libros').map((l) => l.numero).filter((n) => n !== '')
  let nums = numeros()
  assert.deepEqual(nums, [1, 2, 3, 5, 6, 7])

  // Se borra el último libro: el siguiente NO reutiliza el 7.
  const f = libros.filas().findIndex((r) => r[0] === 7) + 1
  for (let c = 1; c <= 9; c++) libros.celdas.delete(`${f},${c}`)
  libros.poner(f, 2, 'Libro nuevo C')
  e.ejecutar('asignarNumeros()')
  nums = numeros()
  assert.deepEqual(nums, [1, 2, 3, 5, 6, 8])
  assert.ok(e.bloqueos.tomados >= 2 && e.bloqueos.tomados === e.bloqueos.liberados, 'usa y suelta el bloqueo')
})

test('el disparador solo numera cuando se edita Libros', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  const libros = e.ss.getSheetByName('Libros')
  libros.poner(libros.getLastRow() + 1, 2, 'Pegado')
  const otra = { range: { getSheet: () => ({ getName: () => 'Personas' }) } }
  e.sandbox.__e = otra
  e.ejecutar('alEditarLibros(__e)')
  assert.equal(tabla(e, 'Libros').at(-1).numero, '', 'no numera si la edición fue en otra pestaña')
  e.sandbox.__e = { range: { getSheet: () => ({ getName: () => 'Libros' }) } }
  e.ejecutar('alEditarLibros(__e)')
  assert.equal(tabla(e, 'Libros').at(-1).numero, 6)
})

test('fechas: ISO, formato chileno y suma de días sin depender de la zona', () => {
  const e = crearEntorno({ archivos: ARCHIVOS_PANEL })
  const r = (js) => e.ejecutar(js)
  assert.equal(r("aISO('2026-03-05')"), '2026-03-05')
  assert.equal(r("aISO('5/3/2026')"), '2026-03-05')
  assert.equal(r("aISO('hola')"), '')
  assert.equal(r("sumarDias('2026-02-20', 30)"), '2026-03-22')
  assert.equal(r("sumarDias('2026-12-30', 5)"), '2027-01-04')
  assert.equal(r("diasEntre('2026-03-01', '2026-03-31')"), 30)
  // 2026-12-27 03:00 UTC sigue siendo 27 en Santiago (UTC-3 en verano), 2026-12-28 02:00 UTC es 27.
  e.sandbox.__d = new Date('2026-12-28T02:00:00Z')
  assert.equal(r('aISO(__d)'), '2026-12-27')
})

test('Config trae los marcadores pendientes y la advertencia del correo provisional', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  const cfg = Object.fromEntries(tabla(e, 'Config').map((f) => [f.clave, f]))
  assert.equal(cfg.direccion.valor, '[DIRECCIÓN PENDIENTE]')
  assert.equal(cfg.enlace_maps.valor, '[ENLACE A MAPS PENDIENTE]')
  assert.match(cfg.correo_avisos.ayuda, /Correo provisional: cámbialo antes de publicar/)
  assert.equal(cfg.dias_prestamo.valor, 30)
  assert.equal(cfg.dias_retiro.valor, 5)
})

test('la lista de espera usa los estados pendiente y avisada', () => {
  const e = entorno()
  e.ejecutar('instalar()')
  const hoja = e.ss.getSheetByName('Consultas')
  const col = hoja.filas()[0].indexOf('estado') + 1
  assert.deepEqual([...hoja.validaciones.get(col).lista], ['pendiente', 'avisada'])
})

test('correos personales se reconocen, con o sin +etiqueta', () => {
  const e = crearEntorno({ archivos: ARCHIVOS_PANEL })
  const r = (js) => e.ejecutar(js)
  assert.equal(r("esCorreoPersonal('ana+bjm@gmail.com')"), true)
  assert.equal(r("esCorreoPersonal('ANA@Hotmail.com')"), true)
  assert.equal(r("esCorreoPersonal('biblioteca@juanmouat.cl')"), false)
  assert.equal(r("esCorreoPersonal('')"), false)
})

test('correos y textos seguros', () => {
  const e = crearEntorno({ archivos: ARCHIVOS_PANEL })
  const r = (js) => e.ejecutar(js)
  assert.equal(r("esCorreo('Ana.Perez@Ejemplo.CL ')"), true)
  assert.equal(r("normalizarCorreo(' Ana@Ejemplo.CL ')"), 'ana@ejemplo.cl')
  for (const malo of ['', 'sin-arroba', '=cmd@x.cl', '+a@x.cl', '-a@x.cl', '@x.cl', 'a b@x.cl', 'a@x']) {
    assert.equal(r(`esCorreo(${JSON.stringify(malo)})`), false, malo)
  }
  for (const f of ['=1+1', '+1', '-1', '@SUM(A1)', '  =x']) {
    assert.ok(r(`limpiarTexto(${JSON.stringify(f)}, 100)`).startsWith("'"), f)
  }
  assert.equal(r("limpiarTexto('Juan\\n\\tPérez', 100)"), 'Juan Pérez')
  assert.equal(r("limpiarTexto('abcdef', 3)"), 'abc')
})
