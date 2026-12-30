# AGENTS.md

Tool-neutral instructions for any coding agent working on The House Always Wins!

## Required reading

Read **[docs/GAME_DESIGN.md](docs/GAME_DESIGN.md)** before changing the game. It records the concept, the current prototype, gaps against the stated design, and open questions for Mal. After a gameplay or design change, update that file and [roadmap.md](roadmap.md) so they still match the code.

## Project purpose

The House Always Wins! is a Face For Games browser prototype. Face For Games builds accessible browser games with novel inputs: face tracking, hand tracking, single switch, and sometimes voice. Tracking is meant to run locally. Video should never leave the device.

This title looks at gambling from both sides of the bet. The player runs a one-room floor, jumps into AI patrons to play the machines, and watches the night's take against a fixed daily nut. The tone is meant to be fun, honest, and quietly sobering.

GitHub is the source of truth for this repository. Lovable hosting and Lovable Cloud storage are a possible later step. They are not set up now. Keep the app easy to host elsewhere as a static or Node-built web game.

## Setup and verification

```bash
npm ci
npm run dev          # http://localhost:8080
npm run typecheck
npm run lint
npm run build
npm run preview
```

There is no `npm test` script. Do not treat the Playwright files under `scripts/` as a passing suite: several still target an older UI.

`npm run build` also runs `scripts/migrate.mjs` for the scaffold database. The game itself does not persist player progress.

GitHub Pages (`.github/workflows/pages.yml`) builds on push to `main` with `GITHUB_PAGES=1`. That sets `base` to `/the-house-always-wins/` in `vite.config.ts`.

## Architecture map

Game code lives under `src/game/`. Scaffold leftovers under `src/lib/` (auth, database, multiplayer) are not wired into the floor loop.

| Path | Role |
| --- | --- |
| `src/routes/index.tsx` | Loads `GameApp` after boot |
| `src/game/GameApp.tsx` | Boot, camera, MediaPipe loop, WebXR entry, HUD shell |
| `src/game/store.ts` | Zustand game state and actions: possess, play, settle, inspector, night close, loans, wash |
| `src/game/floorMath.ts` | Nut, RTP tables, bandit layout, slot / poker / craps / roulette maths, money format |
| `src/game/components/GameCanvas.tsx` | R3F canvas, drag orbit, pinch and wheel zoom, click-to-pick |
| `src/game/components/GameWorld.tsx` | Frame loop: AI ticks, inspector, last call, gestures, camera fly-in |
| `src/game/components/FloorStations.tsx` | Bandits, poker cabinet, craps, roulette, cage, patron meshes |
| `src/game/components/CasinoRoom.tsx` | Room, carpet, neon, lamps |
| `src/game/components/TrackedHands.tsx` | 3D hand and face proxies while possessing |
| `src/game/tracking/mediapipe.ts` | Local hand and face landmarker. Camera only, no microphone |
| `src/game/tracking/gestures.ts` | Lever pull, dice shake and throw. Rake and face-flip helpers exist here |
| `src/game/xrKit.ts` and `XRHandBridge.tsx` | On-demand WebXR session and hand poses |
| `src/game/ui/` | Start screen, HUD, night ledger, possess panel, calibrate meters, tracking overlay |
| `src/game/audio.ts` and `juice.ts` | Procedural pit audio, particles, shake, floating money |
| `src/game/physics/world.ts` | Box3D helper. Not imported by the current floor loop |
| `src/game/components/SlotMachine.tsx`, `XRTablePanel.tsx` | Present in the tree, not mounted by the live scene |

Unused action helpers live in `src/game/actions.ts`. The live loop drains that queue, but nothing currently pushes to it.

## Key conventions

- Keep simulation state in `src/game/store.ts`. Keep payout and RTP maths in `src/game/floorMath.ts`.
- Format money with `fmtMoney` from `floorMath.ts`.
- 3D interaction uses `userData` tags (`station`, `patronId`, `lever`, `banditHold`, `pokerDeal`, `rouletteBet`, and so on) picked in `GameWorld.tsx`.
- Influence on outcomes is a nudge, not a lock. RTP below the published default can steal a lined win. RTP above it can gift a near miss. See `spinSlots`, `rigPoker`, `throwCraps`, and `spinRoulette`.
- A night lasts `DAY_MS` (180 seconds) and then `closeNight` runs. The HUD clock maps that span from 20:00 to last call.
- Do not add a required network backend for core play.
- British English in player-facing copy is preferred. Avoid em dashes.

## Accessibility and privacy

- Camera frames stay in the browser. MediaPipe inference is local. The tracker requests video only (`audio: false`).
- Enabling the camera downloads MediaPipe WASM and model files from public CDNs. That is model fetch, not a video upload. Do not add a path that sends frames, landmarks, or audio off the device.
- Mouse and touch must remain enough to play every station. Hand tracking and WebXR are optional.
- Keep fallback inputs when adding a gesture. Do not make camera permission a gate for opening the floor.
- `prefers-reduced-motion` already damps shake and particle counts in `juice.ts`. Preserve that.
- Single-switch play is part of the Face For Games input set. This prototype does not implement it yet. If you add it, keep the existing pointer path.

## Documentation rule

If you change mechanics, controls, stations, or the night loop, update `docs/GAME_DESIGN.md` and `roadmap.md` in the same change. Do not invent design intent. Record what Mal has stated separately from proposals.

## Hosting

The game should stay hostable as a browser app without Lovable. Do not assume Lovable Cloud, a hosted database, or a required login. Auth and PGLite files in this repo are scaffold, not the Night Shift save system.
