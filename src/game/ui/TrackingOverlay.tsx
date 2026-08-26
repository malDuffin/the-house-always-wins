import { useEffect, useRef } from "react";
import { HAND_CONNECTIONS } from "@/game/tracking/types";
import type { TrackingFrame } from "@/game/tracking/types";
import { useGameStore } from "@/game/store";

type Props = {
  trackingFrameRef: React.MutableRefObject<TrackingFrame | null>;
  /** When true, draws a larger corner panel with skeleton + face */
  active: boolean;
};

/**
 * 2D liquid-glass panel that mirrors MediaPipe landmarks so the player
 * can *see* what the tracker is doing (hands skeleton + face box).
 */
export function TrackingOverlay({ trackingFrameRef, active }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackingMode = useGameStore((s) => s.trackingMode);
  const handsVisible = useGameStore((s) => s.handsVisible);
  const faceVisible = useGameStore((s) => s.faceVisible);

  useEffect(() => {
    if (!active) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const W = 280;
    const H = 210;
    c.width = W;
    c.height = H;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const frame = trackingFrameRef.current;
      ctx.clearRect(0, 0, W, H);

      ctx.fillStyle = "rgba(10, 12, 18, 0.55)";
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo((W * i) / 4, 0);
        ctx.lineTo((W * i) / 4, H);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, (H * i) / 4);
        ctx.lineTo(W, (H * i) / 4);
        ctx.stroke();
      }

      if (!frame) {
        ctx.fillStyle = "rgba(154,148,136,0.9)";
        ctx.font = "12px system-ui,sans-serif";
        ctx.fillText("Waiting for tracking…", 16, H / 2);
        return;
      }

      // Mirror X so it matches selfie preview
      const mx = (x: number) => (1 - x) * W;
      const my = (y: number) => y * H;

      if (frame.face) {
        const fx = mx(frame.face.normX);
        const fy = my(frame.face.normY);
        const boxW = 70;
        const boxH = 90;
        ctx.strokeStyle = "rgba(255, 224, 138, 0.9)";
        ctx.lineWidth = 2;
        ctx.strokeRect(fx - boxW / 2, fy - boxH / 2, boxW, boxH);
        ctx.beginPath();
        ctx.moveTo(fx - 12, fy);
        ctx.lineTo(fx + 12, fy);
        ctx.moveTo(fx, fy - 12);
        ctx.lineTo(fx, fy + 12);
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 224, 138, 0.85)";
        ctx.fillRect(
          fx - 30,
          fy + boxH / 2 + 6,
          60 * ((frame.face.yaw + 1) / 2),
          4,
        );
        ctx.fillRect(
          fx + boxW / 2 + 6,
          fy - 30,
          4,
          60 * ((frame.face.pitch + 1) / 2),
        );
        ctx.font = "10px system-ui,sans-serif";
        ctx.fillText("FACE · parallax", fx - 34, fy - boxH / 2 - 6);
      }

      for (const hand of frame.hands) {
        const color =
          hand.handedness === "Left"
            ? "rgba(78, 200, 255, 0.95)"
            : "rgba(255, 210, 74, 0.95)";
        const lms = hand.landmarks;
        if (!lms.length) continue;

        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        for (const [a, b] of HAND_CONNECTIONS) {
          const pa = lms[a];
          const pb = lms[b];
          if (!pa || !pb) continue;
          ctx.beginPath();
          ctx.moveTo(mx(pa.x), my(pa.y));
          ctx.lineTo(mx(pb.x), my(pb.y));
          ctx.stroke();
        }

        for (let i = 0; i < lms.length; i++) {
          const p = lms[i]!;
          const r = i === 0 ? 5 : i === 8 ? 5.5 : 3.2;
          ctx.beginPath();
          ctx.fillStyle = i === 0 || i === 8 ? "#ffffff" : color;
          ctx.arc(mx(p.x), my(p.y), r, 0, Math.PI * 2);
          ctx.fill();
        }

        const w = lms[0];
        if (w) {
          ctx.fillStyle = color;
          ctx.font = "bold 11px system-ui,sans-serif";
          ctx.fillText(
            `${hand.handedness} · pinch ${Math.round(hand.pinch * 100)}%`,
            mx(w.x) - 30,
            my(w.y) + 22,
          );
        }
      }

      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "10px system-ui,sans-serif";
      ctx.fillText(
        `${frame.source.toUpperCase()} · ${frame.hands.length} hand${frame.hands.length === 1 ? "" : "s"}${frame.face ? " · face" : ""}`,
        10,
        H - 10,
      );
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active, trackingFrameRef]);

  if (!active) return null;

  return (
    <div
      className="pointer-events-none absolute z-15 liquid-glass overflow-hidden"
      style={{
        left: "max(0.75rem, env(safe-area-inset-left))",
        bottom: "max(7.5rem, calc(env(safe-area-inset-bottom) + 6.5rem))",
        width: 160,
        borderRadius: 16,
      }}
    >
      <canvas
        ref={canvasRef}
        className="block h-auto w-full"
        style={{ aspectRatio: "4/3" }}
      />
      <div className="absolute left-2 top-2 flex flex-wrap gap-1">
        {handsVisible && (
          <span className="rounded-full bg-primary/25 px-1.5 py-0.5 text-[9px] font-medium text-primary ring-1 ring-primary/40">
            Hands
          </span>
        )}
        {faceVisible && (
          <span className="rounded-full bg-primary/25 px-1.5 py-0.5 text-[9px] font-medium text-primary ring-1 ring-primary/40">
            Face
          </span>
        )}
        <span className="rounded-full bg-fg/10 px-1.5 py-0.5 text-[9px] text-muted">
          {trackingMode === "mediapipe" ? "MediaPipe" : trackingMode}
        </span>
      </div>
    </div>
  );
}
