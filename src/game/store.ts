import { create } from "zustand";
import { burst, floatText, sfx, addTrauma, addFlash, startFloorMusic, stopFloorMusic } from "@/game/juice";
import {
  BILLS,
  DAY_MS,
  NUT,
  OPENING_FLOAT,
  MAX_CITATIONS,
  MIN_CAGE,
  BANK_ASK,
  SHARK_ASK,
  BANK_RATE,
  SHARK_RATE,
  bankOdds,
  accrueDebt,
  type RouletteBet,
  STATIONS,
  type StationId,
  RTP_SPEC,
  catchChance,
  clampRtp,
  defaultRtpMap,
  defaultBanditMap,
  clampBanditSpec,
  type BanditSpec,
  fmtMoney,
  isIllegalRtp,
  meterHeat,
  spinRoulette,
  spinSlots,
  throwCraps,
  payFromFaces,
  nextReelFace,
  POKER_STAKE,
  autoHold,
  drawPoker,
  evaluatePoker,
  freshDeck,
  rigPoker,
  rankGlyph,
  type PokerCard,
  type WashState,
  WASH_DROP,
  WASH_DROP_TRAPPED,
  WASH_CUT,
  WASH_CUT_TRAPPED,
  GHOST_NAME,
  HOSPITAL_BILL,
  washHeat,
  ghostWage,
} from "@/game/floorMath";

export type GamePhase = "boot" | "menu" | "playing" | "paused";
export type TrackingMode = "none" | "mediapipe" | "webxr";
export type FeedbackKind = "win" | "loss" | "info" | null;
export type FloorView = "floor" | "possess";
export type InspectorPhase = "idle" | "arriving" | "present";
export type EndReason = "last-call" | "license" | null;

export type Patron = {
  id: string;
  name: string;
  bank: number;
  start: number;
  won: number;
  lost: number;
  station: StationId;
  color: string;
};

export type TickerEvent = {
  id: string;
  text: string;
  amount: number;
  at: number;
};

export type LastPlay = {
  kind: "slots" | "craps" | "roulette" | "poker";
  station?: StationId;
  text: string;
  delta: number;
  reels?: string[];
  wheel?: string;
  wheelColor?: string;
  dice?: [number, number];
  poker?: string;
};

export type PokerPhase = "idle" | "dealt" | "shown" | "offer" | "gamble";

export type PokerState = {
  gen: number;
  phase: PokerPhase;
  cards: PokerCard[];
  held: boolean[];
  deck: PokerCard[];
  name: string;
  payout: number;
  pot: number;
  gambleCard: PokerCard | null;
};

export type InspectorState = {
  phase: InspectorPhase;
  nextAt: number;
  arrivedAt: number;
  lastNote: string | null;
};

const INITIAL_PATRONS: Patron[] = [
  { id: "vince", name: "Vince Cole", bank: 180, start: 180, won: 0, lost: 0, station: "slotA", color: "#c41e3a" },
  { id: "mira", name: "Mira Chen", bank: 240, start: 240, won: 0, lost: 0, station: "slotB", color: "#1e5bb8" },
  { id: "nora", name: "Nora Peck", bank: 200, start: 200, won: 0, lost: 0, station: "poker", color: "#c45c12" },
  { id: "dario", name: "Dario Hale", bank: 320, start: 320, won: 0, lost: 0, station: "craps", color: "#1a8f4a" },
  { id: "elise", name: "Elise Ward", bank: 150, start: 150, won: 0, lost: 0, station: "roulette", color: "#d4a017" },
];

type GameState = {
  phase: GamePhase;
  view: FloorView;
  possessed: string | null;
  focusStation: StationId | null;
  houseBank: number;
  take: number;
  grossIn: number;
  grossOut: number;
  startedAt: number;
  ended: boolean;
  endReason: EndReason;
  patrons: Patron[];
  nudge: boolean;
  leanGreen: boolean;
  lastPlay: LastPlay | null;
  ticker: TickerEvent[];
  feedback: { kind: FeedbackKind; message: string; until: number; where: "room" | "machine" } | null;
  trackingMode: TrackingMode;
  trackingReady: boolean;
  cameraAllowed: boolean;
  handsVisible: boolean;
  faceVisible: boolean;
  xrSupported: boolean;
  leverPull: number;
  diceShake: number;
  raking: boolean;
  winFlash: number;

  stationRtp: Record<StationId, number>;
  banditSpec: Record<"slotA" | "slotB", BanditSpec>;
  overrideUnlocked: boolean;
  citations: number;
  finesPaid: number;
  inspector: InspectorState;
  calibrateOpen: boolean;
  licensePulled: boolean;

  night: number;
  bankDebt: number;
  sharkDebt: number;
  credit: number;
  sharkHeat: number;
  nightsShort: number;
  bankAsked: boolean;
  sharkAsked: boolean;
  wash: WashState;
  washTriedQuit: boolean;
  hospitalBills: number;

  banditSpin: Record<
    "slotA" | "slotB",
    {
      gen: number;
      faces: string[];
      payout: number;
      held: boolean[];
      step: number | null;
    }
  >;
  banditHold: Record<"slotA" | "slotB", boolean[]>;
  banditNudges: Record<"slotA" | "slotB", number>;
  poker: PokerState;
  rouletteWager: RouletteBet | null;
  rouletteSpin: { gen: number; hit: string; color: string };

  setPhase: (p: GamePhase) => void;
  setTrackingMode: (m: TrackingMode) => void;
  setTrackingReady: (v: boolean) => void;
  setCameraAllowed: (v: boolean) => void;
  setHandsVisible: (v: boolean) => void;
  setFaceVisible: (v: boolean) => void;
  setXrSupported: (v: boolean) => void;
  setLeverPull: (v: number) => void;
  setDiceShake: (v: number) => void;
  setRaking: (v: boolean) => void;
  setNudge: (v: boolean) => void;
  setLeanGreen: (v: boolean) => void;
  setCalibrateOpen: (v: boolean) => void;
  setOverrideUnlocked: (v: boolean) => void;
  setStationRtp: (id: StationId, rtp: number) => void;
  setBanditSpec: (id: "slotA" | "slotB", patch: Partial<BanditSpec>) => void;
  openFloor: () => void;
  possess: (id: string) => void;
  goToStation: (id: StationId) => void;
  popOut: () => void;
  settle: (patronId: string, delta: number, label: string, sfxAt?: number | false) => void;
  playSlots: () => void;
  toggleBanditHold: (i: number) => void;
  nudgeBandit: (i: number) => void;
  playCraps: (kind: "pass" | "any7" | "field") => void;
  playRoulette: (bet?: RouletteBet) => void;
  setRouletteWager: (bet: RouletteBet) => void;
  playPokerDeal: () => void;
  playPokerHold: (i: number) => void;
  playPokerDraw: () => void;
  playPokerCollect: () => void;
  playPokerGamble: (mode: "full" | "half") => void;
  playPokerHiLo: (dir: "higher" | "lower") => void;
  kickBandit: (
    station: "slotA" | "slotB",
    faces: string[],
    payout?: number,
    held?: boolean[],
    step?: number | null,
  ) => void;
  tickAi: (dt: number) => void;
  tickInspector: (now: number) => void;
  closeNight: () => void;
  askBank: () => void;
  askShark: () => void;
  acceptWash: () => void;
  tryQuitWash: () => void;
  openTomorrow: () => void;
  addTicker: (text: string, amount: number) => void;
  flash: (kind: FeedbackKind, message: string, ms?: number, where?: "room" | "machine") => void;
  resetSession: () => void;
};

let tickerId = 0;
let aiClock = 0;

function clonePatrons(): Patron[] {
  return INITIAL_PATRONS.map((p) => ({ ...p }));
}

function idleInspector(now = 0): InspectorState {
  return { phase: "idle", nextAt: now, arrivedAt: 0, lastNote: null };
}

function idlePoker(): PokerState {
  return {
    gen: 0,
    phase: "idle",
    cards: [],
    held: [false, false, false, false, false],
    deck: [],
    name: "",
    payout: 0,
    pot: 0,
    gambleCard: null,
  };
}

function idleBandit(): Record<
  "slotA" | "slotB",
  {
    gen: number;
    faces: string[];
    payout: number;
    held: boolean[];
    step: number | null;
  }
> {
  return {
    slotA: { gen: 0, faces: ["🍒", "🍋", "7"], payout: 0, held: [false, false, false], step: null },
    slotB: { gen: 0, faces: ["7", "▬", "🍒"], payout: 0, held: [false, false, false], step: null },
  };
}

function idleRoulette() {
  return { gen: 0, hit: "0", color: "green" };
}

function idleHold(reels = 3): Record<"slotA" | "slotB", boolean[]> {
  const row = Array.from({ length: reels }, () => false);
  return { slotA: row.slice(), slotB: row.slice() };
}

function padBool(row: boolean[] | undefined, n: number) {
  const next = (row ?? []).slice(0, n);
  while (next.length < n) next.push(false);
  return next;
}

function padFaces(row: string[] | undefined, n: number) {
  const next = (row ?? []).slice(0, n);
  const fill = ["🍒", "🍋", "7", "▬", "🔔"];
  while (next.length < n) next.push(fill[next.length % fill.length]!);
  return next;
}

function nextVisitDelay() {
  return 18_000 + Math.random() * 16_000;
}

export const useGameStore = create<GameState>((set, get) => ({
  phase: "menu",
  view: "floor",
  possessed: null,
  focusStation: null,
  houseBank: OPENING_FLOAT,
  take: 0,
  grossIn: 0,
  grossOut: 0,
  startedAt: 0,
  ended: false,
  endReason: null,
  patrons: clonePatrons(),
  nudge: true,
  leanGreen: true,
  lastPlay: null,
  ticker: [
    {
      id: "t-0",
      text: "Floor opens · the nut is $830 · house edge does the rest",
      amount: 0,
      at: Date.now(),
    },
  ],
  feedback: null,
  trackingMode: "none",
  trackingReady: false,
  cameraAllowed: false,
  handsVisible: false,
  faceVisible: false,
  xrSupported: false,
  leverPull: 0,
  diceShake: 0,
  raking: false,
  winFlash: 0,
  stationRtp: defaultRtpMap(),
  banditSpec: defaultBanditMap(),
  overrideUnlocked: false,
  citations: 0,
  finesPaid: 0,
  inspector: idleInspector(),
  calibrateOpen: false,
  licensePulled: false,
  night: 1,
  bankDebt: 0,
  sharkDebt: 0,
  credit: 64,
  sharkHeat: 0,
  nightsShort: 0,
  bankAsked: false,
  sharkAsked: false,
  wash: "none",
  washTriedQuit: false,
  hospitalBills: 0,
  banditSpin: idleBandit(),
  banditHold: idleHold(),
  banditNudges: { slotA: 0, slotB: 0 },
  poker: idlePoker(),
  rouletteWager: null,
  rouletteSpin: idleRoulette(),

  setPhase: (phase) => set({ phase }),
  setTrackingMode: (trackingMode) => set({ trackingMode }),
  setTrackingReady: (trackingReady) => set({ trackingReady }),
  setCameraAllowed: (cameraAllowed) => set({ cameraAllowed }),
  setHandsVisible: (handsVisible) => set({ handsVisible }),
  setFaceVisible: (faceVisible) => set({ faceVisible }),
  setXrSupported: (xrSupported) => set({ xrSupported }),
  setLeverPull: (leverPull) => set({ leverPull: Math.max(0, Math.min(1, leverPull)) }),
  setDiceShake: (diceShake) => set({ diceShake: Math.max(0, Math.min(1, diceShake)) }),
  setRaking: (raking) => set({ raking }),
  setNudge: (nudge) => set({ nudge }),
  setLeanGreen: (leanGreen) => set({ leanGreen }),
  setCalibrateOpen: (calibrateOpen) => set({ calibrateOpen }),

  setOverrideUnlocked: (overrideUnlocked) => {
    if (!overrideUnlocked) {
      const next = { ...get().stationRtp };
      (Object.keys(next) as StationId[]).forEach((id) => {
        next[id] = clampRtp(id, next[id], false);
      });
      set({ overrideUnlocked: false, stationRtp: next });
      get().flash("info", "Meters clamped to the Board floor.", 1400);
      return;
    }
    set({ overrideUnlocked: true });
    get().addTicker("Override unlocked · illegal hold will show on a Board walkthrough.", 0);
    get().flash("info", "Override on. Don't get caught.", 1600);
  },

  setStationRtp: (id, rtp) => {
    const allow = get().overrideUnlocked;
    const spec = RTP_SPEC[id];
    if (!allow && rtp < spec.legalMin) {
      get().flash("info", "Board floor. Unlock override to go tighter.", 1400);
    }
    const v = clampRtp(id, rtp, allow);
    set({ stationRtp: { ...get().stationRtp, [id]: v } });
  },

  setBanditSpec: (id, patch) => {
    const spec = clampBanditSpec({ ...get().banditSpec[id], ...patch });
    const spin = get().banditSpin[id];
    set({
      banditSpec: { ...get().banditSpec, [id]: spec },
      banditHold: { ...get().banditHold, [id]: padBool(get().banditHold[id], spec.reels) },
      banditSpin: {
        ...get().banditSpin,
        [id]: {
          ...spin,
          faces: padFaces(spin.faces, spec.reels),
          held: padBool(spin.held, spec.reels),
        },
      },
    });
  },

  openFloor: () => {
    aiClock = 0;
    const now = performance.now();
    set({
      phase: "playing",
      view: "floor",
      possessed: null,
      focusStation: null,
      ended: false,
      endReason: null,
      startedAt: now,
      inspector: idleInspector(now + 14_000 + Math.random() * 10_000),
      calibrateOpen: false,
    });
    startFloorMusic();
  },

  possess: (id) => {
    const cur = get();
    if (cur.possessed === id && cur.view === "possess") return;
    const p = cur.patrons.find((x) => x.id === id);
    if (!p || p.bank <= 0) {
      get().addTicker("That seat is empty — busted out.", 0);
      return;
    }
    set({ view: "possess", possessed: id, focusStation: p.station, lastPlay: null, calibrateOpen: false });
  },

  goToStation: (id) => {
    const seated = get().patrons.find((x) => x.station === id && x.bank > 0);
    if (seated) {
      get().possess(seated.id);
      return;
    }
    if (get().focusStation === id && get().view === "possess" && !get().possessed) return;
    set({ view: "possess", possessed: null, focusStation: id, lastPlay: null, calibrateOpen: false });
  },

  popOut: () => set({ view: "floor", possessed: null, focusStation: null, lastPlay: null }),

  settle: (patronId: string, delta: number, label: string, sfxAt: number | false = 0) => {
    const { patrons, houseBank, take, grossIn, grossOut } = get();
    const next = patrons.map((p) => {
      if (p.id !== patronId) return p;
      const nextBank = Math.max(0, p.bank + delta);
      const moved = nextBank - p.bank;
      return {
        ...p,
        bank: nextBank,
        won: p.won + Math.max(0, moved),
        lost: p.lost + Math.max(0, -moved),
      };
    });
    const lose = Math.max(0, -delta);
    const win = Math.max(0, delta);
    let nextHouse = houseBank;
    let nextTake = take;
    let nextIn = grossIn;
    let nextOut = grossOut;
    if (lose) {
      nextHouse += lose;
      nextTake += lose;
      nextIn += lose;
    }
    if (win) {
      const paid = Math.min(nextHouse, win);
      nextHouse -= paid;
      nextTake -= Math.min(nextTake, paid);
      nextOut += paid;
    }
    const patron = next.find((p) => p.id === patronId);
    const st = patron ? STATIONS[patron.station] : null;
    const pos = st ? { x: st.pos[0], y: 2.2, z: st.pos[2] + 0.35 } : { x: 0, y: 2.2, z: 0 };
    if (delta > 0) {
      if (sfxAt !== false) sfx.win(delta >= 40, sfxAt);
      addTrauma(0.28);
      addFlash(0.55);
      burst("confetti", pos, 22, "#d4a017");
      floatText(`+${fmtMoney(delta)}`, { ...pos, y: pos.y + 0.15 }, "#3dcc8a");
    } else if (delta < 0) {
      if (sfxAt !== false) sfx.lose(sfxAt);
      addTrauma(0.14);
      burst("smoke", pos, 10);
      floatText(fmtMoney(delta), { ...pos, y: pos.y + 0.15 }, "#e24b5a");
    }
    set({
      patrons: next,
      houseBank: nextHouse,
      take: nextTake,
      grossIn: nextIn,
      grossOut: nextOut,
      winFlash: delta > 0 ? performance.now() : 0,
    });
    get().addTicker(
      `${patron?.name ?? "Patron"} ${delta >= 0 ? "won" : "lost"} ${fmtMoney(Math.abs(delta))} · ${label}`,
      delta,
    );
    get().flash(
      delta > 0 ? "win" : delta < 0 ? "loss" : "info",
      `${delta >= 0 ? "+" : ""}${fmtMoney(delta)}`,
      1400,
      "machine",
    );
    if (patron && patron.bank <= 0) {
      get().addTicker(`${patron.name} is tapped.`, 0);
      if (get().possessed === patronId) get().popOut();
    }
  },

  playSlots: () => {
    const { possessed, patrons, nudge, stationRtp, banditHold, banditSpin, banditSpec } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || p.bank < 10) return;
    const sid = p.station === "slotB" ? "slotB" : "slotA";
    const spec = banditSpec[sid];
    const held = padBool(banditHold[sid], spec.reels);
    const prev = padFaces(banditSpin[sid].faces, spec.reels);
    sfx.lever();
    sfx.reels();
    const r = spinSlots(nudge, stationRtp[p.station], spec);
    const faces = Array.from({ length: spec.reels }, (_, i) =>
      held[i] ? (prev[i] ?? r.reels[i]!.e) : r.reels[i]!.e,
    );
    const mult = payFromFaces(faces);
    const delta = mult > 0 ? 10 * mult - 10 : -10;
    get().kickBandit(sid, faces, delta, held, null);
    set({
      lastPlay: {
        kind: "slots",
        station: p.station,
        text: mult
          ? `${faces.join(" ")}  +${fmtMoney(10 * mult)}`
          : "House keeps the ten.",
        delta,
        reels: faces,
      },
      banditNudges: { ...get().banditNudges, [sid]: mult > 0 ? 0 : 2 },
      banditHold: { ...get().banditHold, [sid]: mult > 0 ? padBool([], spec.reels) : held },
    });
    get().settle(p.id, delta, faces.join("-"), false);
  },

  toggleBanditHold: (i) => {
    const { possessed, patrons, banditHold, banditSpec } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || !p.station.startsWith("slot")) return;
    const sid = p.station === "slotB" ? "slotB" : "slotA";
    const next = padBool(banditHold[sid], banditSpec[sid].reels);
    if (i < 0 || i >= next.length) return;
    next[i] = !next[i];
    set({ banditHold: { ...banditHold, [sid]: next } });
    sfx.click();
  },

  nudgeBandit: (i) => {
    const { possessed, patrons, banditNudges, banditSpin, banditSpec } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || !p.station.startsWith("slot")) return;
    const sid = p.station === "slotB" ? "slotB" : "slotA";
    const spec = banditSpec[sid];
    if ((banditNudges[sid] ?? 0) <= 0) {
      get().flash("info", "No nudges left.", 900, "machine");
      return;
    }
    const faces = padFaces(banditSpin[sid].faces, spec.reels);
    if (i < 0 || i >= faces.length) return;
    faces[i] = nextReelFace(faces[i]!, spec.stops, spec.kinds);
    const mult = payFromFaces(faces);
    const held = padBool([], spec.reels).map(() => true);
    held[i] = false;
    get().kickBandit(sid, faces, mult > 0 ? 10 * mult : 0, held, i);
    set({
      banditNudges: { ...get().banditNudges, [sid]: banditNudges[sid] - 1 },
      lastPlay: {
        kind: "slots",
        station: sid,
        text: mult ? `Nudge · +${fmtMoney(10 * mult)}` : `Nudge · ${banditNudges[sid] - 1} left`,
        delta: mult > 0 ? 10 * mult : 0,
        reels: faces,
      },
    });
    sfx.ding();
    if (mult > 0) get().settle(p.id, 10 * mult, "nudge", false);
  },

  playCraps: (kind) => {
    const { possessed, patrons, stationRtp } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || p.bank < 20) return;
    sfx.dice();
    const r = throwCraps(kind, stationRtp.craps);
    const delta = Math.round(20 * r.mult);
    set({
      lastPlay: {
        kind: "craps",
        station: "craps",
        text: `${r.d1} + ${r.d2} = ${r.sum} · ${r.note}`,
        delta,
        dice: [r.d1, r.d2],
      },
    });
    get().settle(p.id, delta, `dice ${r.d1}+${r.d2}=${r.sum}`, 0.48);
  },

  playRoulette: (bet) => {
    const { possessed, patrons, leanGreen, stationRtp, rouletteWager } = get();
    const p = patrons.find((x) => x.id === possessed);
    const wager = bet ?? rouletteWager;
    if (!p || !wager || p.bank < wager.stake) return;
    sfx.wheel();
    const r = spinRoulette(leanGreen, wager, stationRtp.roulette);
    const delta = r.win ? r.win : -wager.stake;
    set({
      lastPlay: {
        kind: "roulette",
        station: "roulette",
        text: r.win ? `Hits ${r.hit} · paid ${fmtMoney(r.win)}` : `${r.hit} ${r.color} · chip taken`,
        delta,
        wheel: r.hit,
        wheelColor: r.color,
      },
      rouletteSpin: { gen: get().rouletteSpin.gen + 1, hit: r.hit, color: r.color },
    });
    get().settle(p.id, delta, `roulette ${r.hit} ${r.color}`, 2.35);
  },

  setRouletteWager: (bet) => {
    set({ rouletteWager: bet });
    sfx.chip();
  },

  playPokerDeal: () => {
    const { possessed, patrons, poker } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || p.station !== "poker") return;
    if (poker.phase === "dealt") {
      get().playPokerDraw();
      return;
    }
    if (poker.phase === "offer" || poker.phase === "gamble") {
      get().playPokerCollect();
      return;
    }
    if (p.bank < POKER_STAKE) return;
    sfx.shuffle();
    const deck = freshDeck();
    const cards = [deck.shift()!, deck.shift()!, deck.shift()!, deck.shift()!, deck.shift()!];
    set({
      poker: {
        gen: poker.gen + 1,
        phase: "dealt",
        cards,
        held: [false, false, false, false, false],
        deck,
        name: "",
        payout: 0,
        pot: 0,
        gambleCard: null,
      },
      lastPlay: {
        kind: "poker",
        station: "poker",
        text: "Hold and draw.",
        delta: 0,
        poker: "DEAL",
      },
    });
  },

  playPokerHold: (i) => {
    const { poker } = get();
    if (poker.phase !== "dealt") return;
    const held = poker.held.slice() as boolean[];
    held[i] = !held[i];
    sfx.click();
    set({ poker: { ...poker, held } });
  },

  playPokerDraw: () => {
    const { possessed, patrons, poker, stationRtp } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || poker.phase !== "dealt" || poker.cards.length < 5) return;
    const drawn = drawPoker(poker.cards, poker.held, poker.deck);
    const rigged = rigPoker(drawn.cards, stationRtp.poker);
    const ev = evaluatePoker(rigged);
    if (ev.mult <= 0) {
      sfx.shuffle();
      set({
        poker: {
          ...poker,
          phase: "shown",
          cards: rigged,
          deck: drawn.deck,
          name: ev.name,
          payout: -POKER_STAKE,
          pot: 0,
          gambleCard: null,
        },
        lastPlay: {
          kind: "poker",
          station: "poker",
          text: `${ev.name} · house keeps ${fmtMoney(POKER_STAKE)}`,
          delta: -POKER_STAKE,
          poker: ev.name,
        },
      });
      get().settle(p.id, -POKER_STAKE, ev.name, 0.35);
      return;
    }
    const pot = POKER_STAKE * ev.mult;
    sfx.win(pot >= 40);
    set({
      poker: {
        ...poker,
        phase: "offer",
        cards: rigged,
        deck: drawn.deck,
        name: ev.name,
        payout: pot - POKER_STAKE,
        pot,
        gambleCard: null,
      },
      lastPlay: {
        kind: "poker",
        station: "poker",
        text: `${ev.name}  ${fmtMoney(pot)} · COLLECT or GAMBLE`,
        delta: 0,
        poker: ev.name,
      },
    });
  },

  playPokerCollect: () => {
    const { possessed, patrons, poker } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || (poker.phase !== "offer" && poker.phase !== "gamble")) return;
    const pot = poker.pot;
    const delta = pot - POKER_STAKE;
    sfx.chip();
    set({
      poker: { ...poker, phase: "shown", pot: 0, gambleCard: null, payout: delta },
      lastPlay: {
        kind: "poker",
        station: "poker",
        text: `COLLECT ${fmtMoney(pot)}`,
        delta,
        poker: poker.name,
      },
    });
    get().settle(p.id, delta, `collect ${poker.name}`, 0.2);
  },

  playPokerGamble: (mode) => {
    const { poker } = get();
    if (poker.phase !== "offer" || poker.pot <= 0) return;
    let pot = poker.pot;
    if (mode === "half") {
      const keep = Math.floor(pot / 2);
      const rest = pot - keep;
      if (keep <= 0 || rest <= 0) return;
      const { possessed, patrons } = get();
      const p = patrons.find((x) => x.id === possessed);
      if (p) get().settle(p.id, keep, "half gamble banked", false);
      pot = rest;
    }
    const deck = poker.deck.length ? poker.deck.slice() : freshDeck();
    const card = deck.shift() ?? { r: 7, s: 0 };
    sfx.shuffle();
    set({
      poker: {
        ...get().poker,
        phase: "gamble",
        deck,
        pot,
        gambleCard: card,
      },
      lastPlay: {
        kind: "poker",
        station: "poker",
        text: `GAMBLE ${fmtMoney(pot)} · HIGHER or LOWER`,
        delta: 0,
        poker: "GAMBLE",
      },
    });
  },

  playPokerHiLo: (dir) => {
    const { possessed, patrons, poker } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || poker.phase !== "gamble" || !poker.gambleCard) return;
    const deck = poker.deck.length ? poker.deck.slice() : freshDeck();
    const next = deck.shift() ?? { r: 8, s: 1 };
    const up = next.r > poker.gambleCard.r;
    const down = next.r < poker.gambleCard.r;
    const win = (dir === "higher" && up) || (dir === "lower" && down);
    if (win) {
      const pot = Math.min(poker.pot * 2, POKER_STAKE * 256);
      sfx.win(pot >= 40);
      set({
        poker: {
          ...poker,
          phase: "offer",
          deck,
          pot,
          gambleCard: next,
          payout: pot - POKER_STAKE,
        },
        lastPlay: {
          kind: "poker",
          station: "poker",
          text: `${dir.toUpperCase()} · ${rankGlyph(next.r)} wins · pot ${fmtMoney(pot)}`,
          delta: 0,
          poker: "GAMBLE WIN",
        },
      });
    } else {
      sfx.lose();
      set({
        poker: {
          ...poker,
          phase: "shown",
          deck,
          pot: 0,
          gambleCard: next,
          payout: -POKER_STAKE,
        },
        lastPlay: {
          kind: "poker",
          station: "poker",
          text: `${dir.toUpperCase()} · ${rankGlyph(next.r)} loses the pot`,
          delta: -POKER_STAKE,
          poker: "GAMBLE LOSE",
        },
      });
      get().settle(p.id, -POKER_STAKE, "gamble lose", 0.25);
    }
  },

  kickBandit: (station, faces, payout = 0, held = [false, false, false], step = null) => {
    const cur = get().banditSpin[station];
    set({
      banditSpin: {
        ...get().banditSpin,
        [station]: { gen: cur.gen + 1, faces, payout, held, step },
      },
    });
  },

  tickAi: (dt) => {
    if (get().phase !== "playing" || get().ended) return;
    aiClock += dt;
    if (aiClock < 2.4) return;
    aiClock = 0;
    const { patrons, possessed, stationRtp, banditSpec } = get();
    const pool = patrons.filter((p) => p.bank >= 10 && p.id !== possessed);
    if (!pool.length) return;
    const p = pool[Math.floor(Math.random() * pool.length)]!;
    const st = STATIONS[p.station];
    const rtp = stationRtp[p.station];
    if (st.kind === "slots") {
      const station = p.station === "slotB" ? "slotB" : "slotA";
      const r = spinSlots(false, rtp, banditSpec[station]);
      get().kickBandit(
        station,
        r.reels.map((s) => s.e),
        r.mult ? 10 * r.mult - 10 : -10,
        padBool([], banditSpec[station].reels),
      );
      sfx.lever();
      sfx.reels();
      get().settle(p.id, r.mult ? 10 * r.mult - 10 : -10, "auto slot", false);
    } else if (st.kind === "poker") {
      if (p.bank < POKER_STAKE) return;
      const deck = freshDeck();
      const dealt = [deck.shift()!, deck.shift()!, deck.shift()!, deck.shift()!, deck.shift()!];
      const held = autoHold(dealt);
      const drawn = drawPoker(dealt, held, deck);
      const rigged = rigPoker(drawn.cards, rtp);
      const ev = evaluatePoker(rigged);
      const delta = ev.mult > 0 ? POKER_STAKE * ev.mult - POKER_STAKE : -POKER_STAKE;
      sfx.shuffle();
      set({
        poker: {
          gen: get().poker.gen + 1,
          phase: "shown",
          cards: rigged,
          held,
          deck: drawn.deck,
          name: ev.name,
          payout: delta,
          pot: 0,
          gambleCard: null,
        },
      });
      get().settle(p.id, delta, `auto poker ${ev.name}`, 0.4);
    } else if (st.kind === "craps") {
      const r = throwCraps("pass", rtp);
      sfx.dice();
      get().settle(p.id, Math.round(15 * r.mult), "auto craps", 0.48);
    } else {
      const r = spinRoulette(false, {
        type: "redblack",
        value: Math.random() < 0.5 ? "red" : "black",
        stake: 10,
      }, rtp);
      sfx.wheel();
      get().settle(p.id, r.win ? r.win : -10, "auto roulette", 2.35);
    }
  },

  tickInspector: (now) => {
    const s = get();
    if (s.phase !== "playing" || s.ended || s.licensePulled) return;
    const ins = s.inspector;
    if (!ins.nextAt) return;

    if (ins.phase === "idle" && now >= ins.nextAt - 2800 && now < ins.nextAt) {
      sfx.click();
      set({ inspector: { ...ins, phase: "arriving" } });
      get().flash("info", "Board sedan on the curb.", 2200);
      get().addTicker("Gaming Control Board — walkthrough in seconds.", 0);
      return;
    }

    if ((ins.phase === "arriving" || ins.phase === "idle") && now >= ins.nextAt) {
      const heat = meterHeat(get().stationRtp) + washHeat(get().wash);
      const pCatch = catchChance(heat);
      if (heat <= 0) {
        get().addTicker("Inspector walks the meters. Papers check out.", 0);
        get().flash("info", "Meters match the paperwork.", 1800);
        set({
          inspector: {
            phase: "present",
            nextAt: now + nextVisitDelay(),
            arrivedAt: now,
            lastNote: "clean",
          },
        });
        return;
      }
      if (Math.random() > pCatch) {
        get().addTicker("Inspector skims the meters and leaves. Too quick to clock the chip.", 0);
        get().flash("info", "They didn't stay long enough.", 1800);
        set({
          inspector: {
            phase: "present",
            nextAt: now + nextVisitDelay(),
            arrivedAt: now,
            lastNote: "missed",
          },
        });
        return;
      }

      const citations = s.citations + 1;
      const fine = 280 + citations * 220 + Math.round(heat * 8);
      sfx.caught();
      addTrauma(0.7);
      addFlash(0.45);
      const nextRtp = { ...s.stationRtp };
      (Object.keys(nextRtp) as StationId[]).forEach((id) => {
        if (isIllegalRtp(id, nextRtp[id])) nextRtp[id] = RTP_SPEC[id].legalMin;
      });
      const nextHouse = Math.max(0, s.houseBank - fine);
      const nextTake = Math.max(0, s.take - Math.round(fine * 0.35));
      if (citations >= MAX_CITATIONS) {
        set({
          citations,
          finesPaid: s.finesPaid + fine,
          houseBank: nextHouse,
          take: nextTake,
          stationRtp: nextRtp,
          overrideUnlocked: false,
          licensePulled: true,
          ended: true,
          endReason: "license",
          phase: "paused",
          view: "floor",
          possessed: null,
          focusStation: null,
          inspector: {
            phase: "present",
            nextAt: now + 999_000,
            arrivedAt: now,
            lastNote: "license",
          },
        });
        get().addTicker(`Third citation. Fine ${fmtMoney(fine)}. They padlock the door.`, -fine);
        return;
      }
      set({
        citations,
        finesPaid: s.finesPaid + fine,
        houseBank: nextHouse,
        take: nextTake,
        stationRtp: nextRtp,
        overrideUnlocked: false,
        inspector: {
          phase: "present",
          nextAt: now + nextVisitDelay(),
          arrivedAt: now,
          lastNote: "caught",
        },
      });
      get().addTicker(
        `Caught. Citation ${citations}/${MAX_CITATIONS} · fine ${fmtMoney(fine)} · meters reset to the Board floor.`,
        -fine,
      );
      get().flash("loss", `Caught · ${fmtMoney(fine)} fine`, 2200);
      return;
    }

    if (ins.phase === "present" && now >= ins.arrivedAt + 2600) {
      set({
        inspector: { ...ins, phase: "idle" },
      });
    }
  },

  closeNight: () => {
    if (get().ended) return;
    stopFloorMusic();
    const s = get();
    const short = s.take < NUT;
    set({
      ended: true,
      endReason: "last-call",
      phase: "paused",
      view: "floor",
      possessed: null,
      focusStation: null,
      nightsShort: short ? s.nightsShort + 1 : s.nightsShort,
      credit: short ? Math.max(8, s.credit - 6) : Math.min(96, s.credit + 4),
      bankAsked: false,
      sharkAsked: false,
    });
  },

  askBank: () => {
    const s = get();
    if (!s.ended || s.licensePulled || s.bankAsked) return;
    const odds = bankOdds(s.credit, s.citations, s.bankDebt, s.nightsShort);
    if (Math.random() > odds) {
      set({ bankAsked: true, credit: Math.max(4, s.credit - 5) });
      get().flash("info", "First National declined. Too much heat on the books.", 2200);
      get().addTicker("Bank said no.", 0);
      return;
    }
    set({
      houseBank: s.houseBank + BANK_ASK,
      bankDebt: s.bankDebt + BANK_ASK,
      bankAsked: true,
      credit: Math.max(4, s.credit - 4),
    });
    sfx.chip();
    get().flash("win", `First National wired ${fmtMoney(BANK_ASK)}.`, 2000);
    get().addTicker(`Bank loan ${fmtMoney(BANK_ASK)} · ${Math.round(BANK_RATE * 100)}% vig tomorrow.`, BANK_ASK);
  },

  askShark: () => {
    const s = get();
    if (!s.ended || s.licensePulled || s.sharkAsked) return;
    set({
      houseBank: s.houseBank + SHARK_ASK,
      sharkDebt: s.sharkDebt + SHARK_ASK,
      sharkAsked: true,
      sharkHeat: s.sharkHeat + 1,
      credit: Math.max(4, s.credit - 12),
    });
    sfx.chip();
    get().flash("info", `Envelope on the cage. ${fmtMoney(SHARK_ASK)}. They'll want it back ugly.`, 2400);
    get().addTicker(`Shark money ${fmtMoney(SHARK_ASK)} · ${Math.round(SHARK_RATE * 100)}% vig. Don't miss.`, SHARK_ASK);
  },

  acceptWash: () => {
    const s = get();
    if (!s.ended || s.licensePulled || s.wash !== "none") return;
    set({
      wash: "running",
      houseBank: s.houseBank + 360,
      credit: Math.max(4, s.credit - 8),
      sharkHeat: s.sharkHeat + 1,
    });
    sfx.chip();
    get().flash(
      "info",
      "Dirty drop hits the cage as chips, a few hands, then a cash-out that looks like winnings. You keep 8%. Nicky is on payroll.",
      3200,
    );
    get().addTicker(`${GHOST_NAME} starts tonight. Unfirable. Wash cut 8%.`, 360);
  },

  tryQuitWash: () => {
    const s = get();
    if (!s.ended || s.licensePulled || s.wash === "none") return;
    if (s.wash === "trapped") {
      get().flash("loss", "They already had that talk. Nicky stays. The cut stays ugly.", 2200);
      return;
    }
    const bill = HOSPITAL_BILL;
    set({
      wash: "trapped",
      washTriedQuit: true,
      hospitalBills: s.hospitalBills + bill,
      houseBank: Math.max(0, s.houseBank - bill),
      credit: Math.max(4, s.credit - 18),
      sharkHeat: s.sharkHeat + 2,
    });
    sfx.caught();
    addTrauma(0.85);
    get().flash(
      "loss",
      `Two ribs. Hospital ${fmtMoney(bill)}. Cut falls to 3%. ${GHOST_NAME} still draws a wage — and he steals.`,
      3600,
    );
    get().addTicker(`Tried to walk. Hospital ${fmtMoney(bill)}. Wash terms got worse.`, -bill);
  },

  openTomorrow: () => {
    const s = get();
    if (!s.ended || s.licensePulled) return;
    const ghost = ghostWage(s.wash);
    const bills = NUT + ghost;
    const afterBills = s.houseBank - bills;
    if (afterBills < MIN_CAGE) {
      get().flash("loss", ghost ? "Cage too light — Nicky still gets paid." : "Cage too light to open. The bank, the sharks, or fold.", 2200);
      return;
    }
    let cage = afterBills;
    let bankDebt = s.bankDebt > 0 ? accrueDebt(s.bankDebt, BANK_RATE) : 0;
    let sharkDebt = s.sharkDebt > 0 ? accrueDebt(s.sharkDebt, SHARK_RATE) : 0;
    let spare = Math.max(0, cage - MIN_CAGE - 250);
    if (spare && bankDebt) {
      const pay = Math.min(spare, bankDebt);
      bankDebt -= pay;
      cage -= pay;
      spare -= pay;
    }
    if (spare && sharkDebt) {
      const pay = Math.min(spare, sharkDebt);
      sharkDebt -= pay;
      cage -= pay;
    }
    const notes: string[] = [];
    if (s.sharkHeat >= 2 && sharkDebt > 0) {
      const skim = Math.min(Math.max(0, cage - 80), 280 + s.sharkHeat * 90);
      if (skim > 0) {
        cage -= skim;
        notes.push(`Collectors skimmed ${fmtMoney(skim)}.`);
      }
    }
    if (s.wash !== "none") {
      const drop = s.wash === "trapped" ? WASH_DROP_TRAPPED : WASH_DROP;
      const cut = s.wash === "trapped" ? WASH_CUT_TRAPPED : WASH_CUT;
      const keep = Math.round(drop * cut);
      cage += keep;
      notes.push(`Wash ${fmtMoney(drop)} through the cage. House cut ${fmtMoney(keep)}.`);
      if (Math.random() < (s.wash === "trapped" ? 0.58 : 0.3)) {
        const steal = 80 + Math.round(Math.random() * 180);
        cage = Math.max(40, cage - steal);
        notes.push(`${GHOST_NAME} pocketed ${fmtMoney(steal)}.`);
      }
    }
    aiClock = 0;
    const now = performance.now();
    set({
      phase: "playing",
      view: "floor",
      possessed: null,
      focusStation: null,
      ended: false,
      endReason: null,
      startedAt: now,
      houseBank: cage,
      take: 0,
      grossIn: 0,
      grossOut: 0,
      patrons: clonePatrons(),
      lastPlay: null,
      night: s.night + 1,
      bankDebt,
      sharkDebt,
      bankAsked: false,
      sharkAsked: false,
      inspector: idleInspector(now + 14_000 + Math.random() * 10_000),
      calibrateOpen: false,
      banditSpin: idleBandit(),
      banditHold: idleHold(),
      banditNudges: { slotA: 0, slotB: 0 },
      poker: idlePoker(),
      rouletteWager: null,
      rouletteSpin: idleRoulette(),
      ticker: [
        {
          id: `t-${++tickerId}`,
          text: `Night ${s.night + 1} · cage ${fmtMoney(cage)}${bankDebt ? ` · bank ${fmtMoney(bankDebt)}` : ""}${sharkDebt ? ` · sharks ${fmtMoney(sharkDebt)}` : ""}${s.wash !== "none" ? ` · wash` : ""}`,
          amount: 0,
          at: Date.now(),
        },
        ...notes.map((text) => ({
          id: `t-${++tickerId}`,
          text,
          amount: 0,
          at: Date.now(),
        })),
      ].slice(0, 24),
    });
    startFloorMusic();
    if (notes.length) get().flash("info", notes[0]!, 2400);
    else get().flash("info", `Doors on night ${s.night + 1}.`, 1600);
  },

  addTicker: (text, amount) => {
    const id = `t-${++tickerId}`;
    const event: TickerEvent = { id, text, amount, at: Date.now() };
    set((st) => ({ ticker: [event, ...st.ticker].slice(0, 24) }));
  },

  flash: (kind, message, ms = 1500, where) => {
    const scope =
      where ?? (kind === "win" || kind === "loss" ? "machine" : "room");
    set({ feedback: { kind, message, until: performance.now() + ms, where: scope } });
  },

  resetSession: () => {
    aiClock = 0;
    stopFloorMusic();
    set({
      phase: "menu",
      view: "floor",
      possessed: null,
      focusStation: null,
      houseBank: OPENING_FLOAT,
      take: 0,
      grossIn: 0,
      grossOut: 0,
      startedAt: 0,
      ended: false,
      endReason: null,
      patrons: clonePatrons(),
      lastPlay: null,
      ticker: [
        {
          id: "t-0",
          text: "Floor opens · the nut is $830 · house edge does the rest",
          amount: 0,
          at: Date.now(),
        },
      ],
      feedback: null,
      leverPull: 0,
      diceShake: 0,
      raking: false,
      winFlash: 0,
      stationRtp: defaultRtpMap(),
      banditSpec: defaultBanditMap(),
      overrideUnlocked: false,
      citations: 0,
      finesPaid: 0,
      inspector: idleInspector(),
      calibrateOpen: false,
      licensePulled: false,
      banditSpin: idleBandit(),
      banditHold: idleHold(),
      banditNudges: { slotA: 0, slotB: 0 },
      poker: idlePoker(),
      rouletteWager: null,
      rouletteSpin: idleRoulette(),
      night: 1,
      bankDebt: 0,
      sharkDebt: 0,
      credit: 64,
      sharkHeat: 0,
      nightsShort: 0,
      bankAsked: false,
      sharkAsked: false,
      wash: "none",
      washTriedQuit: false,
      hospitalBills: 0,
    });
  },
}));

export { BILLS, DAY_MS, NUT, STATIONS, fmtMoney };
export type { StationId };
