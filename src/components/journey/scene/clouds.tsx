"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CanvasTexture,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
} from "three";
import { TITLE } from "@/lib/content";
import { DRIVE, HANDOFF_START, range } from "@/lib/journey/layout";
import { runtime } from "@/lib/journey/state";
import { SKY_H, SKY_TEXT_Y, SKY_Z, skyPart } from "@/lib/journey/sky";

/**
 * Beat 1½: the title written in cloud. The words are TITLE, verbatim, set in Instrument Serif on a
 * canvas; every inked pixel (sampled on a grid) becomes a soft puff in a thin slab of sky. A looser,
 * fainter halo around the strokes and a few loose cumulus give it body and depth. One instanced draw.
 */

type Puff = { x: number; y: number; z: number; size: number; alpha: number; seed: number };

let rngState = 1;
const rand = () => ((rngState = (rngState * 16807) % 2147483647) / 2147483647);

function puffTexture() {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  rngState = 11;
  // a lumpy cotton ball: soft lobes, brighter where they overlap (red channel = density for shading)
  for (let i = 0; i < 9; i++) {
    const x = S / 2 + (rand() - 0.5) * 38;
    const y = S / 2 + (rand() - 0.5) * 26;
    const r = 22 + rand() * 20;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.55)");
    gr.addColorStop(0.6, "rgba(255,255,255,0.22)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
  }
  // keep it inside a soft circle so quads never show an edge
  g.globalCompositeOperation = "destination-in";
  const edge = g.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S / 2);
  edge.addColorStop(0, "rgba(0,0,0,1)");
  edge.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = edge;
  g.fillRect(0, 0, S, S);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Inked points of the title, in canvas pixels, centred on (0,0), y up. */
function sampleTitle(lines: string[], family: string, step: number, fat: number) {
  const fs = 200;
  const c = document.createElement("canvas");
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const font = `${fs}px ${family}`;
  g.font = font;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  const lh = fs * 0.98;
  c.width = Math.ceil(widest + fs);
  c.height = Math.ceil(lh * lines.length + fs * 0.6);
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = g.strokeStyle = "#fff";
  g.lineJoin = "round";
  g.lineWidth = fs * fat;
  lines.forEach((l, i) => {
    const y = fs * 0.3 + lh * (i + 0.5);
    g.fillText(l, c.width / 2, y);
    g.strokeText(l, c.width / 2, y);
  });
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const pts: { x: number; y: number }[] = [];
  for (let y = 0; y < c.height; y += step) {
    for (let x = 0; x < c.width; x += step) {
      const px = Math.round(x + (rand() - 0.5) * step);
      const py = Math.round(y + (rand() - 0.5) * step);
      if (px < 0 || py < 0 || px >= c.width || py >= c.height) continue;
      if (data[(py * c.width + px) * 4 + 3] > 140) pts.push({ x: px - c.width / 2, y: c.height / 2 - py });
    }
  }
  return { pts, widest };
}

function buildPuffs(portrait: boolean, small: boolean, family: string): Puff[] {
  rngState = 7;
  const lines = portrait ? TITLE.split(" ") : [TITLE];
  const worldWidth = portrait ? 30 : 60;
  const step = small ? 8 : 6;
  const puffs: Puff[] = [];

  // the strokes: dense, bright
  const ink = sampleTitle(lines, family, step, 0.11);
  const k = worldWidth / ink.widest;
  for (const p of ink.pts) {
    puffs.push({
      x: p.x * k,
      y: SKY_TEXT_Y + p.y * k,
      z: SKY_Z + (rand() - 0.5) * 1.6,
      size: step * k * (3.8 + rand() * 1.6),
      alpha: 0.42 + rand() * 0.22,
      seed: rand(),
    });
  }
  // the halo: a looser, fainter cloud body around the strokes
  const halo = sampleTitle(lines, family, step * 2.6, 0.24);
  for (const p of halo.pts) {
    puffs.push({
      x: p.x * k,
      y: SKY_TEXT_Y + p.y * k,
      z: SKY_Z - 0.8 + (rand() - 0.5) * 3,
      size: step * 2.6 * k * (2.6 + rand() * 1.2),
      alpha: 0.1 + rand() * 0.08,
      seed: rand(),
    });
  }

  // loose cumulus around the flight, never between the camera and the words
  let placed = 0;
  for (let tries = 0; placed < 22 && tries < 400; tries++) {
    const z = SKY_Z - 130 + rand() * 300;
    const x = (rand() < 0.5 ? -1 : 1) * (12 + rand() * 90);
    const y = SKY_H - 32 + rand() * 54;
    const behindWords = z < SKY_Z - 6;
    if (behindWords && Math.abs(x) < 48 && y > SKY_TEXT_Y - 26) continue;
    if (!behindWords && Math.abs(x) < 16 && y > SKY_H - 12 && y < SKY_TEXT_Y + 14) continue;
    placed++;
    const rx = 6 + rand() * 12;
    const ry = 2.5 + rand() * 3;
    const rz = 4 + rand() * 7;
    const n = 34 + Math.floor(rand() * 30);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand());
      const yy = (rand() * 1.3 - 0.3) * ry; // flat bottoms
      puffs.push({
        x: x + Math.cos(a) * r * rx,
        y: y + Math.max(-0.3 * ry, yy),
        z: z + Math.sin(a) * r * rz,
        size: 4.5 + rand() * 5,
        alpha: 0.32 + rand() * 0.22,
        seed: rand(),
      });
    }
  }

  // far first: the camera is always on the +z side, so this is back-to-front
  puffs.sort((a, b) => a.z - b.z);
  return puffs;
}

function geometryFor(puffs: Puff[]) {
  const base = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute("position", base.getAttribute("position"));
  g.setAttribute("uv", base.getAttribute("uv"));
  const off = new Float32Array(puffs.length * 3);
  const size = new Float32Array(puffs.length);
  const alpha = new Float32Array(puffs.length);
  const seed = new Float32Array(puffs.length);
  puffs.forEach((p, i) => {
    off.set([p.x, p.y, p.z], i * 3);
    size[i] = p.size;
    alpha[i] = p.alpha;
    seed[i] = p.seed;
  });
  g.setAttribute("aOffset", new InstancedBufferAttribute(off, 3));
  g.setAttribute("aSize", new InstancedBufferAttribute(size, 1));
  g.setAttribute("aAlpha", new InstancedBufferAttribute(alpha, 1));
  g.setAttribute("aSeed", new InstancedBufferAttribute(seed, 1));
  g.instanceCount = puffs.length;
  return g;
}

const vertex = /* glsl */ `
attribute vec3 aOffset; attribute float aSize; attribute float aAlpha; attribute float aSeed;
uniform float uTime; uniform float uPart; uniform vec2 uHole; uniform float uZ;
varying vec2 vUv; varying float vLight; varying float vAlpha; varying float vDist;
void main() {
  vec3 o = aOffset;
  o.x += sin(uTime * 0.13 + aSeed * 6.2831) * 0.22;
  o.y += cos(uTime * 0.11 + aSeed * 4.0) * 0.12;
  // the ball's hole: puffs in the lettering slab part around its path and stay parted
  vec2 d = o.xy - uHole;
  float r = length(d);
  float slab = 1.0 - smoothstep(1.5, 5.0, abs(o.z - uZ));
  float h = uPart * slab * pow(1.0 - smoothstep(0.0, 5.5, r), 1.4);
  o.xy += (d / max(r, 1e-3)) * h * 3.4;
  o.z -= h * 2.5;
  vec4 mv = modelViewMatrix * vec4(o, 1.0);
  float a = aSeed * 6.2831;
  mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
  mv.xy += position.xy * aSize * (1.0 + h * 0.5);
  vUv = rot * position.xy + 0.5;
  vLight = position.y + 0.5;
  vDist = -mv.z;
  // dissolve as the camera reaches a puff, so it flies into soft cloud, not into flat cards
  vAlpha = aAlpha * smoothstep(0.8, 6.0, vDist) * (1.0 - h * 0.6);
  gl_Position = projectionMatrix * mv;
}`;

const fragment = /* glsl */ `
uniform sampler2D uTex; uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uSky; uniform float uOpacity;
varying vec2 vUv; varying float vLight; varying float vAlpha; varying float vDist;
void main() {
  vec4 tx = texture2D(uTex, vUv);
  float a = tx.a * vAlpha * uOpacity;
  if (a < 0.004) discard;
  // lit from above by the low sun, warmer and darker underneath
  // gently: per-puff shading on small puffs reads as beads, not cloud
  float lit = smoothstep(-0.2, 1.1, vLight * 0.55 + 0.3 + (tx.a - 0.3) * 0.5);
  vec3 c = mix(uShade, uLit, lit);
  c = mix(c, uSky, (1.0 - exp(-vDist * 0.0045)) * 0.85);
  gl_FragColor = vec4(c, min(a, 1.0));
  #include <colorspace_fragment>
}`;

export function Clouds({ small }: { small: boolean }) {
  const size = useThree((s) => s.size);
  const portrait = size.width < size.height;
  const [puffs, setPuffs] = useState<Puff[] | null>(null);
  const mesh = useRef<Mesh>(null);

  useEffect(() => {
    let dead = false;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-instrument").trim() || "Georgia, serif";
    document.fonts
      .load(`200px ${family}`)
      .catch(() => null)
      .then(() => {
        if (!dead) setPuffs(buildPuffs(portrait, small, family));
      });
    return () => {
      dead = true;
    };
  }, [portrait, small]);

  const geometry = useMemo(() => (puffs ? geometryFor(puffs) : null), [puffs]);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        fog: false,
        uniforms: {
          uTex: { value: puffTexture() },
          uTime: { value: 0 },
          uPart: { value: 0 },
          uHole: { value: [0, SKY_TEXT_Y] },
          uZ: { value: SKY_Z },
          uOpacity: { value: 1 },
          uLit: { value: new Color("#fff4e4") },
          uShade: { value: new Color("#e7b48e") },
          uSky: { value: new Color("#f6c58f") },
        },
      }),
    [],
  );

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const su = runtime.su;
    m.visible = su > DRIVE - 1.6 && su < HANDOFF_START + 0.05;
    if (!m.visible) return;
    const t = range(DRIVE, HANDOFF_START, su);
    material.uniforms.uTime.value = clock.elapsedTime;
    material.uniforms.uPart.value = skyPart(t);
  });

  if (!geometry) return null;
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}
