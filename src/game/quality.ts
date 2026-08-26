/** Adaptive quality for mobile / desktop / XR */

export type QualityTier = "low" | "medium" | "high";

export type QualitySettings = {
  tier: QualityTier;
  dpr: [number, number];
  shadows: boolean;
  shadowMap: number;
  particles: number; // scale 0..1
  bloom: boolean;
  aa: boolean;
  isMobile: boolean;
  isTouch: boolean;
};

export function detectQuality(): QualitySettings {
  if (typeof window === "undefined") {
    return {
      tier: "medium",
      dpr: [1, 1.5],
      shadows: true,
      shadowMap: 1024,
      particles: 0.7,
      bloom: false,
      aa: true,
      isMobile: false,
      isTouch: false,
    };
  }

  const ua = navigator.userAgent || "";
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 900);
  const isTouch = navigator.maxTouchPoints > 0;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const dpr = window.devicePixelRatio || 1;

  let tier: QualityTier = "high";
  if (isMobile || cores <= 4 || mem <= 4) tier = "medium";
  if (isMobile && (cores <= 4 || mem <= 2 || dpr >= 3)) tier = "low";

  if (tier === "low") {
    return {
      tier,
      dpr: [1, 1.25],
      shadows: false,
      shadowMap: 512,
      particles: 0.4,
      bloom: false,
      aa: false,
      isMobile,
      isTouch,
    };
  }
  if (tier === "medium") {
    return {
      tier,
      dpr: [1, 1.5],
      shadows: true,
      shadowMap: 1024,
      particles: 0.7,
      bloom: false,
      aa: true,
      isMobile,
      isTouch,
    };
  }
  return {
    tier,
    dpr: [1, Math.min(2, dpr)],
    shadows: true,
    shadowMap: 2048,
    particles: 1,
    bloom: true,
    aa: true,
    isMobile,
    isTouch,
  };
}

export const quality = detectQuality();
