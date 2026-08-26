import { useMemo } from "react";
import * as THREE from "three";
import { colors } from "./materials";

const PIP_LAYOUT: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.28, -0.28],
    [0.28, 0.28],
  ],
  3: [
    [-0.28, -0.28],
    [0, 0],
    [0.28, 0.28],
  ],
  4: [
    [-0.28, -0.28],
    [0.28, -0.28],
    [-0.28, 0.28],
    [0.28, 0.28],
  ],
  5: [
    [-0.28, -0.28],
    [0.28, -0.28],
    [0, 0],
    [-0.28, 0.28],
    [0.28, 0.28],
  ],
  6: [
    [-0.28, -0.32],
    [0.28, -0.32],
    [-0.28, 0],
    [0.28, 0],
    [-0.28, 0.32],
    [0.28, 0.32],
  ],
};

function Face({
  value,
  position,
  rotation,
}: {
  value: number;
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  const pips = PIP_LAYOUT[value] ?? [];
  return (
    <group position={position} rotation={rotation}>
      {pips.map(([x, y], i) => (
        <mesh key={i} position={[x * 0.055, y * 0.055, 0.002]}>
          <circleGeometry args={[0.012, 8]} />
          <meshStandardMaterial color={colors.pip} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export function DiceMesh({
  position,
  quaternion,
}: {
  position: [number, number, number];
  quaternion: [number, number, number, number];
}) {
  const q = useMemo(
    () => new THREE.Quaternion(quaternion[0], quaternion[1], quaternion[2], quaternion[3]),
    [quaternion],
  );

  return (
    <group position={position} quaternion={q}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.14, 0.14, 0.14]} />
        <meshStandardMaterial color={colors.dice} roughness={0.45} metalness={0.05} />
      </mesh>
      <Face value={1} position={[0, 0.071, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      <Face value={6} position={[0, -0.071, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <Face value={2} position={[0, 0, 0.071]} rotation={[0, 0, 0]} />
      <Face value={5} position={[0, 0, -0.071]} rotation={[0, Math.PI, 0]} />
      <Face value={3} position={[0.071, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
      <Face value={4} position={[-0.071, 0, 0]} rotation={[0, -Math.PI / 2, 0]} />
    </group>
  );
}
