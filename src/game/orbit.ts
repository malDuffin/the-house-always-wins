/** Drag spins yaw/pitch (turntable). Wheel/pinch changes zoom. */
export type OrbitState = {
  yaw: number;
  pitch: number;
  zoom: number;
};

export const PITCH_MIN = -0.42;
export const PITCH_MAX = 0.72;
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 1.85;

export function clampPitch(v: number) {
  return Math.max(PITCH_MIN, Math.min(PITCH_MAX, v));
}

export function clampZoom(v: number) {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, v));
}
