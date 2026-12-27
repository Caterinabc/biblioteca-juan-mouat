import { useEffect, useRef, useState, type FormEvent } from 'react'
import { books as librosRespaldo, type Book } from './books'
import { cargarCatalogo, type Ajustes } from './api'
import { RESPALDO, SIGNIFICADO_NOMBRE } from './config'
import Disponibilidad, { EnlaceMaps, type EstadoCatalogo } from './Disponibilidad'
import logo from './assets/logo-bjm.png'

// Portadas: src/assets/covers/<titulo-del-libro>.jpg (ver coverKey). Se asignan por
// titulo y no por numero, asi sobreviven a renumeraciones y las copias de un mismo
// libro comparten imagen. Sin archivo, se usa el placeholder.
const coverFiles = import.meta.glob<string>('./assets/covers/*.{jpg,jpeg,png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const covers: Record<string, string> = {}
for (const [path, url] of Object.entries(coverFiles)) {
  const key = path.split('/').pop()?.replace(/\.[^.]+$/, '')
  if (key) covers[key] = url
}

function coverKey(title: string) {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}


// Orden en que se muestran las categorías. Una categoría nueva en la planilla
// aparece sola al final; una sin libros no se muestra.
const ORDEN_CATEGORIAS = [
  'Arqueología',
  'Antropología',
  'Arqueoastronomía',
  'Astronomía',
  'Arquitectura',
  'Historia',
  'Medioambiente',
  'Literatura',
  'Miscelánea',
]

const AJUSTES_RESPALDO: Ajustes = {
  diasRetiro: RESPALDO.diasRetiro,
  diasPrestamo: RESPALDO.diasPrestamo,
  direccion: RESPALDO.direccion,
  enlaceMaps: RESPALDO.enlaceMaps,
}

/** ISSN en revistas, ISBN en libros. El valor va sin repetir la sigla. */
function datoIsbn(book: Book): { etiqueta: string; valor: string } | null {
  const crudo = (book.isbn || '').trim()
  if (!crudo) return null
  const esIssn = /^issn/i.test(crudo) || /revista/i.test(book.type || '')
  return {
    etiqueta: esIssn ? 'ISSN' : 'ISBN',
    valor: crudo.replace(/^(isbn|issn)[\s:]*/i, ''),
  }
}

function ArrowIcon({ open = false }: { open?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={open ? 'arrow arrow--open' : 'arrow'}
      viewBox="0 0 16 16"
    >
      <path d="m5 2 6 6-6 6" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" className="search-icon" viewBox="0 0 24 24">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 5 5" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <path d="M3 3l14 14M17 3 3 17" />
    </svg>
  )
}

function BookCover({
  book,
  large = false,
}: {
  book: Book
  large?: boolean
}) {
  const variant = (book.id % 4) + 1
  const [failed, setFailed] = useState(false)
  const src = failed ? undefined : covers[coverKey(book.title)]

  return (
    <div
      className={`book-cover cover--${variant}${large ? ' book-cover--large' : ''}${src ? ' book-cover--photo' : ''}`}
      aria-hidden="true"
      data-category={book.category}
    >
      {src ? (
        <>
          <span className="cover-fill" style={{ backgroundImage: `url("${src}")` }} />
          <img
            alt=""
            className="cover-img"
            decoding="async"
            loading="lazy"
            onError={() => setFailed(true)}
            src={src}
          />
        </>
      ) : (
        <span className="cover-shape" />
      )}
    </div>
  )
}

export default function App() {
  const [books, setBooks] = useState<Book[]>(librosRespaldo)
  const [estado, setEstado] = useState<EstadoCatalogo>('cargando')
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_RESPALDO)
  const [openCategory, setOpenCategory] = useState<string | null>(null)
  const [categoryPages, setCategoryPages] = useState<Record<string, number>>({})
  const [pendingCategory, setPendingCategory] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [showAbout, setShowAbout] = useState(false)

  const categories = [
    ...ORDEN_CATEGORIAS,
    ...Array.from(new Set(books.map((book) => book.category))).filter(
      (nombre) => nombre && !ORDEN_CATEGORIAS.includes(nombre),
    ),
  ].filter((nombre) => books.some((book) => book.category === nombre))
  const [activeCategory, setActiveCategory] = useState(ORDEN_CATEGORIAS[0])
  const selectedBook = books.find((book) => book.id === selectedId) ?? null

  const actualizarCatalogo = async () => {
    try {
      const catalogo = await cargarCatalogo()
      setBooks(catalogo.libros)
      setAjustes(catalogo.ajustes)
      setEstado('listo')
    } catch {
      // Se reintentó una vez dentro de cargarCatalogo. Si ya había datos buenos, se conservan.
      setEstado((actual) => (actual === 'listo' ? 'listo' : 'error'))
    }
  }

  useEffect(() => {
    void actualizarCatalogo()
  }, [])

  useEffect(() => {
    if (!showAbout) return
    const cerrar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setShowAbout(false)
    }
    window.addEventListener('keydown', cerrar)
    return () => window.removeEventListener('keydown', cerrar)
  }, [showAbout])

  const term = query.trim().toLocaleLowerCase('es')
  const visibleBooks = books.filter(
    (book) =>
      !term ||
      book.title.toLocaleLowerCase('es').includes(term) ||
      book.author.toLocaleLowerCase('es').includes(term) ||
      book.category.toLocaleLowerCase('es').includes(term),
  )

  useEffect(() => {
    if (selectedBook) return

    let frame = 0
    const updateActiveCategory = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const sections = Array.from(
          document.querySelectorAll<HTMLElement>('[data-category-section]'),
        )
        if (!sections.length) return

        const checkpoint = 140
        let current = sections[0]
        sections.forEach((section) => {
          if (section.getBoundingClientRect().top <= checkpoint) {
            current = section
          }
        })
        setActiveCategory(current.dataset.categorySection || ORDEN_CATEGORIAS[0])
      })
    }

    updateActiveCategory()
    window.addEventListener('scroll', updateActiveCategory, { passive: true })
    window.addEventListener('resize', updateActiveCategory)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', updateActiveCategory)
      window.removeEventListener('resize', updateActiveCategory)
    }
  }, [selectedBook, term])

  useEffect(() => {
    if (!pendingCategory || selectedBook || term) return

    const frame = requestAnimationFrame(() => {
      const section = document.querySelector<HTMLElement>(
        `[data-category-section="${pendingCategory}"]`,
      )
      section?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setPendingCategory(null)
    })

    return () => cancelAnimationFrame(frame)
  }, [pendingCategory, selectedBook, term])

  const goToCategory = (category: string, isOpen: boolean) => {
    setOpenCategory(isOpen ? null : category)
    setActiveCategory(category)
    setSelectedId(null)
    setQuery('')
    setPendingCategory(category)
  }

  const chooseBook = (book: Book) => {
    setSelectedId(book.id)
    setActiveCategory(book.category)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div
      className={
        selectedBook ? 'app-shell app-shell--detail' : 'app-shell'
      }
    >
      <aside className="sidebar">
        <div className="brand">
          <img
            className="brand-logo"
            src={logo}
            alt="Biblioteca Juan Mouat – Wanglen ñi Trawun"
          />
        </div>

        <nav className="category-list" aria-label="Categorías bibliográficas">
          {categories.map((category) => {
            const categoryBooks = books.filter(
              (book) =>
                book.category === category && visibleBooks.includes(book),
            )
            const total = books.filter(
              (book) => book.category === category,
            ).length
            const isOpen = openCategory === category
            const isActive = activeCategory === category
            const pageSize = 10
            const pageCount = Math.max(
              1,
              Math.ceil(categoryBooks.length / pageSize),
            )
            const currentPage = Math.min(
              categoryPages[category] || 0,
              pageCount - 1,
            )
            const paginatedBooks = categoryBooks.slice(
              currentPage * pageSize,
              (currentPage + 1) * pageSize,
            )

            return (
              <section
                className={
                  isActive ? 'category category--active' : 'category'
                }
                key={category}
              >
                <button
                  aria-expanded={isOpen}
                  className={
                    isActive
                      ? 'category-toggle category-toggle--active'
                      : 'category-toggle'
                  }
                  onClick={() => goToCategory(category, isOpen)}
                  type="button"
                >
                  <span>{category}</span>
                  <span className="category-meta">
                    {total.toString().padStart(2, '0')}
                    <ArrowIcon open={isOpen} />
                  </span>
                </button>
                <div
                  className={isOpen ? 'book-list book-list--open' : 'book-list'}
                >
                  <div>
                    <div className="book-page-items">
                      {paginatedBooks.map((book) => (
                        <button
                          className={
                            selectedBook?.id === book.id
                              ? 'book-link book-link--active'
                              : 'book-link'
                          }
                          key={book.id}
                          onClick={() => chooseBook(book)}
                          type="button"
                        >
                          <span>{book.title}</span>
                          <small>{book.author}</small>
                        </button>
                      ))}
                      {categoryBooks.length === 0 && (
                        <p className="empty-category">Sin coincidencias</p>
                      )}
                    </div>
                    {categoryBooks.length > pageSize && (
                      <div className="list-pagination">
                        <button
                          aria-label={`Página anterior de ${category}`}
                          className="btn btn--solid btn--sm btn--icon"
                          disabled={currentPage === 0}
                          onClick={() =>
                            setCategoryPages((current) => ({
                              ...current,
                              [category]: currentPage - 1,
                            }))
                          }
                          type="button"
                        >
                          ←
                        </button>
                        <span>
                          {currentPage + 1} / {pageCount}
                        </span>
                        <button
                          aria-label={`Página siguiente de ${category}`}
                          className="btn btn--solid btn--sm btn--icon"
                          disabled={currentPage === pageCount - 1}
                          onClick={() =>
                            setCategoryPages((current) => ({
                              ...current,
                              [category]: currentPage + 1,
                            }))
                          }
                          type="button"
                        >
                          →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )
          })}
        </nav>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <label className="search">
              <SearchIcon />
              <span className="sr-only">Título, autor o categoría</span>
              <input
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Título, autor o categoría"
                type="search"
                value={query}
              />
            </label>
          </div>
          <button
            className="btn btn--solid btn--md about-nav-button"
            onClick={() => setShowAbout(true)}
            type="button"
          >
            Sobre la biblioteca
          </button>
        </header>

        {selectedBook ? (
          <section className="book-detail" aria-live="polite">
            <div className="detail-cover-wrap">
              <button
                className="btn btn--outline btn--sm detail-back"
                onClick={() => setSelectedId(null)}
                type="button"
              >
                Volver al catálogo
              </button>
              <BookCover book={selectedBook} large />
            </div>

            <div className="detail-copy">
              <div>
                <p className="eyebrow">
                  {[selectedBook.category, selectedBook.type]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <h1>{selectedBook.title}</h1>
                <p className="detail-author">{selectedBook.author}</p>
              </div>

              <div className="detail-actions">
                <dl className="metadata">
                  {[
                    { etiqueta: 'Editorial', valor: selectedBook.publisher },
                    { etiqueta: 'Año', valor: selectedBook.year },
                    { etiqueta: 'Tipo', valor: selectedBook.type },
                    datoIsbn(selectedBook),
                  ]
                    .filter((dato) => dato && dato.valor)
                    .map((dato) => (
                      <div key={dato!.etiqueta}>
                        <dt>{dato!.etiqueta}</dt>
                        <dd>{dato!.valor}</dd>
                      </div>
                    ))}
                </dl>

                <Disponibilidad
                  ajustes={ajustes}
                  book={selectedBook}
                  estado={estado}
                  key={selectedBook.id}
                  onActualizar={() => void actualizarCatalogo()}
                />
              </div>
            </div>
          </section>
        ) : (
          <div className="catalog-sections" aria-label="Libros del catálogo">
            {visibleBooks.length ? (
              categories.map((category) => {
                const categoryBooks = visibleBooks.filter(
                  (book) => book.category === category,
                )
                if (!categoryBooks.length) return null

                return (
                  <section
                    aria-label={category}
                    className="catalog-grid catalog-category"
                    data-category-section={category}
                    key={category}
                  >
                    {categoryBooks.map((book) => (
                      <article className="book-card" key={book.id}>
                        <button
                          aria-label={`Ver ${book.title}`}
                          className="cover-button"
                          onClick={() => chooseBook(book)}
                          type="button"
                        >
                          <BookCover book={book} />
                          <span className="view-label">Ver ficha</span>
                        </button>
                        <button
                          className="card-copy"
                          onClick={() => chooseBook(book)}
                          type="button"
                        >
                          <strong>{book.title}</strong>
                          <span>{book.author}</span>
                        </button>
                      </article>
                    ))}
                  </section>
                )
              })
            ) : (
              <div className="empty-state">
                <h2 className="empty-state__text">
                  No encontramos libros para “{query.trim()}”. Revisa la
                  ortografía o prueba con el apellido del autor.
                </h2>
                <button
                  className="btn btn--outline btn--md"
                  onClick={() => setQuery('')}
                  type="button"
                >
                  Ver todo el catálogo
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {showAbout && (
        <div
          aria-labelledby="about-title"
          aria-modal="true"
          className="modal-backdrop"
          role="dialog"
        >
          <div className="about-modal">
            <button
              aria-label="Cerrar"
              className="btn btn--outline btn--sm btn--icon modal-close"
              onClick={() => setShowAbout(false)}
              type="button"
            >
              <CloseIcon />
            </button>
            <h2 id="about-title">Biblioteca Juan Mouat</h2>
            <p>
              Reunimos libros y revistas de arqueología, antropología,
              arqueoastronomía, astronomía, arquitectura, historia y
              medioambiente. Busca en el catálogo y reserva en línea. Tienes{' '}
              {ajustes.diasRetiro} días para retirar el libro en la biblioteca y{' '}
              {ajustes.diasPrestamo} para devolverlo.
            </p>
            <p className="about-address">
              Retiro y devolución: {ajustes.direccion}
              {' '}
              <EnlaceMaps enlace={ajustes.enlaceMaps} />
            </p>
            <p className="about-meaning">
              Wanglen ñi Trawun: {SIGNIFICADO_NOMBRE}
            </p>
            <div className="about-stats">
              <div>
                <strong>{books.length}</strong>
                <span>Libros y revistas</span>
              </div>
              <div>
                <strong>{categories.length}</strong>
                <span>Categorías</span>
              </div>
            </div>
            <button
              className="btn btn--solid btn--md"
              onClick={() => setShowAbout(false)}
              type="button"
            >
              Explorar el catálogo
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
