import type { FaceLandmarker, HandLandmarker } from "@mediapipe/tasks-vision";
import type { TrackedFace, TrackedHand, TrackingFrame, Vec3 } from "./types";

const WASM_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm";
const HAND_MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const WRIST = 0;
const INDEX_TIP = 8;
const MIDDLE_TIP = 12;
const THUMB_TIP = 4;
const PINKY_MCP = 17;

const NOSE_TIP = 1;
const LEFT_CHEEK = 234;
const RIGHT_CHEEK = 454;
const FOREHEAD = 10;
const CHIN = 152;
const UPPER_LIP = 13;
const LOWER_LIP = 14;
const LEFT_TEMPLE = 127;
const RIGHT_TEMPLE = 356;

type PrevHand = { wrist: Vec3; t: number };

/** Map normalized landmark → casino table scene space (mirrored) */
export function landmarkToScene(p: { x: number; y: number; z: number }): Vec3 {
  const x = (0.5 - p.x) * 2.6;
  const y = 0.75 + (0.55 - p.y) * 1.35;
  const z = 0.35 + p.z * 1.6 + (0.5 - p.y) * 0.35;
  return { x, y, z };
}

/**
 * Synthetic 21 joints when only wrist/tips available (pointer / coarse XR).
 * Sized large enough that the skeleton is obvious over the felt.
 */
export function synthesizeJoints(
  wrist: Vec3,
  indexTip: Vec3,
  middleTip: Vec3,
  open: number,
  pinch: number,
  handedness: "Left" | "Right",
): Vec3[] {
  const side = handedness === "Left" ? -1 : 1;
  const forward = {
    x: indexTip.x - wrist.x,
    y: indexTip.y - wrist.y,
    z: indexTip.z - wrist.z,
  };
  let fl = Math.hypot(forward.x, forward.y, forward.z);
  // Guarantee a readable hand length even if tips are too close
  if (fl < 0.12) {
    forward.x = 0;
    forward.y = -0.02;
    forward.z = -0.18;
    fl = Math.hypot(forward.x, forward.y, forward.z);
  }
  forward.x /= fl;
  forward.y /= fl;
  forward.z /= fl;

  // Perpendicular across the palm
  let right = { x: side * forward.z, y: 0, z: -side * forward.x };
  let rl = Math.hypot(right.x, right.z);
  if (rl < 1e-4) right = { x: side, y: 0, z: 0 };
  else {
    right.x /= rl;
    right.z /= rl;
  }
  const up = { x: 0, y: 1, z: 0 };

  const joints: Vec3[] = Array.from({ length: 21 }, () => ({ ...wrist }));
  joints[0] = { ...wrist };

  const spread = 0.055 + open * 0.03;
  const fingerBaseX = [-0.02, -spread * 0.6, 0, spread * 0.55, spread * 1.05];
  const fingerLen = [0.12, 0.17, 0.19, 0.17, 0.14].map(
    (l) => l * (0.65 + open * 0.45),
  );
  const curl = (1 - open) * 0.75 + pinch * 0.3;

  // Thumb chain 1–4
  for (let i = 0; i < 4; i++) {
    const t = (i + 1) / 4;
    joints[1 + i] = {
      x:
        wrist.x +
        right.x * 0.08 * side +
        forward.x * 0.1 * t +
        up.x * 0.03 * t,
      y: wrist.y + 0.035 + forward.y * 0.08 * t - curl * 0.03 * t,
      z: wrist.z + right.z * 0.08 * side + forward.z * 0.1 * t,
    };
  }
  if (pinch > 0.5) {
    // Pinch: pull thumb toward index
    joints[4] = {
      x: indexTip.x * 0.55 + joints[4]!.x * 0.45,
      y: indexTip.y * 0.55 + joints[4]!.y * 0.45,
      z: indexTip.z * 0.55 + joints[4]!.z * 0.45,
    };
  }

  const chains = [
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [17, 18, 19, 20],
  ];
  chains.forEach((chain, fi) => {
    const baseOff = fingerBaseX[fi + 1]! * side * 1.15;
    const len = fingerLen[fi + 1]!;
    const tipTarget =
      fi === 0
        ? indexTip
        : fi === 1
          ? middleTip
          : {
              x: wrist.x + forward.x * len + right.x * baseOff,
              y: wrist.y + forward.y * len - curl * 0.06 + 0.02,
              z: wrist.z + forward.z * len + right.z * baseOff,
            };
    // Ensure tips have enough separation from wrist
    const tipDist = Math.hypot(
      tipTarget.x - wrist.x,
      tipTarget.y - wrist.y,
      tipTarget.z - wrist.z,
    );
    let tip = tipTarget;
    if (tipDist < len * 0.7) {
      tip = {
        x: wrist.x + forward.x * len + right.x * baseOff,
        y: wrist.y + forward.y * len + 0.02 - curl * 0.05,
        z: wrist.z + forward.z * len + right.z * baseOff,
      };
    }
    for (let j = 0; j < 4; j++) {
      const t = (j + 1) / 4;
      const curlY = -curl * 0.07 * t * t;
      joints[chain[j]!] = {
        x: wrist.x + (tip.x - wrist.x) * t + right.x * baseOff * (1 - t * 0.25),
        y: wrist.y + (tip.y - wrist.y) * t + curlY + 0.015,
        z: wrist.z + (tip.z - wrist.z) * t + right.z * baseOff * (1 - t * 0.25),
      };
    }
  });
  joints[8] = { ...indexTip };
  joints[12] = { ...middleTip };
  // Keep index/middle tips reachable if caller passed short vectors
  if (
    Math.hypot(
      joints[8]!.x - wrist.x,
      joints[8]!.y - wrist.y,
      joints[8]!.z - wrist.z,
    ) < 0.1
  ) {
    joints[8] = {
      x: wrist.x + forward.x * fingerLen[1]! + right.x * fingerBaseX[1]! * side,
      y: wrist.y + 0.02,
      z: wrist.z + forward.z * fingerLen[1]! + right.z * fingerBaseX[1]! * side,
    };
  }
  if (
    Math.hypot(
      joints[12]!.x - wrist.x,
      joints[12]!.y - wrist.y,
      joints[12]!.z - wrist.z,
    ) < 0.1
  ) {
    joints[12] = {
      x: wrist.x + forward.x * fingerLen[2]!,
      y: wrist.y + 0.025,
      z: wrist.z + forward.z * fingerLen[2]!,
    };
  }
  void THUMB_TIP;
  void PINKY_MCP;
  return joints;
}

export class MediaPipeTracker {
  private hands: HandLandmarker | null = null;
  private face: FaceLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private prevHands = new Map<string, PrevHand>();
  private lastVideoTime = -1;
  isReady = false;

  async init() {
    const vision = await import("@mediapipe/tasks-vision");
    const { FilesetResolver, HandLandmarker, FaceLandmarker } = vision;
    const fileset = await FilesetResolver.forVisionTasks(WASM_CDN);

    this.hands = await HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: HAND_MODEL, delegate: "GPU" },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    this.face = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: FACE_MODEL, delegate: "GPU" },
      runningMode: "VIDEO",
      numFaces: 1,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
    });

    this.video = document.createElement("video");
    this.video.setAttribute("playsinline", "true");
    this.video.muted = true;
    this.video.autoplay = true;

    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });
    this.video.srcObject = this.stream;
    await this.video.play();
    this.isReady = true;
  }

  getVideoEl() {
    return this.video;
  }

  stop() {
    this.isReady = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) {
      this.video.srcObject = null;
      this.video = null;
    }
    this.hands?.close();
    this.face?.close();
    this.hands = null;
    this.face = null;
  }

  update(): TrackingFrame | null {
    if (!this.isReady || !this.video || !this.hands) return null;
    const v = this.video;
    if (v.readyState < 2) return null;
    const now = performance.now();
    if (v.currentTime === this.lastVideoTime) {
      // still emit last structure? return null and let caller keep previous
      return null;
    }
    this.lastVideoTime = v.currentTime;

    const handRes = this.hands.detectForVideo(v, now);
    const hands: TrackedHand[] = [];
    const count = handRes.landmarks?.length ?? 0;
    for (let i = 0; i < count; i++) {
      const lm = handRes.landmarks[i]!;
      const handedRaw = handRes.handednesses?.[i]?.[0]?.categoryName ?? "Right";
      const handedness: "Left" | "Right" =
        handedRaw === "Left" ? "Left" : "Right";
      const sceneJoints = lm.map((p) => landmarkToScene(p));
      const wrist = sceneJoints[WRIST]!;
      const indexTip = sceneJoints[INDEX_TIP]!;
      const middleTip = sceneJoints[MIDDLE_TIP]!;
      const thumbTip = sceneJoints[THUMB_TIP]!;
      const pinchDist = Math.hypot(
        thumbTip.x - indexTip.x,
        thumbTip.y - indexTip.y,
        thumbTip.z - indexTip.z,
      );
      const pinch = Math.max(0, Math.min(1, 1 - pinchDist / 0.12));
      const pinky = sceneJoints[PINKY_MCP]!;
      const open = Math.max(
        0,
        Math.min(
          1,
          Math.hypot(indexTip.x - wrist.x, indexTip.y - wrist.y, indexTip.z - wrist.z) /
            0.22,
        ),
      );
      void pinky;

      const key = handedness;
      const prev = this.prevHands.get(key);
      let velocity = { x: 0, y: 0, z: 0 };
      if (prev) {
        const dt = Math.max(0.001, (now - prev.t) / 1000);
        velocity = {
          x: (wrist.x - prev.wrist.x) / dt,
          y: (wrist.y - prev.wrist.y) / dt,
          z: (wrist.z - prev.wrist.z) / dt,
        };
      }
      this.prevHands.set(key, { wrist: { ...wrist }, t: now });

      hands.push({
        handedness,
        landmarks: lm.map((p) => ({ x: p.x, y: p.y, z: p.z })),
        sceneJoints,
        wrist,
        indexTip,
        middleTip,
        pinch,
        open,
        velocity,
        confidence: handRes.handednesses?.[i]?.[0]?.score ?? 0.9,
      });
    }

    let face: TrackedFace | null = null;
    if (this.face) {
      const faceRes = this.face.detectForVideo(v, now);
      const flm = faceRes.faceLandmarks?.[0];
      if (flm) {
        const nose = flm[NOSE_TIP]!;
        const left = flm[LEFT_CHEEK] ?? flm[LEFT_TEMPLE]!;
        const right = flm[RIGHT_CHEEK] ?? flm[RIGHT_TEMPLE]!;
        const forehead = flm[FOREHEAD]!;
        const chin = flm[CHIN]!;
        const upper = flm[UPPER_LIP]!;
        const lower = flm[LOWER_LIP]!;

        const midX = (left.x + right.x) * 0.5;
        const yaw = Math.max(-1, Math.min(1, (midX - nose.x) * 8));
        const faceH = Math.max(0.01, chin.y - forehead.y);
        const pitch = Math.max(
          -1,
          Math.min(1, ((nose.y - forehead.y) / faceH - 0.45) * 3.2),
        );
        const roll = Math.max(
          -1,
          Math.min(1, Math.atan2(right.y - left.y, right.x - left.x) * 2.2),
        );
        const mouthOpen = Math.max(
          0,
          Math.min(1, (lower.y - upper.y) / faceH * 4),
        );

        face = {
          nose: landmarkToScene(nose),
          yaw,
          pitch,
          roll,
          mouthOpen,
          normX: nose.x,
          normY: nose.y,
        };
      }
    }

    return {
      hands,
      face,
      source: "mediapipe",
      timestamp: now,
    };
  }
}
