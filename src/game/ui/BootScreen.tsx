import { useEffect, useState } from "react";
import {
  BOOT_STEPS,
  getBoot,
  subscribeBoot,
  type BootSnap,
  type BootStepState,
} from "@/game/boot";

export function BootScreen({ compact = false }: { compact?: boolean }) {
  const [boot, setBoot] = useState<BootSnap>(getBoot);
  useEffect(() => {
    const unsub = subscribeBoot(() => setBoot(getBoot()));
    return () => {
      unsub();
    };
  }, []);

  const running = BOOT_STEPS.find((s) => boot.steps[s.id].state === "run");
  const failed = BOOT_STEPS.find((s) => boot.steps[s.id].state === "fail");

  return (
    <div
      className={
        compact
          ? "pointer-events-none"
          : "fixed inset-0 z-[80] flex items-center justify-center bg-[#0a0b10] px-4"
      }
      style={
        compact
          ? undefined
          : {
              background:
                "radial-gradient(ellipse at 50% 20%, rgba(212,160,23,0.16), transparent 48%), #0a0b10",
            }
      }
    >
      <div
        className={
          compact
            ? "mt-3 w-full rounded-xl bg-fg/5 px-3 py-2.5 text-left"
            : "w-full max-w-md rounded-2xl border border-white/10 bg-[rgba(18,20,28,0.72)] px-5 py-6 shadow-[0_8px_40px_rgba(0,0,0,0.45)]"
        }
        style={compact ? undefined : { backdropFilter: "blur(18px)" }}
      >
        {!compact && (
          <>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#9a9488]">
              Night shift · boot
            </p>
            <h1
              className="mt-1 text-3xl font-semibold text-[#f4f0e8]"
              style={{ fontFamily: "Cormorant Garamond, Times New Roman, serif" }}
            >
              The House Always Wins
            </h1>
          </>
        )}

        <div className={`${compact ? "mb-2" : "mt-4 mb-3"} flex items-center justify-between gap-3`}>
          <p className="text-xs text-[#9a9488]">
            {failed
              ? failed.label
              : running
                ? running.label
                : boot.pct >= 100
                  ? "Floor is live"
                  : "Opening the cage"}
          </p>
          <p
            className="text-sm tabular-nums text-[#d4a017]"
            style={{ fontFamily: "Cormorant Garamond, Times New Roman, serif" }}
          >
            {boot.pct}%
          </p>
        </div>

        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#d4a017]"
            style={{
              width: `${boot.pct}%`,
              transition: "width 280ms ease-out",
            }}
          />
        </div>

        <ol className={`${compact ? "mt-2" : "mt-4"} grid gap-1`}>
          {BOOT_STEPS.map((s) => {
            const st = boot.steps[s.id];
            return (
              <li
                key={s.id}
                className="flex items-start gap-2 font-mono text-[11px] leading-snug"
              >
                <Mark state={st.state} />
                <span className={tone(st.state)}>
                  {s.label}
                  {st.detail ? <span className="text-[#9a9488]"> — {st.detail}</span> : null}
                </span>
              </li>
            );
          })}
        </ol>

        <div
          className={`${compact ? "mt-2 max-h-24" : "mt-4 max-h-36"} overflow-hidden font-mono text-[10px] leading-relaxed text-[#9a9488]`}
        >
          {[...boot.log].slice(-8).map((line, i) => (
            <p
              key={`${line.t}-${i}`}
              className={
                line.level === "fail"
                  ? "text-[#e24b5a]"
                  : line.level === "ok"
                    ? "text-[#9a9488]"
                    : line.level === "warn"
                      ? "text-[#d4a017]"
                      : ""
              }
            >
              <span className="opacity-50">{String(line.t).padStart(4, " ")}ms</span>{" "}
              {line.text}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function Mark({ state }: { state: BootStepState }) {
  if (state === "ok") return <span className="text-[#3dcc8a]">✓</span>;
  if (state === "fail") return <span className="text-[#e24b5a]">✗</span>;
  if (state === "run") return <span className="animate-pulse text-[#d4a017]">▸</span>;
  return <span className="text-[#9a9488]/40">·</span>;
}

function tone(state: BootStepState) {
  if (state === "ok") return "text-[#c8c2b6]";
  if (state === "fail") return "text-[#e24b5a]";
  if (state === "run") return "text-[#f4f0e8]";
  return "text-[#9a9488]/55";
}
