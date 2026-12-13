---
name: roblox-audio-integration
title: Audio Integration
category: Sound
description: Wire audio into gameplay with SoundGroups, 3D sound and lifecycle cleanup.
keywords: sound integration, soundgroup, 3d sound, ambience, music
---

# Audio Integration

**When to use:** Attaching sound to gameplay events and zones.

## Workflow

1. Create SoundGroups for Music, SFX and UI and parent them under SoundService.
2. Use 3D sounds on parts for world events; 2D sounds for UI.
3. Trigger sounds from the client for local feedback and from the server for replicated events.
4. Stop and destroy sounds when the object is removed.

## Rules

- Do not duplicate a sound for every player when one replicated sound suffices.
- Volume changes go through SoundGroups.
- Clean up listeners and connections.

## Common mistakes

- Music restarting on respawn.
- Leaked Sound instances accumulating.

## Verification

- Sound follows the intended position and stops on cleanup.
- Mix levels stay consistent across zones.
