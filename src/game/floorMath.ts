/** Realistic house-edge tables. Influence is a nudge, never a lock. */

export const BILLS = { rent: 420, wages: 280, utilities: 90, insurance: 40 } as const;
export const NUT = Object.values(BILLS).reduce((a, b) => a + b, 0);
export const OPENING_FLOAT = 2000;
export const DAY_MS = 180_000;
export const OPEN_HOUR = 20;
export const MAX_CITATIONS = 3;
export const MIN_CAGE = 300;
export const BANK_ASK = 800;
export const SHARK_ASK = 1200;
export const BANK_RATE = 0.12;
export const SHARK_RATE = 0.5;

export function bankOdds(credit: number, citations: number, bankDebt: number, nightsShort: number) {
  let p = 0.18 + (credit / 100) * 0.62;
  p -= citations * 0.14;
  p -= nightsShort * 0.1;
  if (bankDebt > 0) p -= 0.22;
  return Math.max(0.06, Math.min(0.82, p));
}

export function accrueDebt(amount: number, rate: number) {
  return Math.round(amount * (1 + rate));
}

export const WASH_DROP = 1400;
export const WASH_DROP_TRAPPED = 1800;
export const WASH_CUT = 0.08;
export const WASH_CUT_TRAPPED = 0.03;
export const GHOST_PAY = 190;
export const GHOST_PAY_TRAPPED = 310;
export const HOSPITAL_BILL = 620;
export const GHOST_NAME = "Cousin Nicky";

export type WashState = "none" | "running" | "trapped";

export function washHeat(wash: WashState) {
  if (wash === "trapped") return 14;
  if (wash === "running") return 8;
  return 0;
}

export function ghostWage(wash: WashState) {
  if (wash === "trapped") return GHOST_PAY_TRAPPED;
  if (wash === "running") return GHOST_PAY;
  return 0;
}

export const SLOT_SYMS = [
  { id: "cherry", e: "🍒", w: 8, pay3: 4, pay2: 1 },
  { id: "lemon", e: "🍋", w: 7, pay3: 5, pay2: 0 },
  { id: "orange", e: "🍊", w: 6, pay3: 6, pay2: 0 },
  { id: "grape", e: "🍇", w: 5, pay3: 8, pay2: 0 },
  { id: "bell", e: "🔔", w: 4, pay3: 12, pay2: 0 },
  { id: "bar", e: "▬", w: 5, pay3: 10, pay2: 0 },
  { id: "seven", e: "7", w: 3, pay3: 25, pay2: 0 },
  { id: "star", e: "★", w: 3, pay3: 18, pay2: 0 },
  { id: "luck", e: "∩", w: 4, pay3: 7, pay2: 0 },
  { id: "diamond", e: "◆", w: 2, pay3: 80, pay2: 0 },
] as const;

export type SlotSym = (typeof SLOT_SYMS)[number];

/** Painted stops on a bandit drum. Length is the machine's reel-stop setting. */
export const REEL_ART = [
  { id: "cherry", e: "🍒", label: "CHERRY", bg: "#3a1014", fg: "#e24b5a" },
  { id: "lemon", e: "🍋", label: "LEMON", bg: "#3a3008", fg: "#f0d24a" },
  { id: "orange", e: "🍊", label: "ORANGE", bg: "#3a1c08", fg: "#f08a2a" },
  { id: "grape", e: "🍇", label: "GRAPE", bg: "#24103a", fg: "#a85ad4" },
  { id: "bell", e: "🔔", label: "BELL", bg: "#3a2808", fg: "#e8c547" },
  { id: "bar", e: "▬", label: "BAR", bg: "#1a120c", fg: "#d4a017" },
  { id: "seven", e: "7", label: "SEVEN", bg: "#1a0808", fg: "#c41e3a" },
  { id: "diamond", e: "◆", label: "GEM", bg: "#081828", fg: "#7ec8ff" },
  { id: "star", e: "★", label: "STAR", bg: "#2a2008", fg: "#ffe08a" },
  { id: "luck", e: "∩", label: "LUCK", bg: "#082018", fg: "#3dcc8a" },
] as const;

export type ReelArt = (typeof REEL_ART)[number];

/**
 * Liberty Bell was 3×10. Mills Silent (1931) made 20 stops the mechanical
 * norm; early machines were 10-stop with dummy prints. Classic steppers sit
 * on 20–22 physical stops, 5–12 distinct icons. Video 5-reelers use 30–40+
 * virtual stops — we cap the visible drum at 24 so the faces stay readable.
 */
export const BANDIT_RANGE = {
  reels: { min: 3, max: 5, typicalOld: 3, typicalNew: 5 },
  stops: { min: 8, max: 24, typicalOld: 20, typicalNew: 22 },
  kinds: { min: 5, max: REEL_ART.length, typicalOld: 5, typicalNew: 8 },
} as const;

export type BanditSpec = {
  reels: number;
  stops: number;
  kinds: number;
};

export function defaultBanditSpec(): BanditSpec {
  return { reels: 3, stops: 10, kinds: 5 };
}

export function defaultBanditMap(): Record<"slotA" | "slotB", BanditSpec> {
  return { slotA: defaultBanditSpec(), slotB: { reels: 3, stops: 20, kinds: 8 } };
}

export function clampBanditSpec(raw: Partial<BanditSpec>): BanditSpec {
  const r = BANDIT_RANGE;
  return {
    reels: Math.max(r.reels.min, Math.min(r.reels.max, Math.round(raw.reels ?? 3))),
    stops: Math.max(r.stops.min, Math.min(r.stops.max, Math.round(raw.stops ?? 10))),
    kinds: Math.max(r.kinds.min, Math.min(r.kinds.max, Math.round(raw.kinds ?? 5))),
  };
}

export function banditPanels(spec: BanditSpec) {
  return spec.reels * spec.stops;
}

export function defaultStopMap(): Record<"slotA" | "slotB", number> {
  const m = defaultBanditMap();
  return { slotA: m.slotA.stops, slotB: m.slotB.stops };
}

export function clampStops(n: number) {
  return Math.max(BANDIT_RANGE.stops.min, Math.min(BANDIT_RANGE.stops.max, Math.round(n)));
}

export function reelPool(kinds: number): ReelArt[] {
  const n = Math.max(BANDIT_RANGE.kinds.min, Math.min(BANDIT_RANGE.kinds.max, Math.round(kinds)));
  return REEL_ART.slice(0, n) as unknown as ReelArt[];
}

export function reelStrip(stops: number, kinds: number = REEL_ART.length): ReelArt[] {
  const pool = reelPool(kinds);
  const n = clampStops(stops);
  return Array.from({ length: n }, (_, i) => pool[i % pool.length]!);
}

export const RED = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);
export const WHEEL = [
  "0",
  "00",
  ...Array.from({ length: 36 }, (_, i) => String(i + 1)),
];

/** American wheel order, clockwise from 0. */
export const WHEEL_ORDER = [
  "0", "28", "9", "26", "30", "11", "7", "20", "32", "17", "5", "22", "34", "15", "3", "24",
  "36", "13", "1", "00", "27", "10", "25", "29", "12", "8", "19", "31", "18", "6", "21", "33",
  "16", "4", "23", "35", "14", "2",
] as const;

export type StationId = "slotA" | "slotB" | "poker" | "craps" | "roulette";
export type StationKind = "slots" | "poker" | "craps" | "roulette";

export type RtpSpec = {
  defaultRtp: number;
  legalMin: number;
  legalMax: number;
  hardFloor: number;
  published: string;
};

/** Gaming Control Board floors for this jurisdiction. */
export const RTP_SPEC: Record<StationId, RtpSpec> = {
  slotA: {
    defaultRtp: 92,
    legalMin: 80,
    legalMax: 98,
    hardFloor: 50,
    published: "Class III slot · Board floor 80% RTP",
  },
  slotB: {
    defaultRtp: 92,
    legalMin: 80,
    legalMax: 98,
    hardFloor: 50,
    published: "Class III slot · Board floor 80% RTP",
  },
  poker: {
    defaultRtp: 96.5,
    legalMin: 83,
    legalMax: 99.5,
    hardFloor: 55,
    published: "Jacks or Better 9/6 · Board floor 83% RTP",
  },
  craps: {
    defaultRtp: 98.6,
    legalMin: 97,
    legalMax: 98.6,
    hardFloor: 72,
    published: "Pass line must stay near 1.41% house",
  },
  roulette: {
    defaultRtp: 94.7,
    legalMin: 90,
    legalMax: 94.7,
    hardFloor: 70,
    published: "American wheel 5.26% · lean to 90% is a warning",
  },
};

export function defaultRtpMap(): Record<StationId, number> {
  return {
    slotA: RTP_SPEC.slotA.defaultRtp,
    slotB: RTP_SPEC.slotB.defaultRtp,
    poker: RTP_SPEC.poker.defaultRtp,
    craps: RTP_SPEC.craps.defaultRtp,
    roulette: RTP_SPEC.roulette.defaultRtp,
  };
}

export function holdPct(rtp: number) {
  return Math.max(0, Math.round((100 - rtp) * 10) / 10);
}

export function isIllegalRtp(id: StationId, rtp: number) {
  return rtp + 0.05 < RTP_SPEC[id].legalMin;
}

export function meterHeat(rtps: Record<StationId, number>) {
  let heat = 0;
  (Object.keys(RTP_SPEC) as StationId[]).forEach((id) => {
    const gap = RTP_SPEC[id].legalMin - rtps[id];
    if (gap > 0) heat += gap * (id === "craps" || id === "roulette" ? 1.2 : 1);
  });
  return heat;
}

/** Chance the Board actually catches an illegal meter this walkthrough. */
export function catchChance(heat: number) {
  if (heat <= 0) return 0;
  return Math.min(0.9, 0.14 + heat * 0.02);
}

export function clampRtp(id: StationId, rtp: number, allowIllegal: boolean) {
  const spec = RTP_SPEC[id];
  const lo = allowIllegal ? spec.hardFloor : spec.legalMin;
  const v = Math.round(rtp * 10) / 10;
  return Math.max(lo, Math.min(spec.legalMax, v));
}

export function edgeCopy(id: StationId, rtp: number) {
  const hold = holdPct(rtp);
  const hot = isIllegalRtp(id, rtp);
  if (RTP_SPEC[id].defaultRtp === rtp && !hot) return STATIONS[id].edge;
  return `${rtp.toFixed(1)}% RTP · ${hold}% hold${hot ? " · ILLEGAL" : ""}`;
}

export const STATIONS: Record<
  StationId,
  {
    kind: StationKind;
    title: string;
    pos: [number, number, number];
    edge: string;
    reelStops?: number;
  }
> = {
  slotA: {
    kind: "slots",
    title: "Bandit One",
    pos: [-4.4, 0, -2.8],
    edge: "8% house · RTP 92%",
    reelStops: 10,
  },
  slotB: {
    kind: "slots",
    title: "Bandit Two",
    pos: [-4.4, 0, 1.6],
    edge: "8% house · RTP 92%",
    reelStops: 10,
  },
  poker: {
    kind: "poker",
    title: "Poker",
    pos: [4.2, 0, 2.6],
    edge: "Jacks or Better 9/6 · 3.5% house",
  },
  craps: {
    kind: "craps",
    title: "Craps table",
    pos: [0.2, 0, 2.4],
    edge: "Pass 1.41% · Any-7 16.67%",
  },
  roulette: {
    kind: "roulette",
    title: "American roulette",
    pos: [3.6, 0, -1.6],
    edge: "38 pockets · 5.26% house",
  },
};

export function fmtMoney(n: number) {
  const s = Math.abs(Math.round(n)).toLocaleString();
  return (n < 0 ? "-$" : "$") + s;
}

function pick<T>(bag: readonly T[]): T {
  return bag[Math.floor(Math.random() * bag.length)]!;
}

/**
 * Land slots, natural bag ≈ 92% RTP. Target RTP steals or gifts wins.
 * Nudge is an extra ~18% chance to bump a premium off the line — not a lock.
 */
export function spinSlots(nudge: boolean, rtp = 92, spec: BanditSpec = defaultBanditSpec()) {
  const strip = reelStrip(spec.stops, spec.kinds);
  const pool = reelPool(spec.kinds);
  const cheap = pool.filter((s) => s.id !== "diamond" && s.id !== "seven");
  const bump = () => pick(cheap.length ? cheap : pool);
  const land = Array.from({ length: spec.reels }, () => pick(strip));

  if (nudge && land.length >= 3 && Math.random() < 0.18) land[land.length - 1] = bump();

  const steal = Math.max(0, Math.min(0.92, (92 - rtp) / 92));
  const gift = Math.max(0, Math.min(0.45, (rtp - 92) / 18));
  const run = leftRunIds(land.map((s) => s.id));
  const lined = run >= 2 || (land[0]?.id === "cherry" && land[1]?.id === "cherry");
  if (lined && steal > 0 && Math.random() < steal && land.length) land[land.length - 1] = bump();
  if (!lined && gift > 0 && Math.random() < gift && land.length >= 2) {
    land[0] = pool[0]!;
    land[1] = pool[0]!;
    if (land[2]) land[2] = bump();
  }

  return { reels: land, mult: payFromIds(land.map((s) => s.id)) };
}

function leftRunIds(ids: string[]) {
  if (!ids[0]) return 0;
  let n = 1;
  for (let i = 1; i < ids.length; i++) {
    if (ids[i] !== ids[0]) break;
    n++;
  }
  return n;
}

function payFromIds(ids: string[]) {
  const a = ids[0];
  if (!a) return 0;
  const run = leftRunIds(ids);
  const sym = SLOT_SYMS.find((s) => s.id === a);
  const pay3 = sym?.pay3 ?? 8;
  const pay2 = sym?.pay2 ?? 0;
  if (run >= 5) return pay3 * 4;
  if (run >= 4) return pay3 * 2;
  if (run >= 3) return pay3;
  if (run >= 2) return pay2;
  if (a === "cherry" && ids[1] === "cherry") return 2;
  return 0;
}

export function payFromFaces(faces: string[]) {
  const idOf = (e: string) =>
    SLOT_SYMS.find((s) => s.e === e || s.id === e)?.id ??
    REEL_ART.find((s) => s.e === e || s.id === e || s.label === e)?.id;
  return payFromIds(faces.map((f) => idOf(f) ?? ""));
}

export function nextReelFace(face: string, stops: number, kinds: number = REEL_ART.length) {
  const strip = reelStrip(stops, kinds);
  const i = Math.max(0, strip.findIndex((s) => s.e === face || s.id === face || s.label === face));
  return strip[(i + 1) % strip.length]!.e;
}

export type RouletteBet =
  | { type: "redblack"; value: "red" | "black"; stake: number }
  | { type: "five"; stake: number }
  | { type: "green"; value: "0" | "00"; stake: number };

export function spinRoulette(leanGreen: boolean, bet: RouletteBet, rtp = 94.7) {
  let pockets = WHEEL.slice();
  const target = Math.max(0.55, rtp / 100);
  const extra = Math.max(0, Math.round(36 / target - 38));
  for (let i = 0; i < extra; i++) pockets.push(i % 2 === 0 ? "0" : "00");
  if (leanGreen) pockets = pockets.concat(["0", "00", "0", "00", "1", "2", "3"]);
  const hit = pick(pockets);
  const n = hit === "0" || hit === "00" ? hit : Number(hit);
  let win = 0;
  if (bet.type === "redblack") {
    if (
      typeof n === "number" &&
      ((bet.value === "red" && RED.has(n)) ||
        (bet.value === "black" && !RED.has(n)))
    ) {
      win = bet.stake;
    }
  } else if (bet.type === "five" && ["0", "00", "1", "2", "3"].includes(hit)) {
    win = bet.stake * 6;
  } else if (bet.type === "green" && hit === bet.value) {
    win = bet.stake * 35;
  }
  const color =
    hit === "0" || hit === "00" ? "green" : RED.has(Number(n)) ? "red" : "black";
  return { hit, n, win, color };
}

export function throwCraps(betKind: "pass" | "any7" | "field", rtp = 98.6) {
  const d1 = 1 + Math.floor(Math.random() * 6);
  const d2 = 1 + Math.floor(Math.random() * 6);
  let sum = d1 + d2;
  const bias = Math.max(0, Math.min(1, (98.6 - rtp) / 28));
  if (bias > 0 && (sum === 7 || sum === 11) && Math.random() < bias * 0.62) {
    sum = pick([2, 3, 12]);
  }
  let mult = 0;
  let note = "";
  if (betKind === "any7") {
    if (sum === 7) {
      if (Math.random() < bias * 0.45) {
        mult = -1;
        note = "Any-seven… dealer palmed it";
      } else {
        mult = 4;
        note = "Any-seven hits";
      }
    } else {
      mult = -1;
      note = "No seven";
    }
  } else if (betKind === "field") {
    if ([3, 4, 9, 10, 11].includes(sum)) {
      mult = 1;
      note = "Field";
    } else if (sum === 2 || sum === 12) {
      mult = 2;
      note = "Field double";
    } else {
      mult = -1;
      note = "Field miss";
    }
  } else if (sum === 7 || sum === 11) {
    mult = 1;
    note = "Pass line winner";
  } else if (sum === 2 || sum === 3 || sum === 12) {
    mult = -1;
    note = "Craps — lose";
  } else {
    mult = -(0.4 + 0.6 * bias);
    note = `Point ${sum} · faded`;
  }
  return { d1, d2, sum, mult, note };
}

export const POKER_STAKE = 5;
export const SUIT_GLYPH = ["♥", "♦", "♣", "♠"] as const;
export const SUIT_RED = [true, true, false, false] as const;

export type PokerCard = { r: number; s: number };

export function rankGlyph(r: number) {
  if (r === 14) return "A";
  if (r === 13) return "K";
  if (r === 12) return "Q";
  if (r === 11) return "J";
  return String(r);
}

export function freshDeck(): PokerCard[] {
  const d: PokerCard[] = [];
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r, s });
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = d[i]!;
    d[i] = d[j]!;
    d[j] = a;
  }
  return d;
}

export function evaluatePoker(cards: PokerCard[]): { name: string; mult: number } {
  if (cards.length < 5) return { name: "GAME OVER", mult: 0 };
  const ranks = cards.map((c) => c.r).sort((a, b) => a - b);
  const flush = cards.every((c) => c.s === cards[0]!.s);
  const wheel =
    ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 4 && ranks[3] === 5 && ranks[4] === 14;
  const straight =
    wheel ||
    (new Set(ranks).size === 5 && ranks[4]! - ranks[0]! === 4);
  const royal = flush && straight && ranks.includes(10) && ranks.includes(14) && !wheel;
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const freq = [...counts.values()].sort((a, b) => b - a);
  const pairRanks = [...counts.entries()].filter(([, n]) => n === 2).map(([r]) => r);

  if (royal) return { name: "ROYAL FLUSH", mult: 800 };
  if (flush && straight) return { name: "STRAIGHT FLUSH", mult: 50 };
  if (freq[0] === 4) return { name: "4 OF A KIND", mult: 25 };
  if (freq[0] === 3 && freq[1] === 2) return { name: "FULL HOUSE", mult: 9 };
  if (flush) return { name: "FLUSH", mult: 6 };
  if (straight) return { name: "STRAIGHT", mult: 4 };
  if (freq[0] === 3) return { name: "3 OF A KIND", mult: 3 };
  if (freq[0] === 2 && freq[1] === 2) return { name: "TWO PAIR", mult: 2 };
  if (freq[0] === 2 && pairRanks.some((r) => r >= 11)) return { name: "JACKS OR BETTER", mult: 1 };
  return { name: "NOTHING", mult: 0 };
}

export function autoHold(cards: PokerCard[]): boolean[] {
  const held = [false, false, false, false, false];
  const ev = evaluatePoker(cards);
  if (ev.mult >= 2) return [true, true, true, true, true];
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(c.r, (counts.get(c.r) ?? 0) + 1);
  const pairRank = [...counts.entries()].find(([, n]) => n >= 2)?.[0];
  if (pairRank != null) {
    cards.forEach((c, i) => {
      if (c.r === pairRank) held[i] = true;
    });
    return held;
  }
  const suitCounts = [0, 0, 0, 0];
  cards.forEach((c) => {
    suitCounts[c.s] += 1;
  });
  const flushSuit = suitCounts.findIndex((n) => n >= 4);
  if (flushSuit >= 0) {
    cards.forEach((c, i) => {
      if (c.s === flushSuit) held[i] = true;
    });
    return held;
  }
  cards.forEach((c, i) => {
    if (c.r >= 11) held[i] = true;
  });
  return held;
}

export function drawPoker(cards: PokerCard[], held: boolean[], deck: PokerCard[]) {
  const next = cards.map((c) => c);
  const pile = deck.slice();
  for (let i = 0; i < 5; i++) {
    if (!held[i]) next[i] = pile.shift() ?? next[i]!;
  }
  return { cards: next, deck: pile };
}

export function rigPoker(cards: PokerCard[], rtp: number): PokerCard[] {
  const ev = evaluatePoker(cards);
  const steal = Math.max(0, Math.min(0.85, (96.5 - rtp) / 96.5));
  const gift = Math.max(0, Math.min(0.4, (rtp - 96.5) / 12));
  if (ev.mult > 0 && steal > 0 && Math.random() < steal) {
    const broken = cards.map((c) => ({ ...c }));
    broken[4] = { r: ((cards[4]!.r + 3) % 12) + 2, s: (cards[4]!.s + 1) % 4 };
    return broken;
  }
  if (ev.mult === 0 && gift > 0 && Math.random() < gift) {
    const g = cards.map((c) => ({ ...c }));
    g[1] = { ...g[0]! };
    return g;
  }
  return cards;
}

