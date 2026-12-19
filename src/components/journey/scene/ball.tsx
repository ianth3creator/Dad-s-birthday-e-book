"use client";

import { forwardRef, useMemo } from "react";
import { CanvasTexture, Group, RepeatWrapping, Vector2, Vector3, type Camera, type Object3D } from "three";
import { Html } from "@react-three/drei";
import { useUi } from "@/lib/journey/state";

/** A dimple normal map, drawn once: a hex grid of soft cups, converted height → normal. */
function dimpleNormalMap() {
  const W = 1024;
  const H = 512;
  const h = new Float32Array(W * H);
  const rows = 30;
  const cols = 60;
  const rad = (W / cols) * 0.46;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + (r % 2) * 0.5) * (W / cols);
      const cy = (r + 0.5) * (H / rows);
      for (let y = Math.floor(cy - rad); y <= cy + rad; y++) {
        for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
          const d = Math.hypot(x - cx, y - cy) / rad;
          if (d >= 1 || y < 0 || y >= H) continue;
          const xx = ((x % W) + W) % W;
          h[y * W + xx] = Math.min(h[y * W + xx], -(1 - d * d));
        }
      }
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const at = (x: number, y: number) => h[Math.min(H - 1, Math.max(0, y)) * W + ((x + W) % W)];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 1.1;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 1.1;
      const len = Math.hypot(dx, dy, 1);
      const k = (y * W + x) * 4;
      img.data[k] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[k + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      img.data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

type BallProps = { radius: number; onAdd?: () => void };

const pillPos = new Vector3();
/** Keeps the pill on screen when the camera glances away from the ball (it hugs the edge instead of clipping). */
function clampedPill(el: Object3D, camera: Camera, size: { width: number; height: number }) {
  pillPos.setFromMatrixPosition(el.matrixWorld).project(camera);
  const x = (pillPos.x * 0.5 + 0.5) * size.width;
  const y = (-pillPos.y * 0.5 + 0.5) * size.height;
  const padX = 78;
  const padY = 44;
  // the stage is 100lvh: on phones the browser's bottom bar can cover its last strip, so clamp to
  // what's actually visible
  const visible = Math.min(size.height, window.visualViewport?.height ?? window.innerHeight);
  return [Math.min(size.width - padX, Math.max(padX, x)), Math.min(visible - padY, Math.max(padY, y))];
}

/**
 * The golf ball. Position and spin are set every frame by the camera rig (ref). In the tunnel it
 * carries the "Add memory" pill (BRIEF.md §5 Beat 3).
 */
export const Ball = forwardRef<Group, BallProps>(function Ball({ radius, onAdd }, ref) {
  const normalMap = useMemo(() => dimpleNormalMap(), []);
  const phase = useUi((s) => s.phase);
  const busy = useUi((s) => s.viewer !== null || s.sheet !== null || s.chamber !== null);

  return (
    <group ref={ref}>
      <mesh name="ball-spin" castShadow={false}>
        <sphereGeometry args={[radius, 48, 32]} />
        <meshPhysicalMaterial
          color="#f3eee4"
          roughness={0.38}
          clearcoat={0.7}
          clearcoatRoughness={0.25}
          normalMap={normalMap}
          normalScale={new Vector2(0.9, 0.9)}
        />
      </mesh>
      {/* soft contact shadow */}
      <mesh name="ball-shadow" rotation-x={-Math.PI / 2} position-y={-radius + 0.004} renderOrder={1}>
        <circleGeometry args={[radius * 1.8, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.35} depthWrite={false} alphaMap={shadowAlpha()} />
      </mesh>
      {phase === "tunnel" && onAdd && (
        <Html name="ball-pill" position={[0, radius * 2.1, 0]} center calculatePosition={clampedPill} zIndexRange={[20, 10]} style={{ pointerEvents: busy ? "none" : "auto" }}>
          <button type="button" className="ball-pill" onClick={onAdd} data-hidden={busy || undefined} tabIndex={busy ? -1 : 0}>
            <span aria-hidden className="ball-pill-plus">+</span>
            Add memory
          </button>
        </Html>
      )}
    </group>
  );
});

let shadowTex: CanvasTexture | null = null;
function shadowAlpha() {
  if (shadowTex) return shadowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "#fff");
  grd.addColorStop(0.5, "#777");
  grd.addColorStop(1, "#000");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  shadowTex = new CanvasTexture(c);
  return shadowTex;
}
