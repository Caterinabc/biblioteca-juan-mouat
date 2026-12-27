// Copia apps-script/comun/*.js dentro de los dos proyectos (panel y publico),
// porque clasp solo sube los archivos que están dentro de cada carpeta.
//   npm run apps:sync            copia
//   npm run apps:sync -- --check falla si alguna copia está desactualizada
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'apps-script')
const origen = join(raiz, 'comun')
const destinos = ['panel', 'publico']
const comprobar = process.argv.includes('--check')

const cabecera = (nombre) =>
  `// AUTOGENERADO desde apps-script/comun/${nombre}. No lo edites aquí: edita el original y ejecuta "npm run apps:sync".\n`

let desactualizados = 0
for (const nombre of readdirSync(origen).filter((n) => n.endsWith('.js'))) {
  const contenido = cabecera(nombre) + readFileSync(join(origen, nombre), 'utf8')
  for (const d of destinos) {
    const archivo = join(raiz, d, `comun_${nombre}`)
    const actual = existsSync(archivo) ? readFileSync(archivo, 'utf8') : null
    if (actual === contenido) continue
    if (comprobar) {
      console.error(`Desactualizado: apps-script/${d}/comun_${nombre}`)
      desactualizados++
    } else {
      writeFileSync(archivo, contenido)
      console.log(`Copiado: apps-script/${d}/comun_${nombre}`)
    }
  }
}
if (comprobar && desactualizados) process.exit(1)
