import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";

export function SellPage() {
  const navigate = useNavigate();
  const { user, setUser, refreshLibrary, showToast } = useStore();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ownsRights, setOwnsRights] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    applyPageSeo({ title: "Sell Your Books — Medhira E-Book Store", description: "Sign up as an independent seller on Medhira E-Book Store to get your own Seller ID, upload ebooks, and keep 80% of every sale.", path: "/sell", noindex: false });
  }, []);

  if (user && (user.role === "seller" || user.role === "owner")) {
    return (
      <div className="container narrow-wrap">
        <div className="page-header">
          <h1 className="page-title">You are already registered as a seller</h1>
          <p className="page-subtitle">Seller ID: <strong>{user.seller_id}</strong></p>
        </div>
        <div className="panel">
          <p style={{ marginBottom: 18, color: "var(--ink-secondary)" }}>
            Open your Seller Dashboard to add books, upload covers/PDFs, track orders, and manage reviews.
          </p>
          <Link to="/admin" className="btn btn-primary btn-lg btn-block">Open Seller Dashboard</Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/auth/seller-signup", {
        method: "POST",
        body: { name, city, mobile, email, password, owns_rights: ownsRights },
      });
      setUser(res.user);
      await refreshLibrary(res.user);
      showToast(`Seller account ready! Your ID is ${res.user.seller_id}.`);
      navigate("/admin");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container narrow-wrap">
      <div className="page-header">
        <h1 className="page-title">Sell Your Books on Medhira</h1>
        <p className="page-subtitle">
          Create a seller account to get your own unique Seller ID. You keep <strong>80%</strong> of every sale; Medhira keeps <strong>20%</strong>.
        </p>
      </div>

      <div className="info-box" role="note">
        <strong>Passwords hashed securely with Argon2id.</strong> Your mobile number is saved for contact only — no SMS is ever sent.
      </div>

      <form className="panel" onSubmit={handleSubmit}>
        {error && <div className="form-message is-error" role="alert">{error}</div>}
        <div className="form-group">
          <label className="form-label" htmlFor="sel-name">Your Name or Press Name</label>
          <input id="sel-name" className="form-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya Publications" required />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="sel-city">City &amp; State (India)</label>
          <input id="sel-city" className="form-input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Madurai, Tamil Nadu" required />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="sel-mobile">Mobile Number (contact only — no SMS)</label>
          <input id="sel-mobile" type="tel" className="form-input" autoComplete="tel" inputMode="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="e.g. 9876543210" required />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="sel-email">Email Address</label>
          <input id="sel-email" type="email" className="form-input" autoComplete="email" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="sel-pass">Password (6+ characters)</label>
          <input id="sel-pass" type="password" className="form-input" autoComplete="new-password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <div className="form-group" style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <input id="sel-rights" type="checkbox" checked={ownsRights} onChange={(e) => setOwnsRights(e.target.checked)} style={{ marginTop: 4 }} required />
          <label htmlFor="sel-rights" style={{ fontSize: "0.9rem", color: "var(--ink-secondary)" }}>
            I confirm I will only list ebooks I own or have written permission to sell.
          </label>
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
          {submitting ? "Creating seller account…" : "Create Seller Account"}
        </button>
        <p className="footer-note" style={{ marginTop: 12, textAlign: "center" }}>
          Already have a Seller ID? <Link to="/admin" style={{ textDecoration: "underline", fontWeight: 600 }}>Sign in to Seller Dashboard</Link>.
        </p>
      </form>
    </div>
  );
}
