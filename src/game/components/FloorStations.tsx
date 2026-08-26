import { WorldHtml } from "./WorldHtml";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ChipMesh } from "./Chips";
import { DiceMesh } from "./DiceMesh";
import {
  RED,
  STATIONS,
  WHEEL,
  WHEEL_ORDER,
  fmtMoney,
  isIllegalRtp,
  rankGlyph,
  reelStrip,
  SUIT_GLYPH,
  SUIT_RED,
  type PokerCard,
  type ReelArt,
  type RouletteBet,
  type StationId,
} from "@/game/floorMath";
import { sfx } from "@/game/juice";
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
      <PokerCabinet />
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

function labelTexture(text: string, fg = "#1a1008") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 96);
  ctx.fillStyle = fg;
  ctx.font = "bold 42px DM Sans, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function CabLabel({
  text,
  width = 0.14,
  height = 0.045,
  color = "#1a1008",
  face = "top",
}: {
  text: string;
  width?: number;
  height?: number;
  color?: string;
  face?: "top" | "front";
}) {
  const map = useMemo(() => labelTexture(text, color), [text, color]);
  useEffect(() => () => map.dispose(), [map]);
  const rot: [number, number, number] = face === "top" ? [-Math.PI / 2, 0, 0] : [0, 0, 0];
  const pos: [number, number, number] = face === "top" ? [0, 0.028, 0] : [0, 0, 0.082];
  return (
    <mesh position={pos} rotation={rot} raycast={() => {}}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={map} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

function HoldButton({
  i,
  col,
  x,
  on,
}: {
  i: number;
  col: string;
  x: number;
  on: boolean;
}) {
  const body = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const press = useRef(0);
  const light = col === "#e8c547" || col === "#1a8f4a";
  useFrame((state, dt) => {
    press.current = THREE.MathUtils.damp(press.current, on ? 1 : 0, 14, dt);
    if (body.current) body.current.position.y = -0.018 * press.current;
    if (mat.current) {
      mat.current.emissiveIntensity = on
        ? 0.55 + 0.85 * (0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 10))
        : 0.42;
    }
  });
  return (
    <group position={[x, 0.86, 0.62]} rotation={[0.92, 0, 0]} userData={{ pokerHold: i, station: "poker" }}>
      <group ref={body}>
        <mesh>
          <cylinderGeometry args={[0.072, 0.078, 0.05, 14]} />
          <meshStandardMaterial
            ref={mat}
            color={col}
            emissive={col}
            emissiveIntensity={on ? 1.15 : 0.42}
            toneMapped={false}
          />
        </mesh>
        <CabLabel text={`HOLD ${i + 1}`} width={0.15} height={0.04} color={light ? "#1a1008" : "#fff8ee"} />
      </group>
      <mesh position={[0, 0.05, 0]} userData={{ pokerHold: i, station: "poker" }}>
        <boxGeometry args={[0.18, 0.14, 0.18]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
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
  const view = useGameStore((s) => s.view);
  if (view === "possess") return null;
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

function MachineCallout({ station, y }: { station: StationId; y: number }) {
  const lastPlay = useGameStore((s) => s.lastPlay);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const p = patrons.find((x) => x.id === possessed);
  if (!p || p.station !== station) return null;
  if (lastPlay?.station !== station) return null;
  if (!lastPlay.text || lastPlay.text === "Hold and draw.") return null;
  const win = lastPlay.delta > 0;
  const loss = lastPlay.delta < 0;
  return (
    <WorldHtml position={[0, y, 0.15]} center distanceFactor={8} style={{ pointerEvents: "none" }} zIndexRange={[20, 10]}>
      <div
        style={{
          fontFamily: "Cormorant Garamond, Georgia, serif",
          fontSize: 18,
          fontWeight: 600,
          color: win ? "#7dffb4" : loss ? "#ff8a94" : "#f4e2a8",
          background: "rgba(8,6,12,0.78)",
          border: "1px solid rgba(212,160,23,0.35)",
          borderRadius: 14,
          padding: "6px 14px",
          textShadow: "0 1px 3px #000",
          whiteSpace: "nowrap",
        }}
      >
        {lastPlay.text}
      </div>
    </WorldHtml>
  );
}

const REEL_STEP = (n: number) => (Math.PI * 2) / Math.max(1, n);

function faceIndex(strip: ReelArt[], face: string) {
  const i = strip.findIndex((s) => s.e === face || s.id === face);
  return i >= 0 ? i : 0;
}

function nextLand(current: number, index: number, extraTurns: number, n: number) {
  const step = REEL_STEP(n);
  const target = index * step;
  const twoPi = Math.PI * 2;
  const cur = ((current % twoPi) + twoPi) % twoPi;
  const tgt = ((target % twoPi) + twoPi) % twoPi;
  let delta = tgt - cur;
  if (delta <= 0.05) delta += twoPi;
  return current + delta + extraTurns * twoPi;
}

function paintIcon(ctx: CanvasRenderingContext2D, art: ReelArt, cx: number, cy: number, s: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = art.fg;
  ctx.strokeStyle = art.fg;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  switch (art.id) {
    case "cherry": {
      ctx.beginPath();
      ctx.arc(-s * 0.22, s * 0.12, s * 0.28, 0, Math.PI * 2);
      ctx.arc(s * 0.2, s * 0.18, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3dcc8a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, -s * 0.1);
      ctx.quadraticCurveTo(0, -s * 0.55, s * 0.28, -s * 0.35);
      ctx.stroke();
      break;
    }
    case "lemon": {
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.42, s * 0.28, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "orange": {
      ctx.beginPath();
      ctx.arc(0, s * 0.06, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3dcc8a";
      ctx.beginPath();
      ctx.ellipse(s * 0.1, -s * 0.32, s * 0.16, s * 0.1, 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "grape": {
      for (const [x, y] of [
        [0, -0.18],
        [-0.22, 0.05],
        [0.22, 0.05],
        [-0.1, 0.28],
        [0.12, 0.28],
      ] as const) {
        ctx.beginPath();
        ctx.arc(x * s, y * s, s * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "bell": {
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, s * 0.18);
      ctx.quadraticCurveTo(0, -s * 0.55, s * 0.28, s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, s * 0.28, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "bar": {
      const w = s * 0.7;
      const h = s * 0.28;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = "#1a1008";
      ctx.font = `bold ${Math.round(s * 0.28)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("BAR", 0, 1);
      break;
    }
    case "seven": {
      ctx.font = `700 ${Math.round(s * 0.85)}px "Times New Roman", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("7", 0, 4);
      break;
    }
    case "diamond": {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.42);
      ctx.lineTo(s * 0.32, 0);
      ctx.lineTo(0, s * 0.42);
      ctx.lineTo(-s * 0.32, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "star": {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? s * 0.42 : s * 0.17;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, s * 0.08, s * 0.32, Math.PI * 0.15, Math.PI - Math.PI * 0.15, true);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function makeReelTexture(strip: ReelArt[]) {
  const n = Math.max(1, strip.length);
  const cw = 128;
  const ch = 128;
  const c = document.createElement("canvas");
  c.width = n * cw;
  c.height = ch;
  const ctx = c.getContext("2d")!;
  strip.forEach((art, i) => {
    const x = i * cw;
    const g = ctx.createLinearGradient(x, 0, x, ch);
    g.addColorStop(0, "#4a3420");
    g.addColorStop(0.15, art.bg);
    g.addColorStop(0.85, art.bg);
    g.addColorStop(1, "#140c08");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, cw, ch);
    ctx.save();
    ctx.translate(x + cw / 2, ch / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = "rgba(255,220,140,0.08)";
    ctx.fillRect(-cw / 2 + 8, -ch / 2 + 8, cw - 16, ch - 16);
    paintIcon(ctx, art, 0, -8, 44);
    ctx.fillStyle = art.fg;
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(art.label, 0, ch / 2 - 10);
    ctx.restore();
    ctx.fillStyle = "#d4a017";
    ctx.fillRect(x, 0, 3, ch);
    ctx.fillRect(x + cw - 3, 0, 3, ch);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.offset.x = 0.5 / n;
  tex.needsUpdate = true;
  return tex;
}

function SlotCabinet({ station }: { station: "slotA" | "slotB" }) {
  const st = STATIONS[station];
  const [x, , z] = st.pos;
  const possess = useGameStore((s) => s.possess);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const leverPull = useGameStore((s) => s.leverPull);
  const pulse = useGameStore((s) => s.banditSpin[station]);
  const holds = useGameStore((s) => s.banditHold[station]);
  const nudges = useGameStore((s) => s.banditNudges[station]);
  const spec = useGameStore((s) => s.banditSpec[station]);
  const seated = patrons.find((p) => p.station === station);
  const active = seated?.id === possessed;
  const rtp = useGameStore((s) => s.stationRtp[station]);
  const hot = isIllegalRtp(station, rtp);
  const lever = useRef<THREE.Group>(null);
  const reelRefs = [
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
  ];
  const strip = useMemo(() => reelStrip(spec.stops, spec.kinds), [spec.stops, spec.kinds]);
  const reelMap = useMemo(() => makeReelTexture(strip), [strip]);
  useEffect(() => () => reelMap.dispose(), [reelMap]);
  const pitch = spec.reels === 3 ? 0.26 : spec.reels === 4 ? 0.2 : 0.155;
  const xs = useMemo(
    () => Array.from({ length: spec.reels }, (_, i) => (i - (spec.reels - 1) / 2) * pitch),
    [spec.reels, pitch],
  );
  const rad = spec.reels >= 5 ? 0.145 : spec.reels === 4 ? 0.165 : 0.185;
  const thick = spec.reels >= 5 ? 0.14 : 0.18;
  const winW = Math.abs(xs[0] ?? 0.26) * 2 + thick + 0.2;
  const spin = useRef({
    gen: 0,
    t: 0,
    running: false,
    from: [0, 0, 0, 0, 0],
    to: [0, 0, 0, 0, 0],
    dur: [1.05, 1.28, 1.5, 1.72, 1.95],
    kick: 0,
    dinged: [false, false, false, false, false],
  });

  useFrame((_, dt) => {
    const s = spin.current;
    const n = spec.reels;
    if (pulse.gen !== s.gen) {
      s.gen = pulse.gen;
      s.t = 0;
      s.running = true;
      s.kick = 1;
      s.dinged = [false, false, false, false, false];
      s.from = reelRefs.map((r) => r.current?.rotation.x ?? 0);
      s.to = pulse.faces.map((f, i) => {
        if (pulse.held?.[i] && pulse.step !== i) return s.from[i] ?? 0;
        const extra = pulse.step === i ? 0 : 3 + i * 2;
        return nextLand(s.from[i] ?? 0, faceIndex(strip, f), extra, strip.length);
      });
    }

    if (s.running) {
      s.t += dt;
      let done = true;
      for (let i = 0; i < n; i++) {
        const r = reelRefs[i];
        const u = Math.min(1, s.t / (s.dur[i] ?? 1.4));
        const e = 1 - (1 - u) ** 3;
        const a = (s.from[i] ?? 0) + ((s.to[i] ?? 0) - (s.from[i] ?? 0)) * e;
        if (r?.current) r.current.rotation.x = a;
        if (u >= 1 && !s.dinged[i]) {
          s.dinged[i] = true;
          if (i < n - 1) sfx.ding();
          else if (pulse.payout > 0) sfx.win(pulse.payout >= 40);
          else sfx.lose();
        }
        if (u < 1) done = false;
      }
      if (done) {
        s.running = false;
        for (let i = 0; i < n; i++) {
          const r = reelRefs[i];
          if (r?.current) r.current.rotation.x = s.to[i] ?? r.current.rotation.x;
        }
      }
    }

    s.kick = THREE.MathUtils.damp(s.kick, 0, 6, dt);
    if (lever.current) {
      const pull = active ? Math.max(leverPull, s.kick) : s.kick;
      lever.current.rotation.x = THREE.MathUtils.damp(
        lever.current.rotation.x,
        pull * ((120 * Math.PI) / 180),
        12,
        dt,
      );
    }
  });

  const cabW = Math.max(1.15, winW + 0.22);
  const btnR = spec.reels >= 5 ? 0.042 : 0.055;

  return (
    <group position={[x, 0, z]} userData={{ station }}>
      <HitBox station={station} size={[cabW, 1.9, 0.72]} position={[0, 0.96, -0.08]} />
      <mesh position={[0, 0.96, -0.08]} castShadow receiveShadow>
        <boxGeometry args={[cabW, 1.85, 0.68]} />
        <meshStandardMaterial
          color="#4a2c1c"
          roughness={0.42}
          metalness={0.22}
          emissive={hot ? "#c41e3a" : "#000000"}
          emissiveIntensity={hot ? 0.22 : 0}
        />
      </mesh>
      <mesh position={[0, 1.72, 0.32]}>
        <boxGeometry args={[winW, 0.1, 0.12]} />
        <meshStandardMaterial color="#120c08" roughness={0.3} emissive={colors.gold} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, 1.04, 0.32]}>
        <boxGeometry args={[winW, 0.1, 0.12]} />
        <meshStandardMaterial color="#120c08" roughness={0.3} emissive={colors.gold} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[-(winW / 2 - 0.05), 1.38, 0.32]}>
        <boxGeometry args={[0.1, 0.58, 0.12]} />
        <meshStandardMaterial color="#120c08" roughness={0.3} emissive={colors.gold} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[winW / 2 - 0.05, 1.38, 0.32]}>
        <boxGeometry args={[0.1, 0.58, 0.12]} />
        <meshStandardMaterial color="#120c08" roughness={0.3} emissive={colors.gold} emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[0, 1.38, 0.12]}>
        <boxGeometry args={[winW - 0.16, 0.5, 0.02]} />
        <meshStandardMaterial color="#070504" roughness={0.55} />
      </mesh>
      {xs.map((rx, i) => (
        <group key={`${spec.reels}-${i}`} position={[rx, 1.38, 0.34]}>
          <group ref={reelRefs[i]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry
                args={[rad, rad, thick, Math.max(32, strip.length * 4), 1, true]}
              />
              <meshStandardMaterial
                map={reelMap}
                roughness={0.42}
                metalness={0.12}
                emissive="#3a2410"
                emissiveIntensity={0.18}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
            <mesh position={[-(thick / 2 + 0.002), 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <circleGeometry args={[rad + 0.002, 24]} />
              <meshStandardMaterial color="#2a1a10" roughness={0.5} metalness={0.3} />
            </mesh>
            <mesh position={[thick / 2 + 0.002, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[rad + 0.002, 24]} />
              <meshStandardMaterial color="#2a1a10" roughness={0.5} metalness={0.3} />
            </mesh>
          </group>
        </group>
      ))}
      <group ref={lever} position={[cabW / 2 - 0.08, 0.76, 0.42]} userData={{ lever: true, station }}>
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
        <mesh position={[0, 0.38, 0.06]} userData={{ lever: true, station }}>
          <boxGeometry args={[0.42, 1.05, 0.5]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <mesh position={[0, 1.92, 0.02]}>
        <boxGeometry args={[Math.min(0.9, cabW - 0.3), 0.14, 0.22]} />
        <meshStandardMaterial color={colors.gold} emissive={colors.gold} emissiveIntensity={0.5} />
      </mesh>
      <pointLight position={[0, 1.6, 0.6]} intensity={4} distance={3.2} color="#ffd27a" />
      {xs.map((bx, i) => (
        <group key={`hold-${i}`} position={[bx, 0.94, 0.54]} rotation={[0.92, 0, 0]} userData={{ banditHold: i, station }}>
          <mesh>
            <cylinderGeometry args={[btnR, btnR + 0.005, 0.045, 12]} />
            <meshStandardMaterial
              color={holds[i] ? "#3dcc8a" : "#d4a017"}
              emissive={holds[i] ? "#3dcc8a" : "#d4a017"}
              emissiveIntensity={holds[i] ? 0.9 : 0.35}
              metalness={0.4}
              roughness={0.35}
              toneMapped={false}
            />
          </mesh>
          <CabLabel text="HOLD" width={spec.reels >= 5 ? 0.09 : 0.11} height={0.032} />
          <mesh position={[0, 0.04, 0.02]} userData={{ banditHold: i, station }}>
            <boxGeometry args={[pitch - 0.02, 0.12, 0.14]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {xs.map((bx, i) => (
        <group key={`nudge-${i}`} position={[bx, 0.76, 0.56]} rotation={[0.92, 0, 0]} userData={{ banditNudge: i, station }}>
          <mesh>
            <cylinderGeometry args={[btnR - 0.005, btnR, 0.04, 12]} />
            <meshStandardMaterial
              color={nudges > 0 ? "#7ec8ff" : "#4a4038"}
              emissive={nudges > 0 ? "#4aa0ff" : "#000000"}
              emissiveIntensity={nudges > 0 ? 0.7 : 0}
              metalness={0.35}
              roughness={0.4}
              toneMapped={false}
            />
          </mesh>
          <CabLabel text="NUDGE" width={spec.reels >= 5 ? 0.1 : 0.12} height={0.03} color={nudges > 0 ? "#081018" : "#2a2420"} />
          <mesh position={[0, 0.04, 0.02]} userData={{ banditNudge: i, station }}>
            <boxGeometry args={[pitch - 0.02, 0.12, 0.14]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ))}
      <group position={[cabW / 2 - 0.28, 0.58, 0.54]} rotation={[0.92, 0, 0]} userData={{ banditStart: true, station }}>
        <mesh>
          <cylinderGeometry args={[0.075, 0.082, 0.06, 14]} />
          <meshStandardMaterial
            color={colors.red}
            emissive={colors.red}
            emissiveIntensity={0.75}
            metalness={0.3}
            roughness={0.35}
            toneMapped={false}
          />
        </mesh>
        <CabLabel text="START" width={0.14} height={0.042} color="#fff4e8" />
        <mesh position={[0, 0.04, 0.02]} userData={{ banditStart: true, station }}>
          <boxGeometry args={[0.2, 0.16, 0.18]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <MachineCallout station={station} y={2.18} />
      <StationTag
        title={hot ? `${st.title} · ${rtp.toFixed(0)}%` : st.title}
        y={2.22}
        hot={hot}
        onClick={() => seated && seated.bank > 0 && possess(seated.id)}
      />
    </group>
  );
}

function paintPokerCrt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cards: PokerCard[],
  held: boolean[],
  phase: string,
  name: string,
  credit: number,
  pot: number,
  gambleCard: PokerCard | null,
) {
  ctx.fillStyle = "#123a9c";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#7ec8ff";
  ctx.font = "bold 22px monospace";
  ctx.textAlign = "left";
  ctx.fillText("CREDIT", 18, 32);
  ctx.fillText("WIN", w - 150, 32);
  ctx.fillStyle = "#f4f7ff";
  ctx.font = "bold 28px monospace";
  ctx.fillText(String(Math.max(0, Math.round(credit))).padStart(4, "0"), 18, 64);
  ctx.textAlign = "right";
  ctx.fillStyle = pot > 0 ? "#ffe08a" : "#f4f7ff";
  ctx.fillText(String(Math.max(0, Math.round(pot))).padStart(4, "0"), w - 18, 64);
  ctx.textAlign = "center";
  ctx.fillStyle = "#9ad4ff";
  ctx.font = "bold 16px monospace";
  ctx.fillText("JACKS OR BETTER", w / 2, 88);
  const cw = 70;
  const ch = 96;
  const gap = 10;
  const total = 5 * cw + 4 * gap;
  const x0 = (w - total) / 2;
  const y0 = 108;
  if (phase === "gamble" && gambleCard) {
    const gx = w / 2 - 48;
    ctx.fillStyle = "#0c2468";
    ctx.fillRect(gx, y0, 96, 120);
    ctx.fillStyle = "#f4f0e8";
    ctx.fillRect(gx + 4, y0 + 4, 88, 112);
    const red = SUIT_RED[gambleCard.s];
    ctx.fillStyle = red ? "#c41e3a" : "#121018";
    ctx.font = "bold 32px monospace";
    ctx.textAlign = "left";
    ctx.fillText(rankGlyph(gambleCard.r), gx + 10, y0 + 40);
    ctx.font = "40px serif";
    ctx.textAlign = "center";
    ctx.fillText(SUIT_GLYPH[gambleCard.s] ?? "?", gx + 48, y0 + 88);
  } else {
    for (let i = 0; i < 5; i++) {
      const x = x0 + i * (cw + gap);
      ctx.fillStyle = "#0c2468";
      ctx.fillRect(x, y0, cw, ch);
      const card = cards[i];
      if (card && phase !== "idle") {
        ctx.fillStyle = "#f4f0e8";
        ctx.fillRect(x + 3, y0 + 3, cw - 6, ch - 6);
        const red = SUIT_RED[card.s];
        ctx.fillStyle = red ? "#c41e3a" : "#121018";
        ctx.font = "bold 22px monospace";
        ctx.textAlign = "left";
        ctx.fillText(rankGlyph(card.r), x + 8, y0 + 28);
        ctx.font = "28px serif";
        ctx.textAlign = "center";
        ctx.fillText(SUIT_GLYPH[card.s] ?? "?", x + cw / 2, y0 + 62);
        if (held[i] && phase === "dealt") {
          ctx.fillStyle = "#ffd24a";
          ctx.font = "bold 12px monospace";
          ctx.fillText("HOLD", x + cw / 2, y0 + ch - 8);
        }
      } else {
        ctx.fillStyle = "#1a4aaa";
        ctx.fillRect(x + 6, y0 + 8, cw - 12, ch - 16);
        ctx.strokeStyle = "#7ec8ff";
        ctx.strokeRect(x + 10, y0 + 14, cw - 20, ch - 28);
      }
    }
  }
  ctx.textAlign = "center";
  ctx.fillStyle = phase === "offer" || phase === "gamble" ? "#ffe08a" : name && phase === "shown" ? "#ffe08a" : "#7ec8ff";
  ctx.font = "bold 18px monospace";
  const foot =
    phase === "idle"
      ? "GAME OVER  INSERT COIN"
      : phase === "offer"
        ? `${name}  GAMBLE OR COLLECT`
        : phase === "gamble"
          ? "HIGHER OR LOWER"
          : name || "HOLD AND DRAW";
  ctx.fillText(foot, w / 2, h - 28);
}

function PokerCabinet() {
  const st = STATIONS.poker;
  const [x, , z] = st.pos;
  const possess = useGameStore((s) => s.possess);
  const possessed = useGameStore((s) => s.possessed);
  const patrons = useGameStore((s) => s.patrons);
  const poker = useGameStore((s) => s.poker);
  const rtp = useGameStore((s) => s.stationRtp.poker);
  const hot = isIllegalRtp("poker", rtp);
  const seated = patrons.find((p) => p.station === "poker");
  const view = useGameStore((s) => s.view);
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 320;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => {
    const c = map.image as HTMLCanvasElement;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    paintPokerCrt(
      ctx,
      c.width,
      c.height,
      poker.cards,
      poker.held,
      poker.phase,
      poker.name,
      seated?.bank ?? 0,
      poker.pot,
      poker.gambleCard,
    );
    map.needsUpdate = true;
  }, [map, poker, seated?.bank]);

  const btn = [
    ["#c41e3a", -0.32],
    ["#e8c547", -0.16],
    ["#1a8f4a", 0],
    ["#1e5bb8", 0.16],
    ["#e8c547", 0.32],
  ] as const;

  return (
    <group position={[x, 0, z]} userData={{ station: "poker" }}>
      <HitBox station="poker" size={[1.12, 2.05, 0.9]} position={[0, 1.05, 0.08]} />
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.12, 2.1, 0.88]} />
        <meshStandardMaterial
          color="#2a1218"
          roughness={0.45}
          metalness={0.18}
          emissive={hot ? "#c41e3a" : "#000000"}
          emissiveIntensity={hot ? 0.18 : 0}
        />
      </mesh>
      {([-0.54, 0.54] as const).map((sx) => (
        <mesh key={sx} position={[sx, 1.05, 0.02]} castShadow>
          <boxGeometry args={[0.08, 2.12, 0.92]} />
          <meshStandardMaterial color={colors.gold} metalness={0.7} roughness={0.28} />
        </mesh>
      ))}
      <group position={[0, 2.02, 0.08]}>
        <mesh>
          <boxGeometry args={[1.02, 0.32, 0.22]} />
          <meshStandardMaterial color="#1a0808" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.02, 0.12]}>
          <boxGeometry args={[0.92, 0.2, 0.04]} />
          <meshStandardMaterial
            color="#ff7a18"
            emissive="#ff6a12"
            emissiveIntensity={1.35}
            toneMapped={false}
          />
        </mesh>
        {view !== "possess" && (
          <WorldHtml position={[0, 0.02, 0.16]} distanceFactor={10} style={{ pointerEvents: "none" }}>
            <div
              style={{
                fontFamily: "Georgia, serif",
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: "0.12em",
                color: "#ffb020",
                textShadow: "0 0 8px #ff6a12",
                whiteSpace: "nowrap",
              }}
            >
              POKER
            </div>
          </WorldHtml>
        )}
      </group>
      <mesh position={[0, 1.42, 0.42]}>
        <boxGeometry args={[0.82, 0.58, 0.08]} />
        <meshStandardMaterial color="#0c0c10" roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0, 1.42, 0.465]}>
        <planeGeometry args={[0.74, 0.48]} />
        <meshStandardMaterial
          map={map}
          emissive="#1a4aaa"
          emissiveIntensity={0.45}
          emissiveMap={map}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.72, 0.42]} rotation={[-0.38, 0, 0]}>
        <boxGeometry args={[0.96, 0.5, 0.1]} />
        <meshStandardMaterial color="#1a0c0c" roughness={0.5} />
      </mesh>
      {([-0.28, -0.14, 0, 0.14, 0.28] as const).map((cx, i) => (
        <mesh
          key={`card-${i}`}
          position={[cx, 1.4, 0.5]}
          userData={{ pokerHold: i, station: "poker" }}
        >
          <planeGeometry args={[0.13, 0.22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      {btn.map(([col, bx], i) => (
        <HoldButton
          key={bx}
          i={i}
          col={col}
          x={bx}
          on={!!poker.held[i] && poker.phase === "dealt"}
        />
      ))}
      {([
        ["LOWER", -0.3, 0.7, "#4aa0ff", "higher" as const, false],
        ["HIGHER", 0.3, 0.7, "#4aa0ff", "higher" as const, true],
      ] as const).map(([label, x, y, col, , hi]) => {
        const lit = poker.phase === "gamble";
        const dir = hi ? "higher" : "lower";
        return (
          <group
            key={label}
            position={[x, y, 0.62]}
            rotation={[0.92, 0, 0]}
            userData={{ pokerHiLo: dir, station: "poker" }}
          >
            <mesh>
              <cylinderGeometry args={[0.065, 0.07, 0.045, 12]} />
              <meshStandardMaterial
                color={col}
                emissive={col}
                emissiveIntensity={lit ? 0.85 : 0.12}
                toneMapped={false}
              />
            </mesh>
            <CabLabel text={label} width={0.14} height={0.035} color={lit ? "#081018" : "#1a2430"} />
            <mesh position={[0, 0.05, 0]} userData={{ pokerHiLo: dir, station: "poker" }}>
              <boxGeometry args={[0.16, 0.12, 0.16]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
      <group
        position={[-0.34, 0.5, 0.66]}
        rotation={[-0.45, 0, 0]}
        userData={{ pokerGamble: "half", station: "poker" }}
      >
        <mesh>
          <boxGeometry args={[0.28, 0.07, 0.14]} />
          <meshStandardMaterial
            color="#d4a017"
            emissive="#d4a017"
            emissiveIntensity={poker.phase === "offer" ? 0.75 : 0.18}
            toneMapped={false}
          />
        </mesh>
        <CabLabel text="HALF GAMBLE" width={0.26} height={0.055} color="#1a1008" face="front" />
        <mesh position={[0, 0.04, 0.02]} userData={{ pokerGamble: "half", station: "poker" }}>
          <boxGeometry args={[0.32, 0.12, 0.18]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <group
        position={[0, 0.5, 0.66]}
        rotation={[-0.45, 0, 0]}
        userData={{ pokerDeal: true, station: "poker" }}
      >
        <mesh>
          <boxGeometry args={[0.3, 0.08, 0.15]} />
          <meshStandardMaterial
            color="#c41e3a"
            emissive="#c41e3a"
            emissiveIntensity={
              poker.phase === "dealt" || poker.phase === "offer" || poker.phase === "gamble" ? 0.95 : 0.55
            }
            toneMapped={false}
          />
        </mesh>
        <CabLabel
          text={
            poker.phase === "dealt"
              ? "DRAW"
              : poker.phase === "offer" || poker.phase === "gamble"
                ? "COLLECT"
                : "DEAL"
          }
          width={0.26}
          height={0.06}
          color="#fff4e8"
          face="front"
        />
        <mesh position={[0, 0.04, 0.02]} userData={{ pokerDeal: true, station: "poker" }}>
          <boxGeometry args={[0.34, 0.14, 0.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <group
        position={[0.34, 0.5, 0.66]}
        rotation={[-0.45, 0, 0]}
        userData={{ pokerGamble: "full", station: "poker" }}
      >
        <mesh>
          <boxGeometry args={[0.28, 0.07, 0.14]} />
          <meshStandardMaterial
            color="#f0c040"
            emissive="#f0c040"
            emissiveIntensity={poker.phase === "offer" ? 0.85 : 0.18}
            toneMapped={false}
          />
        </mesh>
        <CabLabel text="GAMBLE" width={0.24} height={0.055} color="#1a1008" face="front" />
        <mesh position={[0, 0.04, 0.02]} userData={{ pokerGamble: "full", station: "poker" }}>
          <boxGeometry args={[0.32, 0.12, 0.18]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <pointLight position={[0, 1.5, 0.7]} intensity={3.2} distance={3} color="#6ad0ff" />
      <MachineCallout station="poker" y={2.24} />
      <StationTag
        title={hot ? `${st.title} · ${rtp.toFixed(0)}%` : st.title}
        y={2.28}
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
      <HitBox station="craps" size={[3.6, 1.6, 2.3]} position={[0, 0.75, 0.15]} />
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
      <MachineCallout station="craps" y={1.7} />
      <StationTag
        title={hot ? `${st.title} · ${rtp.toFixed(0)}%` : st.title}
        y={1.55}
        hot={hot}
        onClick={() => seated && seated.bank > 0 && possess(seated.id)}
      />
    </group>
  );
}

function makeWheelTexture() {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;
  const n = WHEEL_ORDER.length;
  const step = (Math.PI * 2) / n;
  ctx.fillStyle = "#1a120c";
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
  ctx.fill();
  WHEEL_ORDER.forEach((label, i) => {
    const a0 = -Math.PI / 2 + i * step;
    const a1 = a0 + step;
    const mid = a0 + step / 2;
    const green = label === "0" || label === "00";
    const red = !green && RED.has(Number(label));
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, size * 0.48, a0, a1);
    ctx.closePath();
    ctx.fillStyle = green ? "#1a8f4a" : red ? "#c41e3a" : "#141418";
    ctx.fill();
    ctx.strokeStyle = "#d4a017";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0) * size * 0.28, cy + Math.sin(a0) * size * 0.28);
    ctx.lineTo(cx + Math.cos(a0) * size * 0.48, cy + Math.sin(a0) * size * 0.48);
    ctx.stroke();
    ctx.save();
    ctx.translate(cx + Math.cos(mid) * size * 0.38, cy + Math.sin(mid) * size * 0.38);
    ctx.rotate(mid + Math.PI / 2);
    ctx.fillStyle = "#f4e2a8";
    ctx.font = "bold 28px DM Sans, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 0);
    ctx.restore();
  });
  ctx.fillStyle = "#1a120c";
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function RouletteTable() {
  const st = STATIONS.roulette;
  const wheel = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const possess = useGameStore((s) => s.possess);
  const patrons = useGameStore((s) => s.patrons);
  const seated = patrons.find((p) => p.station === "roulette");
  const rtp = useGameStore((s) => s.stationRtp.roulette);
  const hot = isIllegalRtp("roulette", rtp);
  const pulse = useGameStore((s) => s.rouletteSpin);
  const wager = useGameStore((s) => s.rouletteWager);
  const face = useMemo(() => makeWheelTexture(), []);
  useEffect(() => () => face.dispose(), [face]);
  const spin = useRef({
    gen: 0,
    t: 1,
    from: 0,
    to: 0,
    ballFrom: 0,
    ballTo: 0,
    running: false,
  });

  useFrame((_, dt) => {
    const s = spin.current;
    const n = WHEEL_ORDER.length;
    const step = (Math.PI * 2) / n;
    if (pulse.gen !== s.gen) {
      s.gen = pulse.gen;
      s.t = 0;
      s.running = true;
      s.from = wheel.current?.rotation.y ?? 0;
      s.to = s.from + Math.PI * 12;
      s.ballFrom = Math.atan2(ball.current?.position.x ?? 0.48, ball.current?.position.z ?? 0);
      s.ballTo = s.ballFrom - Math.PI * 16;
    }
    if (s.running) {
      s.t = Math.min(1, s.t + dt / 2.2);
      const e = 1 - (1 - s.t) ** 3;
      if (wheel.current) wheel.current.rotation.y = s.from + (s.to - s.from) * e;
      if (s.t >= 1) s.running = false;
    }
    const idx = Math.max(0, WHEEL_ORDER.findIndex((x) => x === pulse.hit));
    const pocket = idx * step;
    const u = s.running ? s.t : 1;
    const raced = s.ballFrom + (s.ballTo - s.ballFrom) * Math.min(1, u / 0.72);
    let target = pocket;
    const twoPi = Math.PI * 2;
    target = raced + ((((pocket - raced) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
    const orbit = u < 0.72 ? raced : raced + (target - raced) * ((u - 0.72) / 0.28);
    const drop = Math.min(1, u / 0.85);
    const r = 0.5 - 0.08 * drop;
    if (ball.current) {
      ball.current.position.set(Math.sin(orbit) * r, 0.1 - 0.03 * drop, Math.cos(orbit) * r);
    }
  });

  const pads: {
    label: string;
    color: string;
    pos: [number, number, number];
    size: [number, number, number];
    bet: RouletteBet;
  }[] = [
    { label: "0", color: "#1a8f4a", pos: [-0.42, 0.86, 0.58], size: [0.32, 0.04, 0.22], bet: { type: "green", value: "0", stake: 15 } },
    { label: "00", color: "#1a8f4a", pos: [0.0, 0.86, 0.58], size: [0.32, 0.04, 0.22], bet: { type: "green", value: "00", stake: 15 } },
    { label: "5#", color: "#c41e3a", pos: [0.42, 0.86, 0.58], size: [0.32, 0.04, 0.22], bet: { type: "five", stake: 15 } },
    { label: "RED", color: "#c41e3a", pos: [-0.28, 0.86, 0.86], size: [0.52, 0.04, 0.28], bet: { type: "redblack", value: "red", stake: 15 } },
    { label: "BLACK", color: "#1c1c22", pos: [0.28, 0.86, 0.86], size: [0.52, 0.04, 0.28], bet: { type: "redblack", value: "black", stake: 15 } },
  ];

  const selected = (b: RouletteBet) =>
    !!wager &&
    wager.type === b.type &&
    wager.stake === b.stake &&
    (wager.type !== "redblack" || b.type !== "redblack" || wager.value === b.value) &&
    (wager.type !== "green" || b.type !== "green" || wager.value === b.value);

  return (
    <group position={st.pos} userData={{ station: "roulette" }}>
      <HitBox station="roulette" size={[2.8, 1.6, 2.4]} position={[0, 0.75, 0.2]} />
      <mesh position={[0, 0.68, 0.15]} receiveShadow>
        <boxGeometry args={[2.6, 0.12, 2.05]} />
        <meshStandardMaterial color={colors.wood} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.78, -0.18]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.82, 0.12, 32]} />
        <meshStandardMaterial color="#0d5a32" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.8, 0.72]} receiveShadow>
        <boxGeometry args={[1.35, 0.05, 0.78]} />
        <meshStandardMaterial color="#0f6a38" roughness={0.65} />
      </mesh>
      <group ref={wheel} position={[0, 0.88, -0.18]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.62, 0.62, 0.07, 48]} />
          <meshStandardMaterial color="#1a120c" metalness={0.4} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.6, 64]} />
          <meshStandardMaterial map={face} roughness={0.45} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.06, 12]} />
          <meshStandardMaterial color={colors.gold} metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh ref={ball} position={[0.48, 0.1, 0]} castShadow>
          <sphereGeometry args={[0.035, 12, 10]} />
          <meshStandardMaterial color="#f4f0e8" metalness={0.55} roughness={0.25} />
        </mesh>
      </group>
      {pads.map((p) => {
        const on = selected(p.bet);
        return (
          <group key={p.label} position={p.pos} userData={{ rouletteBet: p.bet, station: "roulette" }}>
            <mesh>
              <boxGeometry args={p.size} />
              <meshStandardMaterial
                color={p.color}
                emissive={p.color}
                emissiveIntensity={on ? 0.7 : 0.18}
                roughness={0.45}
                toneMapped={false}
              />
            </mesh>
            <CabLabel text={p.label} width={p.size[0] * 0.7} height={0.08} color="#fff8ee" />
            {on && (
              <ChipMesh
                position={[0, 0.05, 0]}
                quaternion={[0, 0, 0, 1]}
                colorIndex={p.bet.type === "redblack" && p.bet.value === "red" ? 0 : 1}
              />
            )}
            <mesh position={[0, 0.04, 0]} userData={{ rouletteBet: p.bet, station: "roulette" }}>
              <boxGeometry args={[p.size[0] + 0.04, 0.12, p.size[2] + 0.04]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
      <group position={[0.95, 0.9, 0.55]} rotation={[0.7, 0, 0]} userData={{ rouletteSpin: true, station: "roulette" }}>
        <mesh>
          <cylinderGeometry args={[0.09, 0.1, 0.06, 16]} />
          <meshStandardMaterial
            color={colors.gold}
            emissive={colors.gold}
            emissiveIntensity={0.65}
            metalness={0.45}
            roughness={0.3}
            toneMapped={false}
          />
        </mesh>
        <CabLabel text="SPIN" width={0.16} height={0.05} color="#1a1008" />
        <mesh position={[0, 0.05, 0]} userData={{ rouletteSpin: true, station: "roulette" }}>
          <boxGeometry args={[0.22, 0.16, 0.22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      <pointLight position={[0, 1.5, 0]} intensity={3.2} distance={3.2} color="#ffd27a" />
      <MachineCallout station="roulette" y={1.7} />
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
      patron.station.startsWith("slot") || patron.station === "poker"
        ? new THREE.Vector3(0, 0, 0.95)
        : new THREE.Vector3(0, 0, 1.2),
    [patron.station],
  );
  const pos = useMemo(
    () => new THREE.Vector3(...st.pos).add(offset),
    [st.pos, offset],
  );
  const bob = useRef<THREE.Group>(null);
  const bodyMat = useRef<THREE.MeshStandardMaterial>(null);
  const headMat = useRef<THREE.MeshStandardMaterial>(null);
  const view = useGameStore((s) => s.view);
  const hide = active && view === "possess";
  const fade = useRef(1);
  useFrame(({ clock }, dt) => {
    fade.current = THREE.MathUtils.damp(fade.current, hide ? 0 : 1, 7, dt);
    const a = fade.current;
    if (bob.current) {
      bob.current.position.y = Math.sin(clock.elapsedTime * 2 + pos.x) * 0.02;
      bob.current.visible = a > 0.03;
    }
    for (const m of [bodyMat.current, headMat.current]) {
      if (!m) continue;
      m.opacity = a;
      m.transparent = a < 0.98;
      m.depthWrite = a > 0.25;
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
      {!hide && (
        <mesh position={[0, 0.95, 0]} userData={{ patronId: patron.id }}>
          <boxGeometry args={[0.95, 2.0, 0.95]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      <group ref={bob}>
        <mesh position={[0, 0.62, 0]} castShadow={!hide}>
          <capsuleGeometry args={[0.22, 0.55, 4, 8]} />
          <meshStandardMaterial
            ref={bodyMat}
            color={patron.color}
            roughness={0.5}
            emissive={active && !hide ? patron.color : "#000000"}
            emissiveIntensity={active && !hide ? 0.4 : 0}
            transparent
            opacity={1}
          />
        </mesh>
        <mesh position={[0, 1.12, 0]} castShadow={!hide}>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshStandardMaterial ref={headMat} color="#e8c4a0" roughness={0.6} transparent opacity={1} />
        </mesh>
      </group>
      {view !== "possess" && (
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
      )}
    </group>
  );
}
