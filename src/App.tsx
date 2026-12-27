import { useEffect, useRef, useState, type FormEvent } from 'react'
import { books, type Book } from './books'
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

const categories = [
  'Arqueología',
  'Antropología',
  'Arqueoastronomía',
  'Astronomía',
  'Arquitectura',
  'Historia',
]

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

function BookInquiry({
  sentTo,
  onSend,
}: {
  sentTo?: string
  onSend: (email: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  if (sentTo) {
    return (
      <>
        <div className="button-row">
          <button className="btn btn--solid btn--lg" disabled type="button">
            Consulta enviada
          </button>
        </div>
        <p className="availability" role="status">
          <span className="status-dot" />
          Te responderemos a {sentTo}
        </p>
      </>
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('Ingresa un correo electrónico válido.')
      inputRef.current?.focus()
      return
    }
    onSend(value)
  }

  return (
    <>
      {open ? (
        <form className="inquiry-form" noValidate onSubmit={submit}>
          <input
            aria-describedby={error ? 'inquiry-error' : undefined}
            aria-invalid={Boolean(error)}
            aria-label="Tu correo electrónico"
            autoComplete="email"
            className="inquiry-input"
            onChange={(event) => {
              setEmail(event.target.value)
              setError('')
            }}
            placeholder="tu@correo.com"
            ref={inputRef}
            type="email"
            value={email}
          />
          <button className="btn btn--solid btn--lg" type="submit">
            Enviar
          </button>
        </form>
      ) : (
        <div className="button-row">
          <button
            aria-expanded="false"
            className="btn btn--solid btn--lg"
            onClick={() => setOpen(true)}
            type="button"
          >
            Consultar disponibilidad
          </button>
        </div>
      )}
      {error ? (
        <p className="inquiry-error" id="inquiry-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="availability">
          <span className="status-dot" />
          Disponible para consulta
        </p>
      )}
    </>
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
  const [openCategory, setOpenCategory] = useState<string | null>(null)
  const [activeCategory, setActiveCategory] = useState(categories[0])
  const [categoryPages, setCategoryPages] = useState<Record<string, number>>({})
  const [pendingCategory, setPendingCategory] = useState<string | null>(null)
  const [selectedBook, setSelectedBook] = useState<Book | null>(null)
  const [query, setQuery] = useState('')
  const [inquiries, setInquiries] = useState<Record<number, string>>({})
  const [showAbout, setShowAbout] = useState(false)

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
        setActiveCategory(current.dataset.categorySection || categories[0])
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
    setSelectedBook(null)
    setQuery('')
    setPendingCategory(category)
  }

  const chooseBook = (book: Book) => {
    setSelectedBook(book)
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
              <span className="sr-only">
                Buscar por título, autor o categoría
              </span>
              <input
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar en el catálogo"
                type="search"
                value={query}
              />
            </label>
          </div>
          <a className="btn btn--solid btn--md about-nav-button" href="#">
            Sobre la biblioteca
          </a>
        </header>

        {selectedBook ? (
          <section className="book-detail" aria-live="polite">
            <div className="detail-cover-wrap">
              <button
                className="btn btn--outline btn--sm detail-back"
                onClick={() => setSelectedBook(null)}
                type="button"
              >
                Volver
              </button>
              <BookCover book={selectedBook} large />
            </div>

            <div className="detail-copy">
              <div>
                <p className="eyebrow">
                  {selectedBook.category} · {selectedBook.type}
                </p>
                <h1>{selectedBook.title}</h1>
                <p className="detail-author">{selectedBook.author}</p>
              </div>

              <div className="detail-actions">
                <dl className="metadata">
                  <div>
                    <dt>Editorial</dt>
                    <dd>{selectedBook.publisher || 'Sin información'}</dd>
                  </div>
                  <div>
                    <dt>Año</dt>
                    <dd>{selectedBook.year || 'Sin información'}</dd>
                  </div>
                  <div>
                    <dt>Tipo</dt>
                    <dd>{selectedBook.type || 'Sin información'}</dd>
                  </div>
                  <div>
                    <dt>ISBN / ISSN</dt>
                    <dd>{selectedBook.isbn || 'Sin información'}</dd>
                  </div>
                </dl>

                <BookInquiry
                  key={selectedBook.id}
                  onSend={(email) =>
                    setInquiries((current) => ({
                      ...current,
                      [selectedBook.id]: email,
                    }))
                  }
                  sentTo={inquiries[selectedBook.id]}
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
                <span>Sin resultados</span>
                <h2>No encontramos ese título.</h2>
                <button
                  className="btn btn--outline btn--md"
                  onClick={() => setQuery('')}
                  type="button"
                >
                  Limpiar búsqueda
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
            <span className="modal-number">01 / Nosotros</span>
            <h2 id="about-title">Biblioteca Juan Mouat</h2>
            <p>
              Un fondo bibliográfico especializado en arqueología,
              antropología, arqueoastronomía, astronomía, arquitectura e
              historia.
            </p>
            <div className="about-stats">
              <div>
                <strong>{books.length}</strong>
                <span>Documentos catalogados</span>
              </div>
              <div>
                <strong>{categories.length}</strong>
                <span>Áreas de conocimiento</span>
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
