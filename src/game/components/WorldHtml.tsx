import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";

const world = new THREE.Vector3();

function getLayer(): HTMLDivElement | null {
  if (typeof document === "undefined") return null;
  let el = document.getElementById("world-html-layer") as HTMLDivElement | null;
  if (el) return el;
  const root = document.getElementById("game-root");
  if (!root) return null;
  el = document.createElement("div");
  el.id = "world-html-layer";
  el.style.cssText =
    "position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:6;";
  root.appendChild(el);
  return el;
}

type Props = {
  position?: [number, number, number];
  children: ReactNode;
  center?: boolean;
  distanceFactor?: number;
  style?: CSSProperties;
  zIndexRange?: [number, number];
};

/** DOM labels projected from a THREE group — never as R3F children. */
export function WorldHtml({
  position = [0, 0, 0],
  children,
  distanceFactor = 10,
  style,
}: Props) {
  const group = useRef<THREE.Group>(null);
  const elRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<Root | null>(null);
  const { camera, gl } = useThree();

  useLayoutEffect(() => {
    const host = getLayer();
    if (!host) return;
    const el = document.createElement("div");
    el.style.position = "absolute";
    el.style.left = "0";
    el.style.top = "0";
    el.style.willChange = "transform";
    el.style.pointerEvents = (style?.pointerEvents as string) || "none";
    host.appendChild(el);
    elRef.current = el;
    const root = createRoot(el);
    rootRef.current = root;
    return () => {
      root.unmount();
      el.remove();
      elRef.current = null;
      rootRef.current = null;
    };
  }, [style?.pointerEvents]);

  useLayoutEffect(() => {
    rootRef.current?.render(<>{children}</>);
  });

  useFrame(() => {
    const g = group.current;
    const n = elRef.current;
    const host = getLayer();
    if (!g || !n || !host) return;
    g.getWorldPosition(world);
    const dist = camera.position.distanceTo(world);
    world.project(camera);
    const canvas = gl.domElement.getBoundingClientRect();
    const parent = host.getBoundingClientRect();
    const x = (world.x * 0.5 + 0.5) * canvas.width + (canvas.left - parent.left);
    const y = (-world.y * 0.5 + 0.5) * canvas.height + (canvas.top - parent.top);
    const hide = world.z > 1 || dist < 0.2;
    const scale = Math.max(0.35, Math.min(1.35, distanceFactor / Math.max(4, dist)));
    n.style.display = hide ? "none" : "block";
    n.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px) scale(${scale})`;
  });

  return <group ref={group} position={position} />;
}
