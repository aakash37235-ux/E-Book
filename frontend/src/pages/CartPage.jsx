import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { formatRupees, normalizeAssetUrl } from "../config";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";

export function CartPage() {
  const { cartIds, removeFromCart } = useStore();
  const [allBooks, setAllBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    applyPageSeo({ title: "Shopping Cart — Medhira E-Book Store", description: "Review your selected ebooks before checkout.", path: "/cart", noindex: true });
    apiRequest("/api/books")
      .then((d) => {
        const books = d.books || [];
        setAllBooks(books);
        // Drop cart ids that no longer resolve (deleted books). Only after a
        // successful load — never wipe the cart because the catalogue failed.
        const known = new Set(books.map((b) => b.id));
        cartIds.forEach((id) => {
          if (!known.has(id)) removeFromCart(id);
        });
      })
      .catch((err) => setLoadError(err.message || "Could not load the catalogue."))
      .finally(() => setLoading(false));
    // Run once on mount: cartIds/removeFromCart are intentionally not deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = cartIds
    .map((id) => allBooks.find((b) => b.id === id))
    .filter(Boolean);
  const mrpTotal = items.reduce((s, b) => s + b.mrp, 0);
  const total = items.reduce((s, b) => s + b.price, 0);
  const savings = Math.max(0, mrpTotal - total);

  if (loading) return <div className="container loading-state">Loading your cart…</div>;

  if (loadError) {
    return (
      <div className="container">
        <div className="page-header">
          <h1 className="page-title">Shopping Cart</h1>
        </div>
        <div className="empty-state">
          <h2>Could not load your cart</h2>
          <p>{loadError} Your saved cart is untouched — please try again.</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Try Again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">Shopping Cart</h1>
        <p className="page-subtitle">Review your selected ebooks before checkout (Razorpay test mode — no real money charged).</p>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <h2>Your cart is empty</h2>
          <p>Browse our shelves and add an ebook to try checkout.</p>
          <Link to="/" className="btn btn-primary">Browse E-Books</Link>
        </div>
      ) : (
        <div className="two-col-layout">
          <div className="cart-list">
            {items.map((book) => (
              <div key={book.id} className="cart-item">
                <div className="cart-thumb">
                  <img src={book.cover_image_url || normalizeAssetUrl(book.cover)} alt={book.title} width="82" height="109" />
                </div>
                <div>
                  <div className="cart-item-title">
                    <Link to={`/book/${encodeURIComponent(book.id)}`}>{book.title}</Link>
                  </div>
                  <div className="cart-item-meta">by {book.author} • {book.format}</div>
                  <div className="book-price-row">
                    <span className="price-selling">{formatRupees(book.price)}</span>
                    <span className="price-mrp">{formatRupees(book.mrp)}</span>
                    <span className="price-off">{book.discount_percent}% OFF</span>
                  </div>
                </div>
                <div className="cart-item-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => removeFromCart(book.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="panel">
            <h2 className="section-title" style={{ fontSize: "1.18rem", marginBottom: 12 }}>Order Summary</h2>
            <div className="summary-row"><span>Original MRP</span><span>{formatRupees(mrpTotal)}</span></div>
            <div className="summary-row is-savings"><span>Discount savings</span><span>−{formatRupees(savings)}</span></div>
            <div className="summary-row is-total"><span>Total</span><span>{formatRupees(total)}</span></div>
            <Link to="/checkout" className="btn btn-primary btn-lg btn-block" style={{ marginTop: 18 }}>
              Proceed to Checkout
            </Link>
            <p className="footer-note" style={{ marginTop: 10 }}>
              Test mode only — no real money is charged. For Razorpay orders, Razorpay&rsquo;s ~2% fee comes off first, then the net amount is split 80% seller / 20% Medhira.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
