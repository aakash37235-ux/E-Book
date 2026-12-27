import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { normalizeAssetUrl } from "../config";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";

export function LibraryPage() {
  const { user, authLoaded } = useStore();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeBook, setActiveBook] = useState(null);
  const [pageIdx, setPageIdx] = useState(0);

  useEffect(() => {
    applyPageSeo({ title: "My Library — Medhira E-Book Store", description: "Read your purchased ebooks in Medhira My Library.", path: "/library", noindex: true });
    if (!authLoaded) return;
    if (!user) {
      setEntries([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest("/api/library")
      .then((d) => setEntries(d.entries || []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [user, authLoaded]);

  useEffect(() => {
    if (!activeBook) return;
    const onKey = (e) => {
      if (e.key === "Escape") setActiveBook(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeBook]);

  const pages = activeBook && Array.isArray(activeBook.sample_pages) ? activeBook.sample_pages : [];
  const currentPage = pages[pageIdx] || null;

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">My Library</h1>
        <p className="page-subtitle">
          Every book you buy stays in your library — even if the seller later hides or deletes it from the store.
        </p>
      </div>

      {!authLoaded || loading ? (
        <div className="loading-state">Loading your library…</div>
      ) : !user ? (
        <div className="empty-state">
          <h2>Sign in to view your books</h2>
          <p>Your library follows your account across phone and PC.</p>
          <Link to="/account" className="btn btn-primary">Sign In / Sign Up</Link>
        </div>
      ) : entries.length === 0 ? (
        <div className="empty-state">
          <h2>Your library is empty</h2>
          <p>Browse our ebooks and complete checkout to read here.</p>
          <Link to="/" className="btn btn-primary">Browse E-Books</Link>
        </div>
      ) : (
        <div className="library-grid">
          {entries.map((entry) => {
            const book = entry.book;
            const isPaidRazorpay =
              entry.payment_provider === "razorpay" && entry.order_status === "paid";
            return (
              <article key={book.id} className="library-card">
                <div className="book-cover-wrap">
                  <img
                    src={book.cover_image_url || normalizeAssetUrl(book.cover)}
                    alt={book.title}
                    width="540"
                    height="720"
                    loading="lazy"
                    decoding="async"
                    className="book-cover-img"
                  />
                  {book.is_deleted && <span className="owned-tag">Kept for You</span>}
                </div>
                <div className="library-card-body">
                  <span
                    className="sample-badge"
                    style={
                      isPaidRazorpay
                        ? { background: "#e6f4ee", color: "var(--forest)" }
                        : undefined
                    }
                  >
                    {isPaidRazorpay ? "Paid (Razorpay)" : "Sample Purchase"}
                  </span>
                  <h2 className="book-title">{book.title}</h2>
                  <p className="book-author">by {book.author}</p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
                    <button
                      type="button"
                      className="btn btn-forest btn-block"
                      onClick={() => {
                        setActiveBook(book);
                        setPageIdx(0);
                      }}
                    >
                      Read
                    </button>
                    {book.has_uploaded_pdf && (
                      <a
                        href={`/api/uploads/${encodeURIComponent(book.id)}/pdf`}
                        className="btn btn-secondary btn-block"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Download Full PDF
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeBook && (
        <div
          className="modal-backdrop is-open"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveBook(null);
          }}
        >
          <div className="modal-dialog" role="dialog" aria-modal="true" aria-label={`Reading ${activeBook.title}`}>
            <div className="reader-top">
              <div>
                <div className="reader-title">{activeBook.title}</div>
                <div className="reader-meta">by {activeBook.author} • {pages.length} sample pages</div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveBook(null)}>
                Close
              </button>
            </div>
            <div className="reader-paper">
              {currentPage ? (
                <>
                  {currentPage.picture && (
                    <img
                      className="reader-picture"
                      src={normalizeAssetUrl(currentPage.picture)}
                      alt={currentPage.heading}
                    />
                  )}
                  <h3 className="reader-heading">{currentPage.heading}</h3>
                  {Array.isArray(currentPage.body) ? (
                    currentPage.body.map((para, i) => (
                      <p key={i} className="reader-text">{para}</p>
                    ))
                  ) : (
                    <p className="reader-text">{currentPage.body || currentPage.text}</p>
                  )}
                </>
              ) : (
                <p className="reader-text">{activeBook.description}</p>
              )}
            </div>
            <div className="reader-controls">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={pageIdx === 0}
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
              >
                Previous
              </button>
              <span className="section-count">Page {Math.min(pageIdx + 1, Math.max(1, pages.length))} of {Math.max(1, pages.length)}</span>
              <button
                type="button"
                className="btn btn-primary"
                disabled={pageIdx >= pages.length - 1}
                onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
