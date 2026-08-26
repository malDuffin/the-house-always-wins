import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  HAND_CONNECTIONS,
  TIP_INDICES,
  type TrackedFace,
  type TrackedHand,
  type Vec3,
} from "@/game/tracking/types";

type Props = {
  handsRef: React.MutableRefObject<TrackedHand[]>;
  faceRef: React.MutableRefObject<TrackedFace | null>;
  showFace: boolean;
  showSkeleton?: boolean;
};

const LEFT_COLOR = "#4ec8ff";
const RIGHT_COLOR = "#ffd24a";
const FACE_GLOW = "#ffe08a";

type HandApi = {
  set: (hand: TrackedHand | null, showSkeleton: boolean, t: number) => void;
};

/**
 * Virtual 3D hands driven by MediaPipe / WebXR / pointer.
 * Solid low-poly fingers + glowing landmark skeleton so tracking is obvious.
 */
export function TrackedHands({
  handsRef,
  faceRef,
  showFace,
  showSkeleton = true,
}: Props) {
  const leftApi = useRef<HandApi | null>(null);
  const rightApi = useRef<HandApi | null>(null);
  const faceGroup = useRef<THREE.Group>(null);
  const faceRing = useRef<THREE.Mesh>(null);
  const faceHalo = useRef<THREE.Mesh>(null);
  const faceBeam = useRef<THREE.Mesh>(null);
  const faceLabel = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const hands = handsRef.current;
    leftApi.current?.set(
      hands.find((h) => h.handedness === "Left") ?? null,
      showSkeleton,
      t,
    );
    rightApi.current?.set(
      hands.find((h) => h.handedness === "Right") ?? null,
      showSkeleton,
      t,
    );

    if (faceGroup.current && showFace) {
      const f = faceRef.current;
      faceGroup.current.visible = !!f;
      if (f) {
        // Floating face proxy above the far edge of the felt — maps head pose
        const nx = f.normX ?? 0.5;
        const ny = f.normY ?? 0.45;
        faceGroup.current.position.set(
          (0.5 - nx) * 1.8 + f.yaw * 0.35,
          1.72 - (ny - 0.4) * 0.7 - f.pitch * 0.22,
          1.35,
        );
        faceGroup.current.rotation.set(
          f.pitch * 0.7,
          f.yaw * 1.05,
          (f.roll ?? 0) * 0.55,
        );
        const pulse = 0.6 + Math.sin(t * 3.4) * 0.25;
        if (faceRing.current) {
          const mat = faceRing.current.material as THREE.MeshBasicMaterial;
          mat.opacity = pulse;
          faceRing.current.scale.setScalar(1 + Math.sin(t * 2.6) * 0.08);
        }
        if (faceHalo.current) {
          const mat = faceHalo.current.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.22 + Math.sin(t * 2.1) * 0.08;
          faceHalo.current.scale.setScalar(1 + Math.sin(t * 1.8) * 0.05);
        }
        if (faceBeam.current) {
          // Soft vertical beam under face — reads as “parallax source”
          faceBeam.current.scale.set(
            1 + Math.sin(t * 2) * 0.1,
            1,
            1 + Math.sin(t * 2) * 0.1,
          );
          const bm = faceBeam.current.material as THREE.MeshBasicMaterial;
          bm.opacity = 0.18 + Math.sin(t * 3) * 0.06;
        }
        if (faceLabel.current) {
          faceLabel.current.rotation.z = Math.sin(t * 1.5) * 0.05;
        }
      }
    }
  });

  return (
    <group>
      <VirtualHand color={LEFT_COLOR} label="L" apiRef={leftApi} />
      <VirtualHand color={RIGHT_COLOR} label="R" apiRef={rightApi} />

      {showFace && (
        <group ref={faceGroup} visible={false} renderOrder={20}>
          {/* Outer tracking halo */}
          <mesh ref={faceHalo}>
            <sphereGeometry args={[0.28, 22, 18]} />
            <meshBasicMaterial
              color={FACE_GLOW}
              transparent
              opacity={0.22}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Face head proxy */}
          <mesh>
            <sphereGeometry args={[0.155, 22, 18]} />
            <meshBasicMaterial
              color="#f0c8a8"
              transparent
              opacity={0.92}
              toneMapped={false}
            />
          </mesh>
          {/* Eyes */}
          <mesh position={[-0.048, 0.032, 0.12]}>
            <sphereGeometry args={[0.028, 12, 10]} />
            <meshBasicMaterial color="#1a1520" toneMapped={false} />
          </mesh>
          <mesh position={[0.048, 0.032, 0.12]}>
            <sphereGeometry args={[0.028, 12, 10]} />
            <meshBasicMaterial color="#1a1520" toneMapped={false} />
          </mesh>
          <mesh position={[-0.048, 0.034, 0.14]}>
            <sphereGeometry args={[0.01, 8, 6]} />
            <meshBasicMaterial
              color="#7ec8ff"
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0.048, 0.034, 0.14]}>
            <sphereGeometry args={[0.01, 8, 6]} />
            <meshBasicMaterial
              color="#7ec8ff"
              toneMapped={false}
            />
          </mesh>
          {/* Mouth */}
          <mesh position={[0, -0.028, 0.13]}>
            <boxGeometry args={[0.055, 0.014, 0.014]} />
            <meshBasicMaterial color="#c07060" toneMapped={false} />
          </mesh>
          {/* Nose bump */}
          <mesh position={[0, 0.0, 0.145]}>
            <sphereGeometry args={[0.018, 8, 6]} />
            <meshBasicMaterial color="#e8b898" toneMapped={false} />
          </mesh>

          {/* Tracking ring */}
          <mesh ref={faceRing} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.016, 10, 48]} />
            <meshBasicMaterial
              color={FACE_GLOW}
              transparent
              opacity={0.75}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>

          {/* Crosshair axes — makes parallax source obvious */}
          {(
            [
              [0.32, 0, 0, 0.12, 0.018, 0.018],
              [-0.32, 0, 0, 0.12, 0.018, 0.018],
              [0, 0.32, 0, 0.018, 0.12, 0.018],
              [0, -0.32, 0, 0.018, 0.12, 0.018],
            ] as [number, number, number, number, number, number][]
          ).map((p, i) => (
            <mesh key={i} position={[p[0], p[1], p[2]]}>
              <boxGeometry args={[p[3], p[4], p[5]]} />
              <meshBasicMaterial color={FACE_GLOW} toneMapped={false} />
            </mesh>
          ))}

          {/* Vertical beam down toward table */}
          <mesh ref={faceBeam} position={[0, -0.45, 0]}>
            <cylinderGeometry args={[0.04, 0.14, 0.75, 12, 1, true]} />
            <meshBasicMaterial
              color={FACE_GLOW}
              transparent
              opacity={0.2}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>

          {/* Small disc badge “FACE” indicator */}
          <mesh ref={faceLabel} position={[0, 0.38, 0]}>
            <circleGeometry args={[0.06, 20]} />
            <meshBasicMaterial color={FACE_GLOW} toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function VirtualHand({
  color,
  label,
  apiRef,
}: {
  color: string;
  label: string;
  apiRef: React.MutableRefObject<HandApi | null>;
}) {
  const root = useRef<THREE.Group>(null);
  const joints = useRef<(THREE.Mesh | null)[]>([]);
  const bones = useRef<(THREE.Mesh | null)[]>([]);
  const solidBones = useRef<(THREE.Mesh | null)[]>([]);
  const tips = useRef<(THREE.Mesh | null)[]>([]);
  const tipRings = useRef<(THREE.Mesh | null)[]>([]);
  const palm = useRef<THREE.Mesh>(null);
  const palmFill = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const badge = useRef<THREE.Mesh>(null);
  const trailLine = useRef<THREE.Line | null>(null);
  const trailHist = useRef<THREE.Vector3[]>([]);
  const confRing = useRef<THREE.Mesh>(null);

  const tmp = useMemo(() => new THREE.Vector3(), []);
  const tmp2 = useMemo(() => new THREE.Vector3(), []);
  const mid = useMemo(() => new THREE.Vector3(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  // Generous radii so hands read on mobile + software GL
  const boneGeo = useMemo(
    () => new THREE.CylinderGeometry(0.026, 0.02, 1, 8),
    [],
  );
  const solidBoneGeo = useMemo(
    () => new THREE.CylinderGeometry(0.038, 0.032, 1, 8),
    [],
  );
  const jointGeo = useMemo(() => new THREE.SphereGeometry(0.038, 12, 10), []);
  const tipGeo = useMemo(() => new THREE.SphereGeometry(0.048, 12, 10), []);
  const ringGeo = useMemo(
    () => new THREE.TorusGeometry(0.065, 0.01, 8, 24),
    [],
  );

  const trailObj = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(32 * 3), 3),
    );
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
      linewidth: 2,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    line.visible = false;
    line.renderOrder = 15;
    return line;
  }, [color]);

  useLayoutEffect(() => {
    trailLine.current = trailObj;
  }, [trailObj]);

  useLayoutEffect(() => {
    apiRef.current = {
      set(hand, showSkeleton, t) {
        const g = root.current;
        if (!g) return;
        if (!hand) {
          g.visible = false;
          return;
        }
        g.visible = true;
        const js =
          hand.sceneJoints?.length === 21 ? hand.sceneJoints : padJoints(hand);

        // —— Landmark joints (tracking points) ——
        for (let i = 0; i < 21; i++) {
          const mesh = joints.current[i];
          const j = js[i];
          if (!mesh || !j) continue;
          mesh.visible = showSkeleton;
          mesh.position.set(j.x, j.y, j.z);
          const isTip = (TIP_INDICES as readonly number[]).includes(i);
          const base = i === 0 ? 1.7 : isTip ? 1.35 : 1.05;
          mesh.scale.setScalar(base + Math.sin(t * 4.2 + i * 0.28) * 0.07);
        }

        // —— Skeleton bones (glow) + solid finger cylinders ——
        for (let b = 0; b < HAND_CONNECTIONS.length; b++) {
          const mesh = bones.current[b];
          const solid = solidBones.current[b];
          const pair = HAND_CONNECTIONS[b]!;
          const ja = js[pair[0]];
          const jc = js[pair[1]];
          if (!ja || !jc) continue;
          tmp.set(ja.x, ja.y, ja.z);
          tmp2.set(jc.x, jc.y, jc.z);
          mid.addVectors(tmp, tmp2).multiplyScalar(0.5);
          const dist = Math.max(0.01, tmp.distanceTo(tmp2));
          tmp2.sub(tmp).normalize();
          quat.setFromUnitVectors(yAxis, tmp2);

          if (mesh) {
            mesh.visible = showSkeleton;
            mesh.position.copy(mid);
            const thick = Math.min(2.0, 0.05 / dist + 0.7);
            mesh.scale.set(thick, dist, thick);
            mesh.quaternion.copy(quat);
          }
          if (solid) {
            // Skip palm-fan connections for solid mesh (only finger chains)
            const isFan =
              (pair[0] === 5 && pair[1] === 9) ||
              (pair[0] === 9 && pair[1] === 13) ||
              (pair[0] === 13 && pair[1] === 17);
            solid.visible = !isFan;
            if (!isFan) {
              solid.position.copy(mid);
              // Thicker solid finger body
              const thickS = Math.min(1.6, 0.06 / dist + 0.85);
              solid.scale.set(thickS, dist * 0.95, thickS);
              solid.quaternion.copy(quat);
            }
          }
        }

        // —— Palm plate ——
        const wrist = js[0]!;
        const mcp = js[9] ?? js[5] ?? wrist;
        const mcpIndex = js[5] ?? mcp;
        const mcpPinky = js[17] ?? mcp;
        if (palm.current) {
          palm.current.position.set(
            (wrist.x + mcp.x) * 0.5,
            (wrist.y + mcp.y) * 0.5 + 0.01,
            (wrist.z + mcp.z) * 0.5,
          );
          tmp.set(mcp.x - wrist.x, mcp.y - wrist.y, mcp.z - wrist.z);
          if (tmp.lengthSq() > 1e-8) {
            tmp.normalize();
            quat.setFromUnitVectors(yAxis, tmp);
            palm.current.quaternion.copy(quat);
          }
          const palmW =
            Math.hypot(
              mcpIndex.x - mcpPinky.x,
              mcpIndex.y - mcpPinky.y,
              mcpIndex.z - mcpPinky.z,
            ) * 1.4 || 0.16;
          const s = 1 + hand.open * 0.2;
          palm.current.scale.set(
            Math.max(0.9, palmW / 0.14) * s,
            1.15,
            0.95 + hand.open * 0.15,
          );
          palm.current.visible = true;
        }
        if (palmFill.current) {
          palmFill.current.position.copy(palm.current!.position);
          palmFill.current.quaternion.copy(palm.current!.quaternion);
          palmFill.current.scale.copy(palm.current!.scale);
          palmFill.current.visible = true;
        }

        // —— Wrist glow (confidence) ——
        if (glow.current) {
          glow.current.position.set(wrist.x, wrist.y, wrist.z);
          const mat = glow.current.material as THREE.MeshBasicMaterial;
          mat.opacity =
            0.4 + (hand.confidence ?? 0.85) * 0.35 + hand.pinch * 0.25;
          glow.current.scale.setScalar(
            1.15 + hand.pinch * 0.45 + Math.sin(t * 5.2) * 0.1,
          );
        }

        if (confRing.current) {
          confRing.current.position.set(wrist.x, wrist.y + 0.02, wrist.z);
          confRing.current.rotation.x = Math.PI / 2;
          confRing.current.scale.setScalar(
            1 + Math.sin(t * 3.5) * 0.12 + hand.pinch * 0.3,
          );
          const cm = confRing.current.material as THREE.MeshBasicMaterial;
          cm.opacity = 0.5 + (hand.confidence ?? 0.8) * 0.4;
        }

        if (badge.current) {
          badge.current.position.set(wrist.x, wrist.y + 0.12, wrist.z);
          badge.current.lookAt(wrist.x, wrist.y + 0.12, wrist.z + 1);
        }

        // —— Fingertip orbs + tracking rings ——
        TIP_INDICES.forEach((idx, ti) => {
          const tip = tips.current[ti];
          const ring = tipRings.current[ti];
          const j = js[idx];
          if (!tip || !j) return;
          tip.position.set(j.x, j.y, j.z);
          tip.visible = true;
          const pinchBoost = idx === 8 ? 1.6 + hand.pinch * 1.0 : 1.25;
          tip.scale.setScalar(pinchBoost + Math.sin(t * 5 + ti) * 0.06);
          if (ring) {
            ring.position.set(j.x, j.y, j.z);
            ring.visible = showSkeleton;
            ring.scale.setScalar(1 + Math.sin(t * 6.5 + ti) * 0.15);
            ring.rotation.x = Math.PI / 2;
            const rm = ring.material as THREE.MeshBasicMaterial;
            rm.opacity = 0.6 + (idx === 8 ? hand.pinch * 0.4 : 0);
          }
        });

        // —— Motion trail ——
        const line = trailLine.current;
        if (line) {
          trailHist.current.push(new THREE.Vector3(wrist.x, wrist.y, wrist.z));
          if (trailHist.current.length > 32) trailHist.current.shift();
          const pos = line.geometry.getAttribute(
            "position",
          ) as THREE.BufferAttribute;
          const last =
            trailHist.current[trailHist.current.length - 1] ??
            new THREE.Vector3(wrist.x, wrist.y, wrist.z);
          for (let i = 0; i < 32; i++) {
            const p = trailHist.current[i] ?? last;
            pos.setXYZ(i, p.x, p.y, p.z);
          }
          pos.needsUpdate = true;
          line.geometry.setDrawRange(0, Math.max(2, trailHist.current.length));
          line.visible = trailHist.current.length > 2;
          const lm = line.material as THREE.LineBasicMaterial;
          lm.opacity = 0.35 + Math.min(1, Math.hypot(hand.velocity.x, hand.velocity.y, hand.velocity.z) * 0.08) * 0.55;
        }

        void label;
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, quat, tmp, tmp2, mid, yAxis, label]);

  return (
    <group ref={root} visible={false} renderOrder={12}>
      {/* Solid palm (body) */}
      <mesh ref={palmFill} renderOrder={12}>
        <boxGeometry args={[0.16, 0.18, 0.055]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.55}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
      {/* Palm edge highlight */}
      <mesh ref={palm} renderOrder={12}>
        <boxGeometry args={[0.165, 0.185, 0.06]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.18}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>

      {/* Solid finger cylinders (low-poly flesh) */}
      {HAND_CONNECTIONS.map((_, i) => (
        <mesh
          key={`sb-${i}`}
          ref={(m) => {
            solidBones.current[i] = m;
          }}
          geometry={solidBoneGeo}
          renderOrder={12}
        >
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.78}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* 21 landmark joints — tracking dots */}
      {Array.from({ length: 21 }).map((_, i) => (
        <mesh
          key={`j-${i}`}
          ref={(m) => {
            joints.current[i] = m;
          }}
          geometry={jointGeo}
          renderOrder={14}
        >
          <meshBasicMaterial
            color={i === 0 ? color : "#ffffff"}
            transparent
            opacity={1}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Skeleton bones (MediaPipe HAND_CONNECTIONS) — bright tracking lines */}
      {HAND_CONNECTIONS.map((_, i) => (
        <mesh
          key={`b-${i}`}
          ref={(m) => {
            bones.current[i] = m;
          }}
          geometry={boneGeo}
          renderOrder={13}
        >
          <meshBasicMaterial
            color={color}
            transparent
            opacity={1}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Fingertip orbs */}
      {TIP_INDICES.map((idx, i) => (
        <mesh
          key={`t-${idx}`}
          ref={(m) => {
            tips.current[i] = m;
          }}
          geometry={tipGeo}
          renderOrder={15}
        >
          <meshBasicMaterial
            color={i === 1 ? "#ffffff" : color}
            transparent
            opacity={1}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Live tracking rings on tips */}
      {TIP_INDICES.map((idx, i) => (
        <mesh
          key={`r-${idx}`}
          ref={(m) => {
            tipRings.current[i] = m;
          }}
          geometry={ringGeo}
          renderOrder={15}
        >
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.65}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}

      <mesh ref={glow} renderOrder={11}>
        <sphereGeometry args={[0.12, 16, 12]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.5}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Confidence ring around wrist */}
      <mesh ref={confRing} renderOrder={14}>
        <torusGeometry args={[0.09, 0.012, 8, 28]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.7}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Handedness badge */}
      <mesh ref={badge} renderOrder={16}>
        <circleGeometry args={[0.05, 22]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>

      <primitive object={trailObj} />
    </group>
  );
}

function padJoints(hand: TrackedHand): Vec3[] {
  if (hand.sceneJoints?.length === 21) return hand.sceneJoints;
  const j: Vec3[] = Array.from({ length: 21 }, () => ({ ...hand.wrist }));
  j[0] = { ...hand.wrist };
  j[8] = { ...hand.indexTip };
  j[12] = { ...hand.middleTip };
  j[4] = {
    x: (hand.wrist.x + hand.indexTip.x) * 0.5 + 0.04,
    y: hand.wrist.y + 0.04,
    z: (hand.wrist.z + hand.indexTip.z) * 0.5,
  };
  for (const [base, tip] of [
    [5, 8],
    [9, 12],
    [13, 16],
    [17, 20],
  ] as const) {
    for (let k = 0; k < 4; k++) {
      const t = (k + 1) / 4;
      const tipJ = j[tip]!;
      j[base + k] = {
        x: hand.wrist.x + (tipJ.x - hand.wrist.x) * t,
        y: hand.wrist.y + (tipJ.y - hand.wrist.y) * t,
        z: hand.wrist.z + (tipJ.z - hand.wrist.z) * t,
      };
    }
  }
  return j;
}
