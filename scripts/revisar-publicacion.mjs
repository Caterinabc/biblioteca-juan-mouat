// Detiene la publicación si queda algo provisional en el sitio.
// Se ejecuta con: npm run revisar-publicacion  (y en .github/workflows/deploy.yml antes de compilar).
// `npm run dev` y `npm run build` siguen funcionando para probar.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const raiz = new URL('..', import.meta.url).pathname
const carpeta = join(raiz, 'src')
const problemas = []

function* archivos(dir) {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre)
    if (statSync(ruta).isDirectory()) yield* archivos(ruta)
    else if (/\.(ts|tsx|js|jsx|css|html|json)$/.test(nombre)) yield ruta
  }
}

const DOMINIOS_PERSONALES = ['gmail.com', 'googlemail.com', 'hotmail.com', 'outlook.com', 'live.com', 'yahoo.com', 'icloud.com']
const patronCorreo = /[\w.+-]+@([\w-]+\.)+[a-z]{2,}/gi
const patronMarcador = /\[[A-ZÁÉÍÓÚÑ ]+ PENDIENTE\]/g

for (const ruta of archivos(carpeta)) {
  const nombre = relative(raiz, ruta)
  const texto = readFileSync(ruta, 'utf8')

  for (const m of texto.match(patronCorreo) ?? []) {
    const dominio = m.slice(m.indexOf('@') + 1).toLowerCase()
    if (DOMINIOS_PERSONALES.includes(dominio)) {
      problemas.push(`${nombre}: hay un correo personal escrito en el código. Cámbialo por el correo definitivo de la biblioteca.`)
    }
  }

  // Los marcadores se definen en config.ts; ahí se cuenta una sola vez.
  if (nombre === join('src', 'config.ts')) {
    const vacio = /export const CORREO_BIBLIOTECA[^\n]*\?\?\s*''/.test(texto)
    if (vacio) {
      problemas.push('src/config.ts: falta el correo definitivo de la biblioteca (CORREO_BIBLIOTECA).')
    }
    const definidos = [...texto.matchAll(/export const (PENDIENTE_\w+)\s*=\s*'([^']*)'/g)]
    for (const [, constante, valor] of definidos) {
      if (patronMarcador.test(valor)) {
        problemas.push(`src/config.ts: ${constante} sigue pendiente (${valor}). Escribe el dato real.`)
      }
      patronMarcador.lastIndex = 0
    }
  } else {
    for (const m of texto.match(patronMarcador) ?? []) {
      problemas.push(`${nombre}: queda el marcador ${m}.`)
    }
  }
}

if (problemas.length) {
  console.error('\nNo se puede publicar todavía. Falta lo siguiente:\n')
  for (const p of [...new Set(problemas)]) console.error(`  - ${p}`)
  console.error('\nLa lista completa está en docs/ANTES-DE-PUBLICAR.md')
  process.exit(1)
}
console.log('Revisión de publicación: todo en orden.')
