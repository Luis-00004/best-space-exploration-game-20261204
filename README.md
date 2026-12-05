[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Luis-00004/best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Luis-00004/best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

# Starlight Cartographer

A 2D browser space-exploration game: pilot the survey ship **Wayfinder** across a
procedurally generated star system, scan six planets, log what you find, and bring
the survey home before the mission clock runs out.

## The game

The Ember system is seeded and deterministic — the same seed always builds the
same system. One star, six named planets (Vireo, Kestrel, Halcyon, Thessaly,
Nadir, and the relic world Ostro), two asteroid belts, three stations and three
anomalies. Every planet has its own look, its own resource, and its own reason
to fly there: the further out you go, the rarer the find.

**What makes a route a decision:** thrusting burns fuel, and fuel is finite.
Scoop more near Ember Star — but heat builds fast and an overheated hull takes
damage. Stations refuel and repair. Asteroids dent the hull. The mission clock
gives you 12:00. Chart all six planets, then return to Hearth Station.

**What you find changes the next move:** a scan reveals a body's resources and
banks them — Helium-3, minerals, and the one relic on Ostro. Anomalies hand you
a one-time boost. Every discovery lands in the timestamped discovery log with
a chime and a flash.

## How to play

| Control | Action |
|---|---|
| WASD / arrow keys | Thrust (the ship drifts — plan your burns) |
| Hold mouse button | Steer toward the cursor |
| SPACE or E | Scan nearby bodies |
| Click | Set a nav beacon (also scans on click) |
| R | Restart after the mission ends |

**Win:** chart all 6 planets and return to Hearth Station before 12:00.
**Lose:** the clock runs out, the hull fails, or you run out of fuel adrift.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open `game/index.html` in desktop Chrome. No network, no build step, no
libraries — vanilla canvas and WebAudio synth only.

## Files

- `game/index.html` — the page: canvas, HUD (fuel / hull / heat / clock /
  credits / cargo), discovery-log panel, system minimap
- `game/src/config.js` — tuning constants and the seeded RNG
- `game/src/world.js` — seeded generation of the star system
- `game/src/ship.js` — thrust physics, drift, fuel, heat, hull, collisions
- `game/src/scan.js` — scanning, discoveries, resources, scoring
- `game/src/render.js` — canvas drawing: planets, star, belts, ship, minimap
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio synth sounds (no audio files)
- `game/src/log.js` — the discovery log panel
- `game/src/shots.js` — deterministic screenshot scenes with an autopilot
- `game/src/main.js` — game loop, mission state, HUD wiring
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json`)
- `shots.json` — the four screenshot scenes (cover, survey, discovery, return)

## Entry

Built for the make.fun bounty
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
