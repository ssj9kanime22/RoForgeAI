---
name: tauri-development
title: Tauri Development
category: General Development
description: Tauri configuration, commands, capabilities and cross-platform builds.
keywords: tauri, rust, capabilities, command, bundle
---

# Tauri Development

**When to use:** The RoForge desktop shell in desktop/.

## Workflow

1. Define Rust commands with typed arguments and explicit error results.
2. Grant only the capabilities the UI needs in the Tauri config.
3. Point the dev URL at the local web server and the production bundle at the built assets.
4. Build per platform; macOS and Windows artefacts must be produced on their own runners.

## Rules

- Least-privilege capabilities.
- Validate every filesystem path from the frontend.
- Never expose shell execution broadly.

## Common mistakes

- Allowlist so broad that the UI can run any command.
- Assuming a Linux build produces macOS installers.

## Verification

- `cargo check` passes for the Tauri crate.
- The app opens with the expected window and permissions.
