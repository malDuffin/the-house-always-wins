import { colors } from "./materials";

const CHIP_COLORS = [
  colors.red,
  colors.blue,
  colors.green,
  colors.black,
  colors.gold,
] as const;

export function ChipMesh({
  position,
  quaternion,
  colorIndex = 0,
}: {
  position: [number, number, number];
  quaternion: [number, number, number, number];
  colorIndex?: number;
}) {
  const color = CHIP_COLORS[colorIndex % CHIP_COLORS.length]!;
  return (
    <group position={position} quaternion={quaternion}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.052, 0.052, 0.026, 16]} />
        <meshStandardMaterial
          color={color}
          roughness={0.45}
          metalness={0.25}
          emissive={color}
          emissiveIntensity={0.06}
        />
      </mesh>
      <mesh>
        <torusGeometry args={[0.052, 0.007, 8, 20]} />
        <meshStandardMaterial color={colors.cream} roughness={0.55} metalness={0.1} />
      </mesh>
      {/* Face ridge */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.018, 0.028, 16]} />
        <meshStandardMaterial color={colors.cream} roughness={0.5} />
      </mesh>
    </group>
  );
}

export function ChipStacks() {
  const stacks: { pos: [number, number, number]; n: number; c: number }[] = [
    { pos: [0.55, 0.8, 0.55], n: 7, c: 0 },
    { pos: [0.68, 0.8, 0.48], n: 5, c: 1 },
    { pos: [0.42, 0.8, 0.62], n: 6, c: 2 },
    { pos: [-1.15, 0.8, 0.55], n: 8, c: 3 },
    { pos: [-1.0, 0.8, 0.48], n: 4, c: 4 },
    { pos: [-0.85, 0.8, 0.58], n: 3, c: 0 },
  ];

  return (
    <group>
      {stacks.map((s, si) =>
        Array.from({ length: s.n }).map((_, i) => (
          <mesh
            key={`${si}-${i}`}
            position={[
              s.pos[0] + (Math.sin(i * 1.7 + si) * 0.004),
              s.pos[1] + i * 0.027,
              s.pos[2] + (Math.cos(i * 1.3 + si) * 0.004),
            ]}
            castShadow
            receiveShadow
            rotation={[0, i * 0.2, 0]}
          >
            <cylinderGeometry args={[0.05, 0.05, 0.025, 14]} />
            <meshStandardMaterial
              color={CHIP_COLORS[s.c % CHIP_COLORS.length]}
              roughness={0.5}
              metalness={0.2}
            />
          </mesh>
        )),
      )}
    </group>
  );
}
