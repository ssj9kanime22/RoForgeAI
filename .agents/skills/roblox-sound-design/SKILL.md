---
name: roblox-sound-design
title: Sound Design
category: Sound
description: Choose and layer sounds that fit the action and the mix.
keywords: sound, audio, sfx, music, mix, soundid
---

# Sound Design

**When to use:** Adding feedback, ambience and music.

## Workflow

1. Pick sounds that match the action duration and tone.
2. Set SoundGroup volumes so music, effects and UI are balanced.
3. Parent one-shot sounds to the relevant part or SoundService and use `Sound:Play()`.
4. Set `RollOffMode` and `RollOffMaxDistance` for spatial sounds.

## Rules

- Respect the mix: effects should not drown music.
- Avoid stacking many identical sounds in one frame.
- Never claim a sound is uploaded unless it was.

## Common mistakes

- Global sounds for local actions.
- Reusing one Sound instance for overlapping one-shots.

## Verification

- Sound plays at the right moment and is audible.
- No clipping or overlapping artifacts.
