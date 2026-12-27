import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api";
import { formatRupees, normalizeAssetUrl } from "../config";
import { useStore } from "../context/StoreContext";
import { applyPageSeo, SITE_ORIGIN } from "../utils/seo";

export function BookPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, cartIds, libraryIds, addToCart, showToast } = useStore();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);

  const [reviewsData, setReviewsData] = useState({ count: 0, average: 0, reviews: [] });
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");
  const [reviewErr, setReviewErr] = useState("");

  const loadReviews = useCallback(async () => {
    try {
      const r = await apiRequest(`/api/reviews/${encodeURIComponent(id)}`);
      setReviewsData(r);
      const mine = (r.reviews || []).find((item) => item.is_mine);
      if (mine) {
        setRating(mine.rating);
        setComment(mine.comment);
      }
    } catch {
      // Non-fatal
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setPageIdx(0);
    // A new book must never show the previous book's review draft.
    setRating(5);
    setComment("");
    setReviewMsg("");
    setReviewErr("");
    setReviewsData({ count: 0, average: 0, reviews: [] });
    apiRequest(`/api/books/${encodeURIComponent(id)}`)
      .then((data) => {
        setBook(data.book);
        const b = data.book;
        const imgUrl = b.cover_image_url ? `${SITE_ORIGIN}${b.cover_image_url}` : `${SITE_ORIGIN}/${String(b.cover || "assets/hero-banner.jpg").replace(/^\/+/, "")}`;
        applyPageSeo({
          title: `${b.title} — Medhira E-Book Store`,
          description: `${b.title} by ${b.author} — ${(b.description || "").slice(0, 140)}`,
          path: `/book/${encodeURIComponent(b.id)}`,
          noindex: false,
          ogType: "book",
          image: imgUrl,
          jsonLd: {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Book",
                name: b.title,
                author: { "@type": "Person", name: b.author },
                description: b.description,
                bookFormat: "https://schema.org/EBook",
                numberOfPages: b.pages,
                url: `${SITE_ORIGIN}/book/${encodeURIComponent(b.id)}`,
                image: imgUrl,
                offers: { "@type": "Offer", priceCurrency: "INR", price: String(b.price), availability: "https://schema.org/InStock", seller: { "@type": "Organization", name: b.seller.name } }
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
                  { "@type": "ListItem", position: 2, name: b.category, item: `${SITE_ORIGIN}/#categories` },
                  { "@type": "ListItem", position: 3, name: b.title, item: `${SITE_ORIGIN}/book/${encodeURIComponent(b.id)}` }
                ]
              }
            ]
          }
        });
      })
      .catch(() => {
        setNotFound(true);
        applyPageSeo({ title: "Book Not Found — Medhira E-Book Store", path: `/book/${encodeURIComponent(id)}`, noindex: true });
      })
      .finally(() => setLoading(false));
    loadReviews();
  }, [id, loadReviews]);

  if (loading) return <div className="container loading-state">Loading book details…</div>;
  if (notFound || !book) {
    return (
      <div className="container" style={{ padding: "40px 20px" }}>
        <div className="empty-state">
          <h1>Book not found</h1>
          <p>This book may have been removed or hidden by its seller.</p>
          <Link to="/" className="btn btn-primary">Back to Home</Link>
        </div>
      </div>
    );
  }

  const owned = libraryIds.includes(book.id);
  const inCart = cartIds.includes(book.id);
  const savings = Math.max(0, book.mrp - book.price);
  const samplePages = Array.isArray(book.sample_pages) ? book.sample_pages : [];
  const currentPage = samplePages[pageIdx] || null;

  const submitReview = async (e) => {
    e.preventDefault();
    setReviewErr("");
    setReviewMsg("");
    try {
      await apiRequest(`/api/reviews/${encodeURIComponent(book.id)}`, {
        method: "POST",
        body: { rating, comment },
      });
      setReviewMsg("Your rating and comment were saved.");
      showToast("Review saved.");
      await loadReviews();
    } catch (err) {
      setReviewErr(err.message);
    }
  };

  return (
    <div className="container" style={{ paddingBottom: 56 }}>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span>/</span>
        <span>{book.category}</span>
        <span>/</span>
        <span>{book.title}</span>
      </nav>

      <div className="book-detail-layout">
        <div className="detail-cover-col">
          <div className="detail-cover-card">
            <img
              src={book.cover_image_url || normalizeAssetUrl(book.cover)}
              alt={`Cover illustration for ${book.title}`}
              width="540"
              height="720"
              decoding="async"
            />
            <span className="discount-tag">{book.discount_percent}% OFF</span>
          </div>
        </div>

        <div className="detail-info-col">
          <span className="book-category-label">{book.category}</span>
          <h1 className="detail-title">{book.title}</h1>
          <p className="detail-author">by {book.author}</p>

          <div className="detail-price-box">
            <div className="detail-price-row">
              <span className="detail-price-selling">{formatRupees(book.price)}</span>
              <span className="detail-price-mrp">{formatRupees(book.mrp)}</span>
              <span className="detail-price-off">{book.discount_percent}% OFF</span>
            </div>
            {savings > 0 && <p className="detail-savings">You save {formatRupees(savings)} on this digital edition.</p>}
          </div>

          <p className="sold-by-inline">
            Sold by: <strong>{book.seller.shop_name || book.seller.name}</strong> — Price set by seller ·{" "}
            <a href="#about-the-seller">About the seller</a>
          </p>

          <div className="detail-cta-row">
            {owned ? (
              <Link to="/library" className="btn btn-forest btn-lg">Read in My Library</Link>
            ) : inCart ? (
              <Link to="/cart" className="btn btn-primary btn-lg">Go to Cart</Link>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => {
                  addToCart(book.id);
                  navigate("/cart");
                }}
              >
                Buy E-Book — {formatRupees(book.price)}
              </button>
            )}
            {!owned && !inCart && (
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => addToCart(book.id)}>
                Add to Cart
              </button>
            )}
          </div>

          <section className="seller-card" id="about-the-seller" aria-labelledby="about-seller-heading">
            <div className="seller-card-head" id="about-seller-heading">About the seller</div>
            <div className="seller-name">{book.seller.shop_name || book.seller.name}</div>
            <div className="seller-meta-row" style={{ marginBottom: 10 }}>
              {book.seller.is_new ? (
                <span className="seller-badge">{book.seller.badge || "New seller"}</span>
              ) : (
                <span className="seller-rating">
                  ★ {book.seller.rating} ({book.seller.rating_count} ratings)
                </span>
              )}
              <span>Seller ID: <strong>{book.seller.seller_id}</strong></span>
            </div>
            <dl className="about-seller-grid">
              {book.seller.shop_name && (
                <div>
                  <dt>Book shop</dt>
                  <dd>{book.seller.shop_name}</dd>
                </div>
              )}
              <div>
                <dt>Seller name</dt>
                <dd>{book.seller.name}</dd>
              </div>
              <div>
                <dt>Seller ID</dt>
                <dd>{book.seller.seller_id}</dd>
              </div>
              <div>
                <dt>{book.seller.address ? "Address" : "Location"}</dt>
                <dd>{book.seller.address || book.seller.city}</dd>
              </div>
            </dl>
          </section>

          <section style={{ marginTop: 22 }}>
            <h2 className="section-title" style={{ fontSize: "1.2rem", marginBottom: 8 }}>About this e-book</h2>
            <p style={{ color: "var(--ink-secondary)", lineHeight: 1.65 }}>{book.description}</p>
          </section>

          <div className="detail-meta-grid">
            <div className="meta-item">
              <div className="meta-label">Pages</div>
              <div className="meta-value">{book.pages} pages</div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Format</div>
              <div className="meta-value">{book.format}</div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Language</div>
              <div className="meta-value">{book.language}</div>
            </div>
          </div>
        </div>
      </div>

      {samplePages.length > 0 && currentPage && (
        <section className="sample-section" id="sample-reader" style={{ marginTop: 36 }}>
          <div className="section-header">
            <div>
              <h2 className="section-title">Free Sample Pages</h2>
              <p className="section-desc">Read {samplePages.length} free pages before you buy.</p>
            </div>
            <span className="section-count">Page {pageIdx + 1} of {samplePages.length}</span>
          </div>
          <div className="reader-shell">
            <div className="reader-paper">
              {currentPage.picture && (
                <img
                  className="reader-picture"
                  src={normalizeAssetUrl(currentPage.picture)}
                  alt={`Illustration for ${currentPage.heading}`}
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
            </div>
            <div className="reader-controls">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={pageIdx === 0}
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
              >
                Previous Page
              </button>
              <div className="reader-dots">
                {samplePages.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Go to page ${i + 1}`}
                    className={`reader-dot${i === pageIdx ? " is-active" : ""}`}
                    onClick={() => setPageIdx(i)}
                  />
                ))}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={pageIdx >= samplePages.length - 1}
                onClick={() => setPageIdx((i) => Math.min(samplePages.length - 1, i + 1))}
              >
                Next Page
              </button>
            </div>
          </div>
        </section>
      )}

      <section style={{ marginTop: 40 }} id="reviews">
        <div className="section-header">
          <div>
            <h2 className="section-title">Buyer Ratings &amp; Comments</h2>
            <p className="section-desc">
              {reviewsData.count > 0
                ? `${reviewsData.average.toFixed(1)} out of 5 from ${reviewsData.count} ${reviewsData.count === 1 ? "buyer" : "buyers"}`
                : "No buyer ratings yet. Buyers who own this book can leave the first review."}
            </p>
          </div>
        </div>

        {owned && user ? (
          <form className="panel" onSubmit={submitReview} style={{ marginBottom: 20 }}>
            <h3 className="section-title" style={{ fontSize: "1.1rem", marginBottom: 6 }}>
              Rate this e-book
            </h3>
            {reviewErr && <div className="form-message is-error" role="alert">{reviewErr}</div>}
            {reviewMsg && <div className="form-message is-success" role="status">{reviewMsg}</div>}
            <div className="star-picker" role="group" aria-label="Choose rating from 1 to 5 stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`star-picker-btn${n <= rating ? " is-selected" : ""}`}
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  onClick={() => setRating(n)}
                >
                  ★
                </button>
              ))}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="react-review-comment">Your comment</label>
              <textarea
                id="react-review-comment"
                className="form-textarea"
                maxLength={1000}
                placeholder="Share what you liked or what readers should know…"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary">Save Review</button>
          </form>
        ) : null}

        {reviewsData.reviews.map((r) => (
          <article key={r.id} className="review-card-item">
            <div className="review-card-head">
              <strong>{r.buyer_name}</strong>
              <span style={{ color: "#d98a1f", fontWeight: 700 }} aria-label={`${r.rating} out of 5 stars`}>
                {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
              </span>
            </div>
            <p style={{ color: "var(--ink-secondary)" }}>{r.comment}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
