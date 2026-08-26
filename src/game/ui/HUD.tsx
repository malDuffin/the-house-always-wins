import { Eye, Glasses, Hand, RotateCcw, Scale, ShieldAlert, Video, VideoOff } from "lucide-react";
import { useEffect, useState } from "react";
import { DAY_MS, NUT, OPEN_HOUR, fmtMoney, meterHeat } from "@/game/floorMath";
import { unlockAudio } from "@/game/juice";
import { useGameStore } from "@/game/store";
import { CalibratePanel } from "./CalibratePanel";
import { GlassBadge, GlassButton, GlassPanel } from "./LiquidGlass";
import { NightLedger } from "./NightLedger";
import { PossessPanel } from "./PossessPanel";

type Props = {
  onEnableCamera: () => void;
  onEnterXR: () => void;
  cameraBusy: boolean;
  cameraError: string | null;
};

export function HUD({ onEnableCamera, onEnterXR, cameraBusy, cameraError }: Props) {
  const phase = useGameStore((s) => s.phase);
  const view = useGameStore((s) => s.view);
  const houseBank = useGameStore((s) => s.houseBank);
  const take = useGameStore((s) => s.take);
  const startedAt = useGameStore((s) => s.startedAt);
  const ended = useGameStore((s) => s.ended);
  const endReason = useGameStore((s) => s.endReason);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const feedback = useGameStore((s) => s.feedback);
  const ticker = useGameStore((s) => s.ticker);
  const trackingMode = useGameStore((s) => s.trackingMode);
  const handsVisible = useGameStore((s) => s.handsVisible);
  const faceVisible = useGameStore((s) => s.faceVisible);
  const xrSupported = useGameStore((s) => s.xrSupported);
  const cameraAllowed = useGameStore((s) => s.cameraAllowed);
  const resetSession = useGameStore((s) => s.resetSession);
  const winFlash = useGameStore((s) => s.winFlash);
  const popOut = useGameStore((s) => s.popOut);
  const citations = useGameStore((s) => s.citations);
  const finesPaid = useGameStore((s) => s.finesPaid);
  const inspector = useGameStore((s) => s.inspector);
  const stationRtp = useGameStore((s) => s.stationRtp);
  const calibrateOpen = useGameStore((s) => s.calibrateOpen);
  const setCalibrateOpen = useGameStore((s) => s.setCalibrateOpen);
  const overrideUnlocked = useGameStore((s) => s.overrideUnlocked);

  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    let id = 0;
    const tick = () => {
      setNow(performance.now());
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);

  if (phase !== "playing" && phase !== "paused") return null;
  if (trackingMode === "webxr") return null;

  const t = startedAt ? Math.min(1, (now - startedAt) / DAY_MS) : 0;
  const mins = Math.floor(t * 240);
  const hh = OPEN_HOUR + Math.floor(mins / 60);
  const mm = String(mins % 60).padStart(2, "0");
  const left = Math.max(0, NUT - take);
  const showFeedback = feedback && feedback.until > now;
  const flashWin = winFlash > 0 && now - winFlash < 900;
  const patron = patrons.find((p) => p.id === possessed);

  const profit = take - NUT;
  const heat = meterHeat(stationRtp);
  const inspecting = inspector.phase === "arriving" || inspector.phase === "present";

  const license = endReason === "license";

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between"
      style={{
        paddingTop: "max(0.75rem, env(safe-area-inset-top))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right))",
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(0.75rem, env(safe-area-inset-left))",
      }}
    >
      <div className="pointer-events-auto flex flex-wrap items-start justify-between gap-2">
        <GlassPanel className={`px-3 py-2 sm:px-4 sm:py-3 ${flashWin ? "win-flash" : ""}`}>
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted">House float</p>
          <p
            className="text-2xl font-semibold tabular-nums text-primary sm:text-3xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {fmtMoney(houseBank)}
          </p>
        </GlassPanel>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <GlassBadge>
            Night take <b className="text-primary">{fmtMoney(take)}</b>
          </GlassBadge>
          <GlassBadge>
            Bills left <b className="text-primary">{fmtMoney(left)}</b>
          </GlassBadge>
          <GlassBadge>
            Clock <b className="text-primary">{hh}:{mm}</b>
          </GlassBadge>
          <GlassBadge className={citations > 0 || heat > 0 ? "ring-1 ring-accent/50" : ""}>
            <Scale className={`size-3.5 ${heat > 0 ? "text-accent" : "text-primary"}`} />
            Board {citations}/3
          </GlassBadge>
          {overrideUnlocked && (
            <GlassBadge className="ring-1 ring-accent/40">
              Override
            </GlassBadge>
          )}
          <GlassBadge>
            {trackingMode === "mediapipe" ? (
              <Video className="size-3.5 text-primary" />
            ) : (
              <VideoOff className="size-3.5 text-muted" />
            )}
            {trackingMode === "mediapipe" ? "Camera" : "Touch"}
          </GlassBadge>
          {handsVisible && (
            <GlassBadge>
              <Hand className="size-3.5 text-primary pulse-gold" />
              Hands
            </GlassBadge>
          )}
          {faceVisible && (
            <GlassBadge>
              <Eye className="size-3.5 text-primary" />
              Face
            </GlassBadge>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute left-1/2 top-[4.6rem] w-[min(560px,calc(100vw-24px))] -translate-x-1/2 sm:top-[5.1rem]">
        <NightLedger />
      </div>

      <div className="pointer-events-none absolute left-0 right-0 top-[13.2rem] sm:top-[14.2rem]">
        <div className="mx-3 overflow-hidden py-1 sm:mx-4">
          <div className="ticker-scroll flex gap-8 px-4 text-xs text-muted sm:text-sm">
            {[...ticker, ...ticker].map((ev, i) => (
              <span key={`${ev.id}-${i}`} className="inline-flex gap-2 whitespace-nowrap">
                <span className={ev.amount < 0 ? "text-accent" : ev.amount > 0 ? "text-primary" : ""}>
                  {ev.text}
                </span>
                <span className="text-muted/50">·</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {inspecting && (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] z-20 flex justify-center px-4">
          <GlassPanel
            className={`flex items-center gap-2 px-5 py-2.5 text-center text-sm font-semibold ${
              inspector.phase === "arriving" ? "text-primary" : "text-accent"
            }`}
          >
            <ShieldAlert className="size-4" />
            {inspector.phase === "arriving"
              ? "Board sedan on the curb — meters will be read"
              : inspector.lastNote === "caught"
                ? "Caught. Meters seized back to the Board floor."
                : inspector.lastNote === "missed"
                  ? "They walked through. Too fast to clock the chip."
                  : "Gaming Control Board — walking the floor"}
          </GlassPanel>
        </div>
      )}

      {showFeedback && !inspecting && (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] flex justify-center px-4">
          <GlassPanel
            className={`px-6 py-3 text-center text-lg font-semibold sm:text-xl ${
              feedback.kind === "win"
                ? "text-primary"
                : feedback.kind === "loss"
                  ? "text-accent"
                  : "text-fg"
            }`}
            style={{ fontFamily: "var(--font-display)" }}
          >
            {feedback.message}
          </GlassPanel>
        </div>
      )}

      {cameraError && (
        <div className="pointer-events-auto absolute left-1/2 top-1/2 z-30 w-[min(90vw,22rem)] -translate-x-1/2 -translate-y-1/2">
          <GlassPanel className="px-4 py-3 text-center text-sm text-accent">
            {cameraError}
          </GlassPanel>
        </div>
      )}

      <PossessPanel />
      <CalibratePanel />

      <div className="pointer-events-auto flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {view === "possess" && (
            <GlassButton onClick={() => { unlockAudio(); popOut(); }}>
              Back to floor
            </GlassButton>
          )}
          {view === "floor" && !ended && (
            <GlassButton
              variant={heat > 0 ? "danger" : "gold"}
              onClick={() => {
                unlockAudio();
                setCalibrateOpen(!calibrateOpen);
              }}
            >
              <Scale className="size-4" />
              {calibrateOpen ? "Hide meters" : "Calibrate meters"}
            </GlassButton>
          )}
          {!cameraAllowed && trackingMode !== "mediapipe" && (
            <GlassButton
              onClick={() => {
                unlockAudio();
                onEnableCamera();
              }}
              disabled={cameraBusy}
            >
              <Video className="size-4" />
              {cameraBusy ? "…" : "Enable camera"}
            </GlassButton>
          )}
          {xrSupported && (
            <GlassButton
              onClick={() => {
                unlockAudio();
                onEnterXR();
              }}
            >
              <Glasses className="size-4" /> VR
            </GlassButton>
          )}
          <GlassButton
            onClick={() => {
              unlockAudio();
              resetSession();
            }}
          >
            <RotateCcw className="size-4" />
          </GlassButton>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 left-1/2 max-w-lg -translate-x-1/2 px-4">
        <GlassPanel className="px-3 py-1.5 text-center text-[11px] text-muted sm:text-xs">
          {view === "possess" && patron
            ? `Playing as ${patron.name}. You are the house wearing their hands. Drain the stack. Esc returns to the floor.`
            : inspector.phase === "arriving"
              ? "Inspector inbound. Legal meters pass. Illegal ones might not."
              : "Click a patron to jump in. Calibrate meters to set hold. Cover the $830 nut before last call."}
        </GlassPanel>
      </div>

      {ended && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(13,79,43,0.35),#0a0b10_70%)] p-5">
          <GlassPanel className="w-[min(460px,100%)] px-6 py-7">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted">
              {license ? "Padlocked" : profit >= 0 ? "Covered" : "Short"}
            </p>
            <h2
              className="mt-1 text-3xl font-semibold"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {license
                ? "The Board ate."
                : profit >= 0
                  ? "The house ate."
                  : "The nut won."}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {license
                ? `Three citations. Fines ${fmtMoney(finesPaid)}. They pulled the license and chained the door. Take ${fmtMoney(take)} never makes it to the cage.`
                : profit >= 0
                  ? `Take ${fmtMoney(take)} against bills of ${fmtMoney(NUT)}. Profit ${fmtMoney(profit)}. Float now ${fmtMoney(houseBank)}.${citations ? ` Board citations: ${citations}. Fines ${fmtMoney(finesPaid)}.` : ""} The patrons go home lighter.`
                  : `Take ${fmtMoney(take)} — still ${fmtMoney(NUT - take)} short of rent, wages, power and insurance. Float ${fmtMoney(houseBank)}.${citations ? ` Citations ${citations}, fines ${fmtMoney(finesPaid)}.` : ""} Tomorrow the bills come back.`}
            </p>
            <GlassButton
              variant="gold"
              className="mt-5 w-full !py-3.5"
              onClick={() => resetSession()}
            >
              Run it back
            </GlassButton>
          </GlassPanel>
        </div>
      )}
    </div>
  );
}
