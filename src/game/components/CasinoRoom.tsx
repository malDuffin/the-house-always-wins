import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { quality } from "@/game/quality";
import { useGameStore } from "@/game/store";
import { colors } from "./materials";

export function CasinoRoom({ hideTable = false }: { hideTable?: boolean } = {}) {
  const neonPulse = useRef(0);
  const signMat = useRef<THREE.MeshStandardMaterial>(null);
  const wash = useRef<THREE.PointLight>(null);
  const bulbs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    neonPulse.current = 0.75 + Math.sin(t * 2.05) * 0.28 + Math.sin(t * 7.4) * 0.06;
    if (signMat.current) signMat.current.emissiveIntensity = 0.85 + neonPulse.current * 0.55;
    if (wash.current) wash.current.intensity = 8 + neonPulse.current * 10;
    const chase = Math.floor(t * 7) % 14;
    bulbs.current.forEach((m, i) => {
      if (!m) return;
      const d = Math.min((i - chase + 14) % 14, (chase - i + 14) % 14);
      m.emissiveIntensity = d === 0 ? 2.1 : d === 1 ? 1.15 : d === 2 ? 0.55 : 0.22;
    });
  });

  const lampPositions = useMemo(
    () =>
      [
        [-2.2, 2.55, -1.8],
        [2.2, 2.55, -1.8],
        [-2.2, 2.55, 1.8],
        [2.2, 2.55, 1.8],
        [0, 2.8, 0],
      ] as [number, number, number][],
    [],
  );

  return (
    <group>
      {/* Floor carpet with rich tone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial color="#3a2444" roughness={0.9} metalness={0.02} />
      </mesh>

      {/* Diamond carpet pattern */}
      {[-4, -2, 0, 2, 4].map((x) =>
        [-4, -2, 0, 2, 4].map((z) => (
          <mesh
            key={`d-${x}-${z}`}
            rotation={[-Math.PI / 2, 0, Math.PI / 4]}
            position={[x * 0.85, 0.008, z * 0.85]}
            receiveShadow
          >
            <planeGeometry args={[0.5, 0.5]} />
            <meshStandardMaterial
              color={((x + z) / 2) % 2 === 0 ? "#463056" : "#322038"}
              roughness={0.95}
            />
          </mesh>
        )),
      )}

      {/* Back wall only — camera never leaves this elevation */}
      <Wall position={[0, 1.9, -4.2]} size={[14, 3.8, 0.18]} />

      {/* Wainscoting */}
      <mesh position={[0, 0.55, -4.08]} receiveShadow>
        <boxGeometry args={[13.5, 1.1, 0.08]} />
        <meshStandardMaterial color={colors.woodDark} roughness={0.75} metalness={0.08} />
      </mesh>

      {/* Gold crown molding */}
      <mesh position={[0, 3.7, -4.05]}>
        <boxGeometry args={[13.5, 0.1, 0.14]} />
        <meshStandardMaterial color={colors.gold} roughness={0.3} metalness={0.9} />
      </mesh>

      {/* Neon marquee "HOUSE" */}
      <group position={[0, 2.85, -4.0]}>
        <mesh>
          <boxGeometry args={[3.0, 0.75, 0.12]} />
          <meshStandardMaterial color="#12080c" roughness={0.55} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[2.75, 0.55, 0.05]} />
          <meshStandardMaterial
            ref={signMat}
            color="#1a0808"
            emissive="#ff2040"
            emissiveIntensity={1.1}
            roughness={0.35}
            metalness={0.4}
          />
        </mesh>
        {/* Low-poly letter blocks spelling HOUSE */}
        <NeonLetters />
        <pointLight
          ref={wash}
          position={[0, 0, 0.8]}
          color="#ff3355"
          intensity={14}
          distance={9}
          decay={2}
        />
        {Array.from({ length: 14 }).map((_, i) => (
          <mesh key={i} position={[-1.35 + i * 0.21, 0.42, 0.12]}>
            <sphereGeometry args={[0.04, 8, 6]} />
            <meshStandardMaterial
              ref={(m) => {
                bulbs.current[i] = m;
              }}
              color="#ffcc66"
              emissive="#ffaa33"
              emissiveIntensity={1.1}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {/* Chandeliers / pendant lamps */}
      {lampPositions.map((p, i) => (
        <PendantLamp key={i} position={p} main={i === 4} />
      ))}

      {/* Side cocktail tables for depth */}
      {!hideTable && <SideProp position={[-3.2, 0, 0.5]} />}
      {!hideTable && <SideProp position={[3.2, 0, -0.6]} />}

      {!hideTable && <CasinoTable />}
    </group>
  );
}

function Wall({
  position,
  size,
}: {
  position: [number, number, number];
  size: [number, number, number];
}) {
  return (
    <mesh position={position} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#16121c" roughness={0.88} metalness={0.06} />
    </mesh>
  );
}

function lineClearance(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
) {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2));
  return { d: Math.hypot(px - (ax + t * vx), pz - (az + t * vz)), t };
}

function useShotFade(radius = 0.55) {
  const root = useRef<THREE.Group>(null);
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);
  const { camera } = useThree();
  const dir = useMemo(() => new THREE.Vector3(), []);
  const world = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const s = useGameStore.getState();
    let want = 1;
    if (s.view === "possess" && s.possessed && root.current) {
      root.current.getWorldPosition(world);
      camera.getWorldDirection(dir);
      const bx = camera.position.x + dir.x * 6;
      const bz = camera.position.z + dir.z * 6;
      const hit = lineClearance(world.x, world.z, camera.position.x, camera.position.z, bx, bz);
      if (hit.t > 0.06 && hit.t < 0.94 && hit.d < radius) want = 0.2;
    }
    for (const m of mats.current) {
      m.opacity = THREE.MathUtils.damp(m.opacity, want, 10, dt);
      const ghost = m.opacity < 0.97;
      m.transparent = ghost;
      m.depthWrite = !ghost;
    }
  });
  const bind = (m: THREE.MeshStandardMaterial | null) => {
    if (m && !mats.current.includes(m)) mats.current.push(m);
  };
  return { root, bind };
}

function NeonLetters() {
  // Blocky "WINS" style letters as emissive boxes
  const letters: { x: number; segs: [number, number, number, number, number][] }[] = [
    // H
    {
      x: -1.0,
      segs: [
        [-0.12, 0, 0.04, 0.32, 0.04],
        [0.12, 0, 0.04, 0.32, 0.04],
        [0, 0, 0.2, 0.06, 0.04],
      ],
    },
    // O
    {
      x: -0.45,
      segs: [
        [0, 0.12, 0.18, 0.05, 0.04],
        [0, -0.12, 0.18, 0.05, 0.04],
        [-0.1, 0, 0.05, 0.28, 0.04],
        [0.1, 0, 0.05, 0.28, 0.04],
      ],
    },
    // U
    {
      x: 0.1,
      segs: [
        [-0.1, 0.02, 0.05, 0.28, 0.04],
        [0.1, 0.02, 0.05, 0.28, 0.04],
        [0, -0.12, 0.2, 0.05, 0.04],
      ],
    },
    // S
    {
      x: 0.6,
      segs: [
        [0, 0.12, 0.2, 0.05, 0.04],
        [0, 0, 0.2, 0.05, 0.04],
        [0, -0.12, 0.2, 0.05, 0.04],
        [-0.08, 0.06, 0.05, 0.1, 0.04],
        [0.08, -0.06, 0.05, 0.1, 0.04],
      ],
    },
    // E
    {
      x: 1.05,
      segs: [
        [-0.08, 0, 0.05, 0.32, 0.04],
        [0.04, 0.12, 0.16, 0.05, 0.04],
        [0.02, 0, 0.12, 0.05, 0.04],
        [0.04, -0.12, 0.16, 0.05, 0.04],
      ],
    },
  ];

  return (
    <group position={[0, 0, 0.12]}>
      {letters.map((L, li) =>
        L.segs.map((s, si) => (
          <mesh key={`${li}-${si}`} position={[L.x + s[0], s[1], 0]}>
            <boxGeometry args={[s[2], s[3], s[4]]} />
            <meshStandardMaterial
              color="#ffeeaa"
              emissive="#ffcc44"
              emissiveIntensity={1.4}
              roughness={0.3}
              metalness={0.2}
              toneMapped={false}
            />
          </mesh>
        )),
      )}
    </group>
  );
}

function PendantLamp({
  position,
  main,
}: {
  position: [number, number, number];
  main?: boolean;
}) {
  const { root, bind } = useShotFade(0.5);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const pool = useRef<THREE.MeshBasicMaterial>(null);
  const shaft = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + position[0] * 0.4;
    const pulse = 0.85 + 0.15 * Math.sin(t * 1.7) + 0.05 * Math.sin(t * 9.3);
    if (glow.current) glow.current.opacity = (main ? 0.22 : 0.14) * pulse;
    if (pool.current) pool.current.opacity = (main ? 0.16 : 0.1) * pulse;
    if (shaft.current) shaft.current.opacity = (main ? 0.055 : 0.035) * pulse;
  });
  const showShaft = quality.tier !== "low";
  return (
    <group ref={root} position={position}>
      <mesh>
        <cylinderGeometry args={[0.03, 0.03, 0.4, 6]} />
        <meshStandardMaterial ref={bind} color={colors.brass} metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.35, 0]}>
        <sphereGeometry args={[main ? 0.28 : 0.16, 12, 10]} />
        <meshStandardMaterial
          ref={bind}
          color="#fff6e0"
          emissive="#ffd090"
          emissiveIntensity={main ? 1.2 : 0.85}
          roughness={0.35}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -0.35, 0]}>
        <sphereGeometry args={[main ? 0.42 : 0.26, 12, 8]} />
        <meshBasicMaterial
          ref={glow}
          color="#ffe2a8"
          transparent
          opacity={0.18}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02 - position[1], 0]}>
        <circleGeometry args={[main ? 1.7 : 1.15, 20]} />
        <meshBasicMaterial
          ref={pool}
          color="#ffd090"
          transparent
          opacity={0.12}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {showShaft && (
        <mesh position={[0, -1.15, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[main ? 1.35 : 0.9, 2.3, 10, 1, true]} />
          <meshBasicMaterial
            ref={shaft}
            color="#ffe6b8"
            transparent
            opacity={0.045}
            depthWrite={false}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      )}
      <pointLight
        intensity={main ? (quality.tier === "low" ? 0.9 : 1.6) : 0.55}
        distance={main ? 7 : 4.5}
        decay={2}
        color="#ffd9a0"
        position={[0, -0.4, 0]}
        castShadow={!!main && quality.shadows}
      />
    </group>
  );
}

function SideProp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.32, 0.9, 10]} />
        <meshStandardMaterial color={colors.woodDark} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.06, 12]} />
        <meshStandardMaterial color={colors.wood} roughness={0.65} metalness={0.1} />
      </mesh>
      {/* Decorative bottle */}
      <mesh position={[0.08, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.06, 0.28, 8]} />
        <meshStandardMaterial color="#2a4a38" roughness={0.3} metalness={0.4} transparent opacity={0.75} />
      </mesh>
    </group>
  );
}

function CasinoTable() {
  return (
    <group>
      {/* Legs */}
      {(
        [
          [-1.35, 0.36, -0.75],
          [1.35, 0.36, -0.75],
          [-1.35, 0.36, 0.75],
          [1.35, 0.36, 0.75],
        ] as [number, number, number][]
      ).map((p, i) => (
        <mesh key={i} position={p} castShadow>
          <cylinderGeometry args={[0.08, 0.1, 0.72, 8]} />
          <meshStandardMaterial color={colors.woodDark} roughness={0.75} />
        </mesh>
      ))}

      {/* Thick apron */}
      <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 0.14, 2.1]} />
        <meshStandardMaterial color={colors.wood} roughness={0.65} metalness={0.12} />
      </mesh>

      {/* Felt top — dual layer for depth */}
      <mesh position={[0, 0.76, 0]} receiveShadow castShadow>
        <boxGeometry args={[3.2, 0.06, 1.9]} />
        <meshStandardMaterial color={colors.felt} roughness={0.9} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.795, 0.05]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.78, 32]} />
        <meshStandardMaterial color={colors.feltDark} roughness={0.92} />
      </mesh>

      {/* Felt stitch ring */}
      <mesh position={[0, 0.798, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.76, 0.8, 40]} />
        <meshStandardMaterial color="#0a3d22" roughness={0.8} />
      </mesh>

      {/* Wooden rails + gold caps */}
      {(
        [
          [0, 0.86, -1.0, 3.45, 0.16, 0.14],
          [0, 0.86, 1.0, 3.45, 0.16, 0.14],
          [-1.68, 0.86, 0, 0.14, 0.16, 2.05],
          [1.68, 0.86, 0, 0.14, 0.16, 2.05],
        ] as [number, number, number, number, number, number][]
      ).map((v, i) => (
        <mesh key={i} position={[v[0], v[1], v[2]]} castShadow>
          <boxGeometry args={[v[3], v[4], v[5]]} />
          <meshStandardMaterial color={colors.wood} roughness={0.6} metalness={0.12} />
        </mesh>
      ))}

      {/* Gold rail trim */}
      {(
        [
          [0, 0.95, -1.0, 3.5, 0.035, 0.05],
          [0, 0.95, 1.0, 3.5, 0.035, 0.05],
        ] as [number, number, number, number, number, number][]
      ).map((v, i) => (
        <mesh key={i} position={[v[0], v[1], v[2]]}>
          <boxGeometry args={[v[3], v[4], v[5]]} />
          <meshStandardMaterial
            color={colors.gold}
            roughness={0.25}
            metalness={0.95}
            emissive={colors.gold}
            emissiveIntensity={0.08}
          />
        </mesh>
      ))}

      {/* Betting circle + diamond mark */}
      <mesh position={[0.2, 0.8, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.4, 0.45, 40]} />
        <meshStandardMaterial
          color={colors.gold}
          roughness={0.4}
          metalness={0.55}
          emissive={colors.gold}
          emissiveIntensity={0.15}
        />
      </mesh>
      <mesh position={[0.2, 0.802, 0.4]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
        <planeGeometry args={[0.12, 0.12]} />
        <meshStandardMaterial
          color={colors.gold}
          emissive={colors.gold}
          emissiveIntensity={0.3}
          roughness={0.4}
          metalness={0.5}
        />
      </mesh>

      {/* Under-table warm fill (fake bounce light) */}
      <pointLight position={[0, 0.5, 0]} intensity={0.25} distance={3} color="#3a6b4a" />
    </group>
  );
}
