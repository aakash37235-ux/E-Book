/*
 * Medhira E-Book Store — Lightweight Service Worker (PWA)
 * -------------------------------------------------------
 * - Network-first for HTML, CSS, and JS so updates show right away when online.
 * - Cache-first for static icons/images so mobile loads stay fast.
 * - Never caches non-GET or cross-origin requests.
 */

const CACHE_NAME = "medhira-pwa-v1";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./book.html",
  "./cart.html",
  "./checkout.html",
  "./account.html",
  "./library.html",
  "./help.html",
  "./sell.html",
  "./admin.html",
  "./owner.html",
  "./go-live.html",
  "./css/styles.css",
  "./data/books.js",
  "./js/storage.js",
  "./js/files.js",
  "./js/common.js",
  "./manifest.json",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS).catch(function () {
        // Ignore individual precache failures so install still succeeds
      });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(
        names
          .filter(function (name) { return name !== CACHE_NAME; })
          .map(function (name) { return caches.delete(name); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isStaticAsset = /\.(jpg|jpeg|png|webp|svg|ico|woff2?)$/i.test(url.pathname);
  if (isStaticAsset) {
    event.respondWith(
      caches.match(req).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (resp) {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
          }
          return resp;
        });
      })
    );
    return;
  }

  // Network-first for HTML, CSS, JS, and JSON so updates reach users promptly
  event.respondWith(
    fetch(req).then(function (resp) {
      if (resp && resp.ok) {
        const copy = resp.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
      }
      return resp;
    }).catch(function () {
      return caches.match(req).then(function (cached) {
        return cached || caches.match("./index.html");
      });
    })
  );
});
