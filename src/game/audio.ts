/** Procedural pit bed + machine SFX. Unlocks on first gesture. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let crowdSrc: AudioBufferSourceNode | null = null;
let crowdGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let musicOn = true;
let musicPlaying = false;
let nextBar = 0;
let schedId = 0;
let pitId = 0;

const BPM = 92;
const BEAT = 60 / BPM;

export function isMusicOn() {
  return musicOn;
}

export function setMusicOn(on: boolean) {
  musicOn = on;
  if (musicGain && ctx) {
    musicGain.gain.setTargetAtTime(on && musicPlaying ? 0.2 : 0.0001, ctx.currentTime, 0.08);
  }
  if (crowdGain && ctx) {
    crowdGain.gain.setTargetAtTime(on && musicPlaying ? 0.045 : 0.0001, ctx.currentTime, 0.12);
  }
}

export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  if (!master) {
    master = ctx.createGain();
    master.gain.value = 0.85;
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.0001;
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.72;
    musicGain.connect(master);
    sfxGain.connect(master);
    master.connect(ctx.destination);
  }
}

function ac() {
  unlockAudio();
  return ctx!;
}

function outSfx() {
  unlockAudio();
  return sfxGain!;
}

function noise() {
  const c = ac();
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.5;
    }
  }
  return noiseBuf;
}

function env(g: GainNode, t0: number, peak: number, attack: number, dur: number) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

function osc(
  freq: number,
  dur: number,
  type: OscillatorType,
  gain: number,
  when = 0,
  dest: AudioNode = outSfx(),
  slide?: number,
) {
  const c = ac();
  const t0 = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  env(g, t0, gain, 0.012, dur);
  o.connect(g);
  g.connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

function filteredNoise(
  dur: number,
  gain: number,
  freq: number,
  type: BiquadFilterType,
  when = 0,
  q = 1,
) {
  const c = ac();
  const t0 = c.currentTime + when;
  const src = c.createBufferSource();
  src.buffer = noise();
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t0);
  f.Q.value = q;
  const g = c.createGain();
  env(g, t0, gain, 0.008, dur);
  src.connect(f);
  f.connect(g);
  g.connect(outSfx());
  src.start(t0);
  src.stop(t0 + dur + 0.04);
}

function click(when: number, gain = 0.04, freq = 1600) {
  osc(freq, 0.035, "square", gain, when);
  osc(freq * 0.5, 0.05, "triangle", gain * 0.6, when);
}

function playBass(freq: number, t0: number, dur: number) {
  const c = ac();
  if (!musicGain) return;
  const o = c.createOscillator();
  const o2 = c.createOscillator();
  const g = c.createGain();
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(420, t0);
  o.type = "sine";
  o2.type = "triangle";
  o.frequency.setValueAtTime(freq, t0);
  o2.frequency.setValueAtTime(freq * 2, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  o2.connect(g);
  g.connect(f);
  f.connect(musicGain);
  o.start(t0);
  o2.start(t0);
  o.stop(t0 + dur + 0.02);
  o2.stop(t0 + dur + 0.02);
}

function playChord(freqs: number[], t0: number, dur: number) {
  const c = ac();
  if (!musicGain) return;
  for (const freq of freqs) {
    const o = c.createOscillator();
    const o2 = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o2.type = "triangle";
    o.frequency.setValueAtTime(freq, t0);
    o2.frequency.setValueAtTime(freq * 1.005, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.045, t0 + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    o2.connect(g);
    g.connect(musicGain);
    o.start(t0);
    o2.start(t0);
    o.stop(t0 + dur + 0.02);
    o2.stop(t0 + dur + 0.02);
  }
}

function hat(t0: number) {
  const c = ac();
  if (!musicGain) return;
  const src = c.createBufferSource();
  src.buffer = noise();
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 7000;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.028, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
  src.connect(f);
  f.connect(g);
  g.connect(musicGain);
  src.start(t0);
  src.stop(t0 + 0.08);
}

const BASS = [65.41, 82.41, 87.31, 98.0];
const CHORDS = [
  [261.63, 311.13, 392.0, 466.16],
  [349.23, 415.3, 523.25, 622.25],
  [392.0, 466.16, 587.33, 698.46],
  [196.0, 246.94, 293.66, 349.23],
];

function scheduleBar(t0: number) {
  BASS.forEach((f, i) => playBass(f, t0 + i * BEAT, BEAT * 0.88));
  const chord = CHORDS[Math.floor(t0 / (BEAT * 4)) % CHORDS.length]!;
  playChord(chord, t0, BEAT * 3.4);
  for (let i = 0; i < 8; i++) hat(t0 + i * (BEAT / 2));
}

function startCrowd() {
  const c = ac();
  if (!musicGain || crowdSrc) return;
  crowdGain = c.createGain();
  crowdGain.gain.value = musicOn ? 0.045 : 0.0001;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 380;
  f.Q.value = 0.6;
  crowdSrc = c.createBufferSource();
  crowdSrc.buffer = noise();
  crowdSrc.loop = true;
  crowdSrc.connect(f);
  f.connect(crowdGain);
  crowdGain.connect(musicGain);
  crowdSrc.start();
}

function stopCrowd() {
  try {
    crowdSrc?.stop();
  } catch {
    /* already */
  }
  crowdSrc = null;
}

function scheduleMusic() {
  if (!ctx || !musicPlaying) return;
  const now = ctx.currentTime;
  if (nextBar < now) nextBar = now + 0.05;
  while (nextBar < now + 1.4) {
    scheduleBar(nextBar);
    nextBar += 4 * BEAT;
  }
}

function pitAmbience() {
  if (!musicPlaying) return;
  const roll = Math.random();
  if (roll < 0.35) sfx.shuffle();
  else if (roll < 0.65) sfx.chip();
  else if (roll < 0.85) {
    osc(880, 0.08, "sine", 0.03);
    osc(1320, 0.1, "triangle", 0.02, 0.05);
  } else sfx.dice();
  pitId = window.setTimeout(pitAmbience, 7000 + Math.random() * 9000);
}

export function startFloorMusic() {
  unlockAudio();
  if (musicPlaying) return;
  musicPlaying = true;
  startCrowd();
  nextBar = ac().currentTime + 0.05;
  if (musicGain) {
    musicGain.gain.setTargetAtTime(musicOn ? 0.2 : 0.0001, ac().currentTime, 0.25);
  }
  scheduleMusic();
  schedId = window.setInterval(scheduleMusic, 220);
  pitId = window.setTimeout(pitAmbience, 4000);
}

export function stopFloorMusic() {
  musicPlaying = false;
  if (schedId) window.clearInterval(schedId);
  if (pitId) window.clearTimeout(pitId);
  schedId = 0;
  pitId = 0;
  if (musicGain && ctx) musicGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
  if (crowdGain && ctx) crowdGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
  window.setTimeout(stopCrowd, 400);
}

export const sfx = {
  lever() {
    unlockAudio();
    osc(90, 0.14, "sine", 0.09, 0, outSfx(), 55);
    osc(190, 0.07, "square", 0.045);
    filteredNoise(0.1, 0.07, 420, "lowpass", 0.02, 0.8);
    osc(240, 0.16, "triangle", 0.035, 0.08, outSfx(), 90);
    click(0.14, 0.05, 900);
  },
  reels() {
    unlockAudio();
    for (let i = 0; i < 28; i++) {
      const t = i * (0.04 + i * 0.0018);
      click(t, 0.028 * (1 - i / 34), 1400 + (i % 3) * 180);
    }
    filteredNoise(1.6, 0.028, 1800, "bandpass", 0, 0.7);
  },
  ding() {
    unlockAudio();
    osc(1318, 0.14, "sine", 0.07);
    osc(1976, 0.22, "sine", 0.045, 0.02);
    osc(880, 0.1, "triangle", 0.03);
  },
  spin() {
    this.wheel();
  },
  wheel() {
    unlockAudio();
    filteredNoise(2.2, 0.055, 900, "bandpass", 0, 2.2);
    osc(220, 2.1, "sawtooth", 0.02, 0, outSfx(), 90);
    let t = 0;
    let gap = 0.055;
    for (let i = 0; i < 26; i++) {
      click(t, 0.035 * (1 - i / 30), 2100 - i * 28);
      t += gap;
      gap += 0.012;
    }
    click(t + 0.05, 0.08, 380);
    osc(140, 0.18, "sine", 0.05, t + 0.04);
  },
  win(big = false, when = 0) {
    unlockAudio();
    const base = big ? 523.25 : 392;
    osc(base, 0.14, "sine", 0.07, when);
    osc(base * 1.25, 0.16, "sine", 0.055, when + 0.09);
    osc(base * 1.5, 0.22, "triangle", 0.045, when + 0.18);
    if (big) {
      osc(base * 2, 0.3, "sine", 0.04, when + 0.26);
      filteredNoise(0.25, 0.04, 2400, "highpass", when + 0.1);
    }
  },
  lose(when = 0) {
    unlockAudio();
    osc(196, 0.16, "sawtooth", 0.04, when, outSfx(), 110);
    osc(130, 0.24, "triangle", 0.045, when + 0.08);
  },
  dice() {
    unlockAudio();
    for (let i = 0; i < 6; i++) {
      filteredNoise(0.07, 0.055, 900 + i * 80, "bandpass", i * 0.055, 1.4);
    }
    osc(320, 0.06, "square", 0.04, 0.32);
    osc(180, 0.1, "sine", 0.05, 0.38);
    click(0.44, 0.06, 700);
  },
  shuffle() {
    unlockAudio();
    for (let i = 0; i < 10; i++) {
      filteredNoise(0.04, 0.05, 2200 + i * 90, "highpass", i * 0.032, 0.7);
    }
    filteredNoise(0.09, 0.06, 1400, "bandpass", 0.34, 1);
    click(0.36, 0.03, 1100);
  },
  chip() {
    unlockAudio();
    osc(980, 0.045, "sine", 0.04);
    osc(1480, 0.055, "triangle", 0.028, 0.03);
    click(0.05, 0.02, 2400);
  },
  rake() {
    unlockAudio();
    filteredNoise(0.18, 0.045, 700, "lowpass", 0, 0.8);
    osc(150, 0.14, "sawtooth", 0.03);
    this.chip();
  },
  click() {
    unlockAudio();
    click(0, 0.03, 720);
  },
  caught() {
    unlockAudio();
    osc(155, 0.2, "sawtooth", 0.07, 0, outSfx(), 80);
    osc(90, 0.3, "square", 0.05, 0.08);
    osc(70, 0.42, "triangle", 0.06, 0.18);
    filteredNoise(0.24, 0.06, 500, "lowpass", 0.05);
  },
};
