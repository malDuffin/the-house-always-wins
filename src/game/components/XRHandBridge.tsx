import { useFrame, useThree } from "@react-three/fiber";
import { useXR } from "@react-three/xr";
import { useEffect, useRef } from "react";
import { useGameStore } from "@/game/store";
import { synthesizeJoints } from "@/game/tracking/mediapipe";
import type { TrackedHand, TrackingFrame } from "@/game/tracking/types";

export function XRHandBridge({
  trackingFrameRef,
}: {
  trackingFrameRef: React.MutableRefObject<TrackingFrame | null>;
}) {
  const session = useXR((s) => s.session);
  const gl = useThree((s) => s.gl);
  const prev = useRef<
    Map<string, { x: number; y: number; z: number; t: number }>
  >(new Map());

  useEffect(() => {
    if (session) {
      useGameStore.getState().setTrackingMode("webxr");
      useGameStore.getState().setTrackingReady(true);
      useGameStore.getState().setCameraAllowed(true);
    }
  }, [session]);

  useFrame(() => {
    if (!session) return;
    const xrFrame = gl.xr.getFrame?.();
    if (!xrFrame) return;
    const now = performance.now();
    const hands: TrackedHand[] = [];
    for (const src of session.inputSources) {
      if (!src.hand) continue;
      const handedness: "Left" | "Right" = src.handedness === "left" ? "Left" : "Right";
      const wristJ = src.hand.get("wrist");
      const indexJ = src.hand.get("index-finger-tip");
      const middleJ = src.hand.get("middle-finger-tip");
      if (!wristJ || !indexJ || !middleJ) continue;
      const space = gl.xr.getReferenceSpace();
      if (!space) continue;
      const wristPose = xrFrame.getJointPose?.(wristJ, space);
      const indexPose = xrFrame.getJointPose?.(indexJ, space);
      const middlePose = xrFrame.getJointPose?.(middleJ, space);
      if (!wristPose || !indexPose || !middlePose) continue;
      const wrist = {
        x: wristPose.transform.position.x,
        y: wristPose.transform.position.y,
        z: wristPose.transform.position.z,
      };
      const indexTip = {
        x: indexPose.transform.position.x,
        y: indexPose.transform.position.y,
        z: indexPose.transform.position.z,
      };
      const middleTip = {
        x: middlePose.transform.position.x,
        y: middlePose.transform.position.y,
        z: middlePose.transform.position.z,
      };
      const pinch =
        Math.hypot(
          indexTip.x - middleTip.x,
          indexTip.y - middleTip.y,
          indexTip.z - middleTip.z,
        ) < 0.025
          ? 1
          : 0.1;
      const sceneJoints = synthesizeJoints(wrist, indexTip, middleTip, 0.8, pinch, handedness);
      const last = prev.current.get(handedness);
      const dt = last ? Math.max(0.016, (now - last.t) / 1000) : 0.016;
      const velocity = last
        ? {
            x: (wrist.x - last.x) / dt,
            y: (wrist.y - last.y) / dt,
            z: (wrist.z - last.z) / dt,
          }
        : { x: 0, y: 0, z: 0 };
      prev.current.set(handedness, { x: wrist.x, y: wrist.y, z: wrist.z, t: now });
      hands.push({
        handedness,
        landmarks: [],
        sceneJoints,
        wrist,
        indexTip,
        middleTip,
        pinch,
        open: 1 - pinch,
        velocity,
        confidence: 0.9,
      });
    }
    trackingFrameRef.current = {
      hands,
      face: null,
      source: "webxr",
      timestamp: now,
    };
  });

  return null;
}
