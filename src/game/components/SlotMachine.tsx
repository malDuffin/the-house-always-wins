import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { colors } from "./materials";

const SYMBOL_COLORS: Record<string, string> = {
  "7": "#ff3355",
  BAR: "#1a1a1e",
  cherry: "#ff4d6a",
  lemon: "#ffe066",
  bell: "#ffcc33",
  diamond: "#7ec8ff",
};

type Props = {
  leverAmount: number;
  spinning: boolean;
  reels: [string, string, string] | null;
};

export function SlotMachine({ leverAmount, spinning, reels }: Props) {
  const leverRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const reelRefs = [
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
  ];
  const spinT = useRef(0);
  const bulbPhase = useRef(0);

  const reelColors = useMemo(() => {
    if (!reels) return ["#f0ebe0", "#f0ebe0", "#f0ebe0"];
    return reels.map((s) => SYMBOL_COLORS[s] ?? "#f0ebe0");
  }, [reels]);

  useFrame((state, dt) => {
    bulbPhase.current = state.clock.elapsedTime;
    if (leverRef.current) {
      const target = -leverAmount * 1.15;
      leverRef.current.rotation.x = THREE.MathUtils.damp(
        leverRef.current.rotation.x,
        target,
        14,
        dt,
      );
    }
    // Anticipation squash when pulling
    if (bodyRef.current) {
      const pull = leverAmount;
      const sx = 1 + pull * 0.03;
      const sy = 1 - pull * 0.04;
      bodyRef.current.scale.set(sx, sy, 1);
    }
    if (spinning) {
      spinT.current += dt * 16;
      reelRefs.forEach((r, i) => {
        if (r.current) r.current.rotation.x = spinT.current + i * 0.85;
      });
    } else {
      reelRefs.forEach((r) => {
        if (r.current) {
          r.current.rotation.x = THREE.MathUtils.damp(
            r.current.rotation.x,
            0,
            7,
            dt,
          );
        }
      });
    }
  });

  return (
    <group position={[1.08, 0.78, -0.32]}>
      <group ref={bodyRef}>
        {/* Main cabinet with rounded feel via stacked boxes */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.78, 1.15, 0.58]} />
          <meshStandardMaterial color="#b01530" roughness={0.45} metalness={0.2} />
        </mesh>
        {/* Side chrome panels */}
        <mesh position={[-0.4, 0.55, 0]} castShadow>
          <boxGeometry args={[0.04, 1.1, 0.52]} />
          <meshStandardMaterial color={colors.chrome} roughness={0.2} metalness={0.95} />
        </mesh>
        <mesh position={[0.4, 0.55, 0]} castShadow>
          <boxGeometry args={[0.04, 1.1, 0.52]} />
          <meshStandardMaterial color={colors.chrome} roughness={0.2} metalness={0.95} />
        </mesh>

        {/* Top dome / crown */}
        <mesh position={[0, 1.2, 0]} castShadow>
          <boxGeometry args={[0.85, 0.16, 0.62]} />
          <meshStandardMaterial
            color={colors.gold}
            roughness={0.28}
            metalness={0.92}
            emissive={colors.gold}
            emissiveIntensity={0.12}
          />
        </mesh>
        <mesh position={[0, 1.32, 0.05]}>
          <sphereGeometry args={[0.12, 12, 8]} />
          <meshStandardMaterial
            color="#ffd966"
            emissive="#ffaa22"
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </mesh>

        {/* Screen bezel */}
        <mesh position={[0, 0.72, 0.3]} castShadow>
          <boxGeometry args={[0.62, 0.42, 0.08]} />
          <meshStandardMaterial color="#0c0c10" roughness={0.5} metalness={0.35} />
        </mesh>
        {/* Glass reflection plane */}
        <mesh position={[0, 0.72, 0.345]}>
          <planeGeometry args={[0.54, 0.34]} />
          <meshStandardMaterial
            color="#111218"
            roughness={0.15}
            metalness={0.6}
            transparent
            opacity={0.92}
          />
        </mesh>

        {/* Reels */}
        {([-0.17, 0, 0.17] as const).map((x, i) => (
          <group key={i} ref={reelRefs[i]} position={[x, 0.72, 0.36]}>
            <mesh>
              <boxGeometry args={[0.15, 0.24, 0.05]} />
              <meshStandardMaterial
                color={reelColors[i]}
                roughness={0.4}
                metalness={0.2}
                emissive={spinning ? reelColors[i] : "#000000"}
                emissiveIntensity={spinning ? 0.45 : 0}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, 0, 0.03]}>
              <planeGeometry args={[0.11, 0.11]} />
              <meshStandardMaterial
                color={reelColors[i]}
                emissive={reelColors[i]}
                emissiveIntensity={0.55}
                roughness={0.4}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Pay tray */}
        <mesh position={[0, 0.1, 0.28]} castShadow>
          <boxGeometry args={[0.45, 0.08, 0.28]} />
          <meshStandardMaterial color={colors.chrome} roughness={0.22} metalness={0.92} />
        </mesh>
        <mesh position={[0, 0.14, 0.32]}>
          <boxGeometry args={[0.38, 0.02, 0.18]} />
          <meshStandardMaterial color="#1a1a1e" roughness={0.6} />
        </mesh>

        {/* Decorative gems on front */}
        {([-0.22, 0, 0.22] as const).map((x, i) => (
          <mesh key={i} position={[x, 0.28, 0.3]}>
            <octahedronGeometry args={[0.04, 0]} />
            <meshStandardMaterial
              color={i === 1 ? colors.gold : "#7ec8ff"}
              emissive={i === 1 ? colors.gold : "#4aa0e0"}
              emissiveIntensity={0.5}
              metalness={0.7}
              roughness={0.25}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {/* Lever */}
      <mesh position={[0.46, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.065, 0.14, 10]} />
        <meshStandardMaterial color={colors.chrome} roughness={0.2} metalness={0.95} />
      </mesh>
      <group ref={leverRef} position={[0.46, 0.62, 0]}>
        <mesh position={[0, 0.24, 0]} castShadow>
          <cylinderGeometry args={[0.028, 0.028, 0.48, 8]} />
          <meshStandardMaterial color={colors.chrome} roughness={0.2} metalness={0.95} />
        </mesh>
        <mesh position={[0, 0.5, 0]} castShadow>
          <sphereGeometry args={[0.08, 14, 12]} />
          <meshStandardMaterial
            color={colors.gold}
            roughness={0.25}
            metalness={0.9}
            emissive={colors.gold}
            emissiveIntensity={0.25}
          />
        </mesh>
      </group>

      {/* Animated marquee lights */}
      {([-0.3, -0.15, 0, 0.15, 0.3] as const).map((x, i) => (
        <Bulb key={i} x={x} i={i} phaseRef={bulbPhase} spinning={spinning} />
      ))}

      {/* Soft glow near machine */}
      <pointLight
        position={[0, 1.0, 0.5]}
        intensity={spinning ? 0.9 : 0.4}
        distance={2.5}
        color="#ff6688"
      />
    </group>
  );
}

function Bulb({
  x,
  i,
  phaseRef,
  spinning,
}: {
  x: number;
  i: number;
  phaseRef: React.MutableRefObject<number>;
  spinning: boolean;
}) {
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    if (!mat.current) return;
    const t = phaseRef.current;
    const pulse = spinning
      ? 0.6 + Math.sin(t * 12 + i) * 0.4
      : 0.55 + Math.sin(t * 3 + i * 0.9) * 0.25;
    mat.current.emissiveIntensity = pulse * 1.4;
  });
  return (
    <mesh position={[x, 1.28, 0.32]}>
      <sphereGeometry args={[0.038, 8, 6]} />
      <meshStandardMaterial
        ref={mat}
        color="#ffcc66"
        emissive="#ffaa33"
        emissiveIntensity={1}
        toneMapped={false}
      />
    </mesh>
  );
}
