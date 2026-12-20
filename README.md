# ScoutList — AI Wishlist

Standalone Workbench software project (outside the Orthese family) for AI-assisted product discovery and personal wishlist management across mobile and desktop.

## Status

- **Maturity:** Initial working web & mobile-first PWA prototype.
- **Location:** `software/wishlist/` in Workbench.
- **Capabilities:**
  - AI product scout (`/api/discover`) using Gemini + Google Search grounding to compare top candidates with pros, cons, specs, estimated pricing, and source links.
  - One-tap save to categorized wishlists (`General`, custom lists) with status (`Researching`, `Shortlisted`, `Decided`, `Purchased`), priority, and notes.
  - Smart URL quick-add (`/api/extract-url`) to auto-fill title, description, and price from product links.
  - Mobile-first UI with sticky bottom navigation and installable PWA manifest (`public/manifest.json`).

## Local Development

```bash
bun install
bun run build
PORT=8080 node server.js
```

Set `GEMINI_API_KEY` in the server environment to enable live AI product discovery.
