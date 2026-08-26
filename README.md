# The House Always Wins

Night Shift — a 3D casino floor manager. Cover the **$830 daily nut**. Possess AI patrons on slots, craps, and American roulette. Calibrate RTP within Board limits, or override it and hope the inspector misses you.

**Play:** [malduffin.github.io/the-house-always-wins](https://malduffin.github.io/the-house-always-wins/)

## Tonight’s job

- Open the floor. Four patrons already have a seat.
- Drag to spin the room (turntable). Wheel / pinch to zoom.
- Click a player to sit in their skin. Camera flies over.
- Click a bandit lever to yank it. Craps and roulette play from the possess panel.
- Night ledger: money in, paid out, nut remaining, profit.
- Gaming Control Board walks the floor on a random clock. Illegal meters get you cited.

## Stack

React 19 · Three.js · R3F · Zustand · Vite · TanStack Start

Hands / face tracking (MediaPipe) and WebXR load on demand, not on boot.

## Dev

```bash
npm ci
npm run dev
```

Typecheck: `npm run typecheck`
