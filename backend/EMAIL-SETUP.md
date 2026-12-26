# Free Email OTP Setup Guide for Akash (Issue #51)

Medhira uses **email OTP only** for forgot-password resets (**no SMS, ₹0 cost**).
**Never** put email passwords or API keys in GitHub or chat — paste them **only** inside your hosting dashboard's Environment Variables (or your private local `backend/.env`).

Pick **ONE** of the two free options below:

## Option A — Resend Free Tier (Recommended for Render)
Free up to **3,000 emails/month**, uses HTTPS so it never gets blocked by SMTP port limits.
1. Go to https://resend.com and create a free account in your own name.
2. In **API Keys**, create one API key and copy it privately.
3. In your backend host Environment Variables (or local `backend/.env`), set:
   - `RESEND_API_KEY=<paste your private key>`
   - `SMTP_FROM=Medhira <onboarding@resend.dev>` *(for testing; later verify your own domain)*
4. Restart the backend and open `/api/health` — confirm `"email_configured": true`.

## Option B — Free Gmail SMTP (with App Password)
1. Turn on **2-Step Verification** on the Gmail account you want to send from.
2. Go to **Google Account → Security → App passwords**, create an app password named `Medhira`, and copy the 16-character password privately.
3. In your backend host Environment Variables (or local `backend/.env`), set:
   - `SMTP_HOST=smtp.gmail.com`
   - `SMTP_PORT=587` *(or `465` for SSL)*
   - `SMTP_USER=<your-gmail@gmail.com>`
   - `SMTP_PASSWORD=<your 16-char app password>`
   - `SMTP_FROM=<your-gmail@gmail.com>`
4. Restart the backend and open `/api/health` — confirm `"email_configured": true`.

## How to verify end-to-end (after hosting)
1. Sign up with a real inbox you control.
2. Tap **Forgot Password** on `/account`, enter that email, and submit.
3. Confirm the screen shows **no OTP and no reset link** (only the neutral message).
4. Check your real inbox for the 6-digit OTP email.
5. Enter the email, 6-digit OTP, and a new password on the **Enter OTP** tab.
6. Confirm you can sign in with the new password (and the old password no longer works).
