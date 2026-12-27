// Entorno simulado de Apps Script para probar el código sin tocar Google.
// Imita solo lo que usa el código; si algo no existe aquí, la prueba falla.
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'apps-script')

class Rango {
  constructor(hoja, f, c, nf = 1, nc = 1) {
    if (f < 1 || c < 1 || nf < 1 || nc < 1) throw new Error(`Rango inválido ${f},${c},${nf},${nc}`)
    Object.assign(this, { hoja, f, c, nf, nc })
  }
  getSheet() { return this.hoja }
  getValues() {
    const out = []
    for (let i = 0; i < this.nf; i++) {
      const fila = []
      for (let j = 0; j < this.nc; j++) fila.push(this.hoja.celda(this.f + i, this.c + j))
      out.push(fila)
    }
    return out
  }
  getValue() { return this.hoja.celda(this.f, this.c) }
  setValues(v) {
    if (v.length !== this.nf || v.some((r) => r.length !== this.nc)) {
      throw new Error(`Las dimensiones no coinciden: ${v.length}x${v[0]?.length} vs ${this.nf}x${this.nc}`)
    }
    v.forEach((fila, i) => fila.forEach((x, j) => this.hoja.poner(this.f + i, this.c + j, x)))
    return this
  }
  setValue(x) { this.hoja.poner(this.f, this.c, x); return this }
  setNumberFormat(fmt) {
    for (let j = 0; j < this.nc; j++) this.hoja.formatos.set(this.c + j, fmt)
    return this
  }
  setFontWeight() { return this }
  setDataValidation(regla) {
    for (let j = 0; j < this.nc; j++) this.hoja.validaciones.set(this.c + j, regla)
    return this
  }
}

class Hoja {
  constructor(nombre) {
    this.nombre = nombre
    this.celdas = new Map()
    this.formatos = new Map() // columna -> formato
    this.validaciones = new Map()
    this.formulasInyectadas = 0
  }
  getName() { return this.nombre }
  getMaxRows() { return this.maxFilas ?? 1000 }
  insertRowsAfter(_, n) { this.maxFilas = this.getMaxRows() + n }
  setFrozenRows() {}
  celda(f, c) { return this.celdas.has(`${f},${c}`) ? this.celdas.get(`${f},${c}`) : '' }
  poner(f, c, x) {
    // Como en Google: un texto que empieza con "=" se vuelve fórmula salvo que la celda sea de texto plano.
    if (typeof x === 'string' && x.startsWith('=') && this.formatos.get(c) !== '@') this.formulasInyectadas++
    this.celdas.set(`${f},${c}`, x)
  }
  getLastRow() {
    let m = 0
    for (const [k, v] of this.celdas) if (v !== '') m = Math.max(m, +k.split(',')[0])
    return m
  }
  getLastColumn() {
    let m = 0
    for (const [k, v] of this.celdas) if (v !== '') m = Math.max(m, +k.split(',')[1])
    return m
  }
  getRange(f, c, nf, nc) { return new Rango(this, f, c, nf, nc) }
  filas() {
    const out = []
    for (let r = 1; r <= this.getLastRow(); r++) {
      const fila = []
      for (let c = 1; c <= this.getLastColumn(); c++) fila.push(this.celda(r, c))
      out.push(fila)
    }
    return out
  }
}

class Planilla {
  constructor() { this.hojas = new Map(); this.zona = null }
  getSheetByName(n) { return this.hojas.get(n) || null }
  insertSheet(n) {
    if (this.hojas.has(n)) throw new Error('Ya existe la hoja ' + n)
    const h = new Hoja(n); this.hojas.set(n, h); return h
  }
  setSpreadsheetTimeZone(z) { this.zona = z }
  /** Atajo de prueba: crea una hoja con filas ya escritas. */
  sembrar(nombre, filas) {
    const h = this.insertSheet(nombre)
    filas.forEach((fila, i) => fila.forEach((x, j) => { if (x !== '') h.poner(i + 1, j + 1, x) }))
    return h
  }
}

export function crearEntorno({ planillaId = 'PLANILLA_DE_PRUEBA', archivos, ss = new Planilla() } = {}) {
  const disparadores = []
  const bloqueos = { tomados: 0, liberados: 0, ocupado: false }
  const correos = []
  const cuota = { restante: 100, falla: false }
  const cache = new Map()

  const sandbox = {
    console,
    Logger: { log() {} },
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: (k) => (k === 'PLANILLA_ID' ? planillaId : null) }),
    },
    SpreadsheetApp: {
      openById: (id) => {
        if (id !== 'PLANILLA_DE_PRUEBA') throw new Error('ID desconocido')
        return ss
      },
      newDataValidation: () => {
        const r = {}
        const b = {
          requireValueInList: (lista) => { r.lista = lista; return b },
          setAllowInvalid: () => b,
          build: () => r,
        }
        return b
      },
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => { bloqueos.tomados++ },
        tryLock: () => { if (bloqueos.ocupado) return false; bloqueos.tomados++; return true },
        releaseLock: () => { bloqueos.liberados++ },
      }),
    },
    ScriptApp: {
      getProjectTriggers: () => disparadores.map((f) => ({ getHandlerFunction: () => f })),
      newTrigger: (f) => {
        const b = {
          forSpreadsheet: () => b,
          onEdit: () => b,
          create: () => { disparadores.push(f) },
        }
        return b
      },
    },
    Utilities: {
      formatDate: (d, zona, patron) => {
        const p = Object.fromEntries(
          new Intl.DateTimeFormat('en-CA', {
            timeZone: zona, hourCycle: 'h23',
            year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
          }).formatToParts(d).map((x) => [x.type, x.value]),
        )
        return patron.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day)
          .replace('HH', p.hour).replace('mm', p.minute)
      },
    },
    MailApp: {
      getRemainingDailyQuota: () => cuota.restante,
      sendEmail: (m) => {
        if (cuota.falla) throw new Error('No se pudo enviar')
        cuota.restante--
        correos.push(m)
      },
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (cache.has(k) ? cache.get(k) : null),
        put: (k, v) => { cache.set(k, v) },
      }),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (texto) => ({
        texto,
        tipo: null,
        setMimeType(t) { this.tipo = t; return this },
        getContent() { return this.texto },
      }),
    },
  }
  vm.createContext(sandbox)
  for (const ruta of archivos) {
    vm.runInContext(readFileSync(join(raiz, ruta), 'utf8'), sandbox, { filename: ruta })
  }
  return { ss, sandbox, disparadores, bloqueos, correos, cuota, cache, ejecutar: (js) => vm.runInContext(js, sandbox) }
}

const COMUN = [
  'comun/esquema.js', 'comun/planilla.js', 'comun/disponibilidad.js', 'comun/correos.js',
]
export const ARCHIVOS_PANEL = [...COMUN, 'panel/instalar.js', 'panel/numeros.js']
export const ARCHIVOS_PUBLICO = [...COMUN, 'publico/api.js']
export { Planilla }
