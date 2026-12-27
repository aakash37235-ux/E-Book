import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { useStore } from "../context/StoreContext";
import { applyPageSeo } from "../utils/seo";

export function AccountPage() {
  const { user, authLoaded, setUser, refreshLibrary, libraryIds, showToast } = useStore();
  const [tab, setTab] = useState("signin");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");

  useEffect(() => {
    applyPageSeo({ title: "Account — Medhira E-Book Store", description: "Sign in or create your Medhira reader account.", path: "/account", noindex: true });
  }, []);

  const clearAlerts = () => {
    setError("");
    setNotice("");
  };

  const handleSignin = async (e) => {
    e.preventDefault();
    clearAlerts();
    try {
      const res = await apiRequest("/api/auth/signin", {
        method: "POST",
        body: { identifier, password },
      });
      setUser(res.user);
      setPassword("");
      await refreshLibrary(res.user);
      showToast(`Welcome back, ${res.user.name}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    clearAlerts();
    try {
      const res = await apiRequest("/api/auth/signup", {
        method: "POST",
        body: { name, email, password },
      });
      setUser(res.user);
      setPassword("");
      await refreshLibrary(res.user);
      showToast("Account created safely.");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    clearAlerts();
    try {
      const res = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: { email },
      });
      setNotice(res.message);
      // Take the user straight to the OTP form — no hunting for the tab.
      setTab("reset");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    clearAlerts();
    try {
      const res = await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: { email, otp, new_password: newPassword },
      });
      setNotice(res.message);
      setOtp("");
      setNewPassword("");
      setTab("signin");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    clearAlerts();
    try {
      const res = await apiRequest("/api/auth/change-password", {
        method: "POST",
        body: { current_password: currentPassword, new_password: newPassword },
      });
      setNotice(res.message);
      setCurrentPassword("");
      setNewPassword("");
      showToast("Password updated.");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSignout = async () => {
    await apiRequest("/api/auth/signout", { method: "POST" }).catch(() => {});
    setUser(null);
    await refreshLibrary(null);
    showToast("Signed out.");
  };

  if (!authLoaded) return <div className="container loading-state">Loading account…</div>;

  return (
    <div className="container narrow-wrap">
      <div className="page-header">
        <h1 className="page-title">{user ? `Hello, ${user.name}` : "Reader Account"}</h1>
        <p className="page-subtitle">
          Passwords are protected with Argon2id hashing and HttpOnly cookies on the Python server.
        </p>
      </div>

      {user ? (
        <div className="panel">
          <div style={{ marginBottom: 18 }}>
            <p><strong>Email:</strong> {user.email}</p>
            <p style={{ marginTop: 4 }}><strong>Role:</strong> {user.role}</p>
            {user.seller_id && <p style={{ marginTop: 4 }}><strong>Seller ID:</strong> {user.seller_id}</p>}
            <p style={{ marginTop: 4 }}><strong>Books in My Library:</strong> {libraryIds.length}</p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 22 }}>
            <Link to="/library" className="btn btn-forest">Open My Library</Link>
            <button type="button" className="btn btn-secondary" onClick={handleSignout}>Sign Out</button>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--border)", margin: "18px 0" }} />
          <h2 className="section-title" style={{ fontSize: "1.12rem", marginBottom: 10 }}>Change Password</h2>
          {error && <div className="form-message is-error" role="alert">{error}</div>}
          {notice && <div className="form-message is-success" role="status">{notice}</div>}
          <form onSubmit={handleChangePassword}>
            <div className="form-group">
              <label className="form-label" htmlFor="chg-cur">Current Password</label>
              <input id="chg-cur" type="password" className="form-input" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="chg-new">New Password (6+ characters)</label>
              <input id="chg-new" type="password" className="form-input" autoComplete="new-password" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary">Update Password</button>
          </form>
        </div>
      ) : (
        <div className="panel">
          <div className="tabs-row" role="tablist">
            {[
              ["signin", "Sign In"],
              ["signup", "Sign Up"],
              ["forgot", "Forgot Password"],
              ["reset", "Enter OTP"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`tab-btn${tab === key ? " is-active" : ""}`}
                onClick={() => {
                  clearAlerts();
                  setTab(key);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {error && <div className="form-message is-error" role="alert">{error}</div>}
          {notice && <div className="form-message is-success" role="status">{notice}</div>}

          {tab === "signin" && (
            <form onSubmit={handleSignin}>
              <div className="form-group">
                <label className="form-label" htmlFor="si-id">Email or Seller ID</label>
                <input id="si-id" className="form-input" autoComplete="username" spellCheck="false" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com or AKASH-001" required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="si-pass">Password</label>
                <input id="si-pass" type="password" className="form-input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-lg btn-block">Sign In</button>
            </form>
          )}

          {tab === "signup" && (
            <form onSubmit={handleSignup}>
              <div className="form-group">
                <label className="form-label" htmlFor="su-name">Full Name</label>
                <input id="su-name" className="form-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya Raman" required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="su-email">Email Address</label>
                <input id="su-email" type="email" className="form-input" autoComplete="email" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="su-pass">Password (6+ characters)</label>
                <input id="su-pass" type="password" className="form-input" autoComplete="new-password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-lg btn-block">Create Account</button>
            </form>
          )}

          {tab === "forgot" && (
            <form onSubmit={handleForgot}>
              <p className="section-desc" style={{ marginBottom: 14 }}>
                Email OTP only — no SMS is used. For security, Medhira never shows an OTP or reset link on screen.
              </p>
              <div className="form-group">
                <label className="form-label" htmlFor="fp-email">Registered Email Address</label>
                <input id="fp-email" type="email" className="form-input" autoComplete="email" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-lg btn-block">Send Reset OTP Email</button>
            </form>
          )}

          {tab === "reset" && (
            <form onSubmit={handleReset}>
              <div className="form-group">
                <label className="form-label" htmlFor="rp-email">Email Address</label>
                <input id="rp-email" type="email" className="form-input" autoComplete="email" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="rp-otp">6-Digit Email OTP</label>
                <input id="rp-otp" className="form-input" inputMode="numeric" maxLength={6} pattern="\d{6}" value={otp} onChange={(e) => setOtp(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="rp-new">New Password (6+ characters)</label>
                <input id="rp-new" type="password" className="form-input" autoComplete="new-password" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-lg btn-block">Verify OTP &amp; Reset Password</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
