# Owner Setup Key Guide for Akash (Issue #52)

Before hosting the new React + Python app publicly, you **must** protect the one-time **Owner Setup** page so nobody else can claim `AKASH-001`.

**Never** commit this key to GitHub, and **never** type it in chat.

## Step 1 — Choose a strong private setup key
Pick a random phrase or password that is **at least 16 characters long** (for example, generated on your computer — do NOT reuse your real email password).

## Step 2 — Save it ONLY in your backend hosting dashboard
In your backend host Environment Variables (e.g. Render → **medhira-api** → **Environment**):
- `APP_ENV=production`
- `OWNER_SETUP_KEY=<paste your private 16+ character key>`

In production (`APP_ENV=production`), the backend **refuses to run owner setup** (returns `503`) if `OWNER_SETUP_KEY` is missing or shorter than 16 characters.

## Step 3 — Claim `AKASH-001` yourself FIRST
1. Immediately after your backend deploys, open your site's `/owner` page in your own browser.
2. Enter:
   - Your **owner recovery email** (so forgot-password email OTP works for you too!)
   - Your chosen **owner passcode** (stored as an Argon2id hash — never plain text)
   - Your private **`OWNER_SETUP_KEY`** from Step 2
3. Tap **Complete Owner Setup**.
4. Once `AKASH-001` is created, the setup endpoint permanently locks (`409 Conflict`) — nobody can ever run setup a second time!
5. Optionally remove `OWNER_SETUP_KEY` from the host dashboard afterward for extra tidiness.
