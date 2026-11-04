import { useEffect, useState } from 'react'
import { books, type Book } from './books'

const categories = [
  'Arqueología',
  'Antropología',
  'Arqueoastronomía',
  'Astronomía',
  'Arquitectura',
  'Historia',
]

const categoryCode: Record<string, string> = {
  Arqueología: 'ARQ',
  Antropología: 'ANT',
  Arqueoastronomía: 'ARA',
  Astronomía: 'AST',
  Arquitectura: 'AQT',
  Historia: 'HIS',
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

  return (
    <div
      className={`book-cover cover--${variant}${large ? ' book-cover--large' : ''}`}
      data-category={book.category}
    >
      <span className="cover-code">{categoryCode[book.category]}</span>
      <span className="cover-shape" />
      <div className="cover-copy">
        <strong>{book.title}</strong>
        <span>{book.author}</span>
      </div>
      <span className="cover-library">Biblioteca Juan Mouat</span>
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
  const [reserved, setReserved] = useState<number[]>([])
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

  const toggleReservation = (id: number) => {
    setReserved((current) =>
      current.includes(id)
        ? current.filter((bookId) => bookId !== id)
        : [...current, id],
    )
  }

  return (
    <div
      className={
        selectedBook ? 'app-shell app-shell--detail' : 'app-shell'
      }
    >
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">JM</span>
          <div>
            <strong>Juan Mouat</strong>
            <span>Biblioteca</span>
          </div>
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
          <button
            className="about-nav-button"
            onClick={() => setShowAbout(true)}
            type="button"
          >
            Sobre la biblioteca
            <span aria-hidden="true">↗</span>
          </button>
        </header>

        {selectedBook ? (
          <section className="book-detail" aria-live="polite">
            <div className="detail-cover-wrap">
              <button
                className="detail-back"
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

                <div className="button-row">
                  <button
                    className="button button--primary"
                    onClick={() => toggleReservation(selectedBook.id)}
                    type="button"
                  >
                    {reserved.includes(selectedBook.id)
                      ? 'Reserva realizada'
                      : 'Reservar'}
                  </button>
                </div>
                <p className="availability">
                  <span
                    className={
                      reserved.includes(selectedBook.id)
                        ? 'status-dot status-dot--reserved'
                        : 'status-dot'
                    }
                  />
                  {reserved.includes(selectedBook.id)
                    ? 'Este documento está reservado'
                    : 'Disponible para consulta'}
                </p>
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
                <button onClick={() => setQuery('')} type="button">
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
              className="modal-close"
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
              className="button button--primary"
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
