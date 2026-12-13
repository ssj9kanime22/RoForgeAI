# Setup

## Requirements

- Node.js 20.11+ (Node 24/26 LTS recommended)
- No database server, no Docker required for local use

## Local development

```bash
git clone <your repo>
cd RoForgeAI
npm install
cp .env.example .env      # optional
npm run dev
```

Open http://localhost:3000, create an account (email + password, min. 8 characters), and you land on
Home. Sessions are HTTP-only cookies signed by the server; passwords are stored with `scrypt`.

## Where data lives

Everything is written under `ROFORGE_DATA_DIR` (default `./data`):

```
data/
  db/            JSON tables: users, sessions, projects, files, versions, chats, messages,
                 tasks, skills, assets, settings, secrets, memory
  assets/<uid>/  uploaded binaries
  exports/       generated archives
```

Writes are atomic (temp file + rename). Back up the folder to back up the whole workspace, or use
**Settings → Backup → Download full backup** for a JSON snapshot. In the desktop app the same folder
lives in the OS app-data directory, which is why projects move between web and desktop unchanged.

## Credential encryption

Provider keys, the GitHub token and the bridge token are encrypted with AES-256-GCM before they touch
the disk. Set `ROFORGE_SECRET` in production so the key does not depend on a generated local file:

```bash
ROFORGE_SECRET="$(openssl rand -hex 32)"
```

Rotating `ROFORGE_SECRET` invalidates stored credentials; re-enter them in Settings.

## First-run checklist

1. **Settings → AI providers** — add a provider, press *Test*, mark it active.
2. **Settings → Models** — pick the text, vision and image models for that provider.
3. **Projects** — create a project from a template (simulator, obby, combat) or an empty one.
4. **Code Studio** — the starter scripts are real Luau files you can edit and export.
5. **Roblox Studio Connection** — start the bridge (see `ROBLOX_MCP.md`) if you want live Studio work.

## Production

```bash
npm run build
PORT=3000 npm start
```

The server binds `0.0.0.0` so a reverse proxy or container can reach it. Put TLS in front (Caddy,
nginx, Cloudflare) if the app is public. `docs/DEPLOYMENT.md` covers Docker.

## Import / export

- `GET /api/projects/:id/export` → `.roforge.zip` of the project (files + manifest)
- `GET /api/projects/export-all` → zip of every project
- `GET /api/backup` → full workspace JSON
- `POST /api/projects/import` → accepts either the zip or the JSON form

Both directions are implemented server-side; the desktop app reads the same formats.
