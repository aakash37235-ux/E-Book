import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { formatRupees } from "../config";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";
import { ConfirmDialog } from "../components/ConfirmDialog";

export function OwnerPage() {
  const { user, authLoaded, setUser, refreshLibrary, showToast } = useStore();
  const [setupStatus, setSetupStatus] = useState(null);
  const [setupError, setSetupError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupKey, setSetupKey] = useState("");
  const [gateErr, setGateErr] = useState("");

  const [tab, setTab] = useState("sellers");
  const [analytics, setAnalytics] = useState(null);
  const [buyers, setBuyers] = useState([]);
  const [books, setBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [reportedOnly, setReportedOnly] = useState(false);
  const [deleteRev, setDeleteRev] = useState(null);
  const [deleteBook, setDeleteBook] = useState(null);

  const isOwner = user && user.role === "owner" && user.seller_id === "AKASH-001";

  const loadSetupStatus = useCallback(() => {
    setSetupError("");
    apiRequest("/api/owner/setup-status")
      .then((d) => setSetupStatus(d))
      // A failed check must never look like "already configured" — that
      // would hide the setup form on a fresh install with a down backend.
      .catch((err) => setSetupError(err.message || "Could not reach the server."));
  }, []);

  useEffect(() => {
    applyPageSeo({ title: "Owner Dashboard (AKASH-001) — Medhira E-Book Store", description: "Owner dashboard for Medhira E-Book Store.", path: "/owner", noindex: true });
    loadSetupStatus();
  }, [loadSetupStatus]);

  const loadOwnerData = useCallback(async () => {
    if (!isOwner) return;
    setLoadError("");
    try {
      const [a, bu, bo, o, r, fb] = await Promise.all([
        apiRequest("/api/owner/analytics"),
        apiRequest("/api/owner/buyers"),
        apiRequest("/api/owner/books"),
        apiRequest("/api/owner/orders"),
        apiRequest(`/api/owner/reviews${reportedOnly ? "?reported_only=1" : ""}`),
        apiRequest("/api/owner/feedback"),
      ]);
      setAnalytics(a);
      setBuyers(bu.buyers || []);
      setBooks(bo.books || []);
      setOrders(o.orders || []);
      setReviews(r.reviews || []);
      setFeedback(fb.feedback || []);
    } catch (err) {
      setLoadError(err.message || "Could not load owner analytics.");
    }
  }, [isOwner, reportedOnly]);

  useEffect(() => {
    loadOwnerData();
  }, [loadOwnerData]);

  const handleSetup = async (e) => {
    e.preventDefault();
    setGateErr("");
    try {
      const res = await apiRequest("/api/owner/setup", {
        method: "POST",
        body: { email, password, setup_key: setupKey },
      });
      setUser(res.user);
      setPassword("");
      setSetupStatus({ configured: true, requires_setup_key: false });
      await refreshLibrary(res.user);
      showToast("Owner account AKASH-001 configured.");
    } catch (err) {
      setGateErr(err.message);
    }
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setGateErr("");
    try {
      const res = await apiRequest("/api/auth/signin", {
        method: "POST",
        body: { identifier: email || "AKASH-001", password },
      });
      setUser(res.user);
      setPassword("");
      await refreshLibrary(res.user);
      if (res.user.role !== "owner") {
        setGateErr("Only owner AKASH-001 can open this dashboard.");
      }
    } catch (err) {
      setGateErr(err.message);
    }
  };

  const handleToggleReview = async (r) => {
    try {
      await apiRequest(`/api/owner/reviews/${r.id}`, {
        method: "PATCH",
        body: { is_hidden: !r.is_hidden },
      });
      showToast(r.is_hidden ? "Review restored." : "Review hidden.");
      await loadOwnerData();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleToggleBook = async (b) => {
    try {
      await apiRequest(`/api/owner/books/${encodeURIComponent(b.id)}/visibility`, {
        method: "PATCH",
        body: { is_hidden: !b.is_hidden },
      });
      showToast(b.is_hidden ? "Book is now visible." : "Book hidden from store.");
      await loadOwnerData();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteBook = async () => {
    if (!deleteBook) return;
    const id = deleteBook.id;
    setDeleteBook(null);
    try {
      await apiRequest(`/api/owner/books/${encodeURIComponent(id)}`, { method: "DELETE" });
      showToast("Book removed from store (existing buyers keep their copy).");
      await loadOwnerData();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteReview = async () => {
    if (!deleteRev) return;
    const id = deleteRev.id;
    setDeleteRev(null);
    try {
      await apiRequest(`/api/owner/reviews/${id}`, { method: "DELETE" });
      showToast("Review deleted.");
      await loadOwnerData();
    } catch (err) {
      showToast(err.message);
    }
  };

  if (!authLoaded || (!setupStatus && !setupError)) {
    return <div className="container loading-state">Checking owner access…</div>;
  }

  if (setupError) {
    return (
      <div className="container narrow-wrap">
        <div className="page-header">
          <h1 className="page-title">Owner Dashboard (AKASH-001)</h1>
        </div>
        <div className="empty-state">
          <h2>Could not reach the server</h2>
          <p>{setupError} Owner setup status is unknown — please try again.</p>
          <button type="button" className="btn btn-primary" onClick={loadSetupStatus}>Try Again</button>
        </div>
      </div>
    );
  }

  if (!setupStatus.configured) {
    if (setupStatus.setup_allowed === false) {
      return (
        <div className="container narrow-wrap">
          <div className="page-header">
            <h1 className="page-title">Owner Setup Locked</h1>
            <p className="page-subtitle">Set a private 16+ character <code>OWNER_SETUP_KEY</code> in your hosting environment variables before claiming <strong>AKASH-001</strong>.</p>
          </div>
          <div className="warning-box" role="alert">
            <strong>Security guard active:</strong> Never commit your setup key to GitHub or share it in chat.
          </div>
        </div>
      );
    }
    return (
      <div className="container narrow-wrap">
        <div className="page-header">
          <h1 className="page-title">Owner Setup (AKASH-001)</h1>
          <p className="page-subtitle">First-time setup for store owner <strong>Akash Prabhu</strong>. No passcode is hardcoded in GitHub.</p>
        </div>
        <form className="panel" onSubmit={handleSetup}>
          {gateErr && <div className="form-message is-error" role="alert">{gateErr}</div>}
          <div className="form-group">
            <label className="form-label" htmlFor="ow-email">Owner Email</label>
            <input id="ow-email" type="email" className="form-input" autoComplete="email" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ow-pass">Choose Owner Passcode (6+ characters)</label>
            <input id="ow-pass" type="password" className="form-input" autoComplete="new-password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {setupStatus.requires_setup_key && (
            <div className="form-group">
              <label className="form-label" htmlFor="ow-key">Server Setup Key</label>
              <input id="ow-key" type="password" className="form-input" value={setupKey} onChange={(e) => setSetupKey(e.target.value)} required />
            </div>
          )}
          <button type="submit" className="btn btn-primary btn-lg btn-block">Complete Owner Setup</button>
        </form>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="container narrow-wrap">
        <div className="page-header">
          <h1 className="page-title">Owner Dashboard (AKASH-001)</h1>
          <p className="page-subtitle">Only website owner <strong>Akash Prabhu (AKASH-001)</strong> can access this page.</p>
        </div>
        <form className="panel" onSubmit={handleSignIn}>
          {gateErr && <div className="form-message is-error" role="alert">{gateErr}</div>}
          {user && !gateErr && (
            <div className="form-message is-error" role="alert">
              You are signed in as {user.name} ({user.role}), not AKASH-001.
            </div>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="ow-id">Owner Email or AKASH-001</label>
            <input id="ow-id" className="form-input" autoComplete="username" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="AKASH-001" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ow-pin">Owner Passcode</label>
            <input id="ow-pin" type="password" className="form-input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary btn-lg btn-block">Open Owner Dashboard</button>
        </form>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="container" style={{ paddingBottom: 56 }}>
        <div className="page-header">
          <h1 className="page-title">Owner Dashboard (AKASH-001)</h1>
          <p className="page-subtitle">Store-wide totals — Razorpay ~2% fee comes off first, then 20% Medhira / 80% seller split. Includes ratings moderation and private seller feedback.</p>
        </div>
        {loadError ? (
          <div className="empty-state" role="alert">
            <h2>Could not load store analytics</h2>
            <p>{loadError}</p>
            <button type="button" className="btn btn-primary" onClick={loadOwnerData}>Try Again</button>
          </div>
        ) : (
          <div className="loading-state" role="status" aria-busy="true">Loading store analytics…</div>
        )}
      </div>
    );
  }

  const t = analytics.totals;

  return (
    <div className="container" style={{ paddingBottom: 56 }}>
      <div className="page-header">
        <div className="admin-header-bar">
          <div>
            <h1 className="page-title">Owner Dashboard (AKASH-001)</h1>
            <p className="page-subtitle">Store-wide totals — Razorpay ~2% fee comes off first, then 20% Medhira / 80% seller split. Includes ratings moderation and private seller feedback.</p>
          </div>
          <Link to="/admin" className="btn btn-secondary btn-sm">Manage My Books</Link>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12, marginBottom: 24 }}>
        <div className="stat-card"><div className="stat-label">Total Revenue</div><div className="stat-value">{formatRupees(t.total_revenue)}</div></div>
        <div className="stat-card"><div className="stat-label">Razorpay Fees (~2%)</div><div className="stat-value">{formatRupees(t.total_gateway_fee || 0)}</div></div>
        <div className="stat-card"><div className="stat-label">Medhira Share (20%)</div><div className="stat-value" style={{ color: "var(--forest)" }}>{formatRupees(t.total_commission)}</div></div>
        <div className="stat-card"><div className="stat-label">Seller Earnings (80%)</div><div className="stat-value" style={{ color: "var(--accent)" }}>{formatRupees(t.total_seller_payout)}</div></div>
        <div className="stat-card"><div className="stat-label">Payouts Transferred</div><div className="stat-value" style={{ color: "var(--forest)" }}>{t.payout_processed_count || 0}</div></div>
        <div className="stat-card"><div className="stat-label">Payouts Pending</div><div className="stat-value">{(t.payout_pending_count || 0) + (t.payout_unlinked_count || 0)}</div></div>
        <div className="stat-card"><div className="stat-label">Payouts Failed</div><div className="stat-value">{t.payout_failed_count || 0}</div></div>
        <div className="stat-card"><div className="stat-label">Number of Sellers</div><div className="stat-value">{t.sellers_count}</div></div>
        <div className="stat-card"><div className="stat-label">Number of Buyers</div><div className="stat-value">{t.buyers_count}</div></div>
        <div className="stat-card"><div className="stat-label">Number of Books</div><div className="stat-value">{t.books_count}</div></div>
        <div className="stat-card"><div className="stat-label">Completed Orders</div><div className="stat-value">{t.orders_count}</div></div>
      </div>

      <div className="tabs-row" role="tablist">
        {[
          ["sellers", `Sellers (${t.sellers_count})`],
          ["buyers", `Buyers (${t.buyers_count})`],
          ["books", `All Books (${t.books_count})`],
          ["orders", `Orders (${t.all_orders_count ?? t.orders_count})`],
          ["reviews", `Ratings Moderation (${t.reviews_count})`],
          ["feedback", `Feedback Inbox (${t.feedback_count})`],
        ].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`tab-btn${tab === k ? " is-active" : ""}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "sellers" && (
        <div>
          <p style={{ color: "var(--ink-secondary)", fontSize: "0.86rem", marginBottom: 12 }}>
            Seller bank details are managed exclusively by Razorpay Route onboarding/KYC. Medhira stores only each seller&rsquo;s linked account ID (<code>acc_…</code>).
          </p>
          {(analytics?.sellers || []).map((s) => (
            <div key={s.seller_id} className="panel" style={{ marginBottom: 10, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <strong>{s.name}</strong> <span className="sample-badge">{s.seller_id}</span>
                <p style={{ color: "var(--ink-secondary)", fontSize: "0.88rem", marginTop: 4 }}>
                  {s.city || "India"} • Role: {s.role} • Route payout account:{" "}
                  {s.razorpay_account_id ? (
                    <strong style={{ color: "var(--forest)" }}>{s.razorpay_account_id}</strong>
                  ) : (
                    <span>Not connected yet</span>
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "buyers" && (
        <div>
          {buyers.length === 0 ? (
            <div className="empty-state"><h2>No buyers signed up yet</h2><p>Reader accounts will appear here.</p></div>
          ) : (
            buyers.map((b) => (
              <div key={b.id} className="panel" style={{ marginBottom: 10 }}>
                <strong>{b.name}</strong> — {b.email} • <strong>{b.books_bought}</strong> books bought
              </div>
            ))
          )}
        </div>
      )}

      {tab === "books" && (
        <div>
          {books.map((b) => (
            <div key={b.id} className="panel" style={{ marginBottom: 10, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <strong>{b.title}</strong> by {b.author} {b.is_hidden && <span className="sample-badge" style={{ background: "#fdecec", color: "#8f2424" }}>Hidden</span>}
                <p style={{ color: "var(--ink-secondary)", fontSize: "0.86rem", marginTop: 3 }}>
                  Managed by {b.seller.seller_id} • {b.category} • {formatRupees(b.price)}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
                <Link to={`/book/${encodeURIComponent(b.id)}`} className="btn btn-secondary btn-sm">View</Link>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleToggleBook(b)}>
                  {b.is_hidden ? "Show on Store" : "Hide"}
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteBook(b)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "orders" && (
        <div>
          {orders.length === 0 ? (
            <div className="empty-state"><h2>No orders yet</h2><p>Completed demo/test orders will appear here.</p></div>
          ) : (
            orders.map((o) => {
              const feeTotal = o.gateway_fee_total ?? (o.items || []).reduce((s, it) => s + (it.gateway_fee || 0), 0);
              const commTotal = o.commission_total ?? (o.items || []).reduce((s, it) => s + (it.commission_20 || 0), 0);
              const shareTotal = o.seller_share_total ?? (o.items || []).reduce((s, it) => s + (it.seller_share_80 || 0), 0);
              const isPaidRazorpay = o.payment_provider === "razorpay" && o.status === "paid";
              return (
                <div key={o.order_code} className="panel" style={{ marginBottom: 10 }}>
                  <div className="review-card-head">
                    <strong>{o.order_code} — {o.buyer_name}</strong>
                    <strong>{formatRupees(o.total_amount)}</strong>
                  </div>
                  <p style={{ fontSize: "0.86rem", color: "var(--ink-secondary)", marginTop: 4 }}>
                    {o.buyer_email} • {o.payment_provider === "razorpay" ? "Razorpay Test" : "Demo"} • Status: <strong>{o.status}</strong>
                    {o.payment_ref ? ` • Ref: ${o.payment_ref}` : ""}
                  </p>
                  <p style={{ fontSize: "0.88rem", color: "var(--ink-secondary)", marginTop: 4 }}>
                    Razorpay fee: <strong>{formatRupees(feeTotal)}</strong> • Seller earnings (80%): <strong>{formatRupees(shareTotal)}</strong> • Medhira share (20%): <strong>{formatRupees(commTotal)}</strong>
                  </p>
                  {isPaidRazorpay && (
                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border-subtle, var(--border-strong))", fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
                      {(o.items || []).map((it, idx) => (
                        <div key={`${o.order_code}-it-${idx}`} style={{ marginBottom: 4 }}>
                          <strong>{it.seller_id}</strong> ({it.title}): Route payout{" "}
                          <strong>{it.transfer_status === "unlinked" ? "unlinked (no acc_…)" : (it.transfer_status || "pending")}</strong>
                          {it.transfer_account_id ? ` → ${it.transfer_account_id}` : ""}
                          {it.transfer_id ? ` • ${it.transfer_id}` : ""}
                        </div>
                      ))}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: 6 }}
                        onClick={async () => {
                          try {
                            await apiRequest(`/api/owner/orders/${encodeURIComponent(o.order_code)}/refresh-payouts`, { method: "POST" });
                            showToast("Route payout status refreshed.");
                            await loadOwnerData();
                          } catch (err) {
                            showToast(err.message);
                          }
                        }}
                      >
                        Refresh Payout Status
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "reviews" && (
        <div>
          <div style={{ marginBottom: 14, display: "flex", gap: 8 }}>
            <button type="button" className={`btn btn-sm ${!reportedOnly ? "btn-primary" : "btn-secondary"}`} onClick={() => setReportedOnly(false)}>All Reviews</button>
            <button type="button" className={`btn btn-sm ${reportedOnly ? "btn-danger" : "btn-secondary"}`} onClick={() => setReportedOnly(true)}>Reported Only</button>
          </div>
          {reviews.length === 0 ? (
            <div className="empty-state"><h2>No matching reviews</h2><p>Reported or public buyer ratings appear here.</p></div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="review-card-item">
                <div className="review-card-head">
                  <strong>{r.book_title} ({r.seller_id}) — {r.buyer_name}</strong>
                  <span>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} {r.is_hidden && <em style={{ color: "#9b1c1c" }}>(Hidden)</em>}</span>
                </div>
                <p style={{ color: "var(--ink-secondary)" }}>{r.comment}</p>
                {r.report_reason && (
                  <p style={{ color: "#9b1c1c", fontSize: "0.85rem", marginTop: 6 }}>
                    Reported by {r.reported_by_seller_id}: {r.report_reason}
                  </p>
                )}
                <div className="review-actions">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleToggleReview(r)}>
                    {r.is_hidden ? "Unhide" : "Hide"}
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteRev(r)}>
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "feedback" && (
        <div>
          {feedback.length === 0 ? (
            <div className="empty-state"><h2>No seller feedback yet</h2><p>Private messages from sellers appear only here for AKASH-001.</p></div>
          ) : (
            feedback.map((f) => (
              <div key={f.id} className="panel" style={{ marginBottom: 10 }}>
                <span className="sample-badge">{f.seller_id}</span>
                <p style={{ marginTop: 8, color: "var(--ink-secondary)" }}>{f.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteRev)}
        title="Delete review?"
        message="Permanently delete this buyer rating and comment?"
        confirmLabel="Delete Review"
        cancelLabel="Cancel"
        danger
        onCancel={() => setDeleteRev(null)}
        onConfirm={handleDeleteReview}
      />
      <ConfirmDialog
        open={Boolean(deleteBook)}
        title="Delete book?"
        message={
          deleteBook
            ? `Delete "${deleteBook.title}" from the store? Buyers who already bought it will keep it in their library and can still read it.`
            : ""
        }
        confirmLabel="Delete Book"
        cancelLabel="Cancel"
        danger
        onCancel={() => setDeleteBook(null)}
        onConfirm={handleDeleteBook}
      />
    </div>
  );
}
