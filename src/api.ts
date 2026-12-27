import { API_URL, RESPALDO } from './config'
import type { Book } from './books'

export type Ajustes = {
  diasRetiro: number
  diasPrestamo: number
  direccion: string
  enlaceMaps: string
}

export type Catalogo = { libros: Book[]; ajustes: Ajustes }

export type Resultado =
  | { ok: true; retirarHasta?: string; correoEnviado?: boolean }
  | { ok: false; codigo: string }

type LibroApi = {
  numero: number
  titulo: string
  autor: string
  categoria: string
  editorial: string
  anio: string
  tipo: string
  isbn: string
  copias: number
  disponibles: number
}

const ESPERA_MS = 20000

async function pedir(opciones?: RequestInit): Promise<unknown> {
  const control = new AbortController()
  const reloj = setTimeout(() => control.abort(), ESPERA_MS)
  try {
    const respuesta = await fetch(API_URL, { ...opciones, signal: control.signal })
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`)
    return await respuesta.json()
  } finally {
    clearTimeout(reloj)
  }
}

/** Lee el catálogo. Reintenta una vez sin avisar; si vuelve a fallar, lanza el error. */
export async function cargarCatalogo(): Promise<Catalogo> {
  if (!API_URL) throw new Error('API sin configurar')
  let datos: unknown
  try {
    datos = await pedir()
  } catch {
    datos = await pedir()
  }
  const d = datos as {
    ok?: boolean
    libros?: LibroApi[]
    config?: { dias_retiro?: number; dias_prestamo?: number; direccion?: string; enlace_maps?: string }
  }
  if (!d || d.ok !== true || !Array.isArray(d.libros)) throw new Error('Respuesta inválida')
  const c = d.config ?? {}
  return {
    libros: d.libros.map((l) => ({
      id: l.numero,
      category: l.categoria,
      author: l.autor,
      title: l.titulo,
      publisher: l.editorial,
      year: l.anio,
      type: l.tipo,
      isbn: l.isbn,
      copies: l.copias,
      available: l.disponibles,
    })),
    ajustes: {
      diasRetiro: c.dias_retiro || RESPALDO.diasRetiro,
      diasPrestamo: c.dias_prestamo || RESPALDO.diasPrestamo,
      direccion: c.direccion || RESPALDO.direccion,
      enlaceMaps: c.enlace_maps || RESPALDO.enlaceMaps,
    },
  }
}

/**
 * Envía una acción. Va como texto plano con JSON (no como application/json) para
 * que el navegador no haga la verificación previa de CORS, que Apps Script no responde.
 * Devuelve ok solo si el servidor lo confirma.
 */
export async function enviarAccion(cuerpo: Record<string, unknown>): Promise<Resultado> {
  if (!API_URL) return { ok: false, codigo: 'sin_api' }
  try {
    const d = (await pedir({
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(cuerpo),
    })) as { ok?: boolean; codigo?: string; retirar_hasta?: string; correo_enviado?: boolean }
    if (d && d.ok === true) {
      return { ok: true, retirarHasta: d.retirar_hasta, correoEnviado: d.correo_enviado }
    }
    return { ok: false, codigo: d?.codigo || 'error' }
  } catch {
    return { ok: false, codigo: 'red' }
  }
}
