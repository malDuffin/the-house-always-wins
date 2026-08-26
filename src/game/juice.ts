/** Presentation-only feedback: shake, particles, SFX — never affects sim outcomes */

export type ParticleKind = "confetti" | "spark" | "coin" | "dust" | "smoke";

export type ParticleBurst = {
  id: number;
  kind: ParticleKind;
  x: number;
  y: number;
  z: number;
  count: number;
  color?: string;
  at: number;
  life: number;
};

export type Floater = {
  id: number;
  text: string;
  x: number;
  y: number;
  z: number;
  color: string;
  at: number;
  life: number;
};

type JuiceState = {
  trauma: number;
  punch: number;
  particles: ParticleBurst[];
  floaters: Floater[];
  flash: number; // 0..1 white/gold flash
  reducedMotion: boolean;
};

let idSeq = 0;
const state: JuiceState = {
  trauma: 0,
  punch: 0,
  particles: [],
  floaters: [],
  flash: 0,
  reducedMotion: false,
};

let audioCtx: AudioContext | null = null;

export function initJuice() {
  if (typeof window === "undefined") return;
  state.reducedMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
}

export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!audioCtx) audioCtx = new AudioContext();
  if (audioCtx.state === "suspended") void audioCtx.resume();
}

export function getJuice() {
  return state;
}

export function addTrauma(amount: number) {
  if (state.reducedMotion) {
    state.trauma = Math.min(0.25, state.trauma + amount * 0.25);
    return;
  }
  state.trauma = Math.min(1, state.trauma + amount);
}

export function addPunch(amount = 0.35) {
  if (state.reducedMotion) return;
  state.punch = Math.min(1, state.punch + amount);
}

export function addFlash(amount = 0.6) {
  state.flash = Math.min(1, Math.max(state.flash, amount));
}

export function burst(
  kind: ParticleKind,
  pos: { x: number; y: number; z: number },
  count = 24,
  color?: string,
) {
  if (state.reducedMotion) count = Math.min(count, 8);
  state.particles.push({
    id: ++idSeq,
    kind,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    count,
    color,
    at: performance.now(),
    life: kind === "confetti" ? 1600 : kind === "coin" ? 1400 : 900,
  });
  // cap
  if (state.particles.length > 12) state.particles.shift();
}

export function floatText(
  text: string,
  pos: { x: number; y: number; z: number },
  color = "#d4a017",
) {
  state.floaters.push({
    id: ++idSeq,
    text,
    x: pos.x,
    y: pos.y,
    z: pos.z,
    color,
    at: performance.now(),
    life: 1400,
  });
  if (state.floaters.length > 10) state.floaters.shift();
}

export function tickJuice(dt: number) {
  const decay = state.reducedMotion ? 4 : 2.2;
  state.trauma = Math.max(0, state.trauma - decay * dt);
  state.punch = Math.max(0, state.punch - 3.5 * dt);
  state.flash = Math.max(0, state.flash - 2.8 * dt);
  const now = performance.now();
  state.particles = state.particles.filter((p) => now - p.at < p.life);
  state.floaters = state.floaters.filter((f) => now - f.at < f.life);
}

/** trauma² shake offset */
export function shakeOffset(t: number): { x: number; y: number; z: number; roll: number } {
  const s = state.trauma * state.trauma;
  if (s < 0.001) return { x: 0, y: 0, z: 0, roll: 0 };
  const n1 = Math.sin(t * 37.1) * Math.cos(t * 23.7);
  const n2 = Math.sin(t * 41.3 + 1.7) * Math.cos(t * 19.2);
  const n3 = Math.sin(t * 29.9 + 0.4);
  return {
    x: n1 * 0.06 * s,
    y: n2 * 0.04 * s,
    z: n3 * 0.03 * s,
    roll: n1 * 0.03 * s,
  };
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  gain = 0.08,
  when = 0,
) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + when;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur: number, gain = 0.05) {
  if (!audioCtx) return;
  const n = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const g = audioCtx.createGain();
  const f = audioCtx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1200;
  g.gain.value = gain;
  src.connect(f);
  f.connect(g);
  g.connect(audioCtx.destination);
  src.start();
}

export const sfx = {
  lever() {
    unlockAudio();
    tone(180, 0.08, "square", 0.05);
    tone(90, 0.18, "sawtooth", 0.04, 0.05);
    noiseBurst(0.12, 0.04);
  },
  spin() {
    unlockAudio();
    for (let i = 0; i < 6; i++) {
      tone(220 + i * 40, 0.06, "triangle", 0.03, i * 0.05);
    }
  },
  win(big = false) {
    unlockAudio();
    const base = big ? 440 : 330;
    tone(base, 0.12, "sine", 0.07);
    tone(base * 1.25, 0.14, "sine", 0.06, 0.08);
    tone(base * 1.5, 0.2, "triangle", 0.05, 0.16);
    if (big) tone(base * 2, 0.25, "sine", 0.04, 0.22);
  },
  lose() {
    unlockAudio();
    tone(220, 0.15, "sawtooth", 0.04);
    tone(140, 0.22, "triangle", 0.05, 0.08);
  },
  dice() {
    unlockAudio();
    noiseBurst(0.08, 0.06);
    tone(500, 0.05, "square", 0.03);
    tone(280, 0.1, "triangle", 0.04, 0.04);
  },
  chip() {
    unlockAudio();
    tone(880, 0.04, "sine", 0.035);
    tone(1200, 0.05, "triangle", 0.025, 0.03);
  },
  rake() {
    unlockAudio();
    noiseBurst(0.15, 0.035);
    tone(160, 0.12, "sawtooth", 0.03);
  },
  click() {
    unlockAudio();
    tone(640, 0.03, "square", 0.025);
  },
  caught() {
    unlockAudio();
    tone(160, 0.18, "sawtooth", 0.07);
    tone(90, 0.28, "square", 0.05, 0.08);
    tone(70, 0.4, "triangle", 0.06, 0.18);
    noiseBurst(0.22, 0.05);
  },
};

export function juiceWin(amount: number, pos = { x: 0.2, y: 1.1, z: 0.1 }) {
  const big = amount >= 50;
  addTrauma(big ? 0.75 : 0.45);
  addPunch(big ? 0.55 : 0.3);
  addFlash(big ? 0.85 : 0.5);
  burst("confetti", pos, big ? 48 : 28, "#d4a017");
  burst("coin", { x: pos.x, y: pos.y + 0.15, z: pos.z }, big ? 18 : 10, "#e0b020");
  burst("spark", pos, 20, "#fff4c0");
  floatText(`+$${amount}`, { x: pos.x, y: pos.y + 0.25, z: pos.z }, "#e0b020");
  sfx.win(big);
}

export function juiceLoss(amount: number, pos = { x: 0.2, y: 1.1, z: 0.1 }) {
  addTrauma(0.28);
  addFlash(0.2);
  burst("smoke", pos, 12, "#664455");
  floatText(`−$${amount}`, { x: pos.x, y: pos.y + 0.2, z: pos.z }, "#e04060");
  sfx.lose();
}

export function juiceSlotSpin() {
  addTrauma(0.15);
  sfx.lever();
  sfx.spin();
}

export function juiceDiceThrow() {
  addTrauma(0.25);
  addPunch(0.2);
  burst("dust", { x: -0.2, y: 0.95, z: 0.15 }, 16, "#c8b898");
  sfx.dice();
}

export function juiceRake() {
  addTrauma(0.12);
  burst("spark", { x: 0.4, y: 0.95, z: 0.2 }, 10, "#d4a017");
  sfx.rake();
  sfx.chip();
}
