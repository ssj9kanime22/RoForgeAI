# Deployment

RoForge is a single Node server. Any host that can run `npm run build && npm start` works: Docker,
Fly.io, Railway, Render, a VPS, or the AppJet hosting panel.

## Docker

The included `Dockerfile` is Alpine-based, runs `npm install && npm run build`, then `npm start` on
port 3000 as a non-root user (uid 10001), with `HOME` pointed at a writable directory.

```bash
docker build -t roforge .
docker run -p 3000:3000 \
  -e ROFORGE_SECRET="$(openssl rand -hex 32)" \
  -e ROFORGE_DATA_DIR=/data \
  -v roforge-data:/data \
  roforge
```

Mount a volume on `ROFORGE_DATA_DIR` (or `/app/data`) if you want projects and accounts to survive a
container rebuild. Without a volume the store is recreated empty on each deploy.

## Environment

| Variable | Required | Notes |
| --- | --- | --- |
| `PORT` | no | Defaults to 3000; the server binds `0.0.0.0` |
| `ROFORGE_SECRET` | recommended | AES-256-GCM key for stored provider credentials |
| `ROFORGE_DATA_DIR` | no | Defaults to `./data` |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `OPENROUTER_API_KEY` | no | Seed a provider; keys can also be entered in the UI |
| `OLLAMA_BASE_URL` | no | Local model runtime |
| `ROFORGE_BRIDGE_URL` / `ROFORGE_BRIDGE_TOKEN` | no | Pre-fill the Studio bridge settings |

Provider keys are optional at boot: the app runs, and Settings shows exactly which AI features are
available.

## Health and readiness

- `GET /login` returns 200 when the server is up.
- `GET /api/settings` returns 401 without a session — that is the correct behaviour, not an outage.
- The Studio bridge is **not** deployed with the app; it runs on the user's machine only.

## Scaling notes

The JSON store is file-based and single-writer, which is right for a single user or small team on one
instance. For multi-instance deployments, put `ROFORGE_DATA_DIR` on a shared volume, or swap
`lib/store.ts` for a SQL backend — all reads/writes go through that module, so the rest of the app
does not change.

Long-running AI tasks are executed by an in-process worker (`lib/tasks.ts`). It resumes unfinished
tasks on server start, which is correct for a single instance; for horizontal scaling move the worker
into its own process reading the same store.

## Security checklist

- Put TLS in front of the app (Caddy / nginx / Cloudflare).
- Set `ROFORGE_SECRET` so credentials survive restarts and are not keyed to a local file.
- Sessions are HTTP-only, `SameSite=Lax` cookies; passwords use `scrypt`.
- Every project/file/chat/task route checks ownership (`assertProject` / `userId` filters).
- The bridge binds loopback only and requires a bearer token.
