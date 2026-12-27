import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearEntorno, ARCHIVOS_PANEL, ARCHIVOS_PUBLICO, Planilla } from './entorno.mjs'

const ENC = ['Numero', 'Color', 'Tema', 'Autor o autores', 'Titulo', 'Editorial', 'año', 'Tipo de documento', 'ISBN / ISSN']
const LIBROS = [
  ENC,
  [1, '', 'Antropología', 'Ana Autora', 'Libro con dos copias', 'Ed', 2001, 'Libro', '111'],
  [2, '', 'Antropología', 'Ana Autora', 'Libro con dos copias', 'Ed', 2001, 'Libro', '111'],
  [3, '', 'Historia', 'Beto Autor', 'Libro único', 'Ed', 1999, 'Libro', '222'],
  [4, '', 'Arqueología', 'Varios', 'Revista Uno', 'Ed', 2010, 'Revista', 'ISSN 0001'],
  [5, '', 'Arqueología', 'Varios', 'Revista Dos', 'Ed', 2011, 'Revista', 'ISSN 0001'],
]

function mundo({ planilla = true } = {}) {
  const ss = new Planilla()
  ss.sembrar('Sheet1', LIBROS)
  const panel = crearEntorno({ archivos: ARCHIVOS_PANEL, ss })
  panel.ejecutar('instalar()')
  const cfg = ss.getSheetByName('Config')
  const filaCorreo = cfg.filas().findIndex((r) => r[0] === 'correo_avisos') + 1
  cfg.poner(filaCorreo, 2, 'avisos@biblioteca.test')
  const pub = crearEntorno({ archivos: ARCHIVOS_PUBLICO, ss })
  const post = (obj) => {
    pub.sandbox.__e = { postData: { contents: typeof obj === 'string' ? obj : JSON.stringify(obj) } }
    return JSON.parse(pub.ejecutar('doPost(__e)').getContent())
  }
  const get = () => JSON.parse(pub.ejecutar('doGet()').getContent())
  const filas = (n) => {
    const [enc, ...datos] = ss.getSheetByName(n).filas()
    return datos.map((r) => Object.fromEntries(enc.map((c, i) => [c, r[i]])))
  }
  const agregar = (hoja, fila) => {
    const h = ss.getSheetByName(hoja)
    const enc = h.filas()[0]
    const r = h.getLastRow() + 1
    enc.forEach((c, i) => { if (c in fila) h.poner(r, i + 1, fila[c]) })
  }
  const prestar = (numero, extra = {}) =>
    agregar('Prestamos', { id: filas('Prestamos').length + 1, numero_libro: numero, correo: 'lector@x.cl', fecha_salida: '2026-01-01', fecha_devolucion: '2026-01-31', ...extra })
  return { ss, panel, pub, post, get, filas, agregar, prestar }
}
const copiaDe = (cat, n) => cat.libros.find((l) => l.numero === n)
const valida = (n = 1, extra = {}) => ({ accion: 'reservar', numero: n, nombre: 'Lucía Pérez', correo: 'Lucia@Ejemplo.cl', ...extra })

test('doGet entrega el catálogo con copias y disponibles', () => {
  const m = mundo()
  const cat = m.get()
  assert.equal(cat.ok, true)
  assert.deepEqual(cat.libros.map((l) => l.numero), [1, 2, 3, 4, 5])
  assert.deepEqual([copiaDe(cat, 1).copias, copiaDe(cat, 1).disponibles], [2, 2])
  assert.equal(copiaDe(cat, 3).titulo, 'Libro único')
  assert.equal(copiaDe(cat, 4).isbn, 'ISSN 0001')
  assert.equal(cat.config.dias_retiro, 5)
  assert.equal(cat.config.direccion, '[DIRECCIÓN PENDIENTE]')
  assert.equal(m.pub.ejecutar('doGet()').tipo, 'application/json')
})

test('un libro agregado en la planilla aparece sin publicar el sitio otra vez', () => {
  const m = mundo()
  assert.equal(m.get().libros.length, 5)
  m.agregar('Libros', { numero: 6, titulo: 'Recién agregado', autor: 'X', categoria: 'Historia' })
  const cat = m.get()
  assert.equal(copiaDe(cat, 6).titulo, 'Recién agregado')
  assert.equal(copiaDe(cat, 6).disponibles, 1)
})

test('con dos copias: prestar una mantiene disponible; prestar ambas deja 0', () => {
  const m = mundo()
  m.prestar(1)
  let cat = m.get()
  assert.equal(copiaDe(cat, 1).disponibles, 1)
  assert.equal(copiaDe(cat, 2).disponibles, 1, 'el grupo comparte la cuenta')
  m.prestar(2)
  cat = m.get()
  assert.equal(copiaDe(cat, 1).disponibles, 0)
  assert.equal(copiaDe(cat, 2).disponibles, 0)
})

test('ocupación: préstamo sin devolver y reserva pendiente ocupan; devuelto, retirada o cancelada no', () => {
  const m = mundo()
  m.prestar(3, { fecha_devuelto: '2026-01-10' })
  assert.equal(copiaDe(m.get(), 3).disponibles, 1, 'devuelto no ocupa')
  m.agregar('Reservas', { id: 1, numero_libro: 3, correo: 'a@x.cl', estado: 'cancelada' })
  m.agregar('Reservas', { id: 2, numero_libro: 3, correo: 'b@x.cl', estado: 'retirada' })
  assert.equal(copiaDe(m.get(), 3).disponibles, 1, 'cancelada y retirada no ocupan')
  m.agregar('Reservas', { id: 3, numero_libro: 3, correo: 'c@x.cl', estado: 'pendiente', retirar_hasta: '2020-01-01' })
  assert.equal(copiaDe(m.get(), 3).disponibles, 0, 'una reserva vencida sigue pendiente y ocupa')
})

test('las revistas con el mismo ISSN no son copias entre sí', () => {
  const m = mundo()
  m.prestar(4)
  const cat = m.get()
  assert.equal(copiaDe(cat, 4).disponibles, 0)
  assert.equal(copiaDe(cat, 5).disponibles, 1)
})

test('la respuesta pública no contiene ningún dato personal', () => {
  const m = mundo()
  m.agregar('Personas', { correo: 'secreta@privado.cl', nombre: 'Persona Secreta', telefono: '+56911112222', quiere_avisos: 'si' })
  m.prestar(1, { correo: 'secreta@privado.cl' })
  m.agregar('Reservas', { id: 1, numero_libro: 3, correo: 'secreta@privado.cl', nombre: 'Persona Secreta', estado: 'pendiente' })
  m.agregar('Consultas', { id: 1, numero_libro: 3, correo: 'secreta@privado.cl', estado: 'pendiente' })
  const texto = m.pub.ejecutar('doGet()').getContent()
  for (const dato of ['secreta', 'Secreta', '56911112222', 'privado.cl', 'avisos@biblioteca.test', 'lector@x.cl']) {
    assert.ok(!texto.includes(dato), `no debe aparecer ${dato}`)
  }
  for (const campo of ['correo', 'nombre', 'telefono', 'prestado']) assert.ok(!texto.includes(`"${campo}"`), campo)
})

test('reservar guarda la reserva, avisa por correo y no devuelve datos personales', () => {
  const m = mundo()
  const r = m.post(valida(3))
  assert.equal(r.ok, true)
  const hoy = m.pub.ejecutar('hoyISO()')
  assert.equal(r.retirar_hasta, m.pub.ejecutar(`sumarDias('${hoy}', 5)`))
  assert.equal(r.correo_enviado, true)
  assert.deepEqual(Object.keys(r).sort(), ['correo_enviado', 'ok', 'retirar_hasta'])

  const [res] = m.filas('Reservas')
  assert.equal(res.numero_libro, 3)
  assert.equal(res.correo, 'lucia@ejemplo.cl')
  assert.equal(res.nombre, 'Lucía Pérez')
  assert.equal(res.estado, 'pendiente')
  assert.equal(res.confirmacion_enviada, 'si')
  assert.equal(m.filas('Personas')[0].correo, 'lucia@ejemplo.cl')
  assert.match(m.filas('Historial').at(-1).accion, /Reserva de “Libro único” por Lucía Pérez/)
  assert.equal(copiaDe(m.get(), 3).disponibles, 0)

  const [alLector, alPersonal] = m.pub.correos
  assert.equal(alLector.to, 'lucia@ejemplo.cl')
  assert.equal(alLector.subject, 'Reserva confirmada: “Libro único”')
  assert.equal(alLector.replyTo, 'avisos@biblioteca.test')
  assert.match(alLector.body, /^Hola, Lucía:\n\nReservaste “Libro único”\. Puedes retirarlo en la biblioteca hasta el \d+ de \w+\./)
  assert.match(alLector.body, /Dónde: \[DIRECCIÓN PENDIENTE\]\nVer en Google Maps: \[ENLACE A MAPS PENDIENTE\]/)
  assert.match(alLector.body, /Si no puedes venir, responde a este correo para cancelar la reserva\.\n\nBiblioteca Juan Mouat$/)
  assert.equal(alPersonal.to, 'avisos@biblioteca.test')
  assert.match(alPersonal.subject, /Nueva reserva/)
})

test('reservar elige otra copia si la pedida ya está ocupada', () => {
  const m = mundo()
  m.prestar(1)
  const r = m.post(valida(1))
  assert.equal(r.ok, true)
  assert.equal(m.filas('Reservas')[0].numero_libro, 2)
})

test('reservar sin copias responde sin_copias y no guarda nada', () => {
  const m = mundo()
  m.prestar(3)
  assert.deepEqual(m.post(valida(3)), { ok: false, codigo: 'sin_copias' })
  assert.equal(m.filas('Reservas').length, 0)
  assert.equal(m.pub.correos.length, 0)
})

test('dos personas por la última copia: solo una gana', () => {
  const m = mundo()
  assert.equal(m.post(valida(3, { correo: 'uno@x.cl' })).ok, true)
  assert.deepEqual(m.post(valida(3, { correo: 'dos@x.cl' })), { ok: false, codigo: 'sin_copias' })
  assert.equal(m.filas('Reservas').length, 1)
  assert.equal(m.pub.bloqueos.tomados, m.pub.bloqueos.liberados, 'siempre suelta el bloqueo')
})

test('si el bloqueo está ocupado responde ocupado', () => {
  const m = mundo()
  m.pub.bloqueos.ocupado = true
  assert.deepEqual(m.post(valida(3)), { ok: false, codigo: 'ocupado' })
  assert.equal(m.filas('Reservas').length, 0)
})

test('valida los datos y rechaza lo inválido', () => {
  const m = mundo()
  const malos = [
    valida(3, { correo: 'sin-arroba' }),
    valida(3, { correo: '=cmd@x.cl' }),
    valida(3, { nombre: '' }),
    valida(3, { nombre: 'A' }),
    valida(0), valida(1.5), valida('abc'),
    { accion: 'otra' },
    { accion: 'reservar' },
  ]
  for (const d of malos) assert.deepEqual(m.post(d), { ok: false, codigo: 'datos_invalidos' }, JSON.stringify(d))
  assert.deepEqual(m.post('esto no es json'), { ok: false, codigo: 'datos_invalidos' })
  assert.deepEqual(m.post('[1,2]'), { ok: false, codigo: 'datos_invalidos' })
  assert.deepEqual(m.post('x'.repeat(5000)), { ok: false, codigo: 'datos_invalidos' })
  assert.deepEqual(m.post(valida(999)), { ok: false, codigo: 'no_encontrado' })
  assert.equal(m.filas('Reservas').length, 0)
})

test('el campo trampa descarta a los bots sin guardar', () => {
  const m = mundo()
  const r = m.post(valida(3, { sitio_web: 'http://spam.example' }))
  assert.equal(r.ok, true)
  assert.equal(m.filas('Reservas').length, 0)
  assert.equal(m.filas('Personas').length, 0)
  assert.equal(m.pub.correos.length, 0)
})

test('limita los intentos repetidos del mismo correo', () => {
  const m = mundo()
  for (let i = 0; i < 3; i++) m.post(valida(999)) // intentos válidos de formato, libro inexistente
  assert.deepEqual(m.post(valida(3)), { ok: false, codigo: 'demasiados' })
  assert.equal(m.filas('Reservas').length, 0)
  // Otro correo no se ve afectado.
  assert.equal(m.post(valida(3, { correo: 'otra@x.cl' })).ok, true)
})

test('la misma persona no reserva dos veces el mismo libro', () => {
  const m = mundo()
  assert.equal(m.post(valida(1)).ok, true)
  assert.deepEqual(m.post(valida(2)), { ok: false, codigo: 'repetido' }, 'la otra copia es el mismo libro')
  assert.equal(m.filas('Reservas').length, 1)
})

test('un nombre que empieza con = se guarda como texto, nunca como fórmula', () => {
  const m = mundo()
  m.post(valida(3, { nombre: '=HYPERLINK("http://malo.example","clic")' }))
  const guardado = m.filas('Reservas')[0].nombre
  assert.ok(guardado.startsWith("'="), guardado)
  for (const n of ['Reservas', 'Personas', 'Historial']) assert.equal(m.ss.getSheetByName(n).formulasInyectadas, 0, n)
})

test('si el correo no sale, la reserva se mantiene y queda marcada', () => {
  const m = mundo()
  m.pub.cuota.restante = 0
  const r = m.post(valida(3))
  assert.equal(r.ok, true)
  assert.equal(r.correo_enviado, false)
  assert.equal(m.filas('Reservas')[0].confirmacion_enviada, 'no')
  assert.equal(m.pub.correos.length, 0)
})

test('si el envío falla con error, la reserva igual se guarda', () => {
  const m = mundo()
  m.pub.cuota.falla = true
  const r = m.post(valida(3))
  assert.equal(r.ok, true)
  assert.equal(r.correo_enviado, false)
  assert.equal(m.filas('Reservas').length, 1)
})

test('avisar solo funciona cuando no queda ninguna copia', () => {
  const m = mundo()
  assert.deepEqual(m.post({ accion: 'avisar', numero: 3, correo: 'Lector@X.cl' }), { ok: false, codigo: 'hay_copias' })
  assert.equal(m.filas('Consultas').length, 0)
  m.prestar(3)
  assert.deepEqual(m.post({ accion: 'avisar', numero: 3, correo: 'Lector@X.cl' }), { ok: true })
  const [c] = m.filas('Consultas')
  assert.equal(c.numero_libro, 3)
  assert.equal(c.correo, 'lector@x.cl')
  assert.equal(c.estado, 'pendiente')
  assert.match(m.pub.correos[0].subject, /Nueva persona en espera/)
})

test('pedir aviso dos veces no duplica y el correo malo se rechaza', () => {
  const m = mundo()
  m.prestar(3)
  m.post({ accion: 'avisar', numero: 3, correo: 'a@x.cl' })
  assert.deepEqual(m.post({ accion: 'avisar', numero: 3, correo: 'a@x.cl' }), { ok: true })
  assert.equal(m.filas('Consultas').length, 1)
  assert.deepEqual(m.post({ accion: 'avisar', numero: 3, correo: 'mal' }), { ok: false, codigo: 'datos_invalidos' })
})

test('un error inesperado no filtra detalles', () => {
  const m = mundo()
  m.ss.hojas.delete('Reservas')
  const r = m.get()
  assert.deepEqual(r, { ok: false, codigo: 'error' })
})
