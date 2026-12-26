# Medhira Frontend — Phase 2 (React + Vite)

This folder is **Phase 2** of **Issue #42** — the new **React + Vite** reader store talking directly to the **Python + FastAPI** backend (`../backend`).

> **The current live plain-HTML site in the repo root is completely untouched and stays live until Phase 3 finishes and Akash approves cutover.**

## What is included in Phase 2
- **Home (`/`)**: Hero banner, live search, 4 shelves (`Now Trending`, `Best Sellers`, `New Arrivals`, `Award Winners`), 5 category tiles, and festive Christmas banner + Snow On/Off switch (`ENABLE_CHRISTMAS_EFFECTS` in `src/config.js`).
- **Book Page (`/book/:id`)**: Big cover, pricing with `% OFF` and struck-through MRP, seller rules (`b01` shows `AKASH-001` only), **3 free sample pages** (with picture support for picture books), Add to Cart, and live **buyer-only 1–5 star ratings & comments**.
- **Cart (`/cart`) & Demo Checkout (`/checkout`)**: Cart saved locally, real server-side order creation (`POST /api/checkout/demo`), zero real money, Razorpay test-mode status note from Issue #34.
- **Account (`/account`)**: Real Argon2id sign-up/sign-in with **HttpOnly cookies**, change password, and email-only forgot-password (neutral notice — never shows OTP/link on screen).
- **My Library (`/library`)**: Owned books from the Python database (including books soft-deleted by the seller), modal reader, and protected full PDF download link.
- **Help (`/help`)**: Plain-English FAQs.
- **PWA & SEO**: `public/manifest.json`, `public/sw.js` (skips `/api/` so private data is never cached), `public/robots.txt`, `public/sitemap.xml`, crisp icons, Open Graph tags, `BookStore` JSON-LD, skip link, safe-area padding, and `44px` mobile touch targets.
- **Phase 3 placeholders (`/sell`, `/admin`, `/owner`)**: Clean coming-soon pages until the React Seller & Owner dashboards are built in Phase 3.

## Run locally (both servers)
Terminal 1 (Python backend):
```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload
```
Terminal 2 (React frontend):
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite automatically forwards `/api/*` requests to `http://127.0.0.1:8000` so login cookies work cleanly.
