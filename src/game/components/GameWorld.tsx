import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { drainActions } from "@/game/actions";
import {
  getJuice,
  shakeOffset,
  tickJuice,
} from "@/game/juice";
import type { OrbitState } from "@/game/orbit";
import { quality } from "@/game/quality";
import { STATIONS } from "@/game/floorMath";
import { useGameStore } from "@/game/store";
import { evaluateGestures } from "@/game/tracking/gestures";
import type { TrackedFace, TrackedHand, TrackingFrame } from "@/game/tracking/types";
import { CasinoRoom } from "./CasinoRoom";
import { FloorStations } from "./FloorStations";
import { setFloorPicker } from "@/game/floorPick";
import { AmbientDust, FloatingNumbers, ParticleField } from "./Particles";
import { TrackedHands } from "./TrackedHands";

type Props = {
  trackingFrameRef: React.MutableRefObject<TrackingFrame | null>;
  orbitRef: React.MutableRefObject<OrbitState>;
  onReady?: () => void;
};

export function GameWorld({
  trackingFrameRef,
  orbitRef,
  onReady,
}: Props) {
  const view = useGameStore((s) => s.view);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const phase = useGameStore((s) => s.phase);
  const playSlots = useGameStore((s) => s.playSlots);
  const playCraps = useGameStore((s) => s.playCraps);
  const setLeverPull = useGameStore((s) => s.setLeverPull);
  const setDiceShake = useGameStore((s) => s.setDiceShake);
  const tickAi = useGameStore((s) => s.tickAi);
  const tickInspector = useGameStore((s) => s.tickInspector);
  const closeNight = useGameStore((s) => s.closeNight);
  const startedAt = useGameStore((s) => s.startedAt);
  const trackingMode = useGameStore((s) => s.trackingMode);
  const liveHands = trackingMode === "mediapipe" || trackingMode === "webxr";

  const handsRef = useRef<TrackedHand[]>([]);
  const faceRef = useRef<TrackedFace | null>(null);
  const lastHandsVis = useRef(false);
  const lastFaceVis = useRef(false);
  const flashMesh = useRef<THREE.Mesh>(null);
  const leverVisRef = useRef(0);
  const slotCooldown = useRef(0);
  const diceCooldown = useRef(0);
  const orbitSmooth = useRef({ yaw: 0, pitch: 0, zoom: 1 });
  const faceParallax = useRef({ yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 });
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const toLook = useMemo(() => new THREE.Vector3(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const turntableRef = useRef<THREE.Group>(null);
  const fly = useRef({
    key: "",
    t: 1,
    seeded: false,
    fromLook: new THREE.Vector3(),
    fromElev: 7.8,
    fromDist: 11.4,
    look: new THREE.Vector3(0, 0.45, 0),
    elev: 7.8,
    dist: 11.4,
  });
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const inXR = trackingMode === "webxr";

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  useEffect(() => {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    setFloorPicker((nx, ny) => {
      ndc.set(nx * 2 - 1, -(ny * 2 - 1));
      ray.setFromCamera(ndc, camera);
      const hits = ray.intersectObjects(scene.children, true);
      const state = useGameStore.getState();
      const current = state.possessed;
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object;
        while (o) {
          if (o.userData.lever && o.userData.station) {
            const seated = state.patrons.find((x) => x.station === o!.userData.station);
            if (seated && seated.bank >= 10) {
              if (seated.id !== current) state.possess(seated.id);
              state.playSlots();
            }
            return;
          }
          o = o.parent;
        }
      }
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object;
        while (o) {
          const pid = o.userData.patronId as string | undefined;
          const station = o.userData.station as string | undefined;
          if (pid && pid !== current) {
            state.possess(pid);
            return;
          }
          if (station) {
            const seated = state.patrons.find((x) => x.station === station);
            if (seated && seated.id !== current) {
              state.possess(seated.id);
              return;
            }
          }
          o = o.parent;
        }
      }
    });
    return () => setFloorPicker(null);
  }, [camera, scene]);


  useFrame((state, rawDt) => {
    if (phase !== "playing") return;
    const dt = Math.min(rawDt, 0.05);
    const now = performance.now();
    tickJuice(dt);
    tickAi(dt);
    tickInspector(now);
    if (startedAt && now - startedAt >= 180_000) closeNight();

    for (const action of drainActions()) {
      const p = patrons.find((x) => x.id === possessed);
      if (action.type === "pull-lever" && p?.station.startsWith("slot")) playSlots();
      if (action.type === "throw-dice" && p?.station === "craps") playCraps("pass");
    }

    const frame = trackingFrameRef.current;
    const mediaHands = liveHands ? (frame?.hands ?? []) : [];
    handsRef.current = view === "possess" && liveHands ? mediaHands : [];
    const face: TrackedFace | null = liveHands ? (frame?.face ?? null) : null;
    faceRef.current = face;

    const handsVis = handsRef.current.length > 0;
    const faceVis = !!face;
    if (handsVis !== lastHandsVis.current) {
      lastHandsVis.current = handsVis;
      useGameStore.getState().setHandsVisible(handsVis);
    }
    if (faceVis !== lastFaceVis.current) {
      lastFaceVis.current = faceVis;
      useGameStore.getState().setFaceVisible(faceVis);
    }

    const gestureSource =
      liveHands && view === "possess" && frame && frame.source !== "pointer"
        ? frame
        : liveHands && view === "possess" && mediaHands.length
          ? frame
          : null;
    const gestures = evaluateGestures(gestureSource, now, "player");
    const p = patrons.find((x) => x.id === possessed);

    if (gestures.leverPull > leverVisRef.current) leverVisRef.current = gestures.leverPull;
    else {
      leverVisRef.current = THREE.MathUtils.damp(leverVisRef.current, gestures.leverPull, 8, dt);
    }
    setLeverPull(leverVisRef.current);
    if (gestures.leverPull > 0.85 && p?.station.startsWith("slot") && now > slotCooldown.current) {
      slotCooldown.current = now + 1600;
      playSlots();
    }
    setDiceShake(gestures.diceShake);
    if (gestures.throwImpulse && p?.station === "craps" && now > diceCooldown.current) {
      diceCooldown.current = now + 1600;
      playCraps("pass");
    }

    const fp = faceParallax.current;
    const dampK = 1 - Math.exp(-7.5 * dt);
    if (face && view === "possess") {
      fp.yaw += (face.yaw - fp.yaw) * dampK;
      fp.pitch += (face.pitch - fp.pitch) * dampK;
      fp.roll += ((face.roll ?? 0) - fp.roll) * dampK;
    } else {
      fp.yaw *= 1 - dampK;
      fp.pitch *= 1 - dampK;
      fp.roll *= 1 - dampK;
    }

    const oTarget = orbitRef.current;
    const o = orbitSmooth.current;
    const ok = 1 - Math.exp(-10 * dt);
    o.yaw += (oTarget.yaw - o.yaw) * ok;
    o.pitch += (oTarget.pitch - o.pitch) * ok;
    o.zoom += ((oTarget.zoom ?? 1) - o.zoom) * ok;

    if (turntableRef.current) turntableRef.current.rotation.y = o.yaw;

    if (!inXR) {
      const st = p ? STATIONS[p.station] : null;
      if (st) toLook.set(st.pos[0], 0.85, st.pos[2]);
      else toLook.set(0, 0.45, 0);
      const toElev = st ? 2.85 : 7.8;
      const toDist = st ? 4.5 : 11.4;
      const focusKey = p?.id ?? "floor";
      const f = fly.current;

      if (!f.seeded) {
        f.look.copy(toLook);
        f.elev = toElev;
        f.dist = toDist;
        f.key = focusKey;
        f.seeded = true;
        f.t = 1;
      } else if (f.key !== focusKey) {
        f.fromLook.copy(f.look);
        f.fromElev = f.elev;
        f.fromDist = f.dist;
        f.key = focusKey;
        f.t = 0;
      }

      if (f.t < 1) {
        f.t = Math.min(1, f.t + dt / 1.0);
        const e = f.t * f.t * (3 - 2 * f.t);
        f.look.lerpVectors(f.fromLook, toLook, e);
        f.elev = f.fromElev + (toElev - f.fromElev) * e;
        f.dist = f.fromDist + (toDist - f.fromDist) * e;
      } else {
        f.look.copy(toLook);
        f.elev = toElev;
        f.dist = toDist;
      }

      const look = lookTarget.copy(f.look).applyAxisAngle(yAxis, o.yaw);
      const zoom = o.zoom || 1;
      const radius = f.dist * zoom;
      const home = Math.atan2(f.elev, f.dist);
      const angle = THREE.MathUtils.clamp(home + o.pitch, 0.1, 1.32);
      const juice = getJuice();
      const sh = shakeOffset(state.clock.elapsedTime);
      camera.position.set(
        look.x + sh.x + fp.yaw * 0.12,
        look.y + radius * Math.sin(angle) + sh.y - fp.pitch * 0.08,
        look.z + radius * Math.cos(angle) + sh.z - juice.punch * 0.1,
      );
      camera.lookAt(look);
      camera.rotation.z = sh.roll + (face && view === "possess" ? fp.roll * 0.1 : 0);
    }

    if (flashMesh.current) {
      const f = getJuice().flash;
      flashMesh.current.visible = f > 0.02;
      (flashMesh.current.material as THREE.MeshBasicMaterial).opacity = f * 0.28;
    }
  });

  return (
    <>
      <color attach="background" args={["#221c28"]} />
      <fog attach="fog" args={["#221c28", 22, 42]} />
      <ambientLight intensity={1.15} color="#fff4e6" />
      <hemisphereLight args={["#fff6e8", "#3a4a38", 1.0]} />
      <directionalLight
        position={[6, 14, 5]}
        intensity={2.05}
        color="#fff8ee"
        castShadow={quality.shadows}
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-7, 8, -4]} intensity={0.8} color="#cfe4ff" />
      <spotLight
        position={[0, 10, 1.5]}
        intensity={80}
        angle={0.85}
        penumbra={0.4}
        color="#ffe8b8"
      />
      <pointLight position={[-5.2, 3.6, 2.2]} intensity={22} color="#8ad8ff" distance={20} />
      <pointLight position={[5.2, 3.6, -2.2]} intensity={20} color="#ff8a62" distance={20} />
      <pointLight position={[0, 4.4, 0]} intensity={26} color="#ffe8a0" distance={16} />

      <group ref={turntableRef}>
        <CasinoRoom hideTable />
        <FloorStations />
      </group>

      {view === "possess" && liveHands && (
        <TrackedHands
          handsRef={handsRef}
          faceRef={faceRef}
          showFace={!inXR}
          showSkeleton
        />
      )}
      <ParticleField />
      <AmbientDust />
      <FloatingNumbers />

      <mesh ref={flashMesh} position={[0, 1.2, 1.5]} visible={false}>
        <planeGeometry args={[12, 8]} />
        <meshBasicMaterial
          color="#ffe8a0"
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}
