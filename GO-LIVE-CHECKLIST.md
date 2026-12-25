# Medhira — Stage 1 Go-Live Checklist

Plain-word checklist for taking **Medhira E-Book Store** live safely.
This same checklist is also interactive inside the site at `go-live.html` (linked from the footer and Admin page).

> **Golden rules:**
> - **No real payment yet** until Test Mode, server verification, and code review are complete.
> - **No secret keys in GitHub, ever.** Put payment, email, and database keys only inside your hosting provider's environment settings.

---

## 1. Hosting
- [ ] Pick a beginner-friendly hosting provider (static host for preview; full-stack host once server login and real payments are added).
- [ ] Connect the GitHub repository using the reviewed **`main`** branch only.
- [ ] Turn on **HTTPS** (padlock security) and force redirects from `http://` to `https://`.
- [ ] Store all future secret keys only inside hosting environment settings — never in GitHub.

## 2. Domain
- [ ] Register or confirm your Medhira domain name under your own account (turn on auto-renew).
- [ ] Point DNS records (`A` / `CNAME`) to your hosting provider and verify SSL certificate activates.
- [ ] Confirm both the root domain and `www.` open cleanly over HTTPS.
- [ ] Set up a real store support email address and replace the placeholder note in `help.html`.

## 3. Real Payment Check (Not live yet!)
- [ ] Open a payment gateway account (such as Razorpay) and keep it strictly in **Test Mode**.
- [ ] Add server-side order creation and signed webhook verification (never unlock a book based only on a browser button click).
- [ ] Test successful, failed, and cancelled payments — confirm failed/cancelled payments do **not** unlock books in My Library.
- [ ] Remove the Stage 1 fake payment button only after Claude & Muse review Test Mode, then carefully switch to Live Mode.

## 4. Real Accounts, Content & Legal
- [ ] Replace Stage 1 `localStorage` plain-text preview accounts with real server authentication and properly hashed passwords.
- [ ] Move the **Admin (`AKASH-001`)** page behind real server-side admin login (remove browser-only preview lock).
- [ ] Confirm written permission for every non-Akash book before selling it (per `TEAM.md`).
- [ ] Add clear **Privacy Policy**, **Terms**, and **Refund Policy** pages in plain words.

## 5. Final Pre-Launch Check
- [ ] Test the live site on a real phone and desktop (zero console errors, no horizontal overflow, crisp `₹` pricing, fast covers).
- [ ] Replace invented sample books with approved real books and verify ePub/PDF downloads work only after verified payment.
