# The House Always Wins — Night Shift

Manager-floor reset of the [Face For Games](https://www.faceforgames.com) concept. You do not sit at one table. You run a small room.

**Play live:** [malduffin.github.io/the-house-always-wins](https://malduffin.github.io/the-house-always-wins/)

**Play local:** serve the folder (`npx serve .`) and open [`index.html`](./index.html). ES modules need http(s), not `file://`.

## Loop

1. **Open the floor** — elevated view of a one-room casino.
2. Cover tonight’s **daily nut $830** before you book profit:
   - Rent $420 · Wages $280 · Utilities $90 · Insurance $40
3. Opening float **$2,000**.
4. **Click a patron** (or their machine) to possess them and play as them.
5. Drain their stack into the house. Influence is a **nudge**, not a lock.
6. **Esc** or **Back to floor** returns to the overview.
7. Drag empty felt to orbit. Night is 3 compressed minutes (20:00 → last call).

AI patrons keep betting while you watch the floor. Floating labels show **WINNING** / **LOSING** / **BUST**.

## Stations & real edges

| Game | What you do | House edge |
| --- | --- | --- |
| Bandit One / Two | Yank lever ($10). Optional reel nudge. | ~8% base (RTP 92%). Nudge ≈ 10–12% |
| American roulette | Red / black / five-number. Optional lean toward 0/00. | 5.26% standard; five-number 7.89% |
| Craps | Pass, Field, or Any-7. | Pass 1.41% · Field ~5.6% · Any-7 16.67% |

A jackpot or a 7 on the pass line can still happen. That is the point.

## Origin

Face For Games pitch: *A two-sided look at gambling. On the floor, yank the lever, throw dice, chase a win. Then flip to the house: rake chips, count the night’s takings, watch how much the players in front of you have really lost.*

This build starts on the house side and lets you jump into the floor.

## Controls

- **Open the floor** on the boot card.
- **Drag** empty felt to orbit. Pitch is clamped so you cannot flip under the table.
- **Click a patron or station** to possess.
- **Esc** or **Back to floor** pops back to the overview.
- Influence (nudge / lean / any-seven) only weights the bag. Jackpots still hit.

## Lighting

Floor is a bright felt under warm key + cool fill + hanging lamps so stations stay readable in the manager view.
