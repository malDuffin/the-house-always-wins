export type BootStepId =
  | "doc"
  | "hydrate"
  | "shell"
  | "glkit"
  | "context"
  | "floor"
  | "ready";

export type BootStepState = "idle" | "run" | "ok" | "fail";
export type BootLevel = "info" | "ok" | "warn" | "fail";

export const BOOT_STEPS: { id: BootStepId; label: string }[] = [
  { id: "doc", label: "Pit document" },
  { id: "hydrate", label: "Hydrate the cage" },
  { id: "shell", label: "Manager shell" },
  { id: "glkit", label: "Three.js + WebGL kit" },
  { id: "context", label: "GPU context" },
  { id: "floor", label: "Tables, lamps, patrons" },
  { id: "ready", label: "Doors unlocked" },
];

export type BootLine = {
  t: number;
  text: string;
  level: BootLevel;
};

type StepSnap = { state: BootStepState; detail: string };

export type BootSnap = {
  steps: Record<BootStepId, StepSnap>;
  log: BootLine[];
  startedAt: number;
  pct: number;
  blocking: boolean;
};

const WEIGHT: Record<BootStepId, number> = {
  doc: 8,
  hydrate: 10,
  shell: 18,
  glkit: 42,
  context: 14,
  floor: 6,
  ready: 2,
};

function blankSteps(): Record<BootStepId, StepSnap> {
  return {
    doc: { state: "run", detail: "HTML in" },
    hydrate: { state: "idle", detail: "" },
    shell: { state: "idle", detail: "" },
    glkit: { state: "idle", detail: "" },
    context: { state: "idle", detail: "" },
    floor: { state: "idle", detail: "" },
    ready: { state: "idle", detail: "" },
  };
}

const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();

let snap: BootSnap = {
  steps: blankSteps(),
  log: [{ t: 0, text: "Night shift — opening the cage", level: "info" }],
  startedAt: t0,
  pct: 2,
  blocking: true,
};

const listeners = new Set<() => void>();

function emit() {
  let acc = 0;
  let total = 0;
  for (const id of Object.keys(WEIGHT) as BootStepId[]) {
    total += WEIGHT[id];
    const st = snap.steps[id].state;
    if (st === "ok") acc += WEIGHT[id];
    else if (st === "run") acc += WEIGHT[id] * 0.45;
    else if (st === "fail") acc += WEIGHT[id] * 0.2;
  }
  snap = { ...snap, pct: Math.min(99, Math.round((acc / total) * 100)) };
  listeners.forEach((l) => l());
}

function ms() {
  return Math.max(0, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - snap.startedAt));
}

export function bootLog(text: string, level: BootLevel = "info") {
  snap = {
    ...snap,
    log: [...snap.log, { t: ms(), text, level }].slice(-40),
  };
  emit();
}

export function bootRun(id: BootStepId, detail = "") {
  snap = {
    ...snap,
    steps: { ...snap.steps, [id]: { state: "run", detail } },
  };
  bootLog(detail || BOOT_STEPS.find((s) => s.id === id)!.label, "info");
}

export function bootOk(id: BootStepId, detail = "") {
  snap = {
    ...snap,
    steps: { ...snap.steps, [id]: { state: "ok", detail } },
  };
  if (id === "ready" || id === "context") {
    const allCore = (["doc", "hydrate", "shell", "glkit", "context"] as BootStepId[]).every(
      (k) => snap.steps[k].state === "ok" || snap.steps[k].state === "fail",
    );
    if (allCore) snap = { ...snap, blocking: false };
  }
  if (id === "ready") snap = { ...snap, pct: 100, blocking: false };
  bootLog(detail || `${BOOT_STEPS.find((s) => s.id === id)!.label} · ok`, "ok");
}

export function bootFail(id: BootStepId, detail: string) {
  snap = {
    ...snap,
    steps: { ...snap.steps, [id]: { state: "fail", detail } },
    blocking: id === "shell" ? snap.blocking : false,
  };
  bootLog(detail, "fail");
}

export function bootUnblock() {
  snap = { ...snap, blocking: false };
  emit();
}

export function getBoot(): BootSnap {
  return snap;
}

export function subscribeBoot(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
