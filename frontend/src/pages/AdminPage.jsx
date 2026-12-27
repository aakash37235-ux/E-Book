import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { CATEGORIES, formatRupees, normalizeAssetUrl } from "../config";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";
import { ConfirmDialog } from "../components/ConfirmDialog";

const EMPTY_BOOK = {
  title: "",
  author: "",
  category: "Fiction",
  shelf: "new",
  language: "English",
  format: "ePub / PDF",
  pages: "120",
  mrp: "399",
  price: "249",
  description: "",
  owns_rights: false,
  p1h: "Page 1",
  p1t: "",
  p2h: "Page 2",
  p2t: "",
  p3h: "Page 3",
  p3t: "",
};

export function AdminPage() {
  const { user, authLoaded, setUser, refreshLibrary, showToast } = useStore();
  const [tab, setTab] = useState("books");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [gateErr, setGateErr] = useState("");

  const [books, setBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  const [form, setForm] = useState(EMPTY_BOOK);
  const [addCover, setAddCover] = useState(null);
  const [addPdf, setAddPdf] = useState(null);
  const [formErr, setFormErr] = useState("");
  const [formMsg, setFormMsg] = useState("");

  const [editing, setEditing] = useState(null);
  const [editPrice, setEditPrice] = useState("");
  const [editMrp, setEditMrp] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState("");
  const [fbMsg, setFbMsg] = useState("");
  const [fbNotice, setFbNotice] = useState("");

  const [showPassPanel, setShowPassPanel] = useState(false);
  const [curPass, setCurPass] = useState("");
  const [nextPass, setNextPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [passNotice, setPassNotice] = useState("");
  const [passErr, setPassErr] = useState("");

  const [showPayoutPanel, setShowPayoutPanel] = useState(false);
  const [payoutAccId, setPayoutAccId] = useState("");
  const [payoutNotice, setPayoutNotice] = useState("");
  const [payoutErr, setPayoutErr] = useState("");
  const [payoutSaving, setPayoutSaving] = useState(false);

  const isSeller = user && (user.role === "seller" || user.role === "owner");

  useEffect(() => {
    if (user) {
      setPayoutAccId(user.razorpay_account_id || "");
    }
  }, [user]);

  const loadDashboard = useCallback(async () => {
    if (!isSeller) return;
    setLoadingData(true);
    try {
      const [b, o, r] = await Promise.all([
        apiRequest("/api/seller/books"),
        apiRequest("/api/seller/orders"),
        apiRequest("/api/seller/reviews"),
      ]);
      setBooks(b.books || []);
      setOrders(o.orders || []);
      setReviews(r.reviews || []);
    } catch {
      // Non-fatal
    } finally {
      setLoadingData(false);
    }
  }, [isSeller]);

  useEffect(() => {
    applyPageSeo({ title: "Seller Dashboard — Medhira E-Book Store", description: "Manage your books, orders, and reviews on Medhira.", path: "/admin", noindex: true });
    loadDashboard();
  }, [loadDashboard]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setGateErr("");
    try {
      const res = await apiRequest("/api/auth/signin", {
        method: "POST",
        body: { identifier, password },
      });
      setUser(res.user);
      setPassword("");
      await refreshLibrary(res.user);
      if (res.user.role === "buyer") {
        setGateErr("That is a reader account. Please sign in with a Seller ID or register on Sell Your Books.");
      }
    } catch (err) {
      setGateErr(err.message);
    }
  };

  const handleAddBook = async (e) => {
    e.preventDefault();
    setFormErr("");
    setFormMsg("");
    // Client-side checks so the seller finds out before anything is published.
    if (Number(form.price) > Number(form.mrp)) {
      setFormErr("Selling price cannot be higher than MRP.");
      return;
    }
    if (addCover && addCover.size > 2 * 1024 * 1024) {
      setFormErr("Cover image must be 2 MB or smaller.");
      return;
    }
    if (addPdf && addPdf.size > 10 * 1024 * 1024) {
      setFormErr("Full book PDF must be 10 MB or smaller.");
      return;
    }
    let newId = null;
    try {
      const samplePages = [
        { heading: form.p1h || "Page 1", text: form.p1t },
        form.p2t.trim() ? { heading: form.p2h || "Page 2", text: form.p2t } : null,
        form.p3t.trim() ? { heading: form.p3h || "Page 3", text: form.p3t } : null,
      ].filter(Boolean);

      const res = await apiRequest("/api/books", {
        method: "POST",
        body: {
          title: form.title,
          author: form.author,
          category: form.category,
          shelf: form.shelf,
          language: form.language,
          format: form.format,
          pages: Number(form.pages),
          mrp: Number(form.mrp),
          price: Number(form.price),
          description: form.description,
          owns_rights: form.owns_rights,
          sample_pages: samplePages,
        },
      });
      newId = res.book.id;
      if (addCover) {
        const fd = new FormData();
        fd.append("file", addCover);
        await apiRequest(`/api/uploads/${encodeURIComponent(newId)}/cover`, { method: "POST", body: fd });
      }
      if (addPdf) {
        const fd = new FormData();
        fd.append("file", addPdf);
        await apiRequest(`/api/uploads/${encodeURIComponent(newId)}/pdf`, { method: "POST", body: fd });
      }
      setForm(EMPTY_BOOK);
      setAddCover(null);
      setAddPdf(null);
      setFormMsg("Book added and published cleanly!");
      showToast("Book published.");
      await loadDashboard();
      setTab("books");
    } catch (err) {
      if (newId) {
        // The book was created but an upload failed: remove it so a retry
        // cannot publish a duplicate with no cover/PDF.
        try {
          await apiRequest(`/api/books/${encodeURIComponent(newId)}`, { method: "DELETE" });
        } catch {
          // Keep the original upload error visible.
        }
        setFormErr(`${err.message} The unfinished book was removed, so you can publish it again.`);
      } else {
        setFormErr(err.message);
      }
    }
  };

  const handleToggleHide = async (book) => {
    try {
      await apiRequest(`/api/books/${encodeURIComponent(book.id)}/visibility`, {
        method: "PATCH",
        body: { is_hidden: !book.is_hidden },
      });
      showToast(book.is_hidden ? "Book is now visible." : "Book hidden from store.");
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    if (Number(editPrice) > Number(editMrp)) {
      showToast("Selling price cannot be higher than MRP.");
      return;
    }
    try {
      await apiRequest(`/api/books/${encodeURIComponent(editing.id)}`, {
        method: "PATCH",
        body: {
          title: editTitle,
          description: editDesc,
          mrp: Number(editMrp),
          price: Number(editPrice),
        },
      });
      setEditing(null);
      showToast("Book updated.");
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDelete) return;
    const id = confirmDelete.id;
    setConfirmDelete(null);
    try {
      await apiRequest(`/api/books/${encodeURIComponent(id)}`, { method: "DELETE" });
      showToast("Book removed from store (existing buyers keep their copy).");
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await apiRequest(`/api/reviews/${reportTarget}/report`, {
        method: "POST",
        body: { reason: reportReason },
      });
      setReportTarget(null);
      setReportReason("");
      showToast("Reported to admin Akash Prabhu (AKASH-001).");
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleFeedback = async (e) => {
    e.preventDefault();
    setFbNotice("");
    try {
      const res = await apiRequest("/api/seller/feedback", {
        method: "POST",
        body: { message: fbMsg },
      });
      setFbMsg("");
      setFbNotice(res.message);
      showToast("Feedback sent privately.");
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleChangePass = async (e) => {
    e.preventDefault();
    setPassErr("");
    setPassNotice("");
    if (nextPass !== confirmPass) {
      setPassErr("New passcodes do not match — please type it the same way twice.");
      return;
    }
    if (nextPass === curPass) {
      setPassErr("New passcode must be different from the current one.");
      return;
    }
    try {
      const res = await apiRequest("/api/auth/change-password", {
        method: "POST",
        body: { current_password: curPass, new_password: nextPass },
      });
      setCurPass("");
      setNextPass("");
      setConfirmPass("");
      setPassNotice(res.message);
      showToast("Passcode updated.");
    } catch (err) {
      setPassErr(err.message);
    }
  };

  const handleUploadOnExisting = async (bookId, kind, file) => {
    if (!file) return;
    const maxBytes = kind === "cover" ? 2 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast(kind === "cover" ? "Cover image must be 2 MB or smaller." : "PDF must be 10 MB or smaller.");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    try {
      await apiRequest(`/api/uploads/${encodeURIComponent(bookId)}/${kind}`, { method: "POST", body: fd });
      showToast(kind === "cover" ? "Cover image updated." : "PDF uploaded safely.");
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  };

  if (!authLoaded) return <div className="container loading-state">Loading dashboard…</div>;

  if (!isSeller) {
    return (
      <div className="container narrow-wrap">
        <div className="page-header">
          <h1 className="page-title">Seller Dashboard</h1>
          <p className="page-subtitle">Sign in with your Email or Seller ID to manage only your own books, orders, and reviews.</p>
        </div>
        <form className="panel" onSubmit={handleSignIn}>
          {gateErr && <div className="form-message is-error" role="alert">{gateErr}</div>}
          <div className="form-group">
            <label className="form-label" htmlFor="adm-id">Email or Seller ID</label>
            <input id="adm-id" className="form-input" autoComplete="username" spellCheck="false" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="e.g. you@example.com or AKASH-001" required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="adm-pass">Password</label>
            <input id="adm-pass" type="password" className="form-input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary btn-lg btn-block">Open My Dashboard</button>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginTop: 14, fontSize: "0.9rem" }}>
            <Link to="/sell" style={{ textDecoration: "underline", fontWeight: 600 }}>New seller? Register</Link>
            <Link to="/account" style={{ textDecoration: "underline" }}>Forgot password?</Link>
          </div>
        </form>
      </div>
    );
  }

  const totalRev = orders.reduce((s, o) => s + o.price, 0);
  const totalFee = orders.reduce((s, o) => s + (o.gateway_fee || 0), 0);
  const totalShare = orders.reduce((s, o) => s + o.seller_share_80, 0);
  const totalComm = orders.reduce((s, o) => s + o.commission_20, 0);

  return (
    <div className="container" style={{ paddingBottom: 56 }}>
      <div className="page-header">
        <div className="admin-header-bar">
          <div>
            <h1 className="page-title">Seller Dashboard</h1>
            <p className="page-subtitle">
              {user.name} • Seller ID: <strong>{user.seller_id}</strong> ({books.length} {books.length === 1 ? "book" : "books"})
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {user.role === "owner" && <Link to="/owner" className="btn btn-forest btn-sm">Owner Dashboard</Link>}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setPayoutErr("");
                setPayoutNotice("");
                setShowPayoutPanel((v) => !v);
              }}
            >
              Payout Account
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowPassPanel((v) => !v)}>
              Change Passcode
            </button>
          </div>
        </div>
      </div>

      {showPayoutPanel && (
        <section className="panel" style={{ marginBottom: 20, maxWidth: 560 }}>
          <h2 className="section-title" style={{ fontSize: "1.1rem", marginBottom: 6 }}>
            Automated Payouts (Razorpay Route — Test Mode)
          </h2>
          <p style={{ color: "var(--ink-secondary)", fontSize: "0.86rem", marginBottom: 10 }}>
            <strong>Medhira never stores your bank account number, IFSC, or UPI ID.</strong> Complete KYC and bank onboarding directly in Razorpay Route, then paste only your linked account ID (starting with <code>acc_</code>). Your 80% share after Razorpay&rsquo;s ~2% fee transfers automatically at payment time.
          </p>
          <p style={{ fontSize: "0.86rem", marginBottom: 12 }}>
            Current status:{" "}
            {user.razorpay_account_id ? (
              <strong style={{ color: "var(--forest)" }}>Connected ({user.razorpay_account_id})</strong>
            ) : (
              <strong style={{ color: "#9b1c1c" }}>Not connected yet — connect a Razorpay Route linked account ID (acc_…) to receive automated payouts.</strong>
            )}
          </p>
          {payoutErr && <div className="form-message is-error" role="alert">{payoutErr}</div>}
          {payoutNotice && <div className="form-message is-success" role="status">{payoutNotice}</div>}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPayoutErr("");
              setPayoutNotice("");
              setPayoutSaving(true);
              try {
                const res = await apiRequest("/api/seller/payout-account", {
                  method: "PATCH",
                  body: { razorpay_account_id: payoutAccId.trim() },
                });
                setUser(res.user);
                setPayoutNotice("Razorpay Route linked account ID saved (test mode).");
                showToast("Payout account ID saved.");
              } catch (err) {
                setPayoutErr(err.message);
              } finally {
                setPayoutSaving(false);
              }
            }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="pa-acc">Razorpay Linked Account ID (acc_… only — never bank/IFSC/UPI)</label>
              <input
                id="pa-acc"
                className="form-input"
                value={payoutAccId}
                onChange={(e) => setPayoutAccId(e.target.value)}
                placeholder="e.g. acc_Abc123XYZ"
                spellCheck="false"
                autoComplete="off"
                required
              />
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={payoutSaving}>
                {payoutSaving ? "Saving…" : "Save Linked Account ID"}
              </button>
              {user.razorpay_account_id && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={payoutSaving}
                  onClick={async () => {
                    setPayoutErr("");
                    setPayoutNotice("");
                    setPayoutSaving(true);
                    try {
                      const res = await apiRequest("/api/seller/payout-account", { method: "DELETE" });
                      setUser(res.user);
                      setPayoutAccId("");
                      setPayoutNotice("Linked account ID removed.");
                    } catch (err) {
                      setPayoutErr(err.message);
                    } finally {
                      setPayoutSaving(false);
                    }
                  }}
                >
                  Unlink
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {showPassPanel && (
        <section className="panel" style={{ marginBottom: 20, maxWidth: 460 }}>
          <h2 className="section-title" style={{ fontSize: "1.1rem", marginBottom: 10 }}>Change Passcode</h2>
          {passErr && <div className="form-message is-error" role="alert">{passErr}</div>}
          {passNotice && <div className="form-message is-success" role="status">{passNotice}</div>}
          <form onSubmit={handleChangePass}>
            <div className="form-group">
              <label className="form-label" htmlFor="cp-cur">Current Passcode</label>
              <input id="cp-cur" type="password" className="form-input" autoComplete="current-password" value={curPass} onChange={(e) => setCurPass(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cp-next">New Passcode (6+ characters)</label>
              <input id="cp-next" type="password" className="form-input" autoComplete="new-password" minLength={6} value={nextPass} onChange={(e) => setNextPass(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cp-confirm">Type New Passcode Again</label>
              <input id="cp-confirm" type="password" className="form-input" autoComplete="new-password" minLength={6} value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary btn-sm">Save New Passcode</button>
          </form>
        </section>
      )}

      <div className="tabs-row" role="tablist">
        {[
          ["books", `My Books (${books.length})`],
          ["add", "Add Book"],
          ["orders", `Orders (${orders.length})`],
          ["reviews", `Buyer Reviews (${reviews.length})`],
          ["feedback", "Feedback to Admin"],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            className={`tab-btn${tab === k ? " is-active" : ""}`}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {loadingData ? (
        <div className="loading-state">Loading your seller data…</div>
      ) : tab === "books" ? (
        <div className="admin-list">
          {books.length === 0 ? (
            <div className="empty-state">
              <h2>No books listed yet</h2>
              <p>Tap Add Book to publish your first ebook.</p>
              <button type="button" className="btn btn-primary" onClick={() => setTab("add")}>Add Book</button>
            </div>
          ) : (
            books.map((book) => (
              <div key={book.id} className="panel" style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
                <img
                  src={book.cover_image_url || normalizeAssetUrl(book.cover)}
                  alt={book.title}
                  width="66"
                  height="88"
                  style={{ borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
                />
                <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.1rem" }}>{book.title}</h2>
                    {book.is_hidden && <span className="sample-badge" style={{ background: "#fdecec", color: "#8f2424" }}>Hidden</span>}
                    {book.has_uploaded_pdf && <span className="sample-badge">PDF Uploaded</span>}
                  </div>
                  <p style={{ color: "var(--ink-secondary)", fontSize: "0.88rem", marginTop: 4 }}>
                    {book.author} • {book.category} • {formatRupees(book.price)} (MRP {formatRupees(book.mrp)})
                  </p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setEditing(book);
                        setEditTitle(book.title);
                        setEditDesc(book.description);
                        setEditMrp(String(book.mrp));
                        setEditPrice(String(book.price));
                      }}
                    >
                      Edit
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleToggleHide(book)}>
                      {book.is_hidden ? "Show on Store" : "Hide"}
                    </button>
                    <label className="btn btn-ghost btn-sm" style={{ border: "1px solid var(--border-strong)", cursor: "pointer" }}>
                      Upload Cover
                      <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => handleUploadOnExisting(book.id, "cover", e.target.files?.[0])} />
                    </label>
                    <label className="btn btn-ghost btn-sm" style={{ border: "1px solid var(--border-strong)", cursor: "pointer" }}>
                      Upload PDF
                      <input type="file" accept="application/pdf" hidden onChange={(e) => handleUploadOnExisting(book.id, "pdf", e.target.files?.[0])} />
                    </label>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(book)}>
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === "add" ? (
        <form className="panel" onSubmit={handleAddBook} style={{ maxWidth: 720 }}>
          <h2 className="section-title" style={{ fontSize: "1.25rem", marginBottom: 14 }}>Add a New E-Book</h2>
          {formErr && <div className="form-message is-error" role="alert">{formErr}</div>}
          {formMsg && <div className="form-message is-success" role="status">{formMsg}</div>}
          <div className="form-group">
            <label className="form-label" htmlFor="ab-title">Book Title</label>
            <input id="ab-title" className="form-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ab-author">Author Name</label>
            <input id="ab-author" className="form-input" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} required />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="ab-cat">Category</label>
              <select id="ab-cat" className="form-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ab-shelf">Home Shelf</label>
              <select id="ab-shelf" className="form-select" value={form.shelf} onChange={(e) => setForm({ ...form, shelf: e.target.value })}>
                <option value="trending">Now Trending</option>
                <option value="bestsellers">Best Sellers</option>
                <option value="new">New Arrivals</option>
                <option value="awards">Award Winners</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ab-mrp">MRP (₹)</label>
              <input id="ab-mrp" type="number" min="0" className="form-input" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ab-price">Your Selling Price (₹)</label>
              <input id="ab-price" type="number" min="0" className="form-input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ab-pages">Pages</label>
              <input id="ab-pages" type="number" min="1" className="form-input" value={form.pages} onChange={(e) => setForm({ ...form, pages: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ab-format">Format</label>
              <input id="ab-format" className="form-input" value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ab-desc">Short Description</label>
            <textarea id="ab-desc" className="form-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ab-p1t">Sample Page 1 Text</label>
            <textarea id="ab-p1t" className="form-textarea" value={form.p1t} onChange={(e) => setForm({ ...form, p1t: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ab-p2t">Sample Page 2 Text (optional)</label>
            <textarea id="ab-p2t" className="form-textarea" value={form.p2t} onChange={(e) => setForm({ ...form, p2t: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="ab-p3t">Sample Page 3 Text (optional)</label>
            <textarea id="ab-p3t" className="form-textarea" value={form.p3t} onChange={(e) => setForm({ ...form, p3t: e.target.value })} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="ab-cover">Cover Image (JPG/PNG/WebP, max 2 MB)</label>
              <input id="ab-cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setAddCover(e.target.files?.[0] || null)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ab-pdf">Full Book PDF (max 10 MB)</label>
              <input id="ab-pdf" type="file" accept="application/pdf" onChange={(e) => setAddPdf(e.target.files?.[0] || null)} />
            </div>
          </div>
          <div className="form-group" style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <input id="ab-rights" type="checkbox" checked={form.owns_rights} onChange={(e) => setForm({ ...form, owns_rights: e.target.checked })} style={{ marginTop: 4 }} required />
            <label htmlFor="ab-rights" style={{ fontSize: "0.9rem", color: "var(--ink-secondary)" }}>
              I confirm I own this book or have written permission to sell it.
            </label>
          </div>
          <button type="submit" className="btn btn-primary btn-lg">Publish Book</button>
        </form>
      ) : tab === "orders" ? (
        <div>
          <p style={{ color: "var(--ink-secondary)", fontSize: "0.88rem", marginBottom: 14 }}>
            For Razorpay orders, Razorpay&rsquo;s ~2% fee comes off first, then the remaining net amount is split 80% to you and 20% to Medhira (e.g. ₹299 sale → ₹6 fee → ₹293 net → ₹234 yours, ₹59 Medhira). Demo orders have no fee.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 20 }}>
            <div className="stat-card"><div className="stat-label">Your Gross Sales</div><div className="stat-value">{formatRupees(totalRev)}</div></div>
            <div className="stat-card"><div className="stat-label">Razorpay Fees (~2%)</div><div className="stat-value">{formatRupees(totalFee)}</div></div>
            <div className="stat-card"><div className="stat-label">Your Earnings (80%)</div><div className="stat-value" style={{ color: "var(--accent)" }}>{formatRupees(totalShare)}</div></div>
            <div className="stat-card"><div className="stat-label">Medhira Share (20%)</div><div className="stat-value" style={{ color: "var(--forest)" }}>{formatRupees(totalComm)}</div></div>
          </div>
          {orders.length === 0 ? (
            <div className="empty-state"><h2>No orders yet</h2><p>Sales of your books will appear here.</p></div>
          ) : (
            orders.map((o, i) => (
              <div key={`${o.order_code}-${i}`} className="panel" style={{ marginBottom: 10 }}>
                <div className="review-card-head">
                  <strong>{o.title}</strong>
                  <span className="sample-badge">{o.payment_provider === "razorpay" ? "Razorpay Test" : "Demo"} • {o.order_code}</span>
                </div>
                <p style={{ color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
                  Buyer: {o.buyer_name} • Sale: {formatRupees(o.price)} • Razorpay fee: <strong>{formatRupees(o.gateway_fee || 0)}</strong> • Your 80%: <strong>{formatRupees(o.seller_share_80)}</strong> • Medhira 20%: {formatRupees(o.commission_20)}
                </p>
                {o.payment_provider === "razorpay" && (
                  <p style={{ color: "var(--ink-secondary)", fontSize: "0.84rem", marginTop: 4 }}>
                    Route payout status: <strong>{o.transfer_status === "unlinked" ? "No linked account yet (add acc_…)" : (o.transfer_status || "pending")}</strong>
                    {o.transfer_id ? ` • Transfer ID: ${o.transfer_id}` : ""}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      ) : tab === "reviews" ? (
        <div>
          {reviews.length === 0 ? (
            <div className="empty-state"><h2>No buyer reviews yet</h2><p>Ratings and comments left by buyers of your books appear here.</p></div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="review-card-item">
                <div className="review-card-head">
                  <strong>{r.book_title} — {r.buyer_name}</strong>
                  <span style={{ color: "#d98a1f", fontWeight: 700 }}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                </div>
                <p style={{ color: "var(--ink-secondary)" }}>{r.comment}</p>
                {r.report_reason ? (
                  <p style={{ color: "#9b1c1c", fontSize: "0.85rem", marginTop: 8 }}>Reported to Akash Prabhu (AKASH-001): {r.report_reason}</p>
                ) : reportTarget === r.id ? (
                  <form className="report-inline-form" onSubmit={handleReportSubmit}>
                    <input className="form-input" placeholder="Why should admin review this comment?" value={reportReason} onChange={(e) => setReportReason(e.target.value)} required />
                    <button type="submit" className="btn btn-danger btn-sm">Send Report</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReportTarget(null)}>Cancel</button>
                  </form>
                ) : (
                  <div className="review-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setReportTarget(r.id); setReportReason(""); }}>
                      Report to Admin
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <form className="panel" onSubmit={handleFeedback} style={{ maxWidth: 640 }}>
          <h2 className="section-title" style={{ fontSize: "1.2rem", marginBottom: 6 }}>Feedback to Admin</h2>
          <p className="section-desc" style={{ marginBottom: 14 }}>
            <strong>Private:</strong> this goes only to website admin <strong>Akash Prabhu (AKASH-001)</strong> in the Owner Dashboard — never shown publicly or to other sellers.
          </p>
          {fbNotice && <div className="form-message is-success" role="status">{fbNotice}</div>}
          <div className="form-group">
            <label className="form-label" htmlFor="adm-fb">Your Message</label>
            <textarea id="adm-fb" className="form-textarea" maxLength={1500} placeholder="Tell Akash Prabhu what is working well or what needs fixing…" value={fbMsg} onChange={(e) => setFbMsg(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary">Send Private Feedback</button>
        </form>
      )}

      {editing && (
        <div className="modal-backdrop is-open" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
          <form className="modal-dialog" style={{ maxWidth: 520, padding: 24 }} onSubmit={handleSaveEdit}>
            <h2 className="section-title" style={{ fontSize: "1.25rem", marginBottom: 14 }}>Edit Book</h2>
            <div className="form-group">
              <label className="form-label" htmlFor="ed-title">Title</label>
              <input id="ed-title" className="form-input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="ed-mrp">MRP (₹)</label>
                <input id="ed-mrp" type="number" min="0" className="form-input" value={editMrp} onChange={(e) => setEditMrp(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="ed-price">Selling Price (₹)</label>
                <input id="ed-price" type="number" min="0" className="form-input" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ed-desc">Description</label>
              <textarea id="ed-desc" className="form-textarea" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} required />
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete book?"
        message={
          confirmDelete
            ? `Delete "${confirmDelete.title}" from the store? Buyers who already bought it will keep it in their library and can still read it.`
            : ""
        }
        confirmLabel="Delete Book"
        cancelLabel="Cancel"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDeleteConfirmed}
      />
    </div>
  );
}
