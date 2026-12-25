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

## The loop, every time

1. Pick one small task, for example "book page" or "checkout". One task at a time.
2. Muse builds it and gives Akash the files. Akash pushes them to GitHub on a branch named for the task, like `feature/book-page`.
3. Claude reviews that branch. Paste its comments back to Muse and Muse fixes them.
4. ChatGPT writes the words for the page. Paste them to Muse and Muse puts them in.
5. Akash tests, then merges the branch into `main`. `main` is always the live, working version.

## Rules

- Never let two AIs edit the same file at the same time. One builder, one reviewer, one writer.
- Secret keys never go into GitHub. Payment and database keys go in the hosting settings only.
- Only books Akash owns, or sellers gave written permission to sell, go in the store.
