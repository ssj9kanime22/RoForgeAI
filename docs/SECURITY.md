# Security posture and dependency-scan coverage

This document records what RoForge protects, what the automated dependency scan
actually covered, and the one place where that coverage is still limited
together with the exact commands that re-check it.

## Credential and data handling

| Area | Implementation |
| --- | --- |
| Passwords | `scrypt` (Node `crypto.scryptSync`, 64-byte derived key, random 16-byte salt per hash) stored as `scrypt$salt$hash` in `lib/auth.ts` / `lib/crypto.ts`. Plaintext is never stored or logged. |
| Provider, GitHub and bridge secrets | Encrypted at rest with AES-256-GCM, random 12-byte IV and authentication tag, stored as `v1:iv:tag:ciphertext` (`lib/crypto.ts`). The data key comes from `ROFORGE_SECRET_KEY`, or is generated once and stored next to the data directory with `0600` permissions. |
| Secret exposure to the browser | Settings payloads expose booleans only (`hasKey`, `hasGithubToken`, `hasBridgeToken`). `getSecret()` is server-side only; no API route returns a raw key, and keys never enter the client bundle. |
| Sessions | Opaque session tokens in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` when served over HTTPS, stored server-side and deleted on logout. |
| Studio route gate | `proxy.ts` (the Next 16 request interceptor) redirects an unauthenticated request for any of the 16 studio routes to `/login` with a `307` before any HTML is sent, so the workspace shell is never served to anonymous visitors and the gate still works with JavaScript disabled. It checks only that the cookie is present; the token itself is validated against the session store on every API request, so a forged cookie yields no data. |
| Local bridge | `bridge/index.mjs` generates a `crypto.randomBytes(24)` token, writes it with mode `0600`, and rejects every request lacking the `x-roforge-bridge-token` header. The bridge binds to loopback, never the public internet, and destructive MCP actions require explicit approval unless auto-approve is enabled. |
| Container | Alpine Node 26, runs as non-root uid/gid `10001`, single exposed port `3000`, no extra capabilities. |

## Dependency scan: what was verified

The repository dependency scan (OSV-Scanner 2.7.0, `workspace-dependencies-v1`
policy) was run against revision 150, after `desktop/src-tauri/Cargo.lock` was
added:

- **524 packages checked across two ecosystems (`npm` and `crates.io`),
  0 advisories, 0 blocking findings. Status: passed.**
- **5 packages remain unmatched** because they carry no registry metadata (see
  the remaining limitation below). They are the only part of the resolved tree
  the advisory database cannot describe.

A passing scan only covers the packages and advisory snapshot it was given. It
is not proof that the application is free of vulnerabilities, and it says
nothing about source-level authorization or input handling.

### The Tauri crate tree is covered

`desktop/src-tauri/Cargo.lock` pins the full Rust dependency graph (386 packages,
resolved from `Cargo.toml` by `cargo generate-lockfile`, which performs
dependency resolution without compiling anything). The desktop shell's crates
are therefore matched against RustSec/OSV advisories the same way the npm tree
is.

Regenerate and audit it locally whenever `Cargo.toml` changes:

```bash
cd desktop/src-tauri
cargo generate-lockfile
cargo audit            # or: osv-scanner --lockfile Cargo.lock
```

### Remaining limitation — bundled packages carry no registry metadata

These six entries in `package-lock.json` carry no `resolved` URL and no
`integrity` hash:

```
node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/@emnapi/core
node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/@emnapi/runtime
node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/@emnapi/wasi-threads
node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/@napi-rs/wasm-runtime
node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/@tybys/wasm-util
node_modules/@tailwindcss/oxide-wasm32-wasi/node_modules/tslib
```

The scanner reports **5 unmatched packages**: every entry below except `tslib`,
which it matches by name and version. They are the `bundleDependencies` vendored inside
`@tailwindcss/oxide-wasm32-wasi@4.3.5`, an optional dev dependency of Tailwind
CSS 4. npm records bundled dependencies without registry metadata, so the
scanner reports their source as unknown. The parent tarball is itself
integrity-pinned (`sha512-OJhFm…`), and the wasm32 variant is never used by the
Linux x64 production image.

`npm install --package-lock-only` reports the lockfile "up to date" and adds no
metadata, so this cannot be fixed without churning dependency versions for a
package that is not part of the deployed runtime. To re-check them explicitly:

```bash
npm ls @tailwindcss/oxide-wasm32-wasi
npm audit
```

## Re-running the scan

AppJet re-scans automatically whenever dependency files change. To run it
locally:

```bash
npm audit --omit=dev      # production dependencies
npm audit                 # full tree, including dev dependencies
```

A scan that returns no findings only covers the packages and advisory snapshot
it was given; it is not proof that the application is free of vulnerabilities.
Review authorization, input handling and secret exposure separately when
changing code.

## Reporting a vulnerability

Do not open a public issue for a security problem. Send a private report with
reproduction steps to the maintainer of the repository you are using.
