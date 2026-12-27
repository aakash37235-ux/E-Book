import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { formatRupees } from "../config";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";
import { loadRazorpayScript } from "../utils/razorpay";

const ORDER_KEY = "medhira_last_order_v1";

function readStoredOrder() {
  try {
    const raw = window.sessionStorage.getItem(ORDER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveStoredOrder(order) {
  try {
    window.sessionStorage.setItem(ORDER_KEY, JSON.stringify(order));
  } catch {
    // Private mode: confirmation still shows until reload.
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
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [rzpSubmitting, setRzpSubmitting] = useState(false);
  // Keep the confirmation across a reload; a fresh cart starts a new order.
  const [order, setOrder] = useState(() => (cartIds.length > 0 ? null : readStoredOrder()));
  const [razorpayStatus, setRazorpayStatus] = useState({
    loaded: false,
    configured: false,
    message: "",
  });
  const formRef = useRef(null);

  useEffect(() => {
    applyPageSeo({ title: "Checkout — Medhira E-Book Store", description: "Complete your ebook checkout on Medhira E-Book Store.", path: "/checkout", noindex: true });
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
    apiRequest("/api/payments/razorpay/status")
      .then((d) => setRazorpayStatus({ loaded: true, configured: Boolean(d.configured), message: d.message || "" }))
      .catch(() => setRazorpayStatus({ loaded: true, configured: false, message: "Could not check Razorpay status right now." }));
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
  const busy = submitting || rzpSubmitting;

  const completeConfirmedOrder = async (confirmedOrder, toastText) => {
    setOrder(confirmedOrder);
    saveStoredOrder(confirmedOrder);
    clearCart();
    await refreshLibrary(user);
    showToast(toastText);
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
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
      await completeConfirmedOrder(res.order, "Sample order complete — added to My Library.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const markOrderFailedSilently = (razorpayOrderId, reason) => {
    apiRequest("/api/checkout/razorpay/fail", {
      method: "POST",
      body: { razorpay_order_id: razorpayOrderId, reason: String(reason || "").slice(0, 280) },
    }).catch(() => {
      // Non-blocking: order remains pending/unpaid with zero library entries.
    });
  };

  const handleRazorpayCheckout = async () => {
    setError("");
    setNotice("");
    if (formRef.current && !formRef.current.reportValidity()) {
      return;
    }
    if (address.trim().length < 2) {
      setError("Please enter your billing address (India) before starting payment.");
      return;
    }
    if (!razorpayStatus.configured) {
      setError(razorpayStatus.message || "Razorpay test-mode payment is not configured yet.");
      return;
    }

    setRzpSubmitting(true);
    try {
      await loadRazorpayScript();
      const created = await apiRequest("/api/checkout/razorpay/create-order", {
        method: "POST",
        body: {
          book_ids: items.map((b) => b.id),
          buyer_address: address.trim(),
        },
      });

      const expectedPaise = total * 100;
      if (Number(created.amount) !== expectedPaise) {
        markOrderFailedSilently(created.razorpay_order_id, "Displayed price mismatch");
        setError(
          "A book price changed since you opened checkout. Please refresh the page to confirm the latest total before paying."
        );
        setRzpSubmitting(false);
        return;
      }

      let settled = false;
      const rzp = new window.Razorpay({
        key: created.key_id,
        amount: created.amount,
        currency: created.currency,
        name: "Medhira E-Book Store",
        description: `${items.length} ${items.length === 1 ? "ebook" : "ebooks"} (Test Mode)`,
        order_id: created.razorpay_order_id,
        prefill: {
          name: created.prefill?.name || name,
          email: created.prefill?.email || email,
        },
        theme: { color: "#1d4d3e" },
        // Issue #34: UPI first, then cards, netbanking, and wallets.
        config: {
          display: {
            blocks: {
              upi: { name: "UPI (Recommended)", instruments: [{ method: "upi" }] },
              cards: { name: "Cards", instruments: [{ method: "card" }] },
              netbanking: { name: "Netbanking", instruments: [{ method: "netbanking" }] },
              wallets: { name: "Wallets", instruments: [{ method: "wallet" }] },
            },
            sequence: ["block.upi", "block.cards", "block.netbanking", "block.wallets"],
            preferences: { show_default_blocks: false },
          },
        },
        modal: {
          ondismiss: () => {
            if (settled) return;
            settled = true;
            markOrderFailedSilently(created.razorpay_order_id, "Buyer closed checkout modal");
            setNotice("Payment was cancelled. Your cart is still saved and you were not charged.");
            setRzpSubmitting(false);
          },
        },
        handler: async (resp) => {
          settled = true;
          try {
            const verified = await apiRequest("/api/checkout/razorpay/verify", {
              method: "POST",
              body: {
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              },
            });
            await completeConfirmedOrder(
              verified.order,
              "Test payment verified — ebooks added to My Library."
            );
          } catch (verifyErr) {
            setError(
              verifyErr.message ||
                "Payment could not be confirmed. No book was added to your library."
            );
          } finally {
            setRzpSubmitting(false);
          }
        },
      });

      rzp.on("payment.failed", (evt) => {
        if (settled) return;
        settled = true;
        const reason = evt?.error?.description || "Payment failed in Razorpay Checkout.";
        markOrderFailedSilently(created.razorpay_order_id, reason);
        setError(`${reason} Your cart is still saved and no book was added to your library.`);
        setRzpSubmitting(false);
      });

      rzp.open();
    } catch (err) {
      setError(err.message || "Could not start Razorpay test checkout.");
      setRzpSubmitting(false);
    }
  };

  if (order) {
    const isRazorpay = order.payment_provider === "razorpay";
    return (
      <div className="container">
        <div className="page-header">
          <h1 className="page-title">{isRazorpay ? "Order Confirmed" : "Sample Order Confirmed"}</h1>
        </div>
        <div className="confirm-card">
          <span className="sample-badge">
            {isRazorpay ? "Razorpay Test Mode — No real money charged" : "No real money taken"}
          </span>
          <h2 className="confirm-title">Your ebooks are ready in My Library.</h2>
          <p style={{ color: "var(--ink-secondary)", marginBottom: 16 }}>
            Order code: <strong>{order.order_code}</strong> • Total: <strong>{formatRupees(order.total_amount)}</strong>
            {order.payment_ref && (
              <>
                {" "}• Payment ref: <strong>{order.payment_ref}</strong>
              </>
            )}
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
        <h1 className="page-title">Checkout</h1>
        <p className="page-subtitle">Test mode only — no real money is charged.</p>
      </div>

      <div className="warning-box" role="note">
        <div>
          <strong>Test mode only:</strong> You can try the Razorpay test-mode checkout (UPI first, no real money) or keep using the sample demo payment button while testing.{" "}
          {razorpayStatus.loaded ? razorpayStatus.message : "Checking Razorpay test-mode status…"}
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
          <form ref={formRef} className="panel" onSubmit={handleCheckout}>
            {ownedSkipped > 0 && (
              <div className="form-message" role="note">
                {ownedSkipped} {ownedSkipped === 1 ? "book" : "books"} you already own {ownedSkipped === 1 ? "was" : "were"} removed from this order.
              </div>
            )}
            {error && <div className="form-message is-error" role="alert">{error}</div>}
            {notice && <div className="form-message" role="status">{notice}</div>}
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

            <div style={{ display: "grid", gap: 10 }}>
              <button
                type="button"
                className="btn btn-forest btn-lg btn-block"
                disabled={busy || !razorpayStatus.configured}
                onClick={handleRazorpayCheckout}
              >
                {rzpSubmitting
                  ? "Opening Razorpay (Test Mode)…"
                  : `Pay with Razorpay (Test Mode, UPI First) — ${formatRupees(total)}`}
              </button>
              {!razorpayStatus.loaded ? (
                <p style={{ fontSize: "0.86rem", color: "var(--ink-secondary)", margin: 0 }}>
                  Checking whether Razorpay test mode is ready…
                </p>
              ) : (
                !razorpayStatus.configured && (
                  <p style={{ fontSize: "0.86rem", color: "var(--ink-secondary)", margin: 0 }}>
                    {razorpayStatus.message || "Razorpay test-mode payment is not available right now."}
                  </p>
                )
              )}

              <button type="submit" className="btn btn-secondary btn-lg btn-block" disabled={busy}>
                {submitting ? "Completing demo order…" : `Complete Demo Payment — ${formatRupees(total)}`}
              </button>
            </div>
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
