import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { formatRupees } from "../config";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";

export function CheckoutPage() {
  const { user, authLoaded, cartIds, clearCart, refreshLibrary, showToast } = useStore();
  const [books, setBooks] = useState([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [razorpayNote, setRazorpayNote] = useState("");

  useEffect(() => {
    applyPageSeo({ title: "Demo Checkout — Medhira E-Book Store", description: "Complete a demo checkout on Medhira E-Book Store.", path: "/checkout", noindex: true });
    apiRequest("/api/books").then((d) => setBooks(d.books || [])).catch(() => {});
    apiRequest("/api/payments/razorpay/status").then((d) => setRazorpayNote(d.message || "")).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || "");
      setEmail((prev) => prev || user.email || "");
    }
  }, [user]);

  const items = cartIds.map((id) => books.find((b) => b.id === id)).filter(Boolean);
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
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h2>Your cart is empty</h2>
          <p>Add an ebook before visiting checkout.</p>
          <Link to="/" className="btn btn-primary">Browse E-Books</Link>
        </div>
      ) : (
        <div className="two-col-layout">
          <form className="panel" onSubmit={handleCheckout}>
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
