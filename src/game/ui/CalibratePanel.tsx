import { ShieldAlert, Unlock } from "lucide-react";
import {
  RTP_SPEC,
  STATIONS,
  type StationId,
  catchChance,
  holdPct,
  isIllegalRtp,
  meterHeat,
} from "@/game/floorMath";
import { unlockAudio } from "@/game/juice";
import { useGameStore } from "@/game/store";
import { GlassButton, GlassPanel } from "./LiquidGlass";

const ORDER: StationId[] = ["slotA", "slotB", "craps", "roulette"];

export function CalibratePanel() {
  const phase = useGameStore((s) => s.phase);
  const view = useGameStore((s) => s.view);
  const open = useGameStore((s) => s.calibrateOpen);
  const setOpen = useGameStore((s) => s.setCalibrateOpen);
  const ended = useGameStore((s) => s.ended);
  const stationRtp = useGameStore((s) => s.stationRtp);
  const setStationRtp = useGameStore((s) => s.setStationRtp);
  const overrideUnlocked = useGameStore((s) => s.overrideUnlocked);
  const setOverrideUnlocked = useGameStore((s) => s.setOverrideUnlocked);
  const citations = useGameStore((s) => s.citations);
  const inspector = useGameStore((s) => s.inspector);

  if (phase !== "playing" || view !== "floor" || ended) return null;
  if (!open) return null;

  const heat = meterHeat(stationRtp);
  const risk = Math.round(catchChance(heat) * 100);
  const incoming = inspector.phase === "arriving";

  return (
    <GlassPanel
      className="pointer-events-auto absolute z-30 w-[min(380px,calc(100vw-24px))] max-h-[min(72vh,560px)] overflow-y-auto p-4"
      style={{
        left: "max(12px, env(safe-area-inset-left))",
        bottom: "max(16px, env(safe-area-inset-bottom))",
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Tonight’s meters</p>
          <h2
            className="text-xl font-semibold"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Calibrate hold
          </h2>
        </div>
        <GlassButton className="!min-h-9 !px-3 !py-1.5 text-xs" onClick={() => setOpen(false)}>
          Close
        </GlassButton>
      </div>

      <p className="mt-1 mb-3 text-xs leading-relaxed text-muted">
        Set the guaranteed player return. Legal band is the Board floor. Go under it
        and the house keeps more — if a random walkthrough doesn’t catch the chip.
      </p>

      <label className="mb-3 flex items-start gap-2 rounded-xl bg-fg/5 px-3 py-2 text-xs">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={overrideUnlocked}
          onChange={(e) => {
            unlockAudio();
            setOverrideUnlocked(e.target.checked);
          }}
        />
        <span>
          <span className="flex items-center gap-1 font-medium text-fg">
            <Unlock className="size-3.5 text-primary" />
            Unlock Board floor
          </span>
          <span className="text-muted">
            Override is illegal. Inspections are random. Slam the slider back before
            they walk in and the meters will match the paperwork.
          </span>
        </span>
      </label>

      {incoming && (
        <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-accent/20 px-2.5 py-1.5 text-xs text-accent">
          <ShieldAlert className="size-3.5" />
          Sedan on the curb — set legal or eat the citation.
        </p>
      )}

      <div className="flex flex-col gap-3">
        {ORDER.map((id) => (
          <MeterRow
            key={id}
            id={id}
            rtp={stationRtp[id]}
            allowIllegal={overrideUnlocked}
            onChange={(v) => setStationRtp(id, v)}
          />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted">
        <span>
          Citations <b className="text-fg">{citations}/3</b>
        </span>
        <span>·</span>
        <span>
          Catch risk{" "}
          <b className={risk > 0 ? "text-accent" : "text-fg"}>{risk}%</b>
        </span>
        {heat > 0 && (
          <>
            <span>·</span>
            <span className="text-accent">HOT {heat.toFixed(0)} pts under floor</span>
          </>
        )}
      </div>
    </GlassPanel>
  );
}

function MeterRow({
  id,
  rtp,
  allowIllegal,
  onChange,
}: {
  id: StationId;
  rtp: number;
  allowIllegal: boolean;
  onChange: (v: number) => void;
}) {
  const spec = RTP_SPEC[id];
  const min = allowIllegal ? spec.hardFloor : spec.legalMin;
  const max = spec.legalMax;
  const illegal = isIllegalRtp(id, rtp);
  const hold = holdPct(rtp);

  return (
    <div className="rounded-xl bg-fg/5 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-fg">{STATIONS[id].title}</p>
        <p
          className={`text-xs tabular-nums ${illegal ? "text-accent" : "text-primary"}`}
        >
          {rtp.toFixed(1)}% RTP · {hold}% hold
          {illegal ? " · ILLEGAL" : " · legal"}
        </p>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={0.1}
        value={Math.min(max, Math.max(min, rtp))}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`meter-slider mt-2 ${illegal ? "hot" : ""}`}
        aria-label={`${STATIONS[id].title} RTP`}
      />
      <div className="mt-1 flex justify-between text-[10px] uppercase tracking-wide text-muted">
        <span>{min}%</span>
        <span>floor {spec.legalMin}%</span>
        <span>{max}%</span>
      </div>
      <p className="mt-1 text-[10px] text-muted">{spec.published}</p>
      {id.startsWith("slot") && allowIllegal && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {[
            [spec.legalMin, "Legal tight"],
            [spec.defaultRtp, "Published"],
            [60, "Rigged"],
          ].map(([v, label]) => (
            <button
              key={String(label)}
              type="button"
              className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] text-muted hover:text-fg"
              onClick={() => onChange(Number(v))}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
