import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { formatRupees } from "../config";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";

const ORDER_KEY = "medhira_last_order_v1";

function readStoredOrder() {
  try {
    const raw = window.sessionStorage.getItem(ORDER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function CheckoutPage() {
  const { user, authLoaded, cartIds, clearCart, removeFromCart, refreshLibrary, libraryIds, showToast } = useStore();
  const [books, setBooks] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Keep the confirmation across a reload; a fresh cart starts a new order.
  const [order, setOrder] = useState(() => (cartIds.length > 0 ? null : readStoredOrder()));
  const [razorpayNote, setRazorpayNote] = useState("");

  useEffect(() => {
    applyPageSeo({ title: "Demo Checkout — Medhira E-Book Store", description: "Complete a demo checkout on Medhira E-Book Store.", path: "/checkout", noindex: true });
    apiRequest("/api/books")
      .then((d) => {
        const loaded = d.books || [];
        setBooks(loaded);
        const known = new Set(loaded.map((b) => b.id));
        cartIds.forEach((id) => {
          if (!known.has(id)) removeFromCart(id);
        });
      })
      .catch((err) => setLoadError(err.message || "Could not load the catalogue."));
    apiRequest("/api/payments/razorpay/status").then((d) => setRazorpayNote(d.message || "")).catch(() => {});
    // Run once on mount: cartIds/removeFromCart are intentionally not deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || "");
      setEmail((prev) => prev || user.email || "");
    }
  }, [user]);

  // Books the buyer already owns can never be checked out again — the
  // server also rejects them with 409, this keeps them out of the order.
  const ownedSkipped = cartIds.filter((id) => libraryIds.includes(id)).length;
  const items = cartIds
    .map((id) => books.find((b) => b.id === id))
    .filter(Boolean)
    .filter((b) => !libraryIds.includes(b.id));
  const total = items.reduce((s, b) => s + b.price, 0);

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/checkout/demo", {
        method: "POST",
        body: {
          book_ids: items.map((b) => b.id),
          buyer_name: name,
          buyer_email: email,
          buyer_address: address,
        },
      });
      setOrder(res.order);
      try {
        window.sessionStorage.setItem(ORDER_KEY, JSON.stringify(res.order));
      } catch {
        // Private mode: confirmation still shows until reload.
      }
      clearCart();
      await refreshLibrary(user);
      showToast("Sample order complete — added to My Library.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (order) {
    return (
      <div className="container">
        <div className="page-header">
          <h1 className="page-title">Sample Order Confirmed</h1>
        </div>
        <div className="confirm-card">
          <span className="sample-badge">No real money taken</span>
          <h2 className="confirm-title">Your ebooks are ready in My Library.</h2>
          <p style={{ color: "var(--ink-secondary)", marginBottom: 16 }}>
            Order code: <strong>{order.order_code}</strong> • Total: <strong>{formatRupees(order.total_amount)}</strong>
          </p>
          <div style={{ marginBottom: 20 }}>
            {(order.items || []).map((it) => (
              <div key={it.book_id} className="checkout-mini-item">
                <span>{it.title}</span>
                <strong>{formatRupees(it.price)}</strong>
              </div>
            ))}
          </div>
          <Link to="/library" className="btn btn-forest btn-lg">Open My Library</Link>
          <button
            type="button"
            className="btn btn-secondary btn-lg"
            style={{ marginLeft: 10 }}
            onClick={() => {
              try {
                window.sessionStorage.removeItem(ORDER_KEY);
              } catch {
                // Ignore blocked storage.
              }
              setOrder(null);
            }}
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">Demo Checkout</h1>
        <p className="page-subtitle">Sample checkout only — zero real money is charged.</p>
      </div>

      <div className="warning-box" role="note">
        <div>
          <strong>Demo payment only:</strong> Clicking the button adds books straight to your server-backed library as a sample purchase. {razorpayNote}
        </div>
      </div>

      {!authLoaded ? (
        <div className="loading-state">Checking sign-in status…</div>
      ) : !user ? (
        <div className="empty-state">
          <h2>Sign in to complete checkout</h2>
          <p>Your books are saved safely in your account so you can read them on any phone or PC.</p>
          <Link to="/account" className="btn btn-primary">Sign In / Create Account</Link>
        </div>
      ) : loadError ? (
        <div className="empty-state">
          <h2>Could not load checkout</h2>
          <p>{loadError} Your saved cart is untouched — please try again.</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Try Again</button>
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h2>Your cart is empty</h2>
          <p>
            {ownedSkipped > 0
              ? "Everything in your cart is a book you already own — find it in My Library."
              : "Add an ebook before visiting checkout."}
          </p>
          <Link to="/" className="btn btn-primary">Browse E-Books</Link>
        </div>
      ) : (
        <div className="two-col-layout">
          <form className="panel" onSubmit={handleCheckout}>
            {ownedSkipped > 0 && (
              <div className="form-message" role="note">
                {ownedSkipped} {ownedSkipped === 1 ? "book" : "books"} you already own {ownedSkipped === 1 ? "was" : "were"} removed from this order.
              </div>
            )}
            {error && <div className="form-message is-error" role="alert">{error}</div>}
            <div className="form-group">
              <label className="form-label" htmlFor="co-name">Full Name</label>
              <input id="co-name" className="form-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="co-email">Email Address</label>
              <input id="co-email" type="email" className="form-input" autoComplete="email" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="co-address">Billing Address (India)</label>
              <textarea id="co-address" className="form-textarea" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, City, State, PIN" required />
            </div>
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
              {submitting ? "Completing demo order…" : `Complete Demo Payment — ${formatRupees(total)}`}
            </button>
          </form>

          <aside className="panel">
            <h2 className="section-title" style={{ fontSize: "1.15rem", marginBottom: 10 }}>Summary</h2>
            {items.map((b) => (
              <div key={b.id} className="checkout-mini-item">
                <span>{b.title}</span>
                <strong>{formatRupees(b.price)}</strong>
              </div>
            ))}
            <div className="summary-row is-total">
              <span>Total</span>
              <span>{formatRupees(total)}</span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
