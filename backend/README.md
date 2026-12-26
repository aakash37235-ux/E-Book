# Medhira Backend — Phase 1 (Python + FastAPI)

This folder is **Phase 1** of **Issue #42** (rebuilding Medhira with a **React frontend + Python backend** using free tools only).

> **The current live plain-HTML site in the repo root is completely untouched and stays live until Phases 1–3 are built, reviewed, and tested.**

## What is included in Phase 1
- **15 sample books seeded automatically** from `app/seed_books.json` (same titles, authors, prices, discounts, and 3 free sample pages).
- **Issue #40 fixed at the database layer:** All 15 sample books have `seller_id = "AKASH-001"` so the owner can manage all 15 and the Owner Dashboard counts **`1` real seller** on a fresh database — while `b01` remains the only book displaying `"Akash Prabhu, Seller ID: AKASH-001, Chennai, Tamil Nadu, New seller"` to buyers.
- **Issue #39 fixed at the API layer:** Forgot-password is **email OTP only** (no SMS). OTPs are stored as **SHA-256 hashes**, expire in 10 minutes (max 5 attempts), and are **never** returned in API responses or shown on screen.
- **Issue #41 fixed atomically:** Deleting a book marks it deleted inside the database transaction so existing buyers **always keep it in My Library** and can still read/download the full PDF, while new buyers cannot buy it.
- **Real security defaults:**
  - Passwords hashed with **Argon2id** (`argon2-cffi`) — never plain text.
  - Sessions use opaque random tokens stored as SHA-256 digests in the database and delivered as **HttpOnly** cookies.
  - **20% Medhira / 80% seller** commission split is calculated on the server from authoritative database prices.
  - Hidden books and already-owned books cannot be purchased.
  - Cross-seller edits/deletes/reports and non-owner analytics/feedback reads are blocked with `403`.
  - Ready stub endpoint for **Issue #34 (Razorpay test mode)**: `GET /api/payments/razorpay/status`.

## Run locally (free)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```
Open `http://127.0.0.1:8000/docs` to see the interactive API documentation, and `http://127.0.0.1:8000/api/health` for the health check.

## Run automated tests
```bash
backend/.venv/bin/pytest backend/tests/test_api.py -v
```
