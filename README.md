# Laser Defender

A fast-paced arcade space shooter built with pure **HTML**, **CSS**, and **vanilla JavaScript** (Canvas 2D + procedural Web Audio API).

## Quick Start

Open [`index.html`](index.html) directly in any modern browser — no build step, server, or external dependencies required.

## Controls

| Action | Input |
| --- | --- |
| Move Ship | `WASD` / `Arrow Keys` (or enable **Follow Pointer** / drag on touch) |
| Fire Laser | `Space` (or keep **Auto-Fire** enabled) |
| EMP Nova | `E` / `Shift` (or click the EMP gauge when full) |
| Pause / Resume | `P` / `Esc` |
| Mute / Unmute | `M` |

## Features

- **Escalating Enemy Squadrons**: Scout Drones, agile V-formation Strikers, armored Heavy Cruisers, and laser-locking Bomber dashers.
- **Dreadnought Bosses (Every 3 Waves)**: Multi-phase bosses featuring wing cannon volleys, radial plasma bursts, and telegraphed central laser beams.
- **Power-Ups**: Spread Shot (`S`), Rapid Fire (`R`), Energy Shield (`⛨`), Hull Repair (`+`), and 2x Score Boost (`×2`) with magnetic pickup pull.
- **EMP Nova Special**: Charge by destroying enemies and unleash a shockwave that clears enemy bullets and damages all hostiles on screen.
- **Procedural Sound Effects**: Synthesized Web Audio API lasers, explosions, alarms, power-up chimes, and EMP shockwaves (with persistent mute toggle).
- **Local Persistence**: Automatically saves your high score, auto-fire preference, pointer control mode, and mute setting in `localStorage`.

## Project Files

- `index.html` — Game container, HUD, and overlay screens.
- `style.css` — Responsive deep-space neon UI styling.
- `audio.js` — Web Audio API sound synthesizer.
- `game.js` — Fixed-timestep-clamped Canvas 2D game loop, enemies, bosses, power-ups, and effects.
