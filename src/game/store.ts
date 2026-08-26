import { create } from "zustand";
import { burst, floatText, sfx, addTrauma, addFlash } from "@/game/juice";
import {
  BILLS,
  DAY_MS,
  NUT,
  OPENING_FLOAT,
  MAX_CITATIONS,
  type RouletteBet,
  STATIONS,
  type StationId,
  RTP_SPEC,
  catchChance,
  clampRtp,
  defaultRtpMap,
  fmtMoney,
  isIllegalRtp,
  meterHeat,
  spinRoulette,
  spinSlots,
  throwCraps,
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
  kind: "slots" | "craps" | "roulette";
  text: string;
  delta: number;
  reels?: string[];
  wheel?: string;
  wheelColor?: string;
  dice?: [number, number];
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
  { id: "dario", name: "Dario Hale", bank: 320, start: 320, won: 0, lost: 0, station: "craps", color: "#1a8f4a" },
  { id: "elise", name: "Elise Ward", bank: 150, start: 150, won: 0, lost: 0, station: "roulette", color: "#d4a017" },
];

type GameState = {
  phase: GamePhase;
  view: FloorView;
  possessed: string | null;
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
  feedback: { kind: FeedbackKind; message: string; until: number } | null;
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
  overrideUnlocked: boolean;
  citations: number;
  finesPaid: number;
  inspector: InspectorState;
  calibrateOpen: boolean;
  licensePulled: boolean;

  banditSpin: Record<"slotA" | "slotB", { gen: number; faces: [string, string, string] }>;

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
  openFloor: () => void;
  possess: (id: string) => void;
  popOut: () => void;
  settle: (patronId: string, delta: number, label: string) => void;
  playSlots: () => void;
  playCraps: (kind: "pass" | "any7" | "field") => void;
  playRoulette: (bet: RouletteBet) => void;
  kickBandit: (station: "slotA" | "slotB", faces: [string, string, string]) => void;
  tickAi: (dt: number) => void;
  tickInspector: (now: number) => void;
  closeNight: () => void;
  addTicker: (text: string, amount: number) => void;
  flash: (kind: FeedbackKind, message: string, ms?: number) => void;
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

function idleBandit(): Record<"slotA" | "slotB", { gen: number; faces: [string, string, string] }> {
  return {
    slotA: { gen: 0, faces: ["🍒", "🍋", "7"] },
    slotB: { gen: 0, faces: ["7", "▬", "🍒"] },
  };
}

function nextVisitDelay() {
  return 18_000 + Math.random() * 16_000;
}

export const useGameStore = create<GameState>((set, get) => ({
  phase: "menu",
  view: "floor",
  possessed: null,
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
  overrideUnlocked: false,
  citations: 0,
  finesPaid: 0,
  inspector: idleInspector(),
  calibrateOpen: false,
  licensePulled: false,
  banditSpin: idleBandit(),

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

  openFloor: () => {
    aiClock = 0;
    const now = performance.now();
    set({
      phase: "playing",
      view: "floor",
      possessed: null,
      ended: false,
      endReason: null,
      startedAt: now,
      inspector: idleInspector(now + 14_000 + Math.random() * 10_000),
      calibrateOpen: false,
    });
  },

  possess: (id) => {
    const cur = get();
    if (cur.possessed === id && cur.view === "possess") return;
    const p = cur.patrons.find((x) => x.id === id);
    if (!p || p.bank <= 0) {
      get().addTicker("That seat is empty — busted out.", 0);
      return;
    }
    set({ view: "possess", possessed: id, lastPlay: null, calibrateOpen: false });
  },

  popOut: () => set({ view: "floor", possessed: null, lastPlay: null }),

  settle: (patronId, delta, label) => {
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
    const pos = st ? { x: st.pos[0], y: 1.4, z: st.pos[2] } : { x: 0, y: 1.4, z: 0 };
    if (delta > 0) {
      sfx.win(delta >= 40);
      addTrauma(0.28);
      addFlash(0.55);
      burst("confetti", pos, 22, "#d4a017");
      floatText(`+${fmtMoney(delta)}`, { ...pos, y: 1.75 }, "#3dcc8a");
    } else if (delta < 0) {
      sfx.lose();
      addTrauma(0.14);
      burst("smoke", pos, 10);
      floatText(fmtMoney(delta), { ...pos, y: 1.75 }, "#e24b5a");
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
    );
    if (patron && patron.bank <= 0) {
      get().addTicker(`${patron.name} is tapped.`, 0);
      if (get().possessed === patronId) get().popOut();
    }
  },

  playSlots: () => {
    const { possessed, patrons, nudge, stationRtp } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || p.bank < 10) return;
    sfx.lever();
    const r = spinSlots(nudge, stationRtp[p.station]);
    const delta = r.mult > 0 ? 10 * r.mult - 10 : -10;
    get().kickBandit(p.station === "slotB" ? "slotB" : "slotA", [
      r.reels[0].e,
      r.reels[1].e,
      r.reels[2].e,
    ]);
    set({
      lastPlay: {
        kind: "slots",
        text: r.mult
          ? `${r.reels.map((s) => s.e).join(" ")}  +${fmtMoney(10 * r.mult)}`
          : "House keeps the ten.",
        delta,
        reels: r.reels.map((s) => s.e),
      },
    });
    get().settle(p.id, delta, r.reels.map((s) => s.id).join("-"));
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
        text: `${r.d1} + ${r.d2} = ${r.sum} · ${r.note}`,
        delta,
        dice: [r.d1, r.d2],
      },
    });
    get().settle(p.id, delta, `dice ${r.d1}+${r.d2}=${r.sum}`);
  },

  playRoulette: (bet) => {
    const { possessed, patrons, leanGreen, stationRtp } = get();
    const p = patrons.find((x) => x.id === possessed);
    if (!p || p.bank < bet.stake) return;
    sfx.spin();
    const r = spinRoulette(leanGreen, bet, stationRtp.roulette);
    const delta = r.win ? r.win : -bet.stake;
    set({
      lastPlay: {
        kind: "roulette",
        text: r.win ? `Hits ${r.hit} · paid ${fmtMoney(r.win)}` : `${r.hit} ${r.color} · chip taken`,
        delta,
        wheel: r.hit,
        wheelColor: r.color,
      },
    });
    get().settle(p.id, delta, `roulette ${r.hit} ${r.color}`);
  },

  kickBandit: (station, faces) => {
    const cur = get().banditSpin[station];
    set({
      banditSpin: {
        ...get().banditSpin,
        [station]: { gen: cur.gen + 1, faces },
      },
    });
  },

  tickAi: (dt) => {
    if (get().phase !== "playing" || get().ended) return;
    aiClock += dt;
    if (aiClock < 2.4) return;
    aiClock = 0;
    const { patrons, possessed, stationRtp } = get();
    const pool = patrons.filter((p) => p.bank >= 10 && p.id !== possessed);
    if (!pool.length) return;
    const p = pool[Math.floor(Math.random() * pool.length)]!;
    const st = STATIONS[p.station];
    const rtp = stationRtp[p.station];
    if (st.kind === "slots") {
      const r = spinSlots(false, rtp);
      const station = p.station === "slotB" ? "slotB" : "slotA";
      get().kickBandit(station, [r.reels[0].e, r.reels[1].e, r.reels[2].e]);
      get().settle(p.id, r.mult ? 10 * r.mult - 10 : -10, "auto slot");
    } else if (st.kind === "craps") {
      const r = throwCraps("pass", rtp);
      get().settle(p.id, Math.round(15 * r.mult), "auto craps");
    } else {
      const r = spinRoulette(false, {
        type: "redblack",
        value: Math.random() < 0.5 ? "red" : "black",
        stake: 10,
      }, rtp);
      get().settle(p.id, r.win ? r.win : -10, "auto roulette");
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
      const heat = meterHeat(get().stationRtp);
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
    set({ ended: true, endReason: "last-call", phase: "paused", view: "floor", possessed: null });
  },

  addTicker: (text, amount) => {
    const id = `t-${++tickerId}`;
    const event: TickerEvent = { id, text, amount, at: Date.now() };
    set((st) => ({ ticker: [event, ...st.ticker].slice(0, 24) }));
  },

  flash: (kind, message, ms = 1500) => {
    set({ feedback: { kind, message, until: performance.now() + ms } });
  },

  resetSession: () => {
    aiClock = 0;
    set({
      phase: "menu",
      view: "floor",
      possessed: null,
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
      overrideUnlocked: false,
      citations: 0,
      finesPaid: 0,
      inspector: idleInspector(),
      calibrateOpen: false,
      licensePulled: false,
      banditSpin: idleBandit(),
    });
  },
}));

export { BILLS, DAY_MS, NUT, STATIONS, fmtMoney };
export type { StationId };
