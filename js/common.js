/*
 * Shared layout helpers (Header, Footer, Cards, Formatting)
 * ---------------------------------------------------------
 * Keeps every page simple, consistent, and safe from accidental HTML injection.
 */

function escapeHtml(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRupees(amount) {
  const num = Math.round(Number(amount) || 0);
  return "₹" + num.toLocaleString("en-IN");
}

function getSvgIcon(name) {
  const icons = {
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    rupee: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12"/><path d="M6 9h12"/><path d="M14.5 9a4.5 4.5 0 0 1-4.5 4.5H7l8 7"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.2 10.6a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.5L21 8H7"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>',
    library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4v16M9 4v16M13 5l5 14M13 5l3-1 5 14-3 1z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/><path d="M12 8v4m0 4h.01"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9L12 2.5z"/></svg>'
  };
  return icons[name] || icons.book;
}

function renderSiteHeader(activePage) {
  const headerEl = document.getElementById("site-header");
  if (!headerEl) return;

  const user = getCurrentUser();
  const cartCount = getCartIds().length;
  const libraryCount = getVisibleLibraryEntries().length;
  const firstName = user ? user.name.trim().split(/\s+/)[0] : "";
  const storageWarningHtml = !isStorageAvailable()
    ? (
        '<div class="storage-alert-strip" role="alert">' +
          '<div class="container preview-strip-inner">' +
            '<strong>Browser storage is blocked:</strong> ' +
            'This preview cannot save accounts, cart items, or library books across reloads (for example, in strict private mode).' +
          '</div>' +
        '</div>'
      )
    : "";

  headerEl.innerHTML =
    '<div class="preview-strip" role="note">' +
      '<div class="container preview-strip-inner">' +
        '<span><strong>Stage 1 Preview:</strong> Sample ebooks only. Checkout takes no real money, and accounts stay in your browser.</span>' +
      '</div>' +
    '</div>' +
    storageWarningHtml +
    '<div class="header-main">' +
      '<div class="container header-inner">' +
        '<a href="index.html" class="brand" aria-label="Medhira E-Book Store Home">' +
          '<span class="brand-mark" aria-hidden="true">' + getSvgIcon("book") + '</span>' +
          '<span class="brand-text">' +
            '<span class="brand-name">Medhira</span>' +
            '<span class="brand-tag">Indian E-Book Store</span>' +
          '</span>' +
        '</a>' +
        '<nav class="main-nav" aria-label="Main navigation">' +
          '<a href="index.html" class="nav-link' + (activePage === "home" ? " is-active" : "") + '">Home</a>' +
          '<a href="index.html#categories" class="nav-link">Categories</a>' +
          '<a href="help.html" class="nav-link' + (activePage === "help" ? " is-active" : "") + '">Help</a>' +
          '<a href="library.html" class="nav-link' + (activePage === "library" ? " is-active" : "") + '">' +
            '<span>My Library</span>' +
            (libraryCount > 0 ? '<span class="nav-pill">' + libraryCount + '</span>' : '') +
          '</a>' +
          '<a href="account.html" class="nav-link' + (activePage === "account" ? " is-active" : "") + '">' +
            getSvgIcon("user") +
            '<span>' + (user ? escapeHtml(firstName) : "Sign In") + '</span>' +
          '</a>' +
          '<a href="cart.html" class="nav-cart' + (activePage === "cart" ? " is-active" : "") + '" aria-label="Cart with ' + cartCount + ' items">' +
            getSvgIcon("cart") +
            '<span class="nav-cart-label">Cart</span>' +
            '<span class="cart-badge" id="header-cart-badge">' + cartCount + '</span>' +
          '</a>' +
        '</nav>' +
      '</div>' +
    '</div>';
}

function renderSiteFooter() {
  const footerEl = document.getElementById("site-footer");
  if (!footerEl) return;

  footerEl.innerHTML =
    '<div class="container footer-grid">' +
      '<div class="footer-brand-col">' +
        '<div class="brand brand-footer">' +
          '<span class="brand-mark" aria-hidden="true">' + getSvgIcon("book") + '</span>' +
          '<span class="brand-text">' +
            '<span class="brand-name">Medhira</span>' +
            '<span class="brand-tag">Indian E-Book Store</span>' +
          '</span>' +
        '</div>' +
        '<p class="footer-note">Stage 1 preview bookstore featuring original sample ebooks from independent Indian sellers. No real payments are taken.</p>' +
      '</div>' +
      '<div>' +
        '<h3 class="footer-heading">Explore</h3>' +
        '<ul class="footer-links">' +
          '<li><a href="index.html#trending">Now Trending</a></li>' +
          '<li><a href="index.html#bestsellers">Best Sellers</a></li>' +
          '<li><a href="index.html#new-arrivals">New Arrivals</a></li>' +
          '<li><a href="index.html#award-winners">Award Winners</a></li>' +
        '</ul>' +
      '</div>' +
      '<div>' +
        '<h3 class="footer-heading">Reader Account</h3>' +
        '<ul class="footer-links">' +
          '<li><a href="account.html">Sign In / Sign Up</a></li>' +
          '<li><a href="library.html">My Library</a></li>' +
          '<li><a href="cart.html">Shopping Cart</a></li>' +
          '<li><a href="checkout.html">Demo Checkout</a></li>' +
          '<li><a href="help.html">Help &amp; Contact</a></li>' +
        '</ul>' +
      '</div>' +
      '<div>' +
        '<h3 class="footer-heading">Sellers &amp; Owner</h3>' +
        '<ul class="footer-links">' +
          '<li><a href="sell.html">Sell Your Books</a></li>' +
          '<li><a href="admin.html">Seller Dashboard</a></li>' +
          '<li><a href="go-live.html">Go-Live Checklist</a></li>' +
        '</ul>' +
        '<p class="footer-note" id="footer-book-count-note" style="margin-top: 10px;">' +
          (function () {
            const count = typeof getCatalogBooks === "function"
              ? getCatalogBooks().length
              : (typeof SAMPLE_BOOKS !== "undefined" ? SAMPLE_BOOKS.length : 12);
            return count === 1
              ? "This 1 sample book and seller ratings (except AKASH-001) are invented for preview."
              : "All " + count + " sample books and seller ratings (except AKASH-001) are invented for preview.";
          })() +
        '</p>' +
      '</div>' +
    '</div>' +
    '<div class="footer-bottom">' +
      '<div class="container footer-bottom-inner">' +
        '<span>Medhira E-Book Store — Stage 1 Preview</span>' +
        '<div class="footer-bottom-right">' +
          '<button type="button" class="pwa-install-btn" id="pwa-install-btn" hidden>Install App</button>' +
          '<span>Browser-only demo • Zero real payments</span>' +
        '</div>' +
      '</div>' +
    '</div>';
  if (typeof syncPwaInstallButton === "function") {
    syncPwaInstallButton();
  }
}

function updateHeaderCounts() {
  const badge = document.getElementById("header-cart-badge");
  if (badge) {
    badge.textContent = String(getCartIds().length);
  }
}

function renderBookCoverImgHtml(book, className) {
  const cls = className ? ' class="' + escapeHtml(className) + '"' : "";
  const alt = ' alt="Cover illustration for ' + escapeHtml(book.title) + '"';
  const attrs = ' width="540" height="720" loading="lazy" decoding="async"';
  if (book.hasUploadedCover) {
    const placeholder = typeof COVER_PLACEHOLDER_URI !== "undefined" ? COVER_PLACEHOLDER_URI : book.cover;
    return '<img src="' + placeholder + '" data-cover-book-id="' + escapeHtml(book.id) + '"' + alt + attrs + cls + '>';
  }
  return '<img src="' + escapeHtml(book.cover) + '"' + alt + attrs + cls + '>';
}

function renderStarsText(rating) {
  const rounded = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  let out = "";
  for (let i = 1; i <= 5; i++) {
    out += i <= rounded ? "★" : "☆";
  }
  return out;
}

function renderBookCardHtml(book) {
  const isOwned = isBookInLibrary(book.id);
  const ratingInfo = typeof getBookRatingSummary === "function"
    ? getBookRatingSummary(book.id)
    : { count: 0, average: 0 };
  const ratingHtml = ratingInfo.count > 0
    ? '<div class="book-rating-mini" aria-label="Rated ' + ratingInfo.average.toFixed(1) + ' out of 5 from ' + ratingInfo.count + (ratingInfo.count === 1 ? " rating" : " ratings") + '">' +
        '<span class="stars-inline" aria-hidden="true">' + renderStarsText(ratingInfo.average) + '</span>' +
        '<strong>' + ratingInfo.average.toFixed(1) + '</strong>' +
        '<span>(' + ratingInfo.count + ')</span>' +
      '</div>'
    : "";
  return (
    '<article class="book-card">' +
      '<a href="book.html?id=' + encodeURIComponent(book.id) + '" class="book-card-link">' +
        '<div class="book-cover-wrap">' +
          renderBookCoverImgHtml(book, "book-cover-img") +
          '<span class="discount-tag">' + escapeHtml(book.discountPercent) + '% OFF</span>' +
          (isOwned ? '<span class="owned-tag">In Library</span>' : '') +
          (book.isEdited ? '<span class="owned-tag">Edited</span>' : '') +
          '<div class="book-cover-overlay">' +
            '<span class="cover-title">' + escapeHtml(book.title) + '</span>' +
            '<span class="cover-author">' + escapeHtml(book.author) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="book-card-body">' +
          '<span class="book-category-label">' + escapeHtml(book.category) + '</span>' +
          '<h3 class="book-title">' + escapeHtml(book.title) + '</h3>' +
          '<p class="book-author">by ' + escapeHtml(book.author) + '</p>' +
          '<div class="book-price-row">' +
            '<span class="price-selling">' + formatRupees(book.price) + '</span>' +
            '<span class="price-mrp">' + formatRupees(book.mrp) + '</span>' +
            '<span class="price-off">' + escapeHtml(book.discountPercent) + '% OFF</span>' +
          '</div>' +
          ratingHtml +
          '<div class="book-seller-mini">' +
            (book.seller.isNew
              ? '<span>' + escapeHtml(book.seller.name) + ' · <strong>New seller</strong></span>'
              : '<span>' + escapeHtml(book.seller.name) + ' · ' + escapeHtml(book.seller.city.split(",")[0]) + '</span>') +
          '</div>' +
        '</div>' +
      '</a>' +
    '</article>'
  );
}

function showToast(message) {
  let toast = document.getElementById("store-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "store-toast";
    toast.className = "store-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(window.__toastTimer);
  window.__toastTimer = window.setTimeout(function () {
    toast.classList.remove("is-visible");
  }, 2600);
}

/* ---------- Custom In-Page Confirm Dialog (never uses native window.confirm) ---------- */

function showConfirmDialog(options) {
  const opts = options || {};
  const title = opts.title || "Are you sure?";
  const message = opts.message || "";
  const confirmLabel = opts.confirmLabel || "Confirm";
  const cancelLabel = opts.cancelLabel || "Cancel";
  const isDanger = opts.danger !== false;

  const existing = document.getElementById("store-confirm-backdrop");
  if (existing) {
    existing.remove();
  }

  return new Promise(function (resolve) {
    let settled = false;
    const prevFocus = document.activeElement;
    const backdrop = document.createElement("div");
    backdrop.id = "store-confirm-backdrop";
    backdrop.className = "modal-backdrop is-open";
    backdrop.setAttribute("role", "presentation");

    backdrop.innerHTML =
      '<div class="modal-dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-message">' +
        '<div class="confirm-dialog-body">' +
          '<h2 class="confirm-dialog-title" id="confirm-dialog-title">' + escapeHtml(title) + '</h2>' +
          '<p class="confirm-dialog-message" id="confirm-dialog-message">' + escapeHtml(message) + '</p>' +
        '</div>' +
        '<div class="confirm-dialog-actions">' +
          '<button type="button" class="btn btn-secondary" id="confirm-dialog-cancel">' + escapeHtml(cancelLabel) + '</button>' +
          '<button type="button" class="btn ' + (isDanger ? "btn-danger" : "btn-primary") + '" id="confirm-dialog-ok">' + escapeHtml(confirmLabel) + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(backdrop);

    const cancelBtn = document.getElementById("confirm-dialog-cancel");
    const okBtn = document.getElementById("confirm-dialog-ok");

    function finish(result) {
      if (settled) return;
      settled = true;
      document.removeEventListener("keydown", onKeyDown);
      backdrop.remove();
      if (prevFocus && typeof prevFocus.focus === "function") {
        prevFocus.focus();
      }
      resolve(result);
    }

    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        finish(false);
      }
    }

    cancelBtn.addEventListener("click", function () { finish(false); });
    okBtn.addEventListener("click", function () { finish(true); });
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) finish(false);
    });
    document.addEventListener("keydown", onKeyDown);
    okBtn.focus();
  });
}

/* ---------- Temporary Christmas Effects Switch (Issue #22) ---------- */
/* Set to false (and optionally delete css/christmas.css, js/christmas.js,
   and js/vendor/gsap.min.js) to remove Christmas effects after the holidays. */
const ENABLE_CHRISTMAS_EFFECTS = true;

(function loadChristmasEffects() {
  if (!ENABLE_CHRISTMAS_EFFECTS || !document.head || !document.body) return;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "css/christmas.css";
  document.head.appendChild(link);

  function loadChristmasScript() {
    const script = document.createElement("script");
    script.src = "js/christmas.js";
    script.defer = true;
    document.body.appendChild(script);
  }

  const gsapScript = document.createElement("script");
  gsapScript.src = "js/vendor/gsap.min.js";
  gsapScript.defer = true;
  gsapScript.onload = loadChristmasScript;
  gsapScript.onerror = loadChristmasScript; // Safe CSS fallback if GSAP fails
  document.body.appendChild(gsapScript);
})();

/* ---------- Progressive Web App (Install Button & Offline Cache) ---------- */
let deferredInstallPrompt = null;

function syncPwaInstallButton() {
  const btn = document.getElementById("pwa-install-btn");
  if (!btn) return;
  const isStandalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  if (isStandalone || !deferredInstallPrompt) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  if (!btn.dataset.pwaBound) {
    btn.dataset.pwaBound = "1";
    btn.addEventListener("click", function () {
      if (!deferredInstallPrompt) return;
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      btn.hidden = true;
      promptEvent.prompt();
      promptEvent.userChoice.then(function (choice) {
        if (choice && choice.outcome === "accepted") {
          showToast("Medhira is installing on your device.");
        }
      }).catch(function () {});
    });
  }
}

window.addEventListener("beforeinstallprompt", function (event) {
  event.preventDefault();
  deferredInstallPrompt = event;
  syncPwaInstallButton();
});

window.addEventListener("appinstalled", function () {
  deferredInstallPrompt = null;
  syncPwaInstallButton();
  showToast("Medhira app installed.");
});

(function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const isSecureContext =
    window.location.protocol === "https:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";
  if (!isSecureContext) return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {
      // Service worker is optional; ignore registration failures silently
    });
  });
})();

