import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { useGameStore } from "@/game/store";

/** In-world HUD for WebXR — house float over the pit. No drei. */
export function XRTablePanel() {
  const group = useRef<THREE.Group>(null);
  const houseBank = useGameStore((s) => s.houseBank);

  useFrame(({ camera }) => {
    if (!group.current) return;
    group.current.quaternion.copy(camera.quaternion);
  });

  const w = Math.max(0.08, Math.min(0.82, houseBank / 4000));

  return (
    <group ref={group} position={[0, 1.55, 0.6]}>
      <mesh>
        <planeGeometry args={[0.9, 0.38]} />
        <meshStandardMaterial
          color="#12141c"
          transparent
          opacity={0.72}
          roughness={0.3}
          metalness={0.4}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[-0.35 + w * 0.4, -0.04, 0.012]}>
        <planeGeometry args={[w * 0.8, 0.06]} />
        <meshBasicMaterial color="#d4a017" toneMapped={false} />
      </mesh>
    </group>
  );
}
