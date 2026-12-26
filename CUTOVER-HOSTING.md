# Medhira Free-Only Hosting & Cutover Plan (Issue #50)

> **Important:** Nothing is switched live yet. The current plain-HTML site in the repo root stays live on Vercel until Akash approves cutover and finishes the setup steps below.

## Proposed Free-Only Stack (₹0 / month)
| Piece | Free Host | Folder in GitHub |
|---|---|---|
| **React Frontend (`frontend/`)** | **Vercel Hobby** (keep existing `e-book` project!) | Root Directory: `frontend` |
| **Python FastAPI Backend (`backend/`)** | **Render Free Web Service** (using `backend/render.yaml`) | Root Directory: `backend` |
| **Database (real Postgres)** | **Neon Free** or **Supabase Free** (replaces local SQLite) | Connected via `DATABASE_URL` env var |
| **Email OTP (no SMS)** | **Resend Free** (3,000 emails/month) or free Gmail App Password | Connected via env vars (**Issue #51**) |

*(Note: Free Render instances sleep after ~15 minutes idle and wake up in ~20–30 seconds on the first visit. That is completely free and great for launch testing.)*

## How the Frontend Reaches the Backend (Built In — No Manual Step!)
- **Locally:** Vite forwards `/api/*` → `http://127.0.0.1:8000` (leave `VITE_API_BASE_URL` empty).
- **On Vercel production:** `frontend/vercel.json` **already includes** a same-origin rewrite right above the SPA fallback:
  ```json
  { "source": "/api/:path*", "destination": "https://medhira-api.onrender.com/api/:path*" }
  ```
  - Leave `VITE_API_BASE_URL` **empty** on Vercel so every request stays same-origin and `SameSite=Lax` **HttpOnly** session cookies work cleanly on desktop and iPhone Safari.
  - **Do not** point `VITE_API_BASE_URL` at a different origin unless you also switch session cookies to cross-site settings — otherwise sign-in cookies will not travel on cross-site API calls.
  - If Render gives your backend a different URL than `https://medhira-api.onrender.com`, change that single destination line in `frontend/vercel.json`.

## SPA Fallback (No More 404s on Refresh)
`frontend/vercel.json` rewrites every non-API, non-asset route (`/book/b01`, `/library`, `/cart`, `/account`, `/sell`, `/admin`, `/owner`, `/help`) to `/index.html`, while keeping `/api/*`, `/assets/*`, `/manifest.json`, `/robots.txt`, `/sitemap.xml`, and `/sw.js` handled directly.

## Safe Cutover Order (Only When Akash Says Go!)
1. Create a free **Neon** or **Supabase** Postgres database and copy its `DATABASE_URL`.
2. Create the free **Render** Web Service using `backend/render.yaml` (`APP_ENV=production` is already set so owner setup stays locked until `OWNER_SETUP_KEY` is provided!) and fill in **all secrets in Render's dashboard only** (never in GitHub or chat):
   - `DATABASE_URL` (your Postgres URL)
   - `CORS_ORIGINS` (`https://e-book-one-sigma.vercel.app`)
   - `COOKIE_SECURE=true` *(already set in `render.yaml`)*
   - `OWNER_SETUP_KEY` (strong private 16+ char key — see **Issue #52**)
   - `RESEND_API_KEY` + `SMTP_FROM` *(recommended free email)* **or** `SMTP_*` keys (all listed in `render.yaml` — see **Issue #51**)
3. Open `https://YOUR-RENDER-SERVICE.onrender.com/api/health` and confirm `{ "status": "ok" }`.
4. Run **Owner Setup** yourself FIRST at `/owner` with your email, passcode, and `OWNER_SETUP_KEY` (Issue #52).
5. Create a **test preview** in Vercel pointing Root Directory to `frontend` (keep the current live plain-HTML deployment safe until you test everything!).
6. Verify Home, `/book/b01` refresh (no 404!), sign-up, forgot-password email OTP, Seller Dashboard, and Owner Dashboard.
7. Only when happy, switch the main domain to the React deployment.
