# TEAM.md — How the AIs work together

This is the shared home for the ebook store. Akash is the link between the AIs. No AI talks directly to another AI — work passes through GitHub and through Akash.

## The team (all free plans)

- **Muse — main builder.** Builds the pages and features, keeps the plan, fixes what review finds.
- **ChatGPT — words.** Book descriptions, page text, names, prices to test, second opinion on design.
- **Claude — reviewer.** Reads the code from GitHub, checks for bugs and security gaps, suggests cleaner code.
- **Gemini — backup writer and image maker.** Helps with words and images when needed.
- **Perplexity — research.** Checks competitor prices and what readers want, with sources.
- **Leonardo AI — cover art.** Makes book covers (free plan).
- **Canva — posts.** Finishes covers and makes Instagram posts (free plan, avoid Pro items).
- **CapCut — reels.** Makes short promo videos (free plan).
- **GitHub Copilot — coding help.** Free plan, helps while building.
- **Antigravity — builder in GitHub.** Connected in GitHub on 26 Dec 2026. Builds the website code directly in this repo, on a branch, and opens a pull request. See its assigned work below.

## Work assigned to Antigravity (26 Dec 2026)

Build the Stage 1 website in this repo, in order:
1. Home page — light, clean Indian bookstore layout. Banner at top, then Now Trending, Best Sellers, New Arrivals, Award Winners, plus category tiles for Fiction, Business/Money, Self-Help, Children's books, Regional language books. Each book card shows cover, title, author, discount % OFF, selling price in rupees, and original MRP struck through.
2. Book page — big cover, title, author, description, pages, format (ePub / PDF), price with % OFF and struck-through MRP, 3 free sample pages with Previous/Next, and a Buy button.
3. Accounts and My Library — sign-up and sign-in (name, email, password), and a My Library page where bought books are saved to read later, with a Read button. Save accounts and library in the browser only for this preview, so sign-in survives a reload. Show a clear warning: preview only, passwords are plain text in the browser, do not use a real password. A pending Buy while signed out must also survive a reload.
4. Checkout — cart page, checkout page with name, email and address, and a fake payment button. No real payment, no money is taken. After checkout, the book goes into My Library as a sample purchase.

Rules for Antigravity:
- Use only invented sample books. 12 books total. No real titles, real authors, real covers, real prices, or copied text from any other store.
- First book only: Sold by Akash Prabhu, Seller ID AKASH-001, Chennai, Tamil Nadu, New seller. Other books use invented seller names, ratings and cities in India.
- Work on a new branch, do not push directly to main. Open a pull request when done.
- Test it: no console errors, works on mobile, no page overflow.
- When finished, report in plain words what was built, what files changed, and the pull request link. Akash passes that back to Muse for review before merging.

## Status — 26 Dec 2026

- Stage 1 store build is done and merged: PR #3, Medhira, merge commit 87d4acaadd5b69f8ecc167556fb3fd04cac3ff3e. Issue #2 is closed as completed.
- Admin side, help pages, and go-live checklist are done and merged: PR #5, merge commit bff046de45de9f7325e00d2210022c1447b0675e. Issue #4 is closed as completed.
- Next work is going live, using the 18-step go-live checklist in go-live.html and GO-LIVE-CHECKLIST.md: hosting, domain, real payment check in test mode first, real accounts and security, and final checks. No real payment yet, no secret keys in GitHub, ever.
- Medhira is live on Vercel at https://e-book-one-sigma.vercel.app/ (free Hobby team pushover, private repo, no payment). Full live test on 26 Dec 2026 passed with no blocking bug across home, book, sign-up, Buy, cart, fake checkout, My Library, Read, Admin, Help and Go-Live Checklist. Minor issues are in Issue #6. Test limit: viewport stayed at 540px, so true wide desktop layout and exact 390px mobile layout were not verified separately, and console errors were not checked.
- Akash approved Stage 2 seller self sign-up on 26 Dec 2026 — sellers can create their own seller ID and upload their own books. Assigned to Antigravity in Issue #8: https://github.com/aakash37235-ux/E-Book/issues/8
- Commission decided on 26 Dec 2026 — Medhira takes 20% of each sale price, seller keeps 80%; seller dashboard shows sale price, Medhira cut and seller earnings. Example: a ₹299 book — Medhira keeps ₹60, seller gets ₹239. Display and tracking only in the preview, no real money yet.
- Akash asked for his own owner dashboard on 26 Dec 2026 to check revenue, seller count and buyer count; assigned to Antigravity in Issue #9: https://github.com/aakash37235-ux/E-Book/issues/9
- Antigravity update checked 26 Dec 2026 at 09:42 IST: Antigravity has finished all three open issues and posted three pull requests, none merged yet. PR #7 fixes Issue #6, live home hero book count and checkout confirmation surviving a reload, branch feature/fix-issue-6, head de779c876988e3eeab1f8da48fd6c14d4fcbb9a5. PR #10 completes Issue #8, seller sign-up page sell.html with automatic unique Seller IDs like PRIYA-001, and per-seller dashboard showing only that seller's own books and orders, branch feature/seller-signup-dashboard, head a681dc103b6c7655688d6e4cab6697c090ef1905. PR #11 completes Issue #9, separate owner dashboard owner.html for AKASH-001 only, with total revenue, Medhira 20% commission, paid to sellers 80%, seller count, buyer count, book count and order count, plus all-sellers and all-buyers lists, branch feature/owner-dashboard, head aa9b34575b1903bfebc190355963f7d34a4318e0, stacked on PR #10. Recommended merge order from Antigravity: PR #7, then PR #10, then PR #11. All three are waiting for Muse review and Akash's approval before merging.
- PRs #15 and #16 merged 26 Dec 2026, Issues #12 and #13 closed. PR #15 (seller cover/PDF upload, merge commit 563badd4e613e58cd37ae31c94ab341c5f41658b) and PR #16 (Change passcode button in Admin, merge commit a2d55f3557bc121d8c69dc9acd4f34e68a2c9c79). PR #17 needs a rebase onto the new main before it can merge, Antigravity has been asked to rebase it and keep changeSellerPasscode from PR #16.
- PRs #7, #10 and #11 merged in order on 26 Dec 2026, and Issues #6, #8 and #9 closed as completed. PR #7, merge commit bb1978ec024014e197889e7cdf9e99cd47d8680c — live home hero book count and checkout confirmation surviving a reload. PR #10, merge commit 2896a35adf214bbd989190cb0846aea8fec467a8 — seller self sign-up with automatic unique Seller IDs and per-seller dashboard, 20% commission. PR #11, merge commit 0a9bf522c386b234c7c9f250a6e4ea99ebcb5769 — owner dashboard for Akash Prabhu AKASH-001 with total revenue, Medhira 20% commission, paid to sellers, seller count, buyer count, book count and order count. Note: PR #11's base was retargeted from feature/seller-signup-dashboard to main before merging. Medhira now has live hero count, checkout confirmation on reload, seller self sign-up with per-seller dashboard, 20% commission, and owner dashboard for Akash Prabhu AKASH-001.
- Akash asked on 26 Dec 2026 for sellers to be able to upload their own book cover and book PDF when they add a book from their seller dashboard; assigned to Antigravity in Issue #12: https://github.com/aakash37235-ux/E-Book/issues/12
- Akash asked on 26 Dec 2026 for a change passcode button in Admin; assigned to Antigravity in Issue #13: https://github.com/aakash37235-ux/E-Book/issues/13
- Akash asked on 26 Dec 2026 for seller and admin login with mobile number and email, with forgot-password reset using mobile/email; assigned to Antigravity in Issue #14: https://github.com/aakash37235-ux/E-Book/issues/14
- Forgot-password reset is email only (reset link + OTP by email), no SMS, because SMS costs money. (26 Dec 2026, Issue #14.)
- Antigravity update checked 26 Dec 2026 at 10:22 IST: Antigravity has finished all three open issues and posted three pull requests, none merged yet. PR #15 completes Issue #12, sellers can upload their own book cover (JPG, PNG or WebP, max 2 MB) and book PDF (max 10 MB) from their dashboard, stored in the browser's IndexedDB only, branch feature/upload-cover-pdf, head a2c4f089815175c9adaa74be16865b131ad9cc29. PR #16 completes Issue #13, Change passcode button in Admin for every signed-in seller, branch feature/change-passcode, head f4fee1ad327307d9082f92f931f7961265029fd4. PR #17 completes Issue #14, email or Seller ID login plus email-only forgot-password reset (reset link + 6-digit OTP, no SMS), branch feature/email-login-password-reset, head 75d0d391375b2727b79bbe935f4322cae805409f. All three are waiting for Muse review and Akash's approval before merging.
- Antigravity update checked 26 Dec 2026 at 10:35 IST: PR #17 has been rebased onto the latest main (755cb57, after PRs #15 and #16 merged). New head dec7b9004f8e36210e855c9dc87921f38d7b4999, branch feature/email-login-password-reset, base main, mergeable clean. Antigravity confirmed in a comment that the conflicts in js/storage.js and admin.html were resolved cleanly and changeSellerPasscode from PR #16 was kept intact, along with the cover/PDF upload UI from PR #15 and the email login plus email-only OTP reset from PR #17. Vercel preview deployment for the rebased branch is Ready. PR #17 is now ready for Muse's re-review; it is not merged yet, and Issue #14 is still open. No other new PRs, issues or comments since 10:30 IST.
- PR #17 merged after rebase on 26 Dec 2026, Issue #14 closed as completed. PR #17, merge commit f1cc27092af9b0738876cbcd916ec6e44efb4b99 — email/Seller ID login and email-only forgot-password reset (OTP + reset link, 10 minutes, 5-try lockout, no SMS). Medhira now has email/Seller ID login and email-only forgot-password reset.
- Live re-test on 26 Dec 2026 after PRs #15-17 passed except one bug: the public book page hands out the full uploaded PDF, not just 3 sample pages — the sample viewer stops at page 3, but the \"Open PDF Preview\" link and iframe point at the full PDF file. Now in Issue #18: https://github.com/aakash37235-ux/E-Book/issues/18 (also includes the help.html count copy bug). Owner dashboard was not tested in that re-test because the AKASH-001 passcode in that test browser is unknown.
- Antigravity update checked 26 Dec 2026 at 11:05 IST: no new Antigravity update yet on Issue #18. No open pull requests, no new comments on Issue #18, and no new issues or commits on main since Issue #18 was created at 11:04 IST. Issue #18 is still the only open issue.

- Live test finished on 26 Dec 2026 in a fresh cloud browser at 1920px — owner dashboard verified as AKASH-001 with correct totals after a ₹299 demo sale (revenue ₹299, Medhira ₹60, sellers ₹239). New issue for the Delete-confirm bug and stale footer count: Issue #20: https://github.com/aakash37235-ux/E-Book/issues/20

- Antigravity update checked 26 Dec 2026 at 11:16 IST: Antigravity has fixed Issue #18 and posted PR #19, not merged yet — https://github.com/aakash37235-ux/E-Book/pull/19, branch feature/sample-pdf-extract, head 49f2e6fad5718facd517cb0e3928245dd9f856c5. It builds a real standalone 3-page sample PDF with pdf-lib (local copy, no CDN), so the public book page only ever serves the 3-page extract while buyers in My Library still get the full PDF; it also makes the help.html book count live. Vercel preview is Ready. Needs review before merging. Issue #20 (Delete confirm bug + stale seller footer count) has no update yet — no comment or PR from Antigravity. No new commits on main since 11:15 IST.

- Antigravity update checked 26 Dec 2026 at 11:30 IST: Antigravity has fixed Issue #20 and posted PR #21, not merged yet — https://github.com/aakash37235-ux/E-Book/pull/21, branch feature/custom-confirm-live-footer, head 4602835c9ce957ef3f75c97e83caf5ae2637c89d. It replaces all native window.confirm() dialogs with a custom in-page confirm popup (Delete Book, Reset My Changes, Reset Checklist) and makes the seller footer book count live. Vercel preview is Ready. Needs review before merging. PR #19 (fixes Issue #18) is still open and under review; no new commits on main.
- PR #19 merged on 26 Dec 2026, Issue #18 closed as completed. PR #19, merge commit 16b8521daa69ae98cd334e75455a61a9aef803b1 — public book page now serves only a real 3-page PDF sample extract (built with local pdf-lib, no CDN), buyers in My Library still get the full PDF, and the Help book count is now live. Medhira's page-3 leak is fixed.
- PR #21 merged on 26 Dec 2026, Issue #20 closed as completed. PR #21, merge commit b15190b72d443b8beaa23fe4c27368d063c34c24 — Delete Book, Reset My Changes and Reset Checklist now use a custom in-page confirm popup, no native window.confirm() calls remain anywhere in the site, and the seller footer book count is now live (12 to 13 when a 13th book is added).
- Akash asked on 26 Dec 2026 for ratings and feedback: buyers can give a 1-5 star rating and a comment on books they bought (shown on the book page and home card), sellers see their own books' feedback in their dashboard, sellers can send feedback about Medhira to the admin, and the owner (AKASH-001) sees all buyer feedback and can hide or delete abusive comments; assigned to Antigravity in Issue #23: https://github.com/aakash37235-ux/E-Book/issues/23
- Antigravity update checked 26 Dec 2026 at 12:50 IST: Antigravity has finished both open issues and posted two pull requests, none merged yet. PR #24 fixes Issue #22, Christmas effects with JavaScript canvas snow and GSAP 3 Santa/snowman banner plus Snow On/Off toggle, branch feature/christmas-effects, head df63fb2aa83a0b1f0ad3f1a34f2d551ce6761e47, Vercel preview Ready. PR #25 fixes Issue #23, buyer ratings and comments (1-5 stars, buyers only, editable), per-seller Buyer Reviews tab, private seller Feedback to Admin visible only to AKASH-001, and owner moderation (hide/unhide/delete, Reported filter), branch feature/ratings-and-feedback, head 6d5b81d6241fc098e8b35fff618bc8d7ea5c7656, Vercel preview Ready. Both are waiting for Muse review and Akash's approval before merging. No new commits on main since 12:35 IST.
- PRs #24 and #25 merged in order on 26 Dec 2026, Issues #22 and #23 closed as completed. PR #24, merge commit ef17851e6d8d81ed084bcbddf9adf8c5b1bf41a1 — Christmas snow (JavaScript canvas), Santa and snowman (local GSAP 3) with Snow On/Off switch on home, book page and seller/owner dashboards. PR #25, merge commit eae6d1766fefb6a591f3e2ea8a05a5e17f16ba90 — buyer ratings and comments (1-5 stars, buyers only, editable), per-seller Buyer Reviews, private seller feedback to admin visible only to AKASH-001, and owner moderation. Medhira now has Christmas effects and buyer ratings/feedback.


## The loop, every time

1. Pick one small task, for example \"book page\" or \"checkout\". One task at a time.
2. Muse builds it and gives Akash the files. Akash pushes them to GitHub on a branch named for the task, like `feature/book-page`.
3. Claude reviews that branch. Paste its comments back to Muse and Muse fixes them.
4. ChatGPT writes the words for the page. Paste its comments back to Muse and Muse puts them in.
5. Akash tests, then merges the branch into `main`. `main` is always the live, working version.

## Rules

- Never let two AIs edit the same file at the same time. One builder, one reviewer, one writer.
- Secret keys never go into GitHub. Payment and database keys go in the hosting settings only.
- Only books Akash owns, or sellers gave written permission to sell, go in the store.
- Akash asked on 26 Dec 2026 for Christmas special effects on Medhira — falling snow, a Santa and a snowman on the home page and on the seller and owner dashboards, light and simple, with an on/off switch, easy to turn off or remove after Christmas; assigned to Antigravity in Issue #22: https://github.com/aakash37235-ux/E-Book/issues/22
