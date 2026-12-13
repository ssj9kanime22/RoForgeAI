# Feature reference

Every item below is wired to a real implementation. Where an external service is required, the UI
says so explicitly instead of faking success.

## Home

Capability-aware dashboard: project count, task counts, recent projects, provider status. Buttons
navigate to real workspaces or open the assistant.

## AI Assistant

- Chat threads per project (`/api/projects/:id/chats`, `/api/chats/:id`).
- **Plan mode** — inspects project files, returns a numbered plan with the files/tools it will touch.
- **Build mode** — executes: creates/edits files through the file API, calls Studio tools through the
  bridge, records every step in a task log.
- Attach up to `maxImages` images (default 50) per message; they are sent to the provider's vision
  model as base64 image parts.
- Project memory is injected into every system prompt (architecture, decisions, known bugs,
  unfinished tasks) and is editable in the project memory panel.

## Projects

Create (template or empty), rename, delete, duplicate, list, import/export zip, export everything,
push to GitHub. Each project holds files with folders, per-file versions, and memory entries.

## Code Studio

File tree, multi-tab editor with Luau highlighting, line numbers, search across the project,
find/replace, format (Luau-aware indentation), diff view against the previous version, undo/redo,
version history, AI explain/debug/edit, new script/folder, copy, download.

## UI Studio

Visual Roblox UI builder: ScreenGui tree, Frame/TextButton/TextLabel/ImageLabel/ImageButton/
ScrollingFrame/TextBox elements, property editor (size, position, anchor, colour, corner, stroke,
padding, grid/list layout), desktop and mobile previews, JSON save, Luau `ScreenGui` script export,
AI generation from a description or reference screenshot.

## 3D Model Studio

three.js viewport with orbit/pan/zoom, primitive objects, transform gizmos via property panel,
material colour/roughness/metalness, lights, hierarchy list, OBJ import, OBJ/GLB/GLTF export,
`.rbxmx` mesh-part export for Studio, AI mesh description → procedural build.

## Animation Studio

Rig with named joints, keyframe timeline (position/rotation per joint), playback with interpolation,
loop/pause, AI keyframe generation from a natural-language description, export as a Roblox
`Animation`-driving LocalScript plus a JSON rig file, import of previously exported animations.

## Sound Studio

Import audio, waveform view, trim range, gain, reverse, fade, synthesized SFX (blip, explosion,
coin, whoosh, hit), preview playback, WAV export, save to the asset library. Uploading to Roblox
requires the Studio bridge and is only reported as done when the MCP call actually succeeds.

## Thumbnail / Image Studio

Roblox presets (game icon 512×512, thumbnail 1920×1080, gamepass 512×512, badge, event banner),
prompt + reference images, provider image generation, background removal on canvas, text/shape
composition, save result to the asset library or download.

## Asset Library

Upload (32 MB limit per file), categories, tags, search, favourites, preview, download, delete.
Files are stored per user and served through an ownership-checked route.

## AI Skills

Built-in skills with real instructions (Luau, debugging, game architecture, DataStore, NPC AI,
pathfinding, pets, inventory, shops, currency, admin, UI, mobile UI, 3D, animation, sound, thumbnails,
optimisation, exploit prevention, Studio MCP). Skills are enabled/disabled, editable, creatable and
importable/exportable as JSON. Enabled skills are compiled into the agent system prompt, so they
change the work rather than decorating the UI.

## Task Manager

Every AI action becomes a task: `queued → running → completed/failed/cancelled`, with step logs and
results. The worker runs server-side, so refreshing or switching pages does not lose work; unfinished
tasks resume when the server restarts. Cancel, retry and inspect logs from the Tasks page or the
assistant panel.

## Roblox Studio Connection

Bridge URL/token, health, MCP status, tool list discovered at runtime, dangerous-tool confirmation,
auto-approve toggle, direct tool runner with JSON arguments, reconnect. See `ROBLOX_MCP.md`.

## Settings

Account, theme, AI providers (add/edit/test/activate/delete, model slots), AI behaviour (temperature,
max tokens, upload limits), Roblox (bridge, auto-approve), storage (data dir, backup download),
GitHub (token, owner/repo), privacy (memory toggle, telemetry-free by design).

## Honest limitations

- Studio automation needs your own Studio MCP server; RoForge never fakes a connection.
- AI needs a provider key or local model; without one the editors, studios and exports still work.
- Native desktop installers must be compiled on macOS/Windows (`docs/DESKTOP.md`).
- The hosted instance stores data on the app container; export or self-host with a volume for
  long-term persistence.
