import { Canvas } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitState } from "@/game/orbit";
import { clampPitch, clampZoom } from "@/game/orbit";
import { quality } from "@/game/quality";
import { useGameStore } from "@/game/store";
import type { TrackingFrame } from "@/game/tracking/types";
import { pickFloor } from "@/game/floorPick";
import { subscribeXrKit, type XrKit } from "@/game/xrKit";

const GameWorld = lazy(() =>
  import("./GameWorld").then((m) => ({ default: m.GameWorld })),
);

type Props = {
  trackingFrameRef: React.MutableRefObject<TrackingFrame | null>;
  onGlReady?: (info: string) => void;
  onFloorReady?: () => void;
};

function isUiTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  return !!target.closest(
    'button, a, input, select, textarea, [role="button"], [data-no-look]',
  );
}

export function GameCanvas({ trackingFrameRef, onGlReady, onFloorReady }: Props) {
  const orbitRef = useRef<OrbitState>({ yaw: 0, pitch: 0, zoom: 1 });
  const lookDragging = useRef(false);
  const lastDrag = useRef<{ x: number; y: number } | null>(null);
  const downAt = useRef<{ x: number; y: number } | null>(null);
  const dragMoved = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);
  const phase = useGameStore((s) => s.phase);
  const view = useGameStore((s) => s.view);

  useEffect(() => {
    if (phase === "playing" && view === "floor") {
      orbitRef.current.yaw = 0;
      orbitRef.current.pitch = 0;
      orbitRef.current.zoom = 1;
    }
  }, [phase]);
  const glNotified = useRef(false);
  const floorNotified = useRef(false);
  const [xr, setXr] = useState<XrKit | null>(null);

  useEffect(() => subscribeXrKit(setXr), []);

  useEffect(() => {
    const el = document.getElementById("game-root");
    if (!el) return;

    const normFromEvent = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
        px: e.clientX,
        py: e.clientY,
      };
    };

    const pinchDist = () => {
      const pts = [...pointers.current.values()];
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
    };

    const onMove = (e: PointerEvent) => {
      if (pointers.current.has(e.pointerId)) {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (pointers.current.size >= 2) {
        const d = pinchDist();
        if (!pinchStart.current) {
          pinchStart.current = { dist: d, zoom: orbitRef.current.zoom };
        } else if (pinchStart.current.dist > 8) {
          orbitRef.current.zoom = clampZoom(
            pinchStart.current.zoom * (d / pinchStart.current.dist),
          );
        }
        dragMoved.current = true;
        lookDragging.current = false;
        return;
      }
      const { px, py } = normFromEvent(e);
      const pressed = e.buttons > 0;
      if (lookDragging.current && pressed && lastDrag.current) {
        const dx = px - lastDrag.current.x;
        const dy = py - lastDrag.current.y;
        lastDrag.current = { x: px, y: py };
        if (downAt.current && Math.hypot(px - downAt.current.x, py - downAt.current.y) > 14) {
          dragMoved.current = true;
        }
        orbitRef.current.yaw += dx * 0.0065;
        orbitRef.current.pitch = clampPitch(orbitRef.current.pitch + dy * 0.0045);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (isUiTarget(e.target)) return;
      const t = e.target as Element | null;
      const on3d =
        !!t &&
        (t.tagName === "CANVAS" ||
          !!t.closest("#game-canvas-hit") ||
          !t.closest(".pointer-events-auto"));
      if (!on3d) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size >= 2) {
        pinchStart.current = { dist: pinchDist(), zoom: orbitRef.current.zoom };
        lookDragging.current = false;
        dragMoved.current = true;
        return;
      }
      lookDragging.current = true;
      dragMoved.current = false;
      const { px, py } = normFromEvent(e);
      lastDrag.current = { x: px, y: py };
      downAt.current = { x: px, y: py };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };

    const endDrag = (e: PointerEvent) => {
      const { x: nx, y: ny } = normFromEvent(e);
      const wasClick = lookDragging.current && !dragMoved.current && pointers.current.size <= 1;
      pointers.current.delete(e.pointerId);
      if (pointers.current.size < 2) pinchStart.current = null;
      lookDragging.current = false;
      lastDrag.current = null;
      if (wasClick && useGameStore.getState().phase === "playing") {
        pickFloor(nx, ny);
      }
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };

    const onLeave = () => {
      lookDragging.current = false;
      lastDrag.current = null;
    };

    const onWheel = (e: WheelEvent) => {
      if (isUiTarget(e.target)) return;
      e.preventDefault();
      const next = orbitRef.current.zoom * (e.deltaY > 0 ? 1.08 : 0.92);
      orbitRef.current.zoom = clampZoom(next);
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", endDrag);
      el.removeEventListener("pointercancel", endDrag);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("wheel", onWheel);
    };
  }, []);

  const world = phase === "playing" && (
    <GameWorld
      trackingFrameRef={trackingFrameRef}
      orbitRef={orbitRef}
      onReady={() => {
        if (!floorNotified.current) {
          floorNotified.current = true;
          onFloorReady?.();
        }
      }}
    />
  );

  return (
    <div id="game-canvas-hit" className="absolute inset-0 z-0">
      <Canvas
        className="h-full w-full touch-none"
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          touchAction: "none",
        }}
        shadows={quality.shadows}
        dpr={quality.dpr}
        gl={{
          antialias: quality.aa,
          powerPreference: "default",
          alpha: false,
          stencil: false,
          preserveDrawingBuffer: true,
          failIfMajorPerformanceCaveat: false,
        }}
        camera={{ position: [0, 11.2, 15.8], fov: 48, near: 0.05, far: 90 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.4;
          gl.shadowMap.enabled = quality.shadows;
          gl.shadowMap.type = THREE.PCFShadowMap;
          gl.setClearColor(new THREE.Color("#221c28"), 1);
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
          });
          if (!glNotified.current) {
            glNotified.current = true;
            const ctx = gl.getContext();
            const info =
              (ctx && ctx.getParameter(ctx.VERSION)) ||
              (gl.capabilities.isWebGL2 ? "WebGL2" : "WebGL");
            onGlReady?.(String(info).slice(0, 72));
          }
        }}
      >
        {xr ? (
          <xr.XR store={xr.xrStore}>
            <xr.XROrigin position={[0, 0, 0.9]} />
            <Suspense fallback={null}>
              {world}
              <xr.XRHandBridge trackingFrameRef={trackingFrameRef} />
            </Suspense>
          </xr.XR>
        ) : (
          <Suspense fallback={null}>{world}</Suspense>
        )}
      </Canvas>
    </div>
  );
}
