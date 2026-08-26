import { useGameStore } from "@/game/store";
import { STATIONS, edgeCopy, fmtMoney, holdPct } from "@/game/floorMath";
import { unlockAudio, sfx } from "@/game/juice";
import { GlassButton, GlassPanel } from "./LiquidGlass";

export function PossessPanel() {
  const view = useGameStore((s) => s.view);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const popOut = useGameStore((s) => s.popOut);
  const playSlots = useGameStore((s) => s.playSlots);
  const playCraps = useGameStore((s) => s.playCraps);
  const playRoulette = useGameStore((s) => s.playRoulette);
  const nudge = useGameStore((s) => s.nudge);
  const setNudge = useGameStore((s) => s.setNudge);
  const leanGreen = useGameStore((s) => s.leanGreen);
  const setLeanGreen = useGameStore((s) => s.setLeanGreen);
  const lastPlay = useGameStore((s) => s.lastPlay);
  const phase = useGameStore((s) => s.phase);
  const stationRtp = useGameStore((s) => s.stationRtp);

  if (phase !== "playing" || view !== "possess" || !possessed) return null;
  const p = patrons.find((x) => x.id === possessed);
  if (!p) return null;
  const st = STATIONS[p.station];
  const pl = p.bank - p.start;
  const rtp = stationRtp[p.station];
  const hold = holdPct(rtp);

  const act = (fn: () => void) => {
    unlockAudio();
    sfx.chip();
    fn();
  };

  return (
    <GlassPanel
      className="pointer-events-auto absolute z-30 w-[min(360px,calc(100vw-24px))] p-4"
      style={{
        right: "max(12px, env(safe-area-inset-right))",
        bottom: "max(16px, env(safe-area-inset-bottom))",
      }}
    >
      <p className="text-[10px] uppercase tracking-[0.18em] text-muted">{st.title}</p>
      <h2
        className="mt-0.5 text-2xl font-semibold"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {p.name}
      </h2>
      <p className="mb-2 text-xs text-muted">{edgeCopy(p.station, rtp)}</p>
      <div className="mb-3 grid grid-cols-2 gap-1.5 text-xs">
        <BookStat label="Bought in" value={fmtMoney(p.start)} />
        <BookStat
          label="Stack now"
          value={fmtMoney(p.bank)}
          tone={pl > 0 ? "up" : pl < 0 ? "down" : undefined}
        />
        <BookStat
          label="Session"
          value={`${pl >= 0 ? "+" : "−"}${fmtMoney(Math.abs(pl))}`}
          tone={pl > 0 ? "up" : pl < 0 ? "down" : undefined}
        />
        <BookStat label="Won tonight" value={fmtMoney(p.won)} tone="up" />
        <BookStat label="Lost tonight" value={fmtMoney(p.lost)} tone="down" />
      </div>

      {st.kind === "slots" && (
        <>
          <div className="mb-2 flex justify-center gap-2">
            {(lastPlay?.reels ?? ["?", "?", "?"]).map((e, i) => (
              <div
                key={i}
                className="flex h-[72px] w-16 items-center justify-center rounded-[10px] border-2 border-primary bg-[#1a120c] text-3xl shadow-inner"
              >
                {e}
              </div>
            ))}
          </div>
          <p className="mb-2 text-xs leading-relaxed text-muted">
            3-reel land slot · this cabinet is set to {rtp.toFixed(1)}% RTP (
            {hold}% house). Board floor is 80%. Nudge stop still only weights the
            bag. Jackpots still happen.
          </p>
          <div className="flex flex-wrap gap-2">
            <GlassButton
              variant="gold"
              disabled={p.bank < 10}
              onClick={() => act(playSlots)}
            >
              Yank lever · $10
            </GlassButton>
            <GlassButton onClick={() => setNudge(!nudge)}>
              {nudge ? "Nudge on" : "Nudge off"}
            </GlassButton>
          </div>
        </>
      )}

      {st.kind === "craps" && (
        <>
          {lastPlay?.dice && (
            <p
              className="my-1 text-center text-4xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {lastPlay.dice[0]} + {lastPlay.dice[1]}
            </p>
          )}
          <p className="mb-2 text-xs leading-relaxed text-muted">
            Pass line house edge 1.41% at {rtp.toFixed(1)}% RTP. Field ~5.6%. Any-seven
            pays 4:1 with a brutal 16.67% house edge — the sucker bet. Steer them there.
          </p>
          <div className="flex flex-wrap gap-2">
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
              Any-7 · $20
            </GlassButton>
            <GlassButton
              disabled={p.bank < 20}
              onClick={() => act(() => playCraps("field"))}
            >
              Field · $20
            </GlassButton>
          </div>
        </>
      )}

      {st.kind === "roulette" && (
        <>
          <p
            className="my-1 text-center text-4xl"
            style={{
              fontFamily: "var(--font-display)",
              color:
                lastPlay?.wheelColor === "green"
                  ? "#3dcc8a"
                  : lastPlay?.wheelColor === "red"
                    ? "#e24b5a"
                    : "#f4f0e8",
            }}
          >
            {lastPlay?.wheel ?? "—"}
          </p>
          <p className="mb-2 text-xs leading-relaxed text-muted">
            American wheel 0+00 · published 5.26%. This wheel is metered at {rtp.toFixed(1)}%
            RTP. Lean still only weights the green sector — not a lock.
          </p>
          <div className="flex flex-wrap gap-2">
            <GlassButton
              variant="gold"
              disabled={p.bank < 15}
              onClick={() =>
                act(() => playRoulette({ type: "redblack", value: "red", stake: 15 }))
              }
            >
              Red · $15
            </GlassButton>
            <GlassButton
              disabled={p.bank < 15}
              onClick={() =>
                act(() => playRoulette({ type: "redblack", value: "black", stake: 15 }))
              }
            >
              Black · $15
            </GlassButton>
            <GlassButton
              variant="danger"
              disabled={p.bank < 15}
              onClick={() => act(() => playRoulette({ type: "five", stake: 15 }))}
            >
              Five-number · $15
            </GlassButton>
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={leanGreen}
              onChange={(e) => setLeanGreen(e.target.checked)}
            />
            Lean the wheel toward 0 / 00
          </label>
        </>
      )}

      {lastPlay && (
        <p
          className="mt-2 min-h-7 text-xl"
          style={{
            fontFamily: "var(--font-display)",
            color: lastPlay.delta >= 0 ? "#3dcc8a" : "#e24b5a",
          }}
        >
          {lastPlay.text}
        </p>
      )}

      <div className="mt-3">
        <GlassButton onClick={() => { unlockAudio(); popOut(); }}>
          Back to floor
        </GlassButton>
      </div>
    </GlassPanel>
  );
}

function BookStat({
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
    <div
      className="liquid-glass rounded-xl px-2.5 py-1.5"
      style={{
        background:
          "linear-gradient(180deg, rgba(28,24,32,0.55), rgba(8,6,12,0.82)), rgba(8,6,12,0.78)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 4px 14px rgba(0,0,0,0.35)",
      }}
    >
      <p className="relative z-[1] text-[10px] uppercase tracking-[0.12em] text-muted">{label}</p>
      <p
        className={`relative z-[1] text-sm font-semibold tabular-nums ${color}`}
        style={{ textShadow: "0 1px 3px rgba(0,0,0,0.85)" }}
      >
        {value}
      </p>
    </div>
  );
}
