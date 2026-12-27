const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

/** '2026-03-05' -> '5 de marzo'. Devuelve '' si el texto no es una fecha. */
export function fechaLarga(iso: string | undefined): string {
  const partes = String(iso ?? '').split('-')
  if (partes.length !== 3) return ''
  const mes = MESES[Number(partes[1]) - 1]
  return mes ? `${Number(partes[2])} de ${mes}` : ''
}
