import { ArrowLeft, Eye, Glasses, Hand, Music2, RotateCcw, Scale, ShieldAlert, Video, VideoOff, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { DAY_MS, NUT, OPEN_HOUR, MIN_CAGE, BANK_ASK, SHARK_ASK, BANK_RATE, SHARK_RATE, bankOdds, fmtMoney, meterHeat, GHOST_NAME, WASH_CUT, WASH_CUT_TRAPPED, GHOST_PAY, GHOST_PAY_TRAPPED, HOSPITAL_BILL, ghostWage } from "@/game/floorMath";
import { unlockAudio, isMusicOn, setMusicOn } from "@/game/juice";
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
  const askBank = useGameStore((s) => s.askBank);
  const askShark = useGameStore((s) => s.askShark);
  const acceptWash = useGameStore((s) => s.acceptWash);
  const tryQuitWash = useGameStore((s) => s.tryQuitWash);
  const openTomorrow = useGameStore((s) => s.openTomorrow);
  const night = useGameStore((s) => s.night);
  const bankDebt = useGameStore((s) => s.bankDebt);
  const sharkDebt = useGameStore((s) => s.sharkDebt);
  const credit = useGameStore((s) => s.credit);
  const bankAsked = useGameStore((s) => s.bankAsked);
  const sharkAsked = useGameStore((s) => s.sharkAsked);
  const nightsShort = useGameStore((s) => s.nightsShort);
  const wash = useGameStore((s) => s.wash);
  const hospitalBills = useGameStore((s) => s.hospitalBills);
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
  const [music, setMusic] = useState(() => isMusicOn());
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
  const roomToast = showFeedback && feedback.where === "room" ? feedback : null;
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
        <div className="flex max-w-[min(440px,calc(100vw-24px))] flex-col gap-2">
          <GlassPanel className={`px-3 py-2 sm:px-4 sm:py-3 ${flashWin ? "win-flash" : ""}`}>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted">House float</p>
            <p
              className="text-2xl font-semibold tabular-nums text-primary sm:text-3xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {fmtMoney(houseBank)}
            </p>
          </GlassPanel>
          {view === "floor" && <NightLedger />}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <GlassBadge>
            Night {night}
          </GlassBadge>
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
          {sharkDebt > 0 && (
            <GlassBadge className="ring-1 ring-accent/50">
              Sharks {fmtMoney(sharkDebt)}
            </GlassBadge>
          )}
          {bankDebt > 0 && (
            <GlassBadge>
              Bank {fmtMoney(bankDebt)}
            </GlassBadge>
          )}
          {wash !== "none" && (
            <GlassBadge className="ring-1 ring-accent/50">
              {wash === "trapped" ? "Wash · trapped" : "Wash"}
            </GlassBadge>
          )}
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

      {view === "floor" && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 max-w-lg -translate-x-1/2 px-4">
          <div className="overflow-hidden">
            <div className="ticker-scroll flex gap-8 px-2 text-[11px] text-muted">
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
              const next = !isMusicOn();
              setMusicOn(next);
              setMusic(next);
            }}
          >
            {music ? <Music2 className="size-4" /> : <VolumeX className="size-4" />}
            {music ? "Pit band" : "Muted"}
          </GlassButton>
          <GlassButton
            onClick={() => {
              unlockAudio();
              resetSession();
            }}
          >
            <RotateCcw className="size-4" />
          </GlassButton>
        </div>
        {view === "possess" && (
          <GlassButton
            variant="gold"
            onClick={() => {
              unlockAudio();
              popOut();
            }}
          >
            <ArrowLeft className="size-4" />
            Back
          </GlassButton>
        )}
      </div>

      {(inspecting || roomToast || view === "floor") && (
        <div
          className="pointer-events-none absolute left-1/2 z-30 w-[min(420px,calc(100vw-24px))] -translate-x-1/2 px-3"
          style={{
            bottom: view === "possess" ? "7.6rem" : "5.4rem",
          }}
        >
          <GlassPanel
            className={`flex items-center justify-center gap-2 px-3 py-2 text-center text-xs sm:text-sm ${
              inspecting
                ? inspector.phase === "arriving"
                  ? "text-primary"
                  : "text-accent"
                : roomToast
                  ? roomToast.kind === "win"
                    ? "text-primary"
                    : roomToast.kind === "loss"
                      ? "text-accent"
                      : "text-fg"
                  : "text-muted"
            }`}
          >
            {inspecting && <ShieldAlert className="size-3.5 shrink-0" />}
            <span>
              {inspecting
                ? inspector.phase === "arriving"
                  ? "Board sedan on the curb — meters will be read"
                  : inspector.lastNote === "caught"
                    ? "Caught. Meters seized back to the Board floor."
                    : inspector.lastNote === "missed"
                      ? "They walked through. Too fast to clock the chip."
                      : "Gaming Control Board — walking the floor"
                : roomToast
                  ? roomToast.message
                  : inspector.phase === "arriving"
                    ? "Inspector inbound. Legal meters pass. Illegal ones might not."
                    : wash !== "none"
                    ? `${GHOST_NAME} is on the clock. The Board reads the cage.`
                    : "Click a patron to jump in. Calibrate meters to set hold. Cover the $830 nut before last call."}
            </span>
          </GlassPanel>
        </div>
      )}

      {ended && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(13,79,43,0.35),#0a0b10_70%)] p-5">
          <GlassPanel className="w-[min(480px,100%)] px-6 py-7">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted">
              Night {night}
              {license ? " · Padlocked" : profit >= 0 ? " · Covered" : " · Short"}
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
                  ? `Take ${fmtMoney(take)} against bills of ${fmtMoney(NUT)}. Profit ${fmtMoney(profit)}. Float now ${fmtMoney(houseBank)}.${citations ? ` Board citations: ${citations}. Fines ${fmtMoney(finesPaid)}.` : ""}`
                  : `Take ${fmtMoney(take)} — still ${fmtMoney(NUT - take)} short of rent, wages, power and insurance. Float ${fmtMoney(houseBank)}. After bills the cage would be ${fmtMoney(houseBank - NUT)}.`}
            </p>
            {(bankDebt > 0 || sharkDebt > 0 || wash !== "none") && !license && (
              <p className="mt-2 text-xs text-muted">
                On the books: {bankDebt ? `bank ${fmtMoney(bankDebt)}` : ""}
                {bankDebt && sharkDebt ? " · " : ""}
                {sharkDebt ? `sharks ${fmtMoney(sharkDebt)}` : ""}
                {wash !== "none" ? ` · wash ${wash === "trapped" ? "trapped" : "running"} · ${GHOST_NAME} ${fmtMoney(ghostWage(wash))}/night` : ""}
                {hospitalBills ? ` · hospital ${fmtMoney(hospitalBills)}` : ""}
                {` · credit ${credit}`}
              </p>
            )}
            {!license && (
              <>
                {(houseBank - NUT - ghostWage(wash) < MIN_CAGE || profit < 0) && (
                  <div className="mt-4 space-y-2">
                    <p className="text-xs text-accent">
                      The cage is too light to open tomorrow. First National might wire{" "}
                      {fmtMoney(BANK_ASK)} ({Math.round(bankOdds(credit, citations, bankDebt, nightsShort) * 100)}%
                      chance, {Math.round(BANK_RATE * 100)}% vig). The sharks always have {fmtMoney(SHARK_ASK)} in an
                      envelope — {Math.round(SHARK_RATE * 100)}% vig, and they collect ugly.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <GlassButton variant="gold" disabled={bankAsked} onClick={() => { unlockAudio(); askBank(); }}>
                        {bankAsked ? "Bank passed" : `Ask the bank · ${fmtMoney(BANK_ASK)}`}
                      </GlassButton>
                      <GlassButton variant="danger" disabled={sharkAsked} onClick={() => { unlockAudio(); askShark(); }}>
                        {sharkAsked ? "Envelope taken" : `Call the sharks · ${fmtMoney(SHARK_ASK)}`}
                      </GlassButton>
                    </div>
                  </div>
                )}
                {(sharkDebt > 0 || sharkAsked || nightsShort > 0 || wash !== "none") && (
                  <div className="mt-4 space-y-2 rounded-xl bg-fg/5 px-3 py-3">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-accent">The wash</p>
                    <p className="text-xs leading-relaxed text-muted">
                      Street cash becomes chips, a few quiet hands, then a cage payout that looks like
                      gambling proceeds. That is the whole trick — and why the Board reads unusual handle.
                      You keep {Math.round((wash === "trapped" ? WASH_CUT_TRAPPED : WASH_CUT) * 100)}%. {GHOST_NAME} is
                      unfirable payroll ({fmtMoney(wash === "trapped" ? GHOST_PAY_TRAPPED : GHOST_PAY)} a night) and
                      he steals. Walking costs hospital bills and worse terms. You still wash.
                    </p>
                    {wash === "none" ? (
                      <GlassButton variant="danger" onClick={() => { unlockAudio(); acceptWash(); }}>
                        Take the wash · 8% cut
                      </GlassButton>
                    ) : wash === "running" ? (
                      <GlassButton variant="danger" onClick={() => { unlockAudio(); tryQuitWash(); }}>
                        Try to walk · hospital {fmtMoney(HOSPITAL_BILL)}
                      </GlassButton>
                    ) : (
                      <p className="text-xs text-accent">
                        You already tried. Cut is 3%. {GHOST_NAME} stays. The drop still hits the cage.
                      </p>
                    )}
                  </div>
                )}
                <GlassButton
                  variant="gold"
                  className="mt-4 w-full !py-3.5"
                  onClick={() => {
                    unlockAudio();
                    openTomorrow();
                  }}
                >
                  Open tomorrow · night {night + 1}
                </GlassButton>
              </>
            )}
            <GlassButton
              className="mt-2 w-full"
              onClick={() => {
                unlockAudio();
                resetSession();
              }}
            >
              Fold the keys
            </GlassButton>
          </GlassPanel>
        </div>
      )}
    </div>
  );
}
