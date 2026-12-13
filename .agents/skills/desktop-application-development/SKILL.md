---
name: desktop-application-development
title: Desktop Application Development
category: General Development
description: Package RoForge as a desktop app with local storage and a local bridge.
keywords: desktop, tauri, installer, offline, local storage, native
---

# Desktop Application Development

**When to use:** The macOS/Windows build and offline mode.

## Workflow

1. Wrap the web UI in a desktop shell that can run a local backend.
2. Store projects, assets, settings and logs locally in an app data directory.
3. Detect offline state and clearly mark cloud-only features unavailable.
4. Allow a local AI runtime (Ollama) for offline AI, and state when a cloud model is required.

## Rules

- Never pretend cloud AI works offline.
- Local project files must open without the website.
- Secrets stay in the OS keychain or an encrypted local file.

## Common mistakes

- A desktop build that still requires the hosted site to open a project.
- Silently failing saves when offline.

## Verification

- The app opens and edits a local project with no network.
- Installer artefacts are produced by the documented build.
