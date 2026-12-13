# RoForge — AI Roblox Creator Studio

RoForge is a working AI-powered Roblox development environment: a web application, an installable
desktop shell, and a local Roblox Studio bridge. It is provider-agnostic, portable and usable as a
plain Luau editor even with no AI credits at all.

- **Web app** — Next.js 16 App Router + TypeScript + React 19 + Tailwind CSS 4.
- **Storage** — portable JSON document store (`lib/store.ts`), no proprietary database. Works on the
  hosted website, on your own server, and inside the desktop app.
- **AI** — any OpenAI-compatible, Anthropic-compatible or local Ollama endpoint. Keys are encrypted
  with AES-256-GCM server-side and never sent to the browser.
- **Roblox Studio** — a real local bridge (`bridge/index.mjs`) that owns the official Roblox Studio
  MCP server, discovers its tools at runtime and forwards approved calls. Nothing is faked: if no MCP
  server is running, the UI says so.

## What is actually implemented

| Area | Status |
| --- | --- |
| Auth (email + password, scrypt, HTTP-only sessions) | Implemented |
| Projects, files, folders, versions, project memory, zip import/export | Implemented |
| Code Studio (Luau highlighting, tabs, search, formatting, diff, AI edit/debug) | Implemented |
| AI Assistant with **Plan** and **Build** modes over the whole project | Implemented |
| Multi-provider AI (OpenAI / Anthropic / Ollama / custom), vision + image models, fallback | Implemented |
| Image understanding (up to 50 images per task, real vision model call) | Implemented |
| Persistent task manager (server-side worker, logs, cancel, retry, survives refresh) | Implemented |
| AI Skills library (built-in skills with real instructions + user skills + import/export) | Implemented |
| Game Builder (architecture → modules → scripts, split into resumable tasks) | Implemented |
| UI Studio (visual Roblox UI editor → working Luau ScreenGui export) | Implemented |
| 3D Model Studio (three.js viewport, orbit/move/rotate/scale, OBJ/GLB/GLTF import, OBJ/GLB/`.rbxmx` export) | Implemented |
| Animation Studio (rig, keyframes, timeline playback, AI keyframes, Roblox animation script export) | Implemented |
| Sound Studio (import, waveform, trim, gain, SFX synthesis, WAV export) | Implemented |
| Thumbnail / Image Studio (Roblox presets, reference-guided generation, background removal, save to library) | Implemented |
| Asset Library (upload, categories, search, favourites, download, delete) | Implemented |
| Roblox Studio Connection page (bridge config, tool discovery, guarded tool calls) | Implemented |
| Local bridge + official Studio MCP integration | Implemented (needs Studio + MCP server on your machine) |
| Desktop app (Tauri shell running the same app locally) | Source provided, not compiled here |
| macOS / Windows installers | Must be built on macOS / Windows — see `docs/DESKTOP.md` |

Everything that needs an external service states it plainly in the UI: no provider key, no Studio
MCP server, or no local model means the corresponding action is disabled with the exact reason.

## Quick start (local development)

```bash
npm install
npm run dev          # http://localhost:3000
```

Create an account on first visit. Then open **Settings → AI providers**, pick a template
(OpenAI, Anthropic, OpenRouter, Groq, Ollama, …), paste your key and press **Test**. The key is
encrypted and stored server-side; `capabilities` in Settings tells you whether text, vision and
image generation are available.

Production build:

```bash
npm run build
npm start            # binds 0.0.0.0, honors $PORT (default 3000)
```

Type check: `npm run typecheck`. Full check: `npm run check`.

## Environment variables

Copy `.env.example` to `.env` (see that file for the full annotated list). None are required to run
the app: provider keys can be added through the UI instead. Optional variables:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY` | Seed a provider without using the UI |
| `OPENAI_BASE_URL`, `OLLAMA_BASE_URL` | Point at a self-hosted / OpenAI-compatible endpoint |
| `ROFORGE_DATA_DIR` | Where the JSON store, assets and backups live (default `./data`) |
| `ROFORGE_SECRET` | Master key for credential encryption (set this in production) |
| `ROFORGE_BRIDGE_URL`, `ROFORGE_BRIDGE_TOKEN` | Defaults for the local Studio bridge |
| `ROFORGE_CLOSE_REGISTRATION` | Set to `1` to make a private instance: only the first account can register |

## Roblox Studio bridge

```bash
ROFORGE_MCP_COMMAND="npx -y @roblox/studio-mcp" npm run bridge
```

The bridge listens on `127.0.0.1:4477` only, prints a one-time token, and proxies the MCP server's
stdio transport. Paste the URL and token into **Roblox Studio Connection → Bridge settings**. The page
then lists the tools the server actually exposes, marks destructive ones, and asks for confirmation
unless you enabled auto-approve. Full details: `docs/ROBLOX_MCP.md`.

## Desktop app

`desktop/` contains a Tauri v2 shell that starts the same Next.js server on a loopback port with the
data directory inside the OS app-data folder, and can also launch the bridge. Build instructions,
including the exact `tauri build` commands for macOS (`.dmg`) and Windows (`.msi`/`.exe`), are in
`docs/DESKTOP.md`. Native installers must be produced on the target OS — they are not built here.

Dependency scanning covers both the npm tree and the Tauri crate tree: `desktop/src-tauri/Cargo.lock`
is committed, so the Rust graph is matched against RustSec/OSV advisories too (524 packages across
both ecosystems, 0 findings at the last scan). Five Tailwind-bundled wasm helper packages still have
no registry metadata, so the advisory database cannot describe them; `docs/SECURITY.md` explains that
limitation and the commands (`cargo generate-lockfile && cargo audit`, `npm audit`) that re-check it.

## Portability and ownership

- No vendor database, no serverless-only APIs, no proprietary runtime. Data is plain JSON plus files
  under `ROFORGE_DATA_DIR`.
- Export a project as `.roforge.zip` (Projects → Export zip) or your entire workspace as JSON
  (Settings → Backup). Both import back through `POST /api/projects/import`.
- Push any project to your own GitHub repository from Projects → Push GitHub, or export the source.

## Documentation

- `docs/SETUP.md` — local setup, production hosting, data directory, backups
- `docs/PROVIDERS.md` — AI provider setup, models, vision, image generation, local Ollama
- `docs/ROBLOX_MCP.md` — bridge architecture, MCP setup, permissions, troubleshooting
- `docs/DESKTOP.md` — desktop shell, installers, offline behaviour
- `docs/DEPLOYMENT.md` — Docker, environment, scaling notes
- `docs/SECURITY.md` — credential handling, container hardening, and exactly what the dependency scan does and does not cover
- `docs/FEATURES.md` — per-workspace feature reference and honest limitations

## Known limitations

- Roblox Studio integration requires the official Studio MCP server on your machine; RoForge never
  simulates a connection.
- AI features require your own provider key or a local model. Without one, the editor, project
  storage, studios and exports keep working.
- Desktop installers must be compiled on macOS/Windows; only the source shell is included here.
- Image/video upload limits are enforced by `maxImages` / `maxFileSizeMb` in Settings.
