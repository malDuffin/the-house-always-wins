/** Realistic house-edge tables. Influence is a nudge, never a lock. */

export const BILLS = { rent: 420, wages: 280, utilities: 90, insurance: 40 } as const;
export const NUT = Object.values(BILLS).reduce((a, b) => a + b, 0);
export const OPENING_FLOAT = 2000;
export const DAY_MS = 180_000;
export const OPEN_HOUR = 20;
export const MAX_CITATIONS = 3;

export const SLOT_SYMS = [
  { id: "cherry", e: "🍒", w: 8, pay3: 4, pay2: 1 },
  { id: "lemon", e: "🍋", w: 7, pay3: 5, pay2: 0 },
  { id: "bar", e: "▬", w: 5, pay3: 10, pay2: 0 },
  { id: "seven", e: "7", w: 3, pay3: 25, pay2: 0 },
  { id: "diamond", e: "◆", w: 2, pay3: 80, pay2: 0 },
] as const;

export type SlotSym = (typeof SLOT_SYMS)[number];

const SLOT_BAG: SlotSym[] = SLOT_SYMS.flatMap((s) =>
  Array.from({ length: s.w }, () => s),
);

export const RED = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);
export const WHEEL = [
  "0",
  "00",
  ...Array.from({ length: 36 }, (_, i) => String(i + 1)),
];

export type StationId = "slotA" | "slotB" | "craps" | "roulette";
export type StationKind = "slots" | "craps" | "roulette";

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
    if (gap > 0) heat += gap * (id.startsWith("slot") ? 1 : 1.2);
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
  }
> = {
  slotA: {
    kind: "slots",
    title: "Bandit One",
    pos: [-3.2, 0, -1.4],
    edge: "8% house · RTP 92%",
  },
  slotB: {
    kind: "slots",
    title: "Bandit Two",
    pos: [-3.2, 0, 0.6],
    edge: "8% house · RTP 92%",
  },
  craps: {
    kind: "craps",
    title: "Craps table",
    pos: [0.4, 0, 1.7],
    edge: "Pass 1.41% · Any-7 16.67%",
  },
  roulette: {
    kind: "roulette",
    title: "American roulette",
    pos: [2.7, 0, -0.7],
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

function missSlot(avoid: string): SlotSym {
  const bag = SLOT_BAG.filter(
    (s) => s.id !== avoid && s.id !== "diamond" && s.id !== "seven",
  );
  return pick(bag.length ? bag : SLOT_BAG);
}

/**
 * Land slots, natural bag ≈ 92% RTP. Target RTP steals or gifts wins.
 * Nudge is an extra ~18% chance to bump a premium off the line — not a lock.
 */
export function spinSlots(nudge: boolean, rtp = 92) {
  let a = pick(SLOT_BAG);
  let b = pick(SLOT_BAG);
  let c = pick(SLOT_BAG);
  if (nudge && Math.random() < 0.18) c = missSlot(a.id);

  const steal = Math.max(0, Math.min(0.92, (92 - rtp) / 92));
  const gift = Math.max(0, Math.min(0.45, (rtp - 92) / 18));
  const lined =
    (a.id === b.id && b.id === c.id) ||
    a.id === b.id ||
    (a.id === "cherry" && b.id === "cherry");
  if (lined && steal > 0 && Math.random() < steal) c = missSlot(a.id);
  if (!lined && gift > 0 && Math.random() < gift) {
    a = SLOT_SYMS[0];
    b = SLOT_SYMS[0];
    c = missSlot("cherry");
  }

  let pay = 0;
  if (a.id === b.id && b.id === c.id) pay = a.pay3;
  else if (a.id === b.id) pay = a.pay2;
  else if (a.id === "cherry" && b.id === "cherry") pay = 2;
  return { reels: [a, b, c] as [SlotSym, SlotSym, SlotSym], mult: pay };
}

export type RouletteBet =
  | { type: "redblack"; value: "red" | "black"; stake: number }
  | { type: "five"; stake: number }
  | { type: "green"; stake: number };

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
  } else if (bet.type === "green" && (hit === "0" || hit === "00")) {
    win = bet.stake * 17;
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
