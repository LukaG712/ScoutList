# ScoutList — On-Device AI Wishlist & Markdown Reader

Standalone Workbench software project (outside the Orthese family) for **100% on-device, offline-first** AI product discovery, GitHub repo scouting, Markdown reading, and personal wishlist management.

- **Repository:** [LukaG712/ScoutList](https://github.com/LukaG712/ScoutList) (submodule at `software/scoutlist/` in Workbench)
- **Platforms:** **Android APK** (built with Capacitor) + static web bundle (`out/`)
- **Roadmap / Open Work:** [TODO.md](TODO.md)

## Architecture (100% On-Device)

- **Zero cloud backend required:** All wishlists, items, notes, and settings are stored locally on your device (`localStorage`).
- **Direct client-side APIs:** AI discovery, URL metadata extraction, and GitHub repo browsing/sync run directly from the app (using Android's native `CapacitorHttp` stack in the APK to avoid CORS).
- **Supported AI Providers (BYOK in Settings):** GitHub Models (free with PAT), OpenCode Zen / Console (free + PAYG), Google Gemini, OpenRouter (`:free` models), Groq, OpenAI, Anthropic Claude, and Custom / Ollama (100% free local).
- **Zen Markdown Reader:** Browse & render `.md` files from `MySpace`, `garage`, `workbench`, `orthese-encyclopedia`, `ScoutList`, or local `.md` files with GFM tables, syntax highlighting, GitHub alerts, TOC outline, Reader/Split/Raw modes, Zen **Focus** mode, and 1-click checklist-to-wishlist import.

## Build & Android APK

```bash
bun install
npx tsc --noEmit
bun run lint
bun run build          # Exports static bundle to out/
npx cap sync android
cd android && ANDROID_HOME=/opt/android-sdk ./gradlew assembleDebug
```

Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## Privacy & License

- All user data and API keys remain on-device unless you explicitly query an AI provider or sync a `.md`/`.json` file to your GitHub repo.
- **License:** Private personal project (no open-source license granted).
