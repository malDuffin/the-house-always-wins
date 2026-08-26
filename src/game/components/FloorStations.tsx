import { WorldHtml } from "./WorldHtml";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ChipMesh } from "./Chips";
import { DiceMesh } from "./DiceMesh";
import { RED, SLOT_SYMS, STATIONS, WHEEL, fmtMoney, isIllegalRtp } from "@/game/floorMath";
import { useGameStore, type Patron } from "@/game/store";
import { colors } from "./materials";

export function FloorStations() {
  const patrons = useGameStore((s) => s.patrons);
  const possess = useGameStore((s) => s.possess);
  const possessed = useGameStore((s) => s.possessed);

  return (
    <group>
      <SlotCabinet station="slotA" />
      <SlotCabinet station="slotB" />
      <CrapsTable />
      <RouletteTable />
      <Cage />
      {patrons.map((p) => (
        <PatronMesh
          key={p.id}
          patron={p}
          active={possessed === p.id}
          onPossess={() => possess(p.id)}
        />
      ))}
    </group>
  );
}

function HitBox({
  station,
  size,
  position,
}: {
  station: string;
  size: [number, number, number];
  position: [number, number, number];
}) {
  return (
    <mesh position={position} userData={{ station }}>
      <boxGeometry args={size} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

function StationTag({
  title,
  y,
  onClick,
  hot,
}: {
  title: string;
  y: number;
  onClick: () => void;
  hot?: boolean;
}) {
  return (
    <WorldHtml position={[0, y, 0]} center distanceFactor={12} style={{ pointerEvents: "auto" }} zIndexRange={[8, 0]}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        style={{
          fontFamily: "DM Sans, system-ui, sans-serif",
          fontSize: 11,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: hot ? "#ffb4bc" : "#f4e2a8",
          background: hot ? "rgba(80,12,20,0.7)" : "rgba(12,10,16,0.55)",
          border: hot ? "1px solid rgba(196,30,58,0.7)" : "1px solid rgba(212,160,23,0.45)",
          borderRadius: 999,
          padding: "3px 10px",
          cursor: "pointer",
          textShadow: "0 2px 8px #000",
        }}
      >
        {title}
      </button>
    </WorldHtml>
  );
}

const REEL_STEP = (Math.PI * 2) / SLOT_SYMS.length;

function faceIndex(face: string) {
  const i = SLOT_SYMS.findIndex((s) => s.e === face);
  return i >= 0 ? i : 0;
}

function nextLand(current: number, index: number, extraTurns: number) {
  const target = -index * REEL_STEP;
  const twoPi = Math.PI * 2;
  const cur = ((current % twoPi) + twoPi) % twoPi;
  const tgt = ((target % twoPi) + twoPi) % twoPi;
  let delta = tgt - cur;
  if (delta <= 0.05) delta += twoPi;
  return current + delta + extraTurns * twoPi;
}

function SlotCabinet({ station }: { station: "slotA" | "slotB" }) {
  const st = STATIONS[station];
  const [x, , z] = st.pos;
  const possess = useGameStore((s) => s.possess);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const leverPull = useGameStore((s) => s.leverPull);
  const pulse = useGameStore((s) => s.banditSpin[station]);
  const seated = patrons.find((p) => p.station === station);
  const active = seated?.id === possessed;
  const rtp = useGameStore((s) => s.stationRtp[station]);
  const hot = isIllegalRtp(station, rtp);
  const lever = useRef<THREE.Group>(null);
  const reelRefs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const spin = useRef({
    gen: 0,
    t: 0,
    running: false,
    from: [0, 0, 0],
    to: [0, 0, 0],
    dur: [1.05, 1.4, 1.85],
    kick: 0,
  });
  const [whir, setWhir] = useState(false);

  useFrame((_, dt) => {
    const s = spin.current;
    if (pulse.gen !== s.gen) {
      s.gen = pulse.gen;
      s.t = 0;
      s.running = true;
      s.kick = 1;
      s.from = reelRefs.map((r) => r.current?.rotation.x ?? 0);
      s.to = pulse.faces.map((f, i) => nextLand(s.from[i] ?? 0, faceIndex(f), 3 + i * 2));
      setWhir(true);
    }

    if (s.running) {
      s.t += dt;
      let done = true;
      reelRefs.forEach((r, i) => {
        const u = Math.min(1, s.t / (s.dur[i] ?? 1.4));
        const e = 1 - (1 - u) ** 3;
        const a = (s.from[i] ?? 0) + ((s.to[i] ?? 0) - (s.from[i] ?? 0)) * e;
        if (r.current) r.current.rotation.x = a;
        if (u < 1) done = false;
      });
      if (done) {
        s.running = false;
        setWhir(false);
      }
    } else {
      reelRefs.forEach((r) => {
        if (r.current) r.current.rotation.x += dt * 0.35;
      });
    }

    s.kick = THREE.MathUtils.damp(s.kick, 0, 6, dt);
    if (lever.current) {
      const pull = active ? Math.max(leverPull, s.kick) : s.kick;
      lever.current.rotation.x = THREE.MathUtils.damp(
        lever.current.rotation.x,
        pull * 1.2,
        12,
        dt,
      );
    }
  });

  return (
    <group position={[x, 0, z]} userData={{ station }}>
      <HitBox station={station} size={[1.4, 2.2, 1.2]} position={[0, 1.1, 0]} />
      <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.15, 1.85, 0.92]} />
        <meshStandardMaterial
          color="#4a2c1c"
          roughness={0.42}
          metalness={0.22}
          emissive={hot ? "#c41e3a" : "#000000"}
          emissiveIntensity={hot ? 0.22 : 0}
        />
      </mesh>
      <mesh position={[0, 1.38, 0.47]} castShadow>
        <boxGeometry args={[0.98, 0.72, 0.1]} />
        <meshStandardMaterial color="#120c08" roughness={0.3} emissive={colors.gold} emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, 1.38, 0.5]}>
        <boxGeometry args={[0.9, 0.52, 0.04]} />
        <meshStandardMaterial color="#070504" roughness={0.5} />
      </mesh>
      {([-0.3, 0, 0.3] as const).map((rx, i) => (
        <group key={i} position={[rx, 1.38, 0.48]}>
          <group ref={reelRefs[i]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.22, 0.22, 0.26, 20, 1, true]} />
              <meshStandardMaterial
                color={i === 1 ? "#c9a227" : "#d8c4a0"}
                roughness={0.35}
                metalness={0.15}
                emissive="#6a4a18"
                emissiveIntensity={0.22}
              />
            </mesh>
            {SLOT_SYMS.map((sym, k) => {
              const a = k * REEL_STEP;
              return (
                <mesh
                  key={sym.id}
                  rotation={[a, 0, 0]}
                  position={[0, Math.sin(a) * 0.21, Math.cos(a) * 0.21]}
                >
                  <planeGeometry args={[0.24, 0.12]} />
                  <meshStandardMaterial
                    color={k % 2 === 0 ? "#1a100c" : "#3a2414"}
                    roughness={0.5}
                    emissive={k % 2 === 0 ? "#5a3010" : "#1a1008"}
                    emissiveIntensity={0.35}
                  />
                </mesh>
              );
            })}
          </group>
          <WorldHtml center distanceFactor={7} style={{ pointerEvents: "none" }} zIndexRange={[6, 0]}>
            <div
              style={{
                fontSize: whir ? 13 : 20,
                lineHeight: 1,
                filter: whir ? "blur(2px)" : "none",
                opacity: whir ? 0.55 : 1,
                textShadow: "0 1px 4px #000",
                width: 28,
                textAlign: "center",
              }}
            >
              {whir ? "✧" : pulse.faces[i]}
            </div>
          </WorldHtml>
        </group>
      ))}
      <group ref={lever} position={[0.68, 1.48, 0.22]} userData={{ lever: true, station }}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.16, 10]} />
          <meshStandardMaterial color={colors.gold} metalness={0.7} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.36, 0]} castShadow>
          <boxGeometry args={[0.08, 0.72, 0.08]} />
          <meshStandardMaterial
            color={colors.gold}
            metalness={0.5}
            roughness={0.28}
            emissive={colors.gold}
            emissiveIntensity={0.28}
          />
        </mesh>
        <mesh position={[0, 0.76, 0]} castShadow>
          <sphereGeometry args={[0.11, 12, 10]} />
          <meshStandardMaterial color={colors.red} emissive={colors.red} emissiveIntensity={0.45} />
        </mesh>
        <mesh position={[0, 0.4, 0]} userData={{ lever: true, station }}>
          <boxGeometry args={[0.34, 1.0, 0.34]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <mesh position={[0, 1.92, 0.02]}>
        <boxGeometry args={[0.78, 0.14, 0.22]} />
        <meshStandardMaterial color={colors.gold} emissive={colors.gold} emissiveIntensity={0.5} />
      </mesh>
      <pointLight position={[0, 1.6, 0.6]} intensity={4} distance={3.2} color="#ffd27a" />
      <StationTag
        title={hot ? `${st.title} · ${rtp.toFixed(0)}%` : st.title}
        y={2.22}
        hot={hot}
        onClick={() => seated && seated.bank > 0 && possess(seated.id)}
      />
    </group>
  );
}

function CrapsTable() {
  const st = STATIONS.craps;
  const possess = useGameStore((s) => s.possess);
  const patrons = useGameStore((s) => s.patrons);
  const lastPlay = useGameStore((s) => s.lastPlay);
  const possessed = useGameStore((s) => s.possessed);
  const seated = patrons.find((p) => p.station === "craps");
  const rtp = useGameStore((s) => s.stationRtp.craps);
  const hot = isIllegalRtp("craps", rtp);
  const showDice = seated?.id === possessed && lastPlay?.dice ? lastPlay.dice : [5, 2];

  return (
    <group position={st.pos} userData={{ station: "craps" }}>
      <HitBox station="craps" size={[3.5, 1.4, 2.0]} position={[0, 0.7, 0]} />
      <mesh position={[0, 0.68, 0]} receiveShadow>
        <boxGeometry args={[3.35, 0.12, 1.75]} />
        <meshStandardMaterial color={colors.wood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.78, 0]} receiveShadow castShadow>
        <boxGeometry args={[3.22, 0.16, 1.62]} />
        <meshStandardMaterial color="#148a48" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.88, -0.8]} castShadow>
        <boxGeometry args={[3.28, 0.18, 0.1]} />
        <meshStandardMaterial color={colors.wood} />
      </mesh>
      <mesh position={[0, 0.88, 0.8]} castShadow>
        <boxGeometry args={[3.28, 0.18, 0.1]} />
        <meshStandardMaterial color={colors.wood} />
      </mesh>
      <mesh position={[0, 0.87, 0.58]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.9, 0.28]} />
        <meshStandardMaterial color="#f3e6c0" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.871, -0.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.6, 0.7]} />
        <meshStandardMaterial color="#0f6a38" roughness={0.7} />
      </mesh>
      {[
        [-1.1, 0.35],
        [-0.55, 0.2],
        [0.55, 0.25],
        [1.15, 0.4],
      ].map(([cx, cz], i) =>
        Array.from({ length: 2 + (i % 3) }).map((_, h) => (
          <ChipMesh
            key={`${i}-${h}`}
            position={[cx, 0.88 + h * 0.026, cz]}
            quaternion={[0, 0, 0, 1]}
            colorIndex={i}
          />
        )),
      )}
      <DiceMesh position={[-0.18, 0.96, 0.05]} quaternion={[0.12, 0.2, 0.08, 0.97]} />
      <DiceMesh position={[0.22, 0.96, -0.12]} quaternion={[-0.1, 0.3, 0.05, 0.94]} />
      <WorldHtml position={[0, 0.9, 0.58]} center distanceFactor={10} style={{ pointerEvents: "none" }}>
        <div
          style={{
            fontFamily: "Cormorant Garamond, Georgia, serif",
            fontSize: 13,
            color: "#1a1408",
            letterSpacing: "0.2em",
          }}
        >
          PASS {showDice[0]}+{showDice[1]}
        </div>
      </WorldHtml>
      <StationTag
        title={hot ? `${st.title} · ${rtp.toFixed(0)}%` : st.title}
        y={1.55}
        hot={hot}
        onClick={() => seated && seated.bank > 0 && possess(seated.id)}
      />
    </group>
  );
}

function RouletteTable() {
  const st = STATIONS.roulette;
  const wheel = useRef<THREE.Group>(null);
  const possess = useGameStore((s) => s.possess);
  const patrons = useGameStore((s) => s.patrons);
  const seated = patrons.find((p) => p.station === "roulette");
  const rtp = useGameStore((s) => s.stationRtp.roulette);
  const hot = isIllegalRtp("roulette", rtp);
  const pockets = useMemo(
    () =>
      WHEEL.map((n, i) => {
        const a = (i / WHEEL.length) * Math.PI * 2;
        const color =
          n === "0" || n === "00" ? "#1a8f4a" : RED.has(Number(n)) ? "#c41e3a" : "#1c1c22";
        return { n, a, color };
      }),
    [],
  );

  useFrame((_, dt) => {
    if (wheel.current) wheel.current.rotation.y += dt * 0.7;
  });

  return (
    <group position={st.pos} userData={{ station: "roulette" }}>
      <HitBox station="roulette" size={[2.6, 1.4, 1.8]} position={[0, 0.7, 0]} />
      <mesh position={[0, 0.68, 0]} receiveShadow>
        <boxGeometry args={[2.5, 0.12, 1.55]} />
        <meshStandardMaterial color={colors.wood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.98, 0.98, 0.14, 32]} />
        <meshStandardMaterial color="#148a48" roughness={0.45} />
      </mesh>
      <group ref={wheel} position={[0, 0.9, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.58, 0.58, 0.08, 32]} />
          <meshStandardMaterial
            color="#1a120c"
            metalness={0.4}
            roughness={0.3}
            emissive="#3a1008"
            emissiveIntensity={0.2}
          />
        </mesh>
        {pockets.map((p) => (
          <mesh
            key={p.n}
            position={[Math.sin(p.a) * 0.5, 0.05, Math.cos(p.a) * 0.5]}
            rotation={[0, p.a, 0]}
          >
            <boxGeometry args={[0.08, 0.04, 0.15]} />
            <meshStandardMaterial color={p.color} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.06, 12]} />
          <meshStandardMaterial color={colors.gold} metalness={0.7} roughness={0.25} />
        </mesh>
      </group>
      {([-0.85, 0.85] as const).map((cx, i) =>
        Array.from({ length: 4 }).map((_, h) => (
          <ChipMesh
            key={`${cx}-${h}`}
            position={[cx, 0.88 + h * 0.026, 0.42]}
            quaternion={[0, 0, 0, 1]}
            colorIndex={i + 1}
          />
        )),
      )}
      <StationTag
        title={hot ? `${st.title} · ${rtp.toFixed(0)}%` : st.title}
        y={1.55}
        hot={hot}
        onClick={() => seated && seated.bank > 0 && possess(seated.id)}
      />
    </group>
  );
}

function Cage() {
  return (
    <group position={[0, 0, -4.6]}>
      <mesh position={[0, 0.65, 0]} castShadow>
        <boxGeometry args={[1.7, 1.15, 0.72]} />
        <meshStandardMaterial color="#3a3244" roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.28, 0.22]}>
        <boxGeometry args={[1.45, 0.1, 0.5]} />
        <meshStandardMaterial color={colors.gold} emissive={colors.gold} emissiveIntensity={0.75} />
      </mesh>
      <WorldHtml position={[0, 1.55, 0.2]} center distanceFactor={12} style={{ pointerEvents: "none" }}>
        <div
          style={{
            fontFamily: "Cormorant Garamond, Georgia, serif",
            fontSize: 16,
            color: "#f4e2a8",
            letterSpacing: "0.22em",
            textShadow: "0 2px 8px #000",
          }}
        >
          CAGE
        </div>
      </WorldHtml>
    </group>
  );
}

function PatronMesh({
  patron,
  active,
  onPossess,
}: {
  patron: Patron;
  active: boolean;
  onPossess: () => void;
}) {
  const st = STATIONS[patron.station];
  const offset = useMemo(
    () =>
      patron.station.startsWith("slot")
        ? new THREE.Vector3(0, 0, 0.95)
        : new THREE.Vector3(0, 0, 1.2),
    [patron.station],
  );
  const pos = useMemo(
    () => new THREE.Vector3(...st.pos).add(offset),
    [st.pos, offset],
  );
  const bob = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (bob.current) {
      bob.current.position.y = Math.sin(clock.elapsedTime * 2 + pos.x) * 0.02;
    }
  });
  const pl = patron.bank - patron.start;
  const tagColor =
    patron.bank <= 0 || pl < -4 ? "#e24b5a" : pl > 4 ? "#3dcc8a" : "#c8c0b4";
  const session =
    patron.bank <= 0
      ? "BUST"
      : pl > 0
        ? `up ${fmtMoney(pl)}`
        : pl < 0
          ? `down ${fmtMoney(-pl)}`
          : "even";

  return (
    <group
      position={pos}
      userData={{ patronId: patron.id }}
      onClick={(e) => {
        e.stopPropagation();
        if (patron.bank > 0) onPossess();
      }}
      onPointerOver={() => {
        document.body.style.cursor = patron.bank > 0 ? "pointer" : "default";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
      }}
    >
      <mesh position={[0, 0.9, 0]} userData={{ patronId: patron.id }}>
        <boxGeometry args={[0.7, 1.8, 0.7]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={bob}>
        <mesh position={[0, 0.62, 0]} castShadow>
          <capsuleGeometry args={[0.22, 0.55, 4, 8]} />
          <meshStandardMaterial
            color={patron.color}
            roughness={0.5}
            emissive={active ? patron.color : "#000000"}
            emissiveIntensity={active ? 0.4 : 0}
          />
        </mesh>
        <mesh position={[0, 1.12, 0]} castShadow>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshStandardMaterial color="#e8c4a0" roughness={0.6} />
        </mesh>
      </group>
      <WorldHtml
        position={[0, 1.62, 0]}
        center
        distanceFactor={9}
        style={{ pointerEvents: "auto", whiteSpace: "nowrap", textAlign: "center" }}
        zIndexRange={[10, 0]}
      >
        <div
          role="button"
          onClick={(e) => {
            e.stopPropagation();
            if (patron.bank > 0) onPossess();
          }}
          style={{
            fontFamily: "DM Sans, system-ui, sans-serif",
            textShadow: "0 2px 8px #000",
            cursor: patron.bank > 0 ? "pointer" : "default",
            background: "rgba(10,8,14,0.45)",
            borderRadius: 12,
            padding: "5px 11px",
            border: active ? "1px solid #d4a017" : "1px solid transparent",
          }}
        >
          <div style={{ fontSize: 11, color: "#f4f0e8", fontWeight: 600 }}>{patron.name}</div>
          <div style={{ fontSize: 12, color: tagColor, fontWeight: 600 }}>
            in {fmtMoney(patron.start)} → {fmtMoney(patron.bank)} · {session}
          </div>
          <div style={{ fontSize: 10, letterSpacing: "0.02em", marginTop: 1 }}>
            <span style={{ color: "#3dcc8a" }}>won {fmtMoney(patron.won)}</span>
            <span style={{ color: "#9a9488" }}> · </span>
            <span style={{ color: "#e24b5a" }}>lost {fmtMoney(patron.lost)}</span>
          </div>
        </div>
      </WorldHtml>
    </group>
  );
}
