import type { GestureEvents, TrackingFrame, Vec3 } from "./types";

const LEVER_ZONE = { x: 0.95, y: 1.15, z: -0.15, r: 0.38 };
const DICE_ZONE = { x: -0.35, y: 0.95, z: 0.15, r: 0.55 };
const RAKE_ZONE = { x: 0.1, y: 0.95, z: 0.35, r: 0.7 };

function dist(a: Vec3, b: { x: number; y: number; z: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

let lastFlip = 0;
let shakeEnergy = 0;
let prevLeverY = 1.2;
let throwCooldown = 0;

export function evaluateGestures(
  frame: TrackingFrame | null,
  now: number,
  side: "player" | "house",
): GestureEvents {
  const empty: GestureEvents = {
    leverPull: 0,
    diceShake: 0,
    throwImpulse: null,
    rake: false,
    rakeDir: { x: 0, y: 0, z: 0 },
    flipSide: false,
  };
  if (!frame) return empty;

  // Face: look hard left/right to flip sides
  let flipSide = false;
  if (frame.face && Math.abs(frame.face.yaw) > 0.72) {
    if (now - lastFlip > 1400) {
      flipSide = true;
      lastFlip = now;
    }
  }

  let leverPull = 0;
  let diceShake = 0;
  let throwImpulse: Vec3 | null = null;
  let rake = false;
  let rakeDir: Vec3 = { x: 0, y: 0, z: 0 };

  for (const hand of frame.hands) {
    const tip = hand.indexTip;
    const speed = Math.hypot(hand.velocity.x, hand.velocity.y, hand.velocity.z);

    if (side === "player") {
      // Lever: hand near lever, vertical motion down
      if (dist(tip, LEVER_ZONE) < LEVER_ZONE.r) {
        const dy = prevLeverY - tip.y;
        prevLeverY = tip.y;
        if (dy > 0.002) {
          leverPull = Math.min(1, leverPull + dy * 3.5 + hand.pinch * 0.15);
        }
        // Pulling down while pinching feels like a grab
        if (hand.pinch > 0.55 && hand.velocity.y < -0.4) {
          leverPull = Math.min(1, leverPull + 0.35);
        }
      }

      // Dice: shake near dice zone
      if (dist(hand.wrist, DICE_ZONE) < DICE_ZONE.r) {
        shakeEnergy = Math.min(1, shakeEnergy * 0.92 + speed * 0.08);
        diceShake = Math.max(diceShake, shakeEnergy);
        if (throwCooldown < now && shakeEnergy > 0.45 && speed > 1.8) {
          throwImpulse = {
            x: hand.velocity.x * 0.35,
            y: Math.max(0.8, hand.velocity.y * 0.2 + 1.2),
            z: hand.velocity.z * 0.35 - 1.4,
          };
          throwCooldown = now + 900;
          shakeEnergy = 0;
        }
      }
    } else {
      // House: sweeping rake motion across chips
      if (dist(hand.wrist, RAKE_ZONE) < RAKE_ZONE.r) {
        const horiz = Math.hypot(hand.velocity.x, hand.velocity.z);
        if (horiz > 0.55 || hand.open > 0.55) {
          rake = true;
          rakeDir = {
            x: hand.velocity.x,
            y: 0,
            z: hand.velocity.z,
          };
        }
      }
    }
  }

  // Decay shake when idle
  if (frame.hands.length === 0) {
    shakeEnergy *= 0.9;
  }

  return {
    leverPull,
    diceShake,
    throwImpulse,
    rake,
    rakeDir,
    flipSide,
  };
}
