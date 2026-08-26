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
import { STATIONS, type RouletteBet, type StationId } from "@/game/floorMath";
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
  const focusStation = useGameStore((s) => s.focusStation);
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
    fromElev: 11.2,
    fromDist: 15.8,
    look: new THREE.Vector3(0, 0.4, -0.3),
    elev: 11.2,
    dist: 15.8,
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
      const here = current
        ? state.patrons.find((x) => x.id === current)?.station
        : state.focusStation;

      let hold: number | undefined;
      let deal = false;
      let pokerGamble: "full" | "half" | undefined;
      let pokerHiLo: "higher" | "lower" | undefined;
      let lever = false;
      let banditHold: number | undefined;
      let banditNudge: number | undefined;
      let banditStart = false;
      let rouletteBet: RouletteBet | undefined;
      let rouletteGo = false;
      let patronId: string | undefined;
      let station: StationId | undefined;
      let locked: StationId | undefined;

      for (const h of hits) {
        let foundStation: StationId | undefined;
        let foundPatron: string | undefined;
        let foundHold: number | undefined;
        let foundDeal = false;
        let foundGamble: "full" | "half" | undefined;
        let foundHiLo: "higher" | "lower" | undefined;
        let foundLever = false;
        let foundBHold: number | undefined;
        let foundBNudge: number | undefined;
        let foundBStart = false;
        let foundRBet: RouletteBet | undefined;
        let foundRGo = false;
        let o: THREE.Object3D | null = h.object;
        while (o) {
          if (typeof o.userData.pokerHold === "number") foundHold = o.userData.pokerHold;
          if (o.userData.pokerDeal) foundDeal = true;
          if (o.userData.pokerGamble === "full" || o.userData.pokerGamble === "half") {
            foundGamble = o.userData.pokerGamble;
          }
          if (o.userData.pokerHiLo === "higher" || o.userData.pokerHiLo === "lower") {
            foundHiLo = o.userData.pokerHiLo;
          }
          if (o.userData.lever) foundLever = true;
          if (typeof o.userData.banditHold === "number") foundBHold = o.userData.banditHold;
          if (typeof o.userData.banditNudge === "number") foundBNudge = o.userData.banditNudge;
          if (o.userData.banditStart) foundBStart = true;
          if (o.userData.rouletteBet) foundRBet = o.userData.rouletteBet;
          if (o.userData.rouletteSpin) foundRGo = true;
          if (typeof o.userData.patronId === "string") foundPatron = o.userData.patronId;
          if (typeof o.userData.station === "string") foundStation = o.userData.station as StationId;
          o = o.parent;
        }
        const hitStation =
          foundStation ??
          (foundPatron
            ? state.patrons.find((x) => x.id === foundPatron)?.station
            : undefined);
        const interactive =
          foundHold != null ||
          foundDeal ||
          foundGamble ||
          foundHiLo ||
          foundLever ||
          foundBHold != null ||
          foundBNudge != null ||
          foundBStart ||
          foundRBet ||
          foundRGo ||
          foundPatron ||
          foundStation;
        if (!interactive) continue;
        if (locked && hitStation && hitStation !== locked) continue;
        if (!locked && hitStation) locked = hitStation;
        if (foundHold != null) hold = foundHold;
        if (foundDeal) deal = true;
        if (foundGamble) pokerGamble = foundGamble;
        if (foundHiLo) pokerHiLo = foundHiLo;
        if (foundLever) lever = true;
        if (foundBHold != null) banditHold = foundBHold;
        if (foundBNudge != null) banditNudge = foundBNudge;
        if (foundBStart) banditStart = true;
        if (foundRBet) rouletteBet = foundRBet;
        if (foundRGo) rouletteGo = true;
        if (foundPatron) patronId = foundPatron;
        if (foundStation) station = foundStation;
      }

      const destPatron =
        patronId ??
        (station
          ? state.patrons.find((x) => x.station === station && x.bank > 0)?.id
          : undefined);
      const destStation =
        station ??
        (destPatron
          ? state.patrons.find((x) => x.id === destPatron)?.station
          : undefined);
      const already =
        (destPatron && destPatron === current) ||
        (!destPatron && destStation && here === destStation);

      if (!already) {
        if (destPatron) state.possess(destPatron);
        else if (destStation) state.goToStation(destStation);
        return;
      }

      if (hold != null) state.playPokerHold(hold);
      else if (pokerHiLo) state.playPokerHiLo(pokerHiLo);
      else if (pokerGamble) state.playPokerGamble(pokerGamble);
      else if (deal) {
        if (state.poker.phase === "dealt") state.playPokerDraw();
        else if (state.poker.phase === "offer" || state.poker.phase === "gamble") state.playPokerCollect();
        else state.playPokerDeal();
      } else if (banditHold != null) state.toggleBanditHold(banditHold);
      else if (banditNudge != null) state.nudgeBandit(banditNudge);
      else if (lever || banditStart) state.playSlots();
      else if (rouletteBet) state.setRouletteWager(rouletteBet);
      else if (rouletteGo) {
        if (state.rouletteWager) state.playRoulette();
        else state.flash("info", "Park a chip first.", 1200, "machine");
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
      const p = patrons.find((x) => x.id === possessed);
      const stationId = p?.station ?? focusStation;
      const st = stationId ? STATIONS[stationId] : null;
      const cabinet = st && (st.kind === "slots" || st.kind === "poker");
      if (st?.kind === "slots") toLook.set(st.pos[0] + 0.12, 1.18, st.pos[2] + 0.42);
      else if (st?.kind === "poker") toLook.set(st.pos[0], 1.12, st.pos[2] + 0.46);
      else if (st) toLook.set(st.pos[0], 0.82, st.pos[2] + 0.12);
      else toLook.set(0, 0.4, -0.3);
      const toElev = cabinet ? 0.32 : st ? 0.95 : 11.2;
      const toDist = cabinet ? 2.45 : st ? 2.85 : 15.8;
      const focusKey = p?.id ?? (stationId ? `st-${stationId}` : "floor");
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
        if (st) {
          oTarget.yaw = 0;
          oTarget.pitch = 0;
          oTarget.zoom = 1;
        }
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
      const zoom = st ? Math.max(1, o.zoom || 1) : o.zoom || 1;
      const radius = f.dist * zoom;
      const home = Math.atan2(f.elev, f.dist);
      const angle = THREE.MathUtils.clamp(
        home + o.pitch,
        st ? -0.08 : 0.1,
        st ? 0.55 : 1.32,
      );
      const juice = getJuice();
      const sh = shakeOffset(state.clock.elapsedTime);
      camera.position.set(
        look.x + sh.x + fp.yaw * 0.08,
        look.y + radius * Math.sin(angle) + sh.y - fp.pitch * 0.05,
        look.z + radius * Math.cos(angle) + sh.z - juice.punch * 0.08,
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
      <color attach="background" args={["#1c1622"]} />
      <fog attach="fog" args={["#1c1622", 16, 38]} />
      <AmbientRig />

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

function AmbientRig() {
  const amb = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const gold = useRef<THREE.PointLight>(null);
  const cyan = useRef<THREE.PointLight>(null);
  const rose = useRef<THREE.PointLight>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const fogCol = useMemo(() => new THREE.Color("#1c1622"), []);
  const skyCol = useMemo(() => new THREE.Color("#fff6e8"), []);
  const groundCol = useMemo(() => new THREE.Color("#3a2444"), []);

  useFrame(({ clock, scene }) => {
    const t = clock.elapsedTime;
    const breathe = 0.5 + 0.5 * Math.sin(t * 0.32);
    const flicker = 0.94 + 0.06 * Math.sin(t * 13.1) * Math.sin(t * 7.7);
    if (amb.current) amb.current.intensity = 0.62 + breathe * 0.22;
    if (hemi.current) {
      skyCol.setHSL(0.08 + 0.02 * Math.sin(t * 0.21), 0.35, 0.92);
      groundCol.setHSL(0.9 + 0.04 * Math.sin(t * 0.17 + 1), 0.28, 0.22);
      hemi.current.color.copy(skyCol);
      hemi.current.groundColor.copy(groundCol);
      hemi.current.intensity = 0.72 + breathe * 0.18;
    }
    if (key.current) key.current.intensity = 1.55 + breathe * 0.25;
    if (fill.current) fill.current.intensity = 0.45 + 0.2 * Math.sin(t * 0.4 + 0.8);
    if (spot.current) spot.current.intensity = (55 + 18 * Math.sin(t * 0.55)) * flicker;
    if (gold.current) gold.current.intensity = (16 + 9 * Math.sin(t * 0.7)) * flicker;
    if (cyan.current) cyan.current.intensity = 10 + 7 * Math.sin(t * 0.48 + 1.4);
    if (rose.current) rose.current.intensity = 11 + 8 * Math.sin(t * 0.62 + 2.2);
    const f = scene.fog;
    if (f && "color" in f) {
      fogCol.setHSL(0.86, 0.18, 0.11 + 0.03 * breathe);
      (f as THREE.Fog).color.copy(fogCol);
    }
  });

  return (
    <>
      <ambientLight ref={amb} intensity={0.75} color="#f4e8d4" />
      <hemisphereLight ref={hemi} args={["#fff4e4", "#3a2444", 0.85]} />
      <directionalLight
        ref={key}
        position={[6, 14, 5]}
        intensity={1.7}
        color="#fff6ea"
        castShadow={quality.shadows}
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight ref={fill} position={[-8, 6, -3]} intensity={0.55} color="#8ec8ff" />
      <spotLight
        ref={spot}
        position={[0, 10, 1.2]}
        intensity={65}
        angle={0.9}
        penumbra={0.55}
        color="#ffe2b0"
        distance={28}
      />
      <pointLight ref={gold} position={[0, 4.2, 0.4]} intensity={18} color="#ffd27a" distance={14} />
      <pointLight ref={cyan} position={[-5.4, 3.4, 2.4]} intensity={12} color="#6ad0ff" distance={16} />
      <pointLight ref={rose} position={[5.2, 3.2, -1.8]} intensity={12} color="#ff6a7a" distance={16} />
    </>
  );
}
