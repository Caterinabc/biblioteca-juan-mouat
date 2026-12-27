import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Book } from './books'
import type { Ajustes } from './api'
import { enviarAccion } from './api'
import { CORREO_BIBLIOTECA } from './config'
import { fechaLarga } from './fechas'

export type EstadoCatalogo = 'cargando' | 'listo' | 'error'

const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MENSAJE_CORREO = 'Revisa el correo. Debe tener este formato: nombre@correo.cl'

/** Enlace a Google Maps. Si todavía es un marcador pendiente, se muestra como texto. */
export function EnlaceMaps({ enlace }: { enlace: string }) {
  if (/^https?:\/\//i.test(enlace)) {
    return (
      <a className="text-link" href={enlace} rel="noreferrer" target="_blank">
        Ver en Google Maps
      </a>
    )
  }
  return <span>Ver en Google Maps: {enlace}</span>
}

function Direccion({ ajustes }: { ajustes: Ajustes }) {
  return (
    <p className="availability-address">
      <span>{ajustes.direccion}</span>
      <EnlaceMaps enlace={ajustes.enlaceMaps} />
    </p>
  )
}

/** Cuando no se pudo comprobar la disponibilidad: consulta por correo, sin usar la API. */
function SinConexion({ book }: { book: Book }) {
  const [copiado, setCopiado] = useState(false)
  const correo = CORREO_BIBLIOTECA
  const asunto = `Consulta por “${book.title}”`
  const mensaje =
    `Hola:\n\nQuisiera consultar por este libro.\n\n` +
    `Título: ${book.title}\nAutor: ${book.author}\nNúmero: ${book.id}\n`
  const enlace = correo
    ? `mailto:${correo.replace('+', '%2B')}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(mensaje)}`
    : ''

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(correo)
      setCopiado(true)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <>
      <p className="availability availability--above" role="status">
        <span className="status-dot status-dot--off" />
        No pudimos comprobar si está disponible. Escríbenos y te respondemos.
      </p>
      <div className="button-row">
        {enlace ? (
          <a className="btn btn--solid btn--lg" href={enlace}>
            Enviar consulta
          </a>
        ) : (
          <button className="btn btn--solid btn--lg" disabled type="button">
            Enviar consulta
          </button>
        )}
      </div>
      {correo ? (
        <p className="availability-address">
          <span>{correo}</span>
          <button className="text-link" onClick={copiar} type="button">
            {copiado ? 'Copiado' : 'Copiar'}
          </button>
        </p>
      ) : (
        <p className="availability-address">
          <span>Falta configurar el correo de la biblioteca.</span>
        </p>
      )}
    </>
  )
}

export default function Disponibilidad({
  book,
  estado,
  ajustes,
  onActualizar,
}: {
  book: Book
  estado: EstadoCatalogo
  ajustes: Ajustes
  onActualizar: () => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [trampa, setTrampa] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [reservaHasta, setReservaHasta] = useState<string | null>(null)
  const [avisoPara, setAvisoPara] = useState<string | null>(null)
  const primerCampo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (abierto) primerCampo.current?.focus()
  }, [abierto])

  // La confirmación se queda aunque la cantidad de copias cambie después de reservar.
  if (reservaHasta !== null) {
    const fecha = fechaLarga(reservaHasta)
    return (
      <div className="confirmation" role="status">
        <p className="confirmation-title">
          Reserva confirmada. Retira el libro en la biblioteca hasta el {fecha}.
        </p>
        <Direccion ajustes={ajustes} />
      </div>
    )
  }

  if (avisoPara !== null) {
    return (
      <>
        <div className="button-row">
          <button className="btn btn--solid btn--lg" disabled type="button">
            Aviso pedido
          </button>
        </div>
        <p className="availability" role="status">
          <span className="status-dot" />
          Te escribiremos a {avisoPara} cuando vuelva
        </p>
      </>
    )
  }

  if (estado === 'cargando') {
    return (
      <p className="availability" role="status">
        <span className="status-dot status-dot--wait" />
        Comprobando disponibilidad…
      </p>
    )
  }

  if (estado === 'error' || book.available === undefined) {
    return <SinConexion book={book} />
  }

  const hayCopias = book.available > 0

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault()
    const correoLimpio = correo.trim()
    if (hayCopias && nombre.trim().length < 2) {
      setError('Escribe tu nombre.')
      primerCampo.current?.focus()
      return
    }
    if (!FORMATO_CORREO.test(correoLimpio)) {
      setError(MENSAJE_CORREO)
      return
    }
    setError('')
    setEnviando(true)
    const resultado = hayCopias
      ? await enviarAccion({
          accion: 'reservar',
          numero: book.id,
          nombre: nombre.trim(),
          correo: correoLimpio,
          sitio_web: trampa,
        })
      : await enviarAccion({
          accion: 'avisar',
          numero: book.id,
          correo: correoLimpio,
          sitio_web: trampa,
        })
    setEnviando(false)

    if (resultado.ok) {
      if (hayCopias) setReservaHasta(resultado.retirarHasta ?? '')
      else setAvisoPara(correoLimpio)
      onActualizar()
      return
    }

    switch (resultado.codigo) {
      case 'sin_copias':
        setError('Alguien reservó la última copia hace un momento.')
        onActualizar()
        break
      case 'hay_copias':
        setError('Volvió una copia. Ya puedes reservarla.')
        onActualizar()
        break
      case 'repetido':
        setError('Ya reservaste este libro. Revisa tu correo.')
        break
      case 'demasiados':
        setError('Hiciste varios intentos seguidos. Espera unos minutos y vuelve a probar.')
        break
      default:
        setError(
          hayCopias
            ? 'No pudimos guardar tu reserva. Tus datos siguen aquí; inténtalo de nuevo.'
            : 'No pudimos guardar tu aviso. Tu correo sigue aquí; inténtalo de nuevo.',
        )
    }
  }

  const etiquetaAbrir = hayCopias ? 'Reservar' : 'Avísame cuando vuelva'
  const etiquetaEnviar = hayCopias ? 'Reservar' : 'Pedir aviso'

  return (
    <>
      {abierto ? (
        <form
          className={hayCopias ? 'inquiry-form inquiry-form--stack' : 'inquiry-form'}
          noValidate
          onSubmit={enviar}
        >
          {hayCopias && (
            <input
              aria-label="Tu nombre"
              autoComplete="name"
              className="inquiry-input"
              maxLength={80}
              onChange={(e) => {
                setNombre(e.target.value)
                setError('')
              }}
              placeholder="Tu nombre"
              ref={primerCampo}
              type="text"
              value={nombre}
            />
          )}
          <input
            aria-describedby={error ? 'inquiry-error' : undefined}
            aria-invalid={Boolean(error)}
            aria-label="Tu correo electrónico"
            autoComplete="email"
            className="inquiry-input"
            maxLength={120}
            onChange={(e) => {
              setCorreo(e.target.value)
              setError('')
            }}
            placeholder="nombre@correo.cl"
            ref={hayCopias ? undefined : primerCampo}
            type="email"
            value={correo}
          />
          {/* Campo trampa: las personas no lo ven; los programas automáticos lo llenan. */}
          <input
            aria-hidden="true"
            autoComplete="off"
            className="trap-field"
            name="sitio_web"
            onChange={(e) => setTrampa(e.target.value)}
            tabIndex={-1}
            type="text"
            value={trampa}
          />
          <button className="btn btn--solid btn--lg" disabled={enviando} type="submit">
            {enviando ? 'Enviando…' : etiquetaEnviar}
          </button>
        </form>
      ) : (
        <div className="button-row">
          <button
            aria-expanded="false"
            className="btn btn--solid btn--lg"
            onClick={() => setAbierto(true)}
            type="button"
          >
            {etiquetaAbrir}
          </button>
        </div>
      )}
      {error ? (
        <p className="inquiry-error" id="inquiry-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="availability">
          <span className={hayCopias ? 'status-dot' : 'status-dot status-dot--off'} />
          {hayCopias ? 'Disponible en la biblioteca' : 'No disponible por ahora'}
        </p>
      )}
    </>
  )
}
