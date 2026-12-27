import React, { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api";
import { CATEGORIES, SHELVES } from "../config";
import { BookCard } from "../components/BookCard";
import { applyPageSeo } from "../utils/seo";
import { ChristmasBanner } from "../components/ChristmasBanner";

export function HomePage() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  useEffect(() => {
    applyPageSeo({ title: "Medhira — Indian E-Book Store", description: "Discover original sample ebooks across Fiction, Business/Money, Self-Help, Children's books, and Regional language books from independent Indian sellers.", path: "/", noindex: false });
    apiRequest("/api/books")
      .then((data) => setBooks(data.books || []))
      .catch((err) => setError(err.message || "Could not load ebooks right now."))
      .finally(() => setLoading(false));
  }, []);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      if (selectedCategory && b.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.seller.name || "").toLowerCase().includes(q) ||
        (b.seller.city || "").toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [books, query, selectedCategory]);

  const isFiltered = Boolean(query.trim() || selectedCategory);
  const countText = `${books.length} Sample E-Books`;

  return (
    <>
      <ChristmasBanner />
      <section className="hero-section" aria-label="Featured bookstore banner">
        <div className="container">
          <div className="hero-card">
            <img
              src="/assets/hero-banner.jpg"
              alt="Warm sunlit Indian reading corner with stacked books and a cup of chai"
              width="1344"
              height="756"
              fetchPriority="high"
              decoding="async"
              className="hero-bg-img"
            />
            <div className="hero-scrim" aria-hidden="true" />
            <div className="hero-content">
              <p className="hero-eyebrow">Independent Indian E-Book Store</p>
              <h1 className="hero-title">Good reads for quiet mornings and curious minds.</h1>
              <p className="hero-subtitle">
                Browse {loading ? "…" : books.length} original sample ebooks from independent Indian sellers — read 3 free sample pages before you add a book to your library.
              </p>
              <div className="hero-actions">
                <a href="#trending" className="btn btn-primary btn-lg">
                  Browse E-Books
                </a>
                <a href="#categories" className="btn btn-secondary btn-lg">
                  Explore Categories
                </a>
              </div>
              <div className="hero-meta">
                <span>{countText}</span>
                <span>Account-Synced Library</span>
                <span>ePub &amp; PDF Formats</span>
              </div>
            </div>
          </div>

          <div className="search-bar-wrap" role="search">
            <input
              type="search"
              className="search-input"
              placeholder="Search by book title, author, seller, or city…"
              aria-label="Search ebooks"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {(query || selectedCategory) && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("");
                }}
              >
                Clear
              </button>
            )}
          </div>

          {error && (
            <div className="form-message is-error" role="alert" style={{ marginTop: 14 }}>
              {error}
            </div>
          )}

          {loading ? (
            <div className="loading-state">Loading Medhira catalog…</div>
          ) : isFiltered ? (
            <div style={{ marginTop: 22 }}>
              <div className="active-filter-banner">
                <div>
                  <strong>
                    {selectedCategory ? selectedCategory : `Search: "${query.trim()}"`}
                  </strong>{" "}
                  <span className="section-count">
                    ({filteredBooks.length} {filteredBooks.length === 1 ? "book" : "books"})
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setQuery("");
                    setSelectedCategory("");
                  }}
                >
                  Show All Shelves
                </button>
              </div>
              {filteredBooks.length === 0 ? (
                <div className="empty-state" style={{ marginTop: 16 }}>
                  <h2>No matching ebooks found</h2>
                  <p>Try a different title, author, Indian city, or category.</p>
                </div>
              ) : (
                <div className="book-grid" style={{ marginTop: 18 }}>
                  {filteredBooks.map((book) => (
                    <BookCard key={book.id} book={book} />
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {!loading && !isFiltered && (
        <div>
          {SHELVES.map((shelf) => {
            const shelfBooks = books.filter((b) => b.shelf === shelf.key);
            if (shelfBooks.length === 0) return null;
            return (
              <section key={shelf.key} className="store-section" id={shelf.id}>
                <div className="container">
                  <div className="section-header">
                    <div>
                      <h2 className="section-title">{shelf.title}</h2>
                      <p className="section-desc">{shelf.desc}</p>
                    </div>
                    <span className="section-count">
                      {shelfBooks.length} {shelfBooks.length === 1 ? "book" : "books"}
                    </span>
                  </div>
                  <div className="book-grid">
                    {shelfBooks.map((book) => (
                      <BookCard key={book.id} book={book} />
                    ))}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <section className="store-section" id="categories">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Browse by Category</h2>
              <p className="section-desc">Tap any tile to view matching ebooks.</p>
            </div>
            <span className="section-count">{CATEGORIES.length} categories</span>
          </div>
          <div className="category-grid">
            {CATEGORIES.map((cat) => {
              const catCount = books.filter((b) => b.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`category-tile${selectedCategory === cat.id ? " is-active" : ""}`}
                  style={{ background: cat.tint, textAlign: "left" }}
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <div className="category-name">{cat.name}</div>
                  <div className="category-desc">{cat.desc}</div>
                  <div className="category-count" style={{ color: cat.ink }}>
                    {catCount} {catCount === 1 ? "book" : "books"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
