import { useEffect } from "react";
import { useGameStore } from "@/game/store";

export function TouchControls() {
  const phase = useGameStore((s) => s.phase);
  const view = useGameStore((s) => s.view);
  const popOut = useGameStore((s) => s.popOut);
  const playSlots = useGameStore((s) => s.playSlots);
  const playCraps = useGameStore((s) => s.playCraps);
  const playPokerDeal = useGameStore((s) => s.playPokerDeal);
  const playPokerDraw = useGameStore((s) => s.playPokerDraw);
  const poker = useGameStore((s) => s.poker);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const trackingMode = useGameStore((s) => s.trackingMode);

  useEffect(() => {
    if (phase !== "playing" || trackingMode === "webxr") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Escape" && view === "possess") {
        e.preventDefault();
        popOut();
        return;
      }
      const p = patrons.find((x) => x.id === possessed);
      if (!p) return;
      if (e.code === "Space" || e.code === "KeyL") {
        e.preventDefault();
        if (p.station.startsWith("slot")) playSlots();
        if (p.station === "poker") {
          if (poker.phase === "dealt") playPokerDraw();
          else playPokerDeal();
        }
      }
      if (e.code === "KeyD" || e.code === "KeyT") {
        e.preventDefault();
        if (p.station === "craps") playCraps("pass");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, trackingMode, view, popOut, playSlots, playCraps, playPokerDeal, playPokerDraw, poker.phase, possessed, patrons]);

  return null;
}
