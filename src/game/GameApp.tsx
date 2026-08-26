import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { bootFail, bootLog, bootOk, bootRun, bootUnblock } from "@/game/boot";
import { loadXrKit, subscribeXrKit } from "@/game/xrKit";
import { initJuice, unlockAudio } from "@/game/juice";
import { quality } from "@/game/quality";
import { useGameStore } from "@/game/store";
import type { TrackingFrame } from "@/game/tracking/types";
import { BootScreen } from "@/game/ui/BootScreen";
import { HUD } from "@/game/ui/HUD";
import { StartScreen } from "@/game/ui/StartScreen";
import { TouchControls } from "@/game/ui/TouchControls";
import { TrackingOverlay } from "@/game/ui/TrackingOverlay";

type CanvasMod = {
  GameCanvas: ComponentType<{
    trackingFrameRef: React.MutableRefObject<TrackingFrame | null>;
    onGlReady?: (info: string) => void;
    onFloorReady?: () => void;
  }>;
};

export function GameApp() {
  const openFloor = useGameStore((s) => s.openFloor);
  const setTrackingMode = useGameStore((s) => s.setTrackingMode);
  const setTrackingReady = useGameStore((s) => s.setTrackingReady);
  const setCameraAllowed = useGameStore((s) => s.setCameraAllowed);
  const setXrSupported = useGameStore((s) => s.setXrSupported);
  const phase = useGameStore((s) => s.phase);
  const trackingMode = useGameStore((s) => s.trackingMode);
  const xrSupported = useGameStore((s) => s.xrSupported);

  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [canvasMod, setCanvasMod] = useState<CanvasMod | null>(null);
  const [glReady, setGlReady] = useState(false);
  const [floorReady, setFloorReady] = useState(false);
  const [giveUp, setGiveUp] = useState(false);
  const [queuedOpen, setQueuedOpen] = useState(false);
  const trackerRef = useRef<import("@/game/tracking/mediapipe").MediaPipeTracker | null>(null);
  const trackingFrameRef = useRef<TrackingFrame | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    initJuice();
    bootLog("House PA initialized");
  }, []);

  useEffect(() => {
    bootRun("glkit", "Three.js + R3F (local npm)");
    const t0 = performance.now();
    const watchdog = window.setTimeout(() => {
      bootLog("Still fetching the local three.js bundle — not a CDN, just a fat module", "warn");
    }, 4000);
    const hard = window.setTimeout(() => {
      bootLog("WebGL kit slow. Menu is open — Open the floor will wait on it.", "warn");
      bootFail("glkit", "still loading");
      bootUnblock();
      setGiveUp(true);
    }, 20000);
    import("@/game/components/GameCanvas")
      .then((m) => {
        window.clearTimeout(watchdog);
        window.clearTimeout(hard);
        bootOk("glkit", `${Math.round(performance.now() - t0)}ms`);
        bootRun("context", "requesting WebGL");
        setCanvasMod(m);
      })
      .catch((err: unknown) => {
        window.clearTimeout(watchdog);
        window.clearTimeout(hard);
        bootFail("glkit", err instanceof Error ? err.message : "canvas import failed");
        bootUnblock();
        setGiveUp(true);
      });
    return () => {
      window.clearTimeout(watchdog);
      window.clearTimeout(hard);
    };
  }, []);

  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        if (!navigator.xr) {
          if (!disposed) setXrSupported(false);
          bootLog("No WebXR on this device");
          return;
        }
        const vr = await navigator.xr.isSessionSupported("immersive-vr");
        let ar = false;
        try {
          ar = await navigator.xr.isSessionSupported("immersive-ar");
        } catch {
          ar = false;
        }
        if (!disposed) {
          setXrSupported(!!(vr || ar));
          bootLog(vr || ar ? "WebXR available" : "WebXR present, no VR/AR session");
        }
      } catch {
        if (!disposed) setXrSupported(false);
      }
    })();
    return () => {
      disposed = true;
    };
  }, [setXrSupported]);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const tracker = trackerRef.current;
      if (tracker?.isReady) {
        const frame = tracker.update();
        if (frame) trackingFrameRef.current = frame;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const enableCamera = useCallback(async () => {
    unlockAudio();
    setCameraBusy(true);
    setCameraError(null);
    try {
      const { MediaPipeTracker } = await import("@/game/tracking/mediapipe");
      if (!trackerRef.current) trackerRef.current = new MediaPipeTracker();
      await trackerRef.current.init();
      setCameraAllowed(true);
      setTrackingMode("mediapipe");
      setTrackingReady(true);
      const v = trackerRef.current.getVideoEl();
      if (v && videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = v.srcObject;
        void videoPreviewRef.current.play().catch(() => {});
      }
    } catch (e) {
      console.error(e);
      setCameraError(
        e instanceof Error
          ? e.message
          : "Camera permission denied or unavailable",
      );
      setTrackingMode("none");
    } finally {
      setCameraBusy(false);
    }
  }, [setCameraAllowed, setTrackingMode, setTrackingReady]);

  const tryOpen = useCallback(() => {
    unlockAudio();
    setTrackingMode("none");
    if (!glReady) {
      setQueuedOpen(true);
      bootLog("Open queued — waiting on GPU context", "warn");
      bootRun("context", "still waiting");
      return;
    }
    openFloor();
    bootRun("floor", "seating the room");
  }, [glReady, openFloor, setTrackingMode]);

  useEffect(() => {
    if (glReady && queuedOpen) {
      setQueuedOpen(false);
      openFloor();
      bootRun("floor", "seating the room");
    }
  }, [glReady, queuedOpen, openFloor]);

  const playTracking = useCallback(async () => {
    unlockAudio();
    await enableCamera();
    tryOpen();
  }, [enableCamera, tryOpen]);

  const enterXR = useCallback(async () => {
    unlockAudio();
    try {
      bootLog("Loading WebXR kit on demand");
      const kit = await loadXrKit();
      tryOpen();
      try {
        await kit.xrStore.enterVR();
      } catch {
        await kit.xrStore.enterAR();
      }
      setTrackingMode("webxr");
    } catch (e) {
      console.error(e);
      setCameraError(
        e instanceof Error ? e.message : "Could not enter XR session",
      );
    }
  }, [setTrackingMode, tryOpen]);

  useEffect(() => {
    if (phase !== "playing") return;
    const v = trackerRef.current?.getVideoEl();
    if (v && videoPreviewRef.current && v.srcObject) {
      videoPreviewRef.current.srcObject = v.srcObject;
      void videoPreviewRef.current.play().catch(() => {});
    }
  }, [phase]);

  useEffect(() => {
    let storeUnsub = () => {};
    const unsub = subscribeXrKit((kit) => {
      storeUnsub();
      storeUnsub = kit.xrStore.subscribe((s, prev) => {
        if (prev.session && !s.session) {
          if (useGameStore.getState().trackingMode === "webxr") {
            useGameStore.getState().setTrackingMode("none");
          }
        }
      });
    });
    return () => {
      unsub();
      storeUnsub();
    };
  }, []);

  const showVideo = phase === "playing" && trackingMode === "mediapipe";
  const showOverlay = phase === "playing" && trackingMode === "mediapipe";
  const Canvas = canvasMod?.GameCanvas;
  const showBoot = phase === "playing" && !floorReady;

  return (
    <div
      id="game-root"
      className="relative h-dvh w-full overflow-hidden bg-bg select-none"
      style={{ touchAction: "none", overscrollBehavior: "none" }}
    >
      {Canvas && (
        <Canvas
          trackingFrameRef={trackingFrameRef}
          onGlReady={(info) => {
            bootOk("context", info);
            setGlReady(true);
          }}
          onFloorReady={() => {
            bootOk("floor", "room seated");
            bootOk("ready", "doors open");
            setFloorReady(true);
          }}
        />
      )}

      {showVideo && (
        <video
          ref={videoPreviewRef}
          className="pointer-events-none absolute z-10 rounded-xl object-cover opacity-75 shadow-lg ring-1 ring-white/20"
          muted
          playsInline
          autoPlay
          style={{
            transform: "scaleX(-1)",
            width: quality.isMobile ? 96 : 144,
            height: quality.isMobile ? 72 : 96,
            right: "max(0.75rem, env(safe-area-inset-right))",
            bottom: quality.isMobile
              ? "max(7rem, calc(env(safe-area-inset-bottom) + 6rem))"
              : "max(8rem, calc(env(safe-area-inset-bottom) + 7rem))",
          }}
        />
      )}

      <TrackingOverlay
        trackingFrameRef={trackingFrameRef}
        active={showOverlay}
      />

      <StartScreen
        onPlay={tryOpen}
        onPlayWithTracking={playTracking}
        onEnterXR={enterXR}
        xrSupported={xrSupported}
        busy={cameraBusy || queuedOpen}
        floorReady={glReady}
      />

      <HUD
        onEnableCamera={enableCamera}
        onEnterXR={enterXR}
        cameraBusy={cameraBusy}
        cameraError={cameraError}
      />

      <TouchControls />

      {showBoot && (
        <div className="absolute inset-0 z-40">
          <BootScreen />
        </div>
      )}
    </div>
  );
}
