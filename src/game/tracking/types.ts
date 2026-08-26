export type Vec3 = { x: number; y: number; z: number };

/** MediaPipe-style 21-point hand (scene space) */
export type TrackedHand = {
  handedness: "Left" | "Right";
  /** Normalized image coords 0–1 (x right, y down) — for 2D overlay if needed */
  landmarks: Vec3[];
  /** All 21 joints mapped into table/scene space (prefer for 3D mesh) */
  sceneJoints: Vec3[];
  /** World-ish coords mapped into table space */
  wrist: Vec3;
  indexTip: Vec3;
  middleTip: Vec3;
  pinch: number; // 0 open → 1 pinch
  open: number; // 0 fist → 1 open
  velocity: Vec3;
  confidence?: number;
};

export type TrackedFace = {
  /** Nose tip in scene-ish coords */
  nose: Vec3;
  /** Head yaw approx −1…1 (left…right from user view, mirrored) */
  yaw: number;
  /** Head pitch approx −1…1 (up…down) */
  pitch: number;
  /** Head roll approx −1…1 */
  roll: number;
  /** Mouth openness 0…1 */
  mouthOpen: number;
  /** Normalized nose in image (0–1) for parallax source */
  normX: number;
  normY: number;
};

export type TrackingFrame = {
  hands: TrackedHand[];
  face: TrackedFace | null;
  source: "mediapipe" | "webxr" | "pointer";
  timestamp: number;
};

export type GestureEvents = {
  leverPull: number;
  diceShake: number;
  throwImpulse: Vec3 | null;
  rake: boolean;
  rakeDir: Vec3;
  flipSide: boolean;
};

/** MediaPipe hand connections for skeleton drawing */
export const HAND_CONNECTIONS: [number, number][] = [
  // thumb
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  // index
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  // middle
  [0, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  // ring
  [0, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  // pinky
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  // palm fan
  [5, 9],
  [9, 13],
  [13, 17],
];

export const TIP_INDICES = [4, 8, 12, 16, 20] as const;
