// Datos del sitio que cambian con el tiempo. Todo está aquí, en un solo lugar.
//
// El repositorio es público: no escribas aquí un correo personal.
// Para probar en tu computador con un correo propio, créalo en un archivo
// `.env.local` (no se sube a GitHub):
//   VITE_CORREO_BIBLIOTECA=<tu correo con la etiqueta +bjm>
//   VITE_API_URL=https://script.google.com/macros/s/.../exec

/** Marcadores de datos que faltan. Se ven tal cual en el sitio para que se note. */
export const PENDIENTE_DIRECCION = '[DIRECCIÓN PENDIENTE]'
export const PENDIENTE_MAPS = '[ENLACE A MAPS PENDIENTE]'
export const PENDIENTE_SIGNIFICADO = '[SIGNIFICADO PENDIENTE]'

// ANTES DE PUBLICAR: poner el correo definitivo de la biblioteca (no uno personal).
// `npm run revisar-publicacion` detiene la publicación mientras esté vacío o sea personal.
export const CORREO_BIBLIOTECA: string = import.meta.env.VITE_CORREO_BIBLIOTECA ?? ''

/** Dirección web de la API publicada (Apps Script, proyecto "publico"). */
export const API_URL: string = import.meta.env.VITE_API_URL ?? ''

/** Se usan solo si la API no responde. Con la API, mandan los valores de la planilla (pestaña Config). */
export const RESPALDO = {
  diasRetiro: 5,
  diasPrestamo: 30,
  direccion: PENDIENTE_DIRECCION,
  enlaceMaps: PENDIENTE_MAPS,
}

export const SIGNIFICADO_NOMBRE = PENDIENTE_SIGNIFICADO
