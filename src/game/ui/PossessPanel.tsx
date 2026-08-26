import { useGameStore } from "@/game/store";
import { STATIONS, fmtMoney } from "@/game/floorMath";
import { unlockAudio, sfx } from "@/game/juice";
import { GlassButton, GlassPanel } from "./LiquidGlass";

export function PossessPanel() {
  const view = useGameStore((s) => s.view);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const playCraps = useGameStore((s) => s.playCraps);
  const nudge = useGameStore((s) => s.nudge);
  const setNudge = useGameStore((s) => s.setNudge);
  const lastPlay = useGameStore((s) => s.lastPlay);
  const phase = useGameStore((s) => s.phase);

  if (phase !== "playing" || view !== "possess" || !possessed) return null;
  const p = patrons.find((x) => x.id === possessed);
  if (!p) return null;
  const st = STATIONS[p.station];
  const pl = p.bank - p.start;

  const act = (fn: () => void) => {
    unlockAudio();
    sfx.chip();
    fn();
  };

  return (
    <GlassPanel
      className="pointer-events-auto absolute z-30 left-3 right-3 p-2.5 sm:left-auto sm:right-3 sm:w-64 sm:p-3"
      style={{
        bottom: "max(4.75rem, calc(env(safe-area-inset-bottom) + 3.6rem))",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[10px] uppercase tracking-[0.16em] text-muted">{st.title}</p>
          <p
            className="truncate text-base font-semibold sm:text-lg"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {p.name}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-right">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted">Stack</p>
            <p
              className={`text-sm font-semibold tabular-nums ${
                pl > 0 ? "text-[#7dffb4]" : pl < 0 ? "text-[#ff8a94]" : "text-fg"
              }`}
            >
              {fmtMoney(p.bank)}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-1.5 hidden gap-2 sm:flex">
        <MiniStat label="In" value={fmtMoney(p.start)} />
        <MiniStat
          label="Session"
          value={`${pl >= 0 ? "+" : "−"}${fmtMoney(Math.abs(pl))}`}
          tone={pl > 0 ? "up" : pl < 0 ? "down" : undefined}
        />
        <MiniStat label="Won" value={fmtMoney(p.won)} tone="up" />
        <MiniStat label="Lost" value={fmtMoney(p.lost)} tone="down" />
      </div>

      {st.kind === "slots" && (
        <GlassButton className="mt-1.5" onClick={() => setNudge(!nudge)}>
          {nudge ? "Nudge on" : "Nudge off"}
        </GlassButton>
      )}

      {st.kind === "poker" && (
        <p className="mt-1 hidden text-[10px] text-muted sm:block">
          Amber hold · COLLECT / GAMBLE / HALF GAMBLE · HIGHER / LOWER
        </p>
      )}

      {st.kind === "craps" && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <GlassButton
            variant="gold"
            disabled={p.bank < 20}
            onClick={() => act(() => playCraps("pass"))}
          >
            Pass · $20
          </GlassButton>
          <GlassButton
            variant="danger"
            disabled={p.bank < 20}
            onClick={() => act(() => playCraps("any7"))}
          >
            Any-7
          </GlassButton>
          <GlassButton disabled={p.bank < 20} onClick={() => act(() => playCraps("field"))}>
            Field
          </GlassButton>
        </div>
      )}

      {st.kind === "roulette" && (
        <p className="mt-1 hidden text-[10px] text-muted sm:block">
          Park a chip on 0 / 00 / RED / BLACK / 5#, then hit SPIN.
        </p>
      )}

      {lastPlay && lastPlay.text !== "Hold and draw." && (
        <p
          className="mt-1 truncate text-sm"
          style={{
            fontFamily: "var(--font-display)",
            color: lastPlay.delta >= 0 ? "#3dcc8a" : "#e24b5a",
          }}
        >
          {lastPlay.text}
        </p>
      )}
    </GlassPanel>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
}) {
  const color =
    tone === "up" ? "text-[#7dffb4]" : tone === "down" ? "text-[#ff8a94]" : "text-fg";
  return (
    <div className="min-w-0 flex-1 rounded-lg bg-black/45 px-2 py-1">
      <p className="text-[9px] uppercase tracking-wide text-muted">{label}</p>
      <p className={`text-xs font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}
