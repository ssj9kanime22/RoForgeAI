---
name: roblox-audio-editing
title: Audio Editing
category: Sound
description: Trim, fade, normalise and prepare audio files for the game.
keywords: trim, fade, normalize, audio edit, waveform, volume
---

# Audio Editing

**When to use:** Preparing imported audio before use in Studio.

## Workflow

1. Inspect duration, sample rate and channels.
2. Trim silence, apply short fades and normalise to a consistent level.
3. Export a compressed format Roblox accepts and verify the result.
4. Set PlaybackSpeed and TimePosition where runtime control is needed.

## Rules

- Keep a copy of the original file.
- Avoid clipping after normalisation.
- Report the real output file path and duration.

## Common mistakes

- Trimming too aggressively and cutting attack transients.
- Claiming an edit that produced no file.

## Verification

- The exported file exists and plays the intended region.
- Loudness is consistent with other assets.
