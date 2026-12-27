import React from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";

export function Footer() {
  const { canInstall, triggerInstall } = useStore();

  return (
    <footer className="site-footer" id="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand-col">
          <div className="brand brand-footer">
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
          </div>
          <p className="footer-note">
            Original sample ebooks from independent Indian sellers. Built with React + Python FastAPI. Razorpay runs in test mode — no real money is charged yet.
          </p>
        </div>
        <div>
          <h3 className="footer-heading">Explore</h3>
          <ul className="footer-links">
            <li><a href="/#trending">Now Trending</a></li>
            <li><a href="/#bestsellers">Best Sellers</a></li>
            <li><a href="/#new-arrivals">New Arrivals</a></li>
            <li><a href="/#award-winners">Award Winners</a></li>
          </ul>
        </div>
        <div>
          <h3 className="footer-heading">Reader Account</h3>
          <ul className="footer-links">
            <li><Link to="/account">Sign In / Sign Up</Link></li>
            <li><Link to="/library">My Library</Link></li>
            <li><Link to="/cart">Shopping Cart</Link></li>
            <li><Link to="/checkout">Checkout</Link></li>
            <li><Link to="/help">Help &amp; Contact</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="footer-heading">Sellers &amp; Owner</h3>
          <ul className="footer-links">
            <li><Link to="/sell">Sell Your Books</Link></li>
            <li><Link to="/admin">Seller Dashboard</Link></li>
            <li><Link to="/owner">Owner Dashboard</Link></li>
          </ul>
          <p className="footer-note" style={{ marginTop: 10 }}>
            Sample books and invented seller ratings (except AKASH-001) are for preview.
          </p>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>Medhira E-Book Store — React + Python</span>
          <div className="footer-bottom-right">
            {canInstall && (
              <button type="button" className="pwa-install-btn" onClick={triggerInstall}>
                Install App
              </button>
            )}
            <span>Test-mode payments • Secure Argon2id accounts</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
