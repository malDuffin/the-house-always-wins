# The House Always Wins! Game design

This document describes the prototype as it stands in the repository, and separates that from what Mal has stated about the game. Suggestions that Mal has not confirmed are listed at the end.

The Face For Games promo videos are AI-generated concept art. They are not footage of this build.

## Concept

The House Always Wins! is a two-sided look at gambling.

On the floor, the stated idea is to use your hands to yank a one-armed bandit lever, shake and throw dice, and chase the rush of a win. Then you flip to the other side of the table: you are the house. You rake chips, count the night's takings, and watch how much the players in front of you have really lost. The site describes the piece as fun, honest, and quietly sobering.

Mal's original brief asked for a game about both sides of gambling: play at the machine with hands, then flip to the owner, collect money, and see how much people really lose. The working title House Edge was renamed The House Always Wins!

Later caption guidance for this title said gambling is only good if you are the owner, and that the game could give gamblers a different perspective.

The current build, labelled Night Shift in the UI and README, starts on the house side. You manage a one-room floor, possess AI patrons to play their next bets, and try to cover a daily nut before last call.

## Who it is for

Face For Games aims at people who want to play in the browser with a face, hands, or a single switch, with keyboard and mouse optional. This title is listed as a hand-tracking game: pull, shake, throw, rake.

The prototype is also playable with mouse or touch. It is an early public work in progress, like the other titles on the site.

Mal has not written a separate audience brief beyond that studio framing and the gambling-perspective angle.

## Core loop

What the code does today:

1. Open the floor from the start screen, with or without the camera.
2. A night runs for three real minutes. The HUD clock maps that span from 20:00 to last call.
3. Five AI patrons sit at Bandit One, Bandit Two, poker, craps, and American roulette. While you watch the floor they keep betting on a short timer.
4. Click a patron or their machine to possess that seat. The camera flies in. Play uses that patron's remaining stack.
5. Patron losses increase the house take. Patron wins are paid from the cage.
6. On the floor you can open Calibrate meters, set RTP, and optionally unlock an illegal override.
7. A Gaming Control Board inspector arrives on a random clock. Illegal meters can draw a citation and a fine. A third citation padlocks the night.
8. At last call the night ends. The take is compared with the $830 nut (rent $420, wages $280, utilities $90, insurance $40). Opening float is $2,000.
9. If the cage is too light to open tomorrow, you may ask First National for a loan or take shark money. After debt, short nights, or a wash offer, a money-wash deal can appear.
10. Open tomorrow, or fold the keys and reset.

There is no save. Refreshing the page starts again.

## Controls and accessibility

### Pointer and keyboard

- Drag to spin the room. Wheel or pinch to zoom.
- Click or tap a patron, a station tag, or a machine to possess or sit.
- Bandits: click the lever or START. HOLD keeps a reel for the next spin. After a loss the possessed player gets two NUDGE presses, each advancing one reel by one stop.
- Poker: click cards or HOLD buttons, then DEAL / DRAW / COLLECT. After a win: GAMBLE, HALF GAMBLE, HIGHER, LOWER.
- Craps: Pass, Any-7, and Field on the possess panel. Stake is $20.
- Roulette: park a chip on 0, 00, 5#, Red, or Black, then SPIN. Stake is $15.
- Escape or Back returns to the floor overview.
- Space or L pulls a possessed bandit, or deals and draws poker. D or T throws a craps pass-line bet.

### Hand and face tracking

Hand and face tracking load only after the player asks for the camera. MediaPipe runs in the browser. The tracker asks for video, not the microphone.

While possessing a seat:

- A downward hand motion near a fixed lever zone can pull the bandit.
- Shaking, then throwing, near a fixed dice zone throws a craps pass-line bet. Other craps bets stay on the possess panel.
- Face pose adds a small camera parallax. The tracking overlay labels this as face parallax.

Gesture helpers for raking chips and for flipping sides with a hard face yaw exist in `src/game/tracking/gestures.ts`. The live frame loop always evaluates gestures on the player side, and it does not read the flip flag. Rake is therefore not a playable house action in this build.

Tracked 3D hands and a face proxy appear while possessing with the camera or a headset.

### WebXR

If the device reports immersive VR or AR, the start screen and HUD offer a headset entry. WebXR loads on demand. Hand poses feed the same lever and dice gestures. The HTML HUD returns nothing while tracking mode is WebXR, so cage, ledger, and calibrate controls are not on screen in the headset. An unused in-world `XRTablePanel` exists in the tree but is not mounted.

### Single switch

Face For Games treats single switch as one of its three main inputs. This prototype has no single-switch mode.

### Fallback

Opening the floor does not require a camera. Every station can be played with mouse or touch.

## Mechanics, levels, and content

There is one room and one night loop. There are no separate levels. Progress across nights is the cage, debts, credit, citations, and whether a wash is running.

### Stations

| Station | Patron | Play | Published edge in the data |
| --- | --- | --- | --- |
| Bandit One | Vince Cole, $180 | $10 spin | RTP 92%, 8% house |
| Bandit Two | Mira Chen, $240 | $10 spin | RTP 92%, 8% house |
| Poker | Nora Peck, $200 | $5 Jacks or Better | 9/6 table, RTP 96.5% |
| Craps | Dario Hale, $320 | $20 Pass, Any-7, Field | Pass about 1.41% |
| American roulette | Elise Ward, $150 | $15 even-money, green, or five-number | 38 pockets, 5.26% house |

Bandit layout is editable per machine: 3 to 5 wheels, 8 to 24 stops, 5 to 10 symbol kinds. Bandit One starts at 3 wheels, 10 stops, 5 kinds. Bandit Two starts at 3 wheels, 20 stops, 8 kinds.

Slot pays look at a left-to-right run. Two cherries pay. Three or more matching symbols pay the symbol's triple value, with longer runs paying more. A player nudge toggle can knock a premium off the last reel. That is separate from the two post-loss NUDGE buttons.

Poker uses a 9/6 Jacks or Better pay table, including 800 for a royal. After a paying hand the pot can be collected or gambled higher or lower, up to a cap.

Craps is a one-roll resolution, not a full come-out and point cycle. A pass-line point is treated as a partial fade.

Roulette uses an American wheel. Possessed play always applies a lean that adds extra green and low pockets to the bag. AI roulette bets red or black at $10 and does not use that lean.

### House edge and the Board

Calibrate meters sets RTP per station inside a legal band, or down to a hard floor if override is unlocked.

| Station | Default RTP | Legal band | Hard floor with override |
| --- | --- | --- | --- |
| Slots | 92% | 80% to 98% | 50% |
| Poker | 96.5% | 83% to 99.5% | 55% |
| Craps | 98.6% | 97% to 98.6% | 72% |
| Roulette | 94.7% | 90% to 94.7% | 70% |

Heat grows with how far illegal meters sit under the floor. Wash activity adds extra heat. Catch chance rises with heat, up to 90%. A clean floor passes. A hot floor can still be missed if the inspector leaves quickly. A catch fines the cage, resets illegal meters to the legal floor, and counts toward three citations.

### Money after last call

If the cage cannot cover the nut and still keep a minimum float, the player may:

- Ask First National for $800 at 12% nightly vig. Approval depends on credit, citations, existing bank debt, and short nights.
- Take $1,200 from sharks at 50% nightly vig. Collectors can later skim the cage.
- Accept a wash: dirty cash runs through the tables. The house keeps 8%. Cousin Nicky goes on payroll and cannot be fired. Trying to walk costs a hospital bill and worse terms.

These systems are in the current code. They were not part of Mal's short original brief.

### Patrons and the ticker

Each patron label shows buy-in, current stack, session result, and running won / lost totals. The floor ticker records wins, losses, inspector notes, and night events. That is the current form of "how much the players have really lost". Totals reset when the next night opens, except for cage, debt, and wash state.

## Look and feel

The room is a small 3D pit: patterned carpet, back wall, neon HOUSE marquee, gold trim, felt tables, and low-poly patrons. The HUD uses frosted glass panels, gold for house money, and red for losses or Board heat. Display type is Cormorant Garamond. UI type is DM Sans.

Wins throw confetti, floating money, and a short camera shake. Losses use a smaller shake and smoke. Reduced-motion preference damps that feedback.

Audio is procedural: machine clicks, dice, chips, a win sting, and a pit-band bed with crowd noise. The pit band starts on when the floor opens. The HUD can mute it.

## What the prototype implements today

Implemented in the current `main` code:

- Night Shift manager floor with turntable camera
- Five patrons and five stations, including Jacks or Better
- Possess and play, with AI patrons betting when not possessed
- Night ledger, ticker, $830 nut, three-minute last call
- RTP calibration, illegal override, inspector, citations, licence pull
- Bandit reel, stop, and symbol-pool sliders
- Hold and nudge on bandits
- Poker collect and gamble
- Loans, shark debt, credit, and the wash
- Optional MediaPipe hands and face, plus optional WebXR entry
- Mouse and touch play without a camera

Present but not part of the live loop:

- Box3D physics world for dice and chips
- Rake and face-flip gesture results
- `SlotMachine.tsx` and `XRTablePanel.tsx`
- Scaffold auth, database, and peer-to-peer multiplayer modules

## Prototype versus intended design

Mal stated:

- Both sides of gambling: machine play with hands, and the owner's view of collections and real player losses
- Hands to pull a bandit arm or throw dice
- Site copy also names shake, throw, rake, and a running ticker of player losses
- The educational angle: the owner side can give gamblers a different perspective

The prototype delivers a house-side night shift, possession of patrons, published house edges, and a ticker of wins and losses. Hand tracking can yank a lever and throw dice while possessing. It does not yet deliver a dedicated house-side rake, a physical dice throw across the felt, or a persistent lifetime loss total.

The site lists the game as in development, with hand tracking. It also says in-development titles will be developed further, thumbnails will later be real screenshots, and multiplayer will be added where it fits. Mal has not specified co-op versus head-to-head for this title.

## Known differences between versions

- The live README still says four patrons and that craps and roulette play from the possess panel. The current floor has five patrons, and roulette is played on the felt.
- An older `playable` branch and an earlier README described a manager-floor loop opened from `index.html`. Current `main` is the React, Three.js, and Vite Night Shift build, with poker, meters, inspector, loans, and wash added later.
- The README Play link points at GitHub Pages. That URL currently returns 404. A Pages workflow exists on `main`.
- Site and brief language starts from hands on the machine, then flips to the owner. This build starts as the manager and lets you jump into a patron.
- Older Playwright scripts in `scripts/` still look for labels such as Play with touch, Pull lever, and Be the House. Those labels are not the current start screen.

## Where the game is aiming

Mal has stated the destination only in broad terms: a two-sided gambling game, hands on the machines, then the owner's count of what players really lose, with a sobering educational angle. The studio site says prototypes will be developed further over time, and that multiplayer will be added where it fits.

No fuller roadmap from Mal is recorded in this repository.

## Proposed ideas (not confirmed by Mal)

These are possible next steps suggested by the gap between the stated concept and the current code. They are not confirmed plans.

- Make house-side rake a real action, with chips moving on the felt.
- Drive dice from a visible throw, using the unused physics helper or a simpler animation.
- Keep a running total of patron losses across nights, not only the current night.
- Add a single-switch path that can possess, confirm a bet, and advance the night.
- Restore a usable HUD or in-world panel while in WebXR.
- Wire or remove unused modules (`physics/world.ts`, rake and flip gestures, `SlotMachine.tsx`, `XRTablePanel.tsx`) so the tree matches the live loop.
- Repair or replace the GitHub Pages publish so the README Play link works.
- Add a short end-of-night note that states expected loss from the current RTP, if Mal wants the educational beat to be explicit.

## Open questions for Mal

1. Should the player start on the floor as a gambler, as the current manager view does, or be able to choose?
2. Is possessing AI patrons the intended way to show the machine side, or should the player have their own seat and bankroll?
3. Should rake be a required house-side hand action, as the site copy says?
4. Should dice physically leave the hand and land on the felt, or is a triggered throw enough?
5. Should player-loss totals persist across nights?
6. Are the Board inspector, illegal RTP override, loans, sharks, and the wash part of the intended game, or prototype flavour that can change?
7. Should this title get single-switch controls, even though the site card lists hand tracking?
8. If multiplayer is added, is it co-op on one floor, head-to-head, or something else?
9. Where should the public build live, given the GitHub Pages URL currently 404s?
10. How explicit should the anti-gambling message be during play, versus only in the night's numbers?
