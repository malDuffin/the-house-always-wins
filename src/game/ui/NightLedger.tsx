import { NUT, OPENING_FLOAT, fmtMoney, ghostWage } from "@/game/floorMath";
import { useGameStore } from "@/game/store";
import { GlassPanel } from "./LiquidGlass";

export function NightLedger() {
  const take = useGameStore((s) => s.take);
  const grossIn = useGameStore((s) => s.grossIn);
  const grossOut = useGameStore((s) => s.grossOut);
  const houseBank = useGameStore((s) => s.houseBank);
  const wash = useGameStore((s) => s.wash);
  const winFlash = useGameStore((s) => s.winFlash);
  const flash = winFlash > 0 && performance.now() - winFlash < 900;

  const bills = NUT + ghostWage(wash);
  const pnl = houseBank - OPENING_FLOAT;
  const need = Math.max(0, bills - take);
  const profit = Math.max(0, take - bills);
  const scale = Math.max(bills * 1.2, take, grossIn, 1);
  const nutX = (bills / scale) * 100;
  const coveredW = (Math.min(take, bills) / scale) * 100;
  const profitW = (Math.max(0, take - bills) / scale) * 100;
  const inW = (grossIn / scale) * 100;
  const outW = (grossOut / scale) * 100;
  const covered = take >= bills;

  return (
    <GlassPanel className={`px-3 py-2.5 sm:px-4 sm:py-3 ${flash ? "win-flash" : ""}`}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Night ledger</p>
        <p className="text-[10px] text-muted">
          Nut {fmtMoney(bills)}
          {wash !== "none" ? " inc. ghost" : ""} · {Math.min(100, Math.round((take / bills) * 100))}% covered
        </p>
      </div>

      <div className="mb-2 grid grid-cols-4 gap-1.5">
        <Stat label="Taken in" value={grossIn} tone="gold" />
        <Stat label="P/L" value={pnl} tone={pnl >= 0 ? "gold" : "red"} signed />
        <Stat label="To cover" value={need} tone={need > 0 ? "muted" : "green"} />
        <Stat label="Profit" value={profit} tone={profit > 0 ? "green" : "muted"} />
      </div>

      <svg
        viewBox="0 0 100 18"
        className="h-[42px] w-full overflow-visible"
        role="img"
        aria-label={`Take ${fmtMoney(take)} against nut ${fmtMoney(bills)}`}
      >
        <rect x="0" y="6" width="100" height="6" rx="3" fill="rgba(244,240,232,0.08)" />
        <rect
          x="0"
          y="6"
          width={Math.max(0.6, nutX)}
          height="6"
          rx="3"
          fill="rgba(196,30,58,0.18)"
        />
        {coveredW > 0 && (
          <rect x="0" y="6" width={coveredW} height="6" rx="3" fill="#d4a017" />
        )}
        {profitW > 0 && (
          <rect x={nutX} y="6" width={profitW} height="6" rx="1.5" fill="#3dcc8a" />
        )}
        <line
          x1={nutX}
          x2={nutX}
          y1="3.5"
          y2="14.5"
          stroke="#f4e2a8"
          strokeWidth="0.7"
        />
        <circle cx={nutX} cy="9" r="1.15" fill="#f4e2a8" />
        {inW > 0 && (
          <rect x="0" y="1.2" width={Math.min(100, inW)} height="1.4" rx="0.7" fill="#d4a017" opacity="0.7" />
        )}
        {outW > 0 && (
          <rect x="0" y="15.4" width={Math.min(100, outW)} height="1.4" rx="0.7" fill="#e24b5a" opacity="0.85" />
        )}
      </svg>

      <div className="mt-0.5 flex justify-between text-[9px] uppercase tracking-wide text-muted">
        <span className="flex items-center gap-1">
          <i className="inline-block size-1.5 rounded-full bg-primary" />
          rake
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block size-1.5 rounded-full bg-accent" />
          paid out {fmtMoney(grossOut)}
        </span>
        <span className={covered ? "text-primary" : ""}>
          {covered ? "nut cleared" : `need ${fmtMoney(need)}`}
        </span>
      </div>
    </GlassPanel>
  );
}

function Stat({
  label,
  value,
  tone,
  signed,
}: {
  label: string;
  value: number;
  tone: "gold" | "red" | "green" | "muted";
  signed?: boolean;
}) {
  const color =
    tone === "gold"
      ? "text-primary"
      : tone === "red"
        ? "text-accent"
        : tone === "green"
          ? "text-[#3dcc8a]"
          : "text-fg";
  const shown =
    signed && value > 0 ? `+${fmtMoney(value)}` : fmtMoney(value);
  return (
    <div className="min-w-0 rounded-lg bg-fg/5 px-1.5 py-1">
      <p className="truncate text-[9px] uppercase tracking-[0.12em] text-muted">{label}</p>
      <p
        className={`truncate text-sm font-semibold tabular-nums sm:text-base ${color}`}
        style={{ fontFamily: "var(--font-display)" }}
      >
        {shown}
      </p>
    </div>
  );
}
