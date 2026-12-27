// Regenera src/books.ts (la copia de respaldo del sitio) desde la API publicada.
// Uso: VITE_API_URL=https://script.google.com/macros/s/.../exec npm run catalogo:actualizar
// También lee VITE_API_URL desde .env.local si existe.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const raiz = new URL('..', import.meta.url).pathname

function leerUrl() {
  if (process.env.VITE_API_URL) return process.env.VITE_API_URL
  const archivo = join(raiz, '.env.local')
  if (existsSync(archivo)) {
    const linea = readFileSync(archivo, 'utf8').split('\n').find((l) => l.startsWith('VITE_API_URL='))
    if (linea) return linea.slice('VITE_API_URL='.length).trim()
  }
  return ''
}

const url = leerUrl()
if (!url) {
  console.error('Falta la dirección de la API. Escríbela en .env.local como VITE_API_URL=...')
  process.exit(1)
}

const respuesta = await fetch(url)
if (!respuesta.ok) {
  console.error(`La API respondió con error ${respuesta.status}.`)
  process.exit(1)
}
const datos = await respuesta.json()
if (!datos.ok || !Array.isArray(datos.libros) || !datos.libros.length) {
  console.error('La API no devolvió libros. No se cambió nada.')
  process.exit(1)
}

// Una fila por número de libro (sin repetir), ordenadas por número.
const libros = [...new Map(datos.libros.map((l) => [l.numero, l])).values()].sort((a, b) => a.numero - b.numero)
const categorias = [...new Set(libros.map((l) => l.categoria))].sort((a, b) => a.localeCompare(b, 'es'))
const filas = libros
  .map((l) =>
    `  [${[l.numero, categorias.indexOf(l.categoria), l.autor, l.titulo, l.editorial, l.anio, l.tipo, l.isbn]
      .map((v) => (typeof v === 'number' ? v : JSON.stringify(String(v ?? ''))))
      .join(', ')}],`,
  )
  .join('\n')

const actual = readFileSync(join(raiz, 'src', 'books.ts'), 'utf8')
const inicio = actual.indexOf('const CATEGORIAS_RESPALDO')
const medio = actual.indexOf('type Fila')
const fin = actual.indexOf('export const books')
if (inicio < 0 || medio < 0 || fin < 0) {
  console.error('src/books.ts no tiene el formato esperado. No se cambió nada.')
  process.exit(1)
}

const nuevo =
  actual.slice(0, inicio) +
  `const CATEGORIAS_RESPALDO = [\n${categorias.map((c) => `  ${JSON.stringify(c)},`).join('\n')}\n]\n\n` +
  actual.slice(medio, actual.indexOf('const filas: Fila[] = [')) +
  `const filas: Fila[] = [\n${filas}\n]\n\n` +
  actual.slice(fin)

writeFileSync(join(raiz, 'src', 'books.ts'), nuevo)
console.log(`Listo: ${libros.length} libros en ${categorias.length} categorías.`)
