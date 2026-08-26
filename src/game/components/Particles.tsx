import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getJuice } from "@/game/juice";
import { quality } from "@/game/quality";

const MAX = Math.max(24, Math.floor(180 * quality.particles));

type P = {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  kind: number;
  px: number;
  py: number;
  pz: number;
  sx: number;
  sy: number;
  sz: number;
};

export function ParticleField() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const pool = useRef<P[]>(
    Array.from({ length: MAX }, () => ({
      active: false,
      life: 0,
      maxLife: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      kind: 0,
      px: 0,
      py: -99,
      pz: 0,
      sx: 0,
      sy: 0,
      sz: 0,
    })),
  );
  const lastBurst = useRef(0);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    // Ensure instanceColor buffer exists
    const colors = new Float32Array(MAX * 3);
    m.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
  }, []);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const juice = getJuice();
    for (const b of juice.particles) {
      if (b.id <= lastBurst.current) continue;
      lastBurst.current = Math.max(lastBurst.current, b.id);
      const kind =
        b.kind === "confetti"
          ? 0
          : b.kind === "spark"
            ? 1
            : b.kind === "coin"
              ? 2
              : b.kind === "dust"
                ? 3
                : 4;
      let spawned = 0;
      const want = Math.min(b.count, Math.floor(40 * quality.particles));
      for (let i = 0; i < pool.current.length; i++) {
        const p = pool.current[i]!;
        if (p.active) continue;
        p.active = true;
        p.kind = kind;
        p.life = 0;
        p.maxLife = 0.5 + Math.random() * (kind === 0 ? 1.2 : 0.7);
        const spread = kind === 2 ? 0.8 : kind === 1 ? 1.4 : 0.55;
        p.vx = (Math.random() - 0.5) * spread * 2.5;
        p.vy = 0.6 + Math.random() * (kind === 2 ? 2.2 : 1.4);
        p.vz = (Math.random() - 0.5) * spread * 2.5;
        p.spin = (Math.random() - 0.5) * 12;
        p.px = b.x + (Math.random() - 0.5) * 0.1;
        p.py = b.y + (Math.random() - 0.5) * 0.1;
        p.pz = b.z + (Math.random() - 0.5) * 0.1;
        p.sx = Math.random() * 3;
        p.sy = Math.random() * 3;
        p.sz = 0;
        const c =
          b.color ??
          (kind === 0
            ? ["#d4a017", "#c41e3a", "#2a6fd4", "#22a85a", "#f0ebe0"][
                Math.floor(Math.random() * 5)
              ]!
            : kind === 2
              ? "#e0b020"
              : kind === 1
                ? "#fff4c0"
                : "#a89880");
        color.set(c);
        m.setColorAt(i, color);
        spawned++;
        if (spawned >= want) break;
      }
    }

    const damped = Math.min(dt, 0.05);
    for (let i = 0; i < pool.current.length; i++) {
      const p = pool.current[i]!;
      if (!p.active) {
        dummy.position.set(0, -99, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.life += damped;
      if (p.life >= p.maxLife) {
        p.active = false;
        dummy.position.set(0, -99, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.vy -= 4.5 * damped;
      p.px += p.vx * damped;
      p.py += p.vy * damped;
      p.pz += p.vz * damped;
      if (p.py < 0.78) {
        p.py = 0.78;
        p.vy *= -0.25;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const fade = 1 - p.life / p.maxLife;
      const base = p.kind === 2 ? 0.045 : p.kind === 1 ? 0.018 : 0.028;
      dummy.position.set(p.px, p.py, p.pz);
      dummy.scale.setScalar(base * (0.5 + fade));
      dummy.rotation.set(p.sx + p.spin * p.life, p.sy, p.spin * p.life * 0.5);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 0.15]} />
      <meshStandardMaterial
        roughness={0.4}
        metalness={0.35}
        transparent
        opacity={0.95}
        emissive="#442200"
        emissiveIntensity={0.25}
      />
    </instancedMesh>
  );
}

export function AmbientDust() {
  const count = Math.max(12, Math.floor(40 * quality.particles));
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 6,
        y: 0.5 + Math.random() * 2.5,
        z: (Math.random() - 0.5) * 5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.15 + Math.random() * 0.25,
      })),
    [count],
  );

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i]!;
      dummy.position.set(
        s.x + Math.sin(t * s.speed + s.phase) * 0.2,
        s.y + Math.sin(t * s.speed * 0.7 + s.phase) * 0.15,
        s.z + Math.cos(t * s.speed * 0.9 + s.phase) * 0.2,
      );
      dummy.scale.setScalar(0.012 + Math.sin(t + s.phase) * 0.004);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 6, 4]} />
      <meshBasicMaterial color="#ffd9a0" transparent opacity={0.35} />
    </instancedMesh>
  );
}

export function FloatingNumbers() {
  const group = useRef<THREE.Group>(null);
  const sprites = useMemo(() => {
    if (typeof document === "undefined") return [] as THREE.CanvasTexture[];
    return Array.from({ length: 8 }, () => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 128;
      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return tex;
    });
  }, []);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const juice = getJuice();
    const now = performance.now();
    juice.floaters.forEach((f, i) => {
      const tex = sprites[i];
      if (!tex) return;
      const canvas = tex.image as HTMLCanvasElement;
      if (!canvas?.getContext) return;
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, 256, 128);
      ctx.font = "bold 56px DM Sans, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.65)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 128, 64);
      tex.needsUpdate = true;
    });
    for (let i = 0; i < g.children.length; i++) {
      const child = g.children[i] as THREE.Sprite;
      const f = juice.floaters[i];
      if (!f) {
        child.visible = false;
        continue;
      }
      child.visible = true;
      const age = (now - f.at) / f.life;
      child.position.set(f.x, f.y + age * 0.55, f.z);
      const s = 0.4 * (1 + Math.sin(Math.min(1, age * 8)) * 0.18) * (1 - age * 0.25);
      child.scale.set(s * 1.7, s * 0.75, 1);
      const mat = child.material as THREE.SpriteMaterial;
      mat.opacity = 1 - age;
      mat.color.set(f.color);
    }
  });

  if (sprites.length === 0) return null;

  return (
    <group ref={group}>
      {sprites.map((tex, i) => (
        <sprite key={i} scale={[0.5, 0.25, 1]} visible={false}>
          <spriteMaterial
            map={tex}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      ))}
    </group>
  );
}
