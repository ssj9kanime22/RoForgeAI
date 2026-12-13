# Desktop application

`desktop/` is a Tauri v2 shell around the same Next.js application. The website and the desktop app
share the project format, the JSON store and the AI provider configuration, so a `.roforge.zip`
exported from the website imports straight into the desktop app and back.

## What the shell does

On launch (`desktop/src-tauri/src/main.rs`):

1. Resolves the OS app-data directory (`~/Library/Application Support/com.roforge.studio` on macOS,
   `%APPDATA%\com.roforge.studio` on Windows) and uses it as `ROFORGE_DATA_DIR`.
2. Starts the local RoForge server on a free loopback port (`next start`, Node bundled or system).
3. Optionally starts the Roblox Studio bridge if `ROFORGE_MCP_COMMAND` is set.
4. Opens the window at that loopback URL. Nothing is fetched from the internet.

Because the server runs locally, **offline mode is real**: projects, files, assets, skills, settings
and task history are read from the local disk. Cloud AI calls fail with a clear message and drafts
are preserved; a local Ollama provider keeps the assistant usable without connectivity.

## Prerequisites

- Node.js 20.11+ on the build machine and (for the packaged app) the runtime you bundle
- Rust toolchain (`rustup`) and platform tooling:
  - macOS: Xcode command line tools
  - Windows: Microsoft C++ Build Tools + WebView2 (bundled by the installer)
- `npm install` in both the repository root and `desktop/`

## Build the web assets

```bash
npm install
npm run build          # produces .next/ used by the shell
```

## Run the desktop shell in development

```bash
cd desktop
npm install
npm run dev            # tauri dev
```

## Build installers

```bash
cd desktop
npm run build          # tauri build
```

Outputs (must be built on the target OS — cross-compiling installers is not supported):

- macOS: `desktop/src-tauri/target/release/bundle/dmg/RoForge_1.0.0_<arch>.dmg`
  and `.../bundle/macos/RoForge.app`
- Windows: `desktop/src-tauri/target/release/bundle/msi/RoForge_1.0.0_x64_en-US.msi`
  and `.../nsis/RoForge_1.0.0_x64-setup.exe`

Signing/notarisation (macOS) and code signing (Windows) use the standard Tauri environment variables
(`APPLE_CERTIFICATE`, `APPLE_ID`, `TAURI_SIGNING_PRIVATE_KEY`, …). Unsigned builds still run locally
with the usual OS warnings.

> These installers are **not** produced in this repository's CI environment: AppJet hosts web builds
> only, so the native packages must be compiled on a Mac and a Windows machine.

## Local data, backup and recovery

| Item | Location |
| --- | --- |
| Projects, chats, tasks, settings | `<app-data>/db/*.json` |
| Uploaded assets | `<app-data>/assets/<userId>/` |
| Backups | Settings → Backup (JSON) or `.roforge.zip` per project |

Copy that folder to move a workspace to another machine, or use the export/import endpoints.

## Offline capability matrix

| Feature | Offline |
| --- | --- |
| Open/edit/save projects and Luau scripts | Yes |
| Code Studio, UI Studio, 3D/Animation/Sound studios | Yes (all client-side) |
| Asset library, exports, GitHub push (when online) | Local; push needs network |
| AI with a local Ollama provider | Yes |
| AI with a cloud provider | No — clearly reported, drafts kept |
| Roblox Studio via the local bridge | Yes (bridge + Studio are local) |

## Honest limitations

- Only the shell source is included; native installers must be built on macOS/Windows.
- The shell assumes a local Node runtime is available to serve `.next`; bundling a Node binary into
  the installer is a packaging step you control with Tauri's `externalBin`.
- Auto-update is not configured (no update server is included).
