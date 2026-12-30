# The House Always Wins

Night Shift: a 3D casino floor manager. Cover the **$830 daily nut**. Possess AI patrons on slots, craps, and American roulette. Calibrate RTP within Board limits, or override it and hope the inspector misses you.

First prototype video (26 August 2026): [watch on X](https://x.com/FaceForGames/status/2092712423266361424)

**Play:** [malduffin.github.io/the-house-always-wins](https://malduffin.github.io/the-house-always-wins/)

The GitHub Pages URL is listed here, but at the time of writing it returns 404. Run the game locally with the commands below.

## Tonight's job

- Open the floor. Four patrons already have a seat.
- Drag to spin the room (turntable). Wheel / pinch to zoom.
- Click a player to sit in their skin. Camera flies over.
- Click a bandit lever to yank it. Craps and roulette play from the possess panel.
- Night ledger: money in, paid out, nut remaining, profit.
- Gaming Control Board walks the floor on a random clock. Illegal meters get you cited.

The current build seats **five** patrons: two bandits, Jacks or Better poker, craps, and American roulette. Poker is played from the cabinet (deal, hold, draw, collect or gamble). See [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) for the full loop.

## Stack

React 19 · Three.js · R3F · Zustand · Vite · TanStack Start

Hands / face tracking (MediaPipe) and WebXR load on demand, not on boot.

## Controls

| Input | What it does |
| --- | --- |
| Mouse or touch drag | Spin the room (yaw and pitch) |
| Wheel or pinch | Zoom |
| Click or tap a patron or machine | Possess that seat, or sit at an empty station |
| Click the 3D lever, START, HOLD, NUDGE | Play the bandit you are possessing |
| Possess panel | Craps bets (Pass, Any-7, Field) and the slot nudge toggle |
| Roulette felt | Park a chip on 0, 00, 5#, Red or Black, then SPIN |
| Escape or Back | Leave a possessed seat and return to the floor |
| Space or L | Pull the lever, or deal / draw poker |
| D or T | Craps pass-line throw |
| Hand tracking | In a possessed seat: pull down near the lever zone to spin; shake then throw near the dice zone for a pass-line roll |
| Face tracking | Small camera parallax while possessing. Face yaw is detected but does not flip sides in the current loop |
| VR headset | Enter VR when the device reports an immersive session. The HTML HUD is hidden in WebXR |

The game is playable with mouse or touch alone. Camera permission is optional. Tracking runs in the browser. Video is not uploaded.

## Dev

```bash
npm ci
npm run dev
```

The dev server listens on `http://localhost:8080`.

Typecheck: `npm run typecheck`

Lint: `npm run lint`

Production build: `npm run build`

Preview the production build: `npm run preview`

There is no `npm test` script. `scripts/` holds Playwright helpers used during earlier builds. Several of those scripts still look for older button labels and are not a reliable test suite for the current Night Shift UI.

GitHub Pages builds with `GITHUB_PAGES=1`, which sets the Vite base path to `/the-house-always-wins/`.

## Docs

- [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md): concept, loop, mechanics, what the prototype implements, open questions
- [AGENTS.md](AGENTS.md): instructions for any coding agent
- [roadmap.md](roadmap.md): done, next, later
- [CLAUDE.md](CLAUDE.md): points to AGENTS.md
