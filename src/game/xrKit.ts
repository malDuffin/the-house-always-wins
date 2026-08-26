import type { ComponentType } from "react";
import type { TrackingFrame } from "@/game/tracking/types";

export type XrKit = {
  xrStore: {
    enterVR: () => Promise<unknown>;
    enterAR: () => Promise<unknown>;
    subscribe: (
      fn: (s: { session?: unknown }, prev: { session?: unknown }) => void,
    ) => () => void;
  };
  XR: ComponentType<{ store: XrKit["xrStore"]; children?: React.ReactNode }>;
  XROrigin: ComponentType<{ position?: [number, number, number] }>;
  XRHandBridge: ComponentType<{
    trackingFrameRef: React.MutableRefObject<TrackingFrame | null>;
  }>;
};

type Listener = (kit: XrKit) => void;
const listeners = new Set<Listener>();
let kit: XrKit | null = null;
let pending: Promise<XrKit> | null = null;

export function subscribeXrKit(fn: Listener) {
  listeners.add(fn);
  if (kit) fn(kit);
  return () => {
    listeners.delete(fn);
  };
}

export async function loadXrKit(): Promise<XrKit> {
  if (kit) return kit;
  if (pending) return pending;
  pending = (async () => {
    const xr = await import("@react-three/xr");
    const { XRHandBridge } = await import("@/game/components/XRHandBridge");
    const loaded: XrKit = {
      xrStore: xr.createXRStore({
        hand: { model: true, grabPointer: true, rayPointer: false, touchPointer: true },
        controller: { model: true, grabPointer: true, rayPointer: true },
        gaze: false,
        screenInput: true,
      }),
      XR: xr.XR as XrKit["XR"],
      XROrigin: xr.XROrigin as XrKit["XROrigin"],
      XRHandBridge,
    };
    kit = loaded;
    listeners.forEach((l) => l(loaded));
    return loaded;
  })();
  return pending;
}
