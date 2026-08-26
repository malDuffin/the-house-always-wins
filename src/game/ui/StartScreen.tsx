import { Glasses, Hand, Scale, Sparkles, Play } from "lucide-react";
import { BILLS, NUT, fmtMoney } from "@/game/floorMath";
import { useGameStore } from "@/game/store";
import { GlassButton, GlassPanel } from "./LiquidGlass";

type Props = {
  onPlay: () => void;
  onPlayWithTracking: () => void;
  onEnterXR: () => void;
  xrSupported: boolean;
  busy: boolean;
  floorReady?: boolean;
};

export function StartScreen({
  onPlay,
  onPlayWithTracking,
  onEnterXR,
  xrSupported,
  busy,
  floorReady = true,
}: Props) {
  const phase = useGameStore((s) => s.phase);
  if (phase !== "menu") return null;

  return (
    <div className="absolute inset-0 z-30 overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_center,rgba(13,79,43,0.35)_0%,#0a0b10_65%)]">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(circle at 50% 20%, rgba(212,160,23,0.18), transparent 50%)",
        }}
      />
      <div className="relative flex min-h-full items-center justify-center p-4">
        <GlassPanel
          className="relative w-full max-w-md px-6 py-8 sm:px-8 sm:py-10"
          style={{ maxHeight: "calc(100dvh - 2rem)", overflowY: "auto" }}
        >
        <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Manager view</p>
        <h1
          className="mt-1 text-3xl font-semibold tracking-wide text-fg sm:text-4xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          The House Always Wins
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          You run a one-room floor. Cover tonight’s bills before you see a dollar of
          profit. Jump into a patron and play their next hand — yank the lever, throw
          the dice, spin the wheel. Nudge the odds toward the house. You will not
          always succeed.
        </p>

        <div className="my-5 grid grid-cols-2 gap-2">
          {(
            [
              ["Rent", BILLS.rent],
              ["Wages", BILLS.wages],
              ["Utilities", BILLS.utilities],
              ["Insurance", BILLS.insurance],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="rounded-xl bg-fg/5 px-3 py-2.5">
              <span className="block text-[11px] uppercase tracking-[0.12em] text-muted">
                {label}
              </span>
              <b
                className="text-xl font-semibold text-primary"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {fmtMoney(n)}
              </b>
            </div>
          ))}
        </div>

        <p className="mb-4 text-xs leading-relaxed text-muted">
          Daily nut {fmtMoney(NUT)} · opening float $2,000 · slots legal RTP 80–98%
          (published 92%) · American roulette 5.26% · craps pass 1.41%. Override the
          Board floor and a random inspection might miss it — or padlock you. If the
          cage goes light, First National might wire a loan. The sharks always will.
          Take their wash and street cash walks through the tables — and you do not get to walk away.
        </p>

        <div className="mb-4 grid gap-2 text-left text-xs text-muted sm:text-sm">
          <Feature
            icon={<Hand className="size-4 text-primary" />}
            title="Possess a patron"
            body="Click a player or their machine. Drain their stack. Influence is a nudge, not a lock."
          />
          <Feature
            icon={<Scale className="size-4 text-primary" />}
            title="Calibrate the meters"
            body="Set guaranteed hold within the legal band. Go tighter than the Board floor and don’t get caught."
          />
          <Feature
            icon={<Sparkles className="size-4 text-primary" />}
            title="Cover the nut"
            body="Three compressed minutes. Rent, wages, power, insurance — then profit."
          />
        </div>

        <div className="flex flex-col gap-2">
          <GlassButton
            variant="gold"
            className="w-full !min-h-14 !py-4 text-lg font-semibold tracking-[0.04em]"
            onClick={onPlay}
            disabled={busy}
          >
            <Play className="size-5 fill-current" />
            {busy ? "Lighting the floor…" : floorReady ? "Open the floor" : "Warming the lamps…"}
          </GlassButton>
          <GlassButton className="w-full !py-3 text-muted" onClick={onPlayWithTracking} disabled={busy}>
            <Hand className="size-5" />
            {busy ? "Starting camera…" : "Open with hand tracking"}
          </GlassButton>
          {xrSupported && (
            <GlassButton className="w-full !py-3" onClick={onEnterXR} disabled={busy}>
              <Glasses className="size-4" /> Enter VR headset
            </GlassButton>
          )}
        </div>
      </GlassPanel>
      </div>
    </div>
  );
}

function Feature({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="flex gap-3 rounded-xl bg-fg/5 px-3 py-2.5">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div>
        <p className="font-medium text-fg">{title}</p>
        <p className="text-muted">{body}</p>
      </div>
    </div>
  );
}
