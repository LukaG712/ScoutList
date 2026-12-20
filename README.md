# ScoutList — AI Wishlist

Standalone Workbench software project (outside the Orthese family) for AI-assisted product discovery, GitHub repo scouting, and personal wishlist management across mobile and desktop.

- **Repository:** [LukaG712/ScoutList](https://github.com/LukaG712/ScoutList) (submodule at `software/scoutlist/` in Workbench)
- **Live URL:** https://scoutlist-575731071064.europe-west2.run.app
- **Supported Platforms:** Modern desktop & mobile browsers (installable PWA on iOS Safari and Android Chrome)

## Status & Capabilities

- **Maturity:** Working web & mobile-first PWA prototype deployed on Google Cloud Run (Starter Tier).
- **Multi-Provider AI Discovery (`/api/discover`):**
  - Supports **GitHub Models** (free with GitHub PAT), **OpenCode Zen / Console** (free + PAYG models), **Google Gemini** (with Google Search grounding), **OpenRouter** (`:free` models), **Groq**, **OpenAI**, **Anthropic Claude**, and **Custom / Ollama** endpoints.
  - Optional **GitHub Repo Search** toggle to include top-starred open-source repositories alongside AI product picks.
- **GitHub Integration & Markdown Reader:**
  - **Markdown Reader (`/api/github/browse`):** Browse and render `.md` files from any GitHub repo (`MySpace`, `garage`, `workbench`, `orthese-encyclopedia`, `ScoutList`, or custom `owner/repo`), open local `.md` files, or view your live wishlist as Markdown. Includes GFM tables, syntax highlighting with 1-click copy, GitHub alerts, TOC outline, Reader/Split/Raw modes, typography controls, relative `.md` link navigation, and 1-click checklist-to-wishlist import.
  - **Repo Sync (`/api/github/sync`):** Commit wishlists as Markdown (`wishlist.md`) or JSON directly to any `owner/repo` branch.
  - **Authentication:** Google Sign-In (active) and GitHub Sign-In (client-wired; requires enabling GitHub OAuth App credentials in Firebase Authentication).
- **Wishlist Management & Quick-Add:**
  - Categorized wishlists (`General`, custom lists) with status (`Researching`, `Shortlisted`, `Decided`, `Purchased`), priority, and inline notes.
  - Smart URL quick-add (`/api/extract-url`) with OpenGraph/meta extraction.

## Local Development & Verification

```bash
bun install
npx tsc --noEmit
bun run lint
bun run build
PORT=8080 node server.js
```

Optional server-side fallback environment variables (otherwise users configure BYOK keys in the **Settings** modal):
`GEMINI_API_KEY`, `OPENCODE_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`.

## Privacy, Security & Known Limitations

- **Data isolation:** Wishlists and items are stored in Firestore (`wishlist-db`) with owner-only rules (`firestore.rules`, scored 5/5).
- **API keys & tokens:** User-entered AI keys and GitHub PATs in **Settings** are stored in the browser's `localStorage` and sent only to ScoutList's own API routes over HTTPS to proxy requests.
- **SSRF protection:** `/api/extract-url` blocks `localhost`, private/link-local IPv4 ranges, and non-HTTP(S) schemes.
- **Limitations:** GitHub Sign-In requires configuring a GitHub OAuth App in Firebase Console; live web search grounding is only active when using the Google Gemini provider.
- **License:** Private personal project (no open-source license granted).
