# ScoutList TODO

Planned improvements, integrations, and polish for **ScoutList** (both Android APK and PC/web).

## 1. Agentic Web & Browser-Use Discovery
- [ ] **Implement Skydive integration:** Research and wire Skydive into AI discovery so ScoutList can run live multi-site product lookups and structured extraction.
- [ ] **Implement ChatGPT Browser-Use integration:** Add a browser-use / agentic web-browsing mode (alongside existing direct LLM providers) to fetch live prices, availability, and comparisons directly from product pages.
- [ ] **Unified provider/agent pipeline:** Keep existing BYOK providers (OpenCode Zen, GitHub Models, Gemini, OpenRouter, Groq, OpenAI, Anthropic, Custom/Ollama) working seamlessly alongside agentic browser-use modes.

## 2. Performance & Lightness (Mobile + PC, Zero Feature Loss)
- [ ] **Lazy-load heavy modules:** Dynamically import the Markdown Reader (`react-markdown`, `highlight.js`, `remark-gfm`, `rehype-highlight`) and modals only when opened so initial app startup is near-instant.
- [ ] **Shrink JS & APK footprint:** Replace heavy SDKs with lightweight direct `fetch` calls where possible (e.g., Gemini REST instead of full `@google/genai` bundle) and audit dependencies.
- [ ] **Fast large-list & large-doc handling:** Add debounced search/notes persistence and virtualized or chunked rendering for large wishlists and long `.md` files.
- [ ] **Cache & offline polish:** Cache recently viewed GitHub `.md` files and AI search results locally for instant back-navigation offline.

## 3. UI, Animations & Feel
- [ ] **Fluid animations & micro-interactions:** Add smooth tab transitions, mobile bottom-sheet slide/dismiss animations for `QuickAddModal` and `SettingsModal`, subtle card enter/press states, and calm skeleton loaders while scouting.
- [ ] **PC power-user ergonomics:** Add keyboard shortcuts (`Cmd/Ctrl+K` quick search/command palette, `1`/`2`/`3` tab switching, `Esc` to close modals or exit Reader Focus mode).
- [ ] **Mobile tactile polish:** Refine touch targets, haptic feedback (via Capacitor Haptics on Android), pull-to-refresh in Reader/Wishlists, and smooth swipe-to-dismiss drawers.
- [ ] **Visual & typography refinement:** Further elevate the warm inkstone & sage Zen aesthetic across cards, empty states, and Markdown prose without adding clutter.

## 4. Android APK & Verification
- [ ] Sideload and test `ScoutList-v0.1.0.apk` on Android (verify `CapacitorHttp` with OpenCode Zen, GitHub Models, Gemini, and GitHub `.md` sync).
- [x] Add a GitHub Actions workflow that builds and attaches a debug-signed APK to prereleases when a `v*` tag is pushed.
- [ ] Configure a stable release keystore and signed APKs before offering in-place updates; keep signing credentials in protected GitHub secrets.
