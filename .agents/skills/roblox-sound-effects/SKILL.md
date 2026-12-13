---
name: roblox-sound-effects
title: Sound Effects
category: Sound
description: Design effect layers and pitch variation for repeated actions.
keywords: sfx, effect, pitch, variation, impact, whoosh
---

# Sound Effects

**When to use:** Hits, coins, UI clicks, footsteps and impacts.

## Workflow

1. Layer a transient, body and tail where one sample is not enough.
2. Randomise pitch and playback speed slightly per trigger for variety.
3. Keep effect length short for frequent actions.
4. Preload with `ContentProvider:PreloadAsync` for critical sounds.

## Rules

- Deterministic pitch variation bounds so it never sounds broken.
- Preload assets used in fast gameplay.
- Never fabricate an asset id.

## Common mistakes

- Identical pitch on rapid repeats sounding mechanical.
- First-play delay because the asset was not preloaded.

## Verification

- Effects trigger reliably with no first-play lag.
- Pitch variation stays in a pleasing range.
