import React from "react";
import { Link, NavLink } from "react-router-dom";
import { useStore } from "../context/StoreContext";

export function Header() {
  const { user, cartIds, libraryIds } = useStore();
  const firstName = user ? user.name.trim().split(/\s+/)[0] : "";

  return (
    <header className="site-header" id="site-header">
      <div className="preview-strip" role="note">
        <div className="container preview-strip-inner">
          <span>
            <strong>React + Python Preview:</strong> Real server accounts &amp; Razorpay test-mode checkout (no real money is charged).
          </span>
        </div>
      </div>
      <div className="header-main">
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label="Medhira E-Book Store Home">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            </span>
            <span className="brand-text">
              <span className="brand-name">Medhira</span>
              <span className="brand-tag">Indian E-Book Store</span>
            </span>
          </Link>

          <nav className="main-nav" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}>
              Home
            </NavLink>
            <a href="/#categories" className="nav-link">
              Categories
            </a>
            <NavLink to="/help" className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}>
              Help
            </NavLink>
            <NavLink to="/library" className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}>
              <span>My Library</span>
              {libraryIds.length > 0 && <span className="nav-pill">{libraryIds.length}</span>}
            </NavLink>
            <NavLink to="/account" className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
              </svg>
              <span>{user ? firstName : "Sign In"}</span>
            </NavLink>
            <NavLink
              to="/cart"
              className={({ isActive }) => `nav-cart${isActive ? " is-active" : ""}`}
              aria-label={`Cart with ${cartIds.length} items`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="9" cy="20" r="1.4" />
                <circle cx="18" cy="20" r="1.4" />
                <path d="M3 4h2l2.2 10.6a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.5L21 8H7" />
              </svg>
              <span className="nav-cart-label">Cart</span>
              {cartIds.length > 0 && <span className="cart-badge">{cartIds.length}</span>}
            </NavLink>
          </nav>
        </div>
      </div>
    </header>
  );
}
