"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, useTexture } from "@react-three/drei";
import {
  BackSide,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";

/** Beat 2 world. The cup is at the origin; the camera starts at +z looking up into the sky. */
export const CUP = new Vector3(0, 0, 0);
export const CUP_R = 0.2;
export const OUT_BALL_R = 0.085;
export const SUN_DIR = new Vector3(-0.55, 0.1, -1).normalize();

/* ---------- sky: the video's last frame, as a dome ---------- */
const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w; // always at the far plane
}`;
const skyFragment = /* glsl */ `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir; uniform vec3 uHaze;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, -0.2, 1.0);
  vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
  c = mix(c, uTop, smoothstep(0.18, 0.85, h));
  float sd = max(dot(normalize(vDir), uSunDir), 0.0);
  c += uSun * (pow(sd, 18.0) * 0.55 + pow(sd, 400.0) * 2.5);
  // the last degrees above the horizon melt into the ground haze, so there is no hard line
  c = mix(c, uHaze, 1.0 - smoothstep(-0.04, 0.16, h));
  // a breath of grain so the gradient never bands
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function Sky() {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: BackSide,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          // sampled from references/frames/golf_t8.0s.jpg: top #f4c18c, middle #fec57e
          uTop: { value: new Color("#f2bf8a") },
          uMid: { value: new Color("#fcc47f") },
          uHorizon: { value: new Color("#ffd49a") },
          uSun: { value: new Color("#fff0c8") },
          uSunDir: { value: SUN_DIR },
          uHaze: { value: new Color("#f6cd99") },
        },
      }),
    [],
  );
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  );
}

/* ---------- tree silhouettes, drawn once ---------- */
/**
 * A backlit tree as the video shows them: a short trunk with a few limbs into a full, rounded crown
 * of leaf masses (oak-like), ragged at the edges with sky showing through. Drawn on a canvas, used
 * as an alpha map.
 */
function treeTexture(seed: number) {
  const W = 512;
  const H = 768;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  let r = seed * 9301 + 49297;
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineCap = "round";

  const cx = W / 2 + (rand() - 0.5) * 30;
  const cy = H * (0.36 + rand() * 0.06);
  const rx = W * (0.36 + rand() * 0.08);
  const ry = H * (0.25 + rand() * 0.05);

  // trunk and a few limbs reaching into the crown
  g.lineWidth = 26;
  g.beginPath();
  g.moveTo(W / 2, H);
  g.quadraticCurveTo(W / 2 + (rand() - 0.5) * 20, H * 0.75, cx, cy + ry * 0.4);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i - 1.5) * 0.55 + (rand() - 0.5) * 0.3;
    g.lineWidth = 10 - i;
    g.beginPath();
    g.moveTo(cx, cy + ry * 0.45);
    g.lineTo(cx + Math.cos(a) * rx * 0.7, cy + ry * 0.45 + Math.sin(a) * ry * 0.9);
    g.stroke();
  }

  // the crown: a few big lobes, each a cloud of leaf masses
  const lobes = 5 + Math.floor(rand() * 4);
  for (let l = 0; l < lobes; l++) {
    const la = rand() * Math.PI * 2;
    const ld = Math.sqrt(rand()) * 0.55;
    const lx = cx + Math.cos(la) * rx * ld;
    const ly = cy + Math.sin(la) * ry * ld * 0.9;
    const lr = Math.min(rx, ry) * (0.45 + rand() * 0.25);
    for (let i = 0; i < 110; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.pow(rand(), 0.55) * lr;
      g.beginPath();
      g.arc(lx + Math.cos(a) * d, ly + Math.sin(a) * d * 0.85, 4 + rand() * 11, 0, Math.PI * 2);
      g.fill();
    }
  }
  // ragged edge: sky through the leaves, mostly near the outside of the crown
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 700; i++) {
    const a = rand() * Math.PI * 2;
    const d = 0.55 + rand() * 0.5;
    g.beginPath();
    g.arc(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 1 + rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
  return new CanvasTexture(c);
}

type TreeSpec = { p: [number, number, number]; h: number; tex: number };

const TREES: TreeSpec[] = (() => {
  let r = 7;
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const list: TreeSpec[] = [
    // the near tree that fills the bottom-right of the video's last frame
    { p: [10, 0, -10], h: 17, tex: 0 },
    { p: [17, 0, -22], h: 14, tex: 1 },
    { p: [-15, 0, -24], h: 13, tex: 2 },
  ];
  // a misty treeline along the far side of the course, like the video's
  for (let i = 0; i < 46; i++) {
    const x = -110 + i * 4.8 + (rand() - 0.5) * 4;
    const z = -58 - rand() * 40 - Math.abs(x) * 0.12;
    list.push({ p: [x, 0, z], h: 10 + rand() * 9, tex: i % 6 });
  }
  // trees lining both sides of the fairway back to the tee (the desktop drive looks down it)
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1;
    const z = 20 + (i >> 1) * 19 + (rand() - 0.5) * 8;
    const x = side * (34 + rand() * 22);
    list.push({ p: [x, 0, z], h: 11 + rand() * 8, tex: i % 6 });
  }
  return list;
})();

function Trees() {
  const textures = useMemo(() => [3, 7, 11, 5, 13, 17].map(treeTexture), []);
  return (
    <>
      {TREES.map((t, i) => (
        <Billboard key={i} position={[t.p[0], t.h / 2 - 0.4, t.p[2]]} lockX lockZ>
          <mesh>
            <planeGeometry args={[(t.h * 512) / 768, t.h]} />
            <meshBasicMaterial color="#120c07" alphaMap={textures[t.tex]} transparent alphaTest={0.45} fog side={DoubleSide} />
          </mesh>
        </Billboard>
      ))}
    </>
  );
}

/* ---------- birds / specks drifting in the sky, like the video ---------- */
function Specks() {
  const ref = useRef<InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        x: (Math.sin(i * 12.9) * 0.5 + 0.5) * 30 - 12,
        y: 9 + (Math.sin(i * 4.1) * 0.5 + 0.5) * 16,
        z: -6 - (Math.sin(i * 7.7) * 0.5 + 0.5) * 22,
        v: 0.3 + (i % 5) * 0.12,
        s: 0.05 + (i % 3) * 0.04,
      })),
    [],
  );
  const o = useMemo(() => new Object3D(), []);
  useFrame(({ clock, camera }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    seeds.forEach((b, i) => {
      o.position.set(b.x + Math.sin(t * b.v + i) * 1.5, b.y + Math.sin(t * b.v * 1.7 + i) * 0.4, b.z);
      o.quaternion.copy(camera.quaternion);
      const flap = 0.5 + 0.5 * Math.abs(Math.sin(t * 6 * b.v + i));
      o.scale.set(b.s * 2.2, b.s * flap, 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, seeds.length]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color="#5a3a22" transparent opacity={0.55} fog={false} depthWrite={false} />
    </instancedMesh>
  );
}

/* ---------- the green, the cup, the flag ---------- */
function Flag() {
  const cloth = useRef<Mesh>(null);
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uColor: { value: new Color("#d6a043") } },
        vertexShader: /* glsl */ `
          uniform float uTime; varying vec2 vUv; varying float vShade;
          void main() {
            vUv = uv;
            vec3 p = position;
            float w = sin(uv.x * 5.0 - uTime * 3.0) * 0.06 * uv.x + sin(uv.x * 9.0 - uTime * 5.0) * 0.015 * uv.x;
            p.z += w;
            vShade = 0.75 + w * 3.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; varying vec2 vUv; varying float vShade;
          void main() {
            gl_FragColor = vec4(uColor * vShade, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        side: DoubleSide,
      }),
    [],
  );
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime;
  });
  return (
    <group position={[-0.03, 0, 0.02]}>
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.011, 0.013, 2.6, 8]} />
        <meshStandardMaterial color="#efe6d6" roughness={0.4} />
      </mesh>
      <mesh ref={cloth} material={mat} position={[0.25, 2.2, 0]}>
        <planeGeometry args={[0.5, 0.34, 16, 4]} />
      </mesh>
    </group>
  );
}

function Cup() {
  return (
    <group position={CUP}>
      {/* the liner: a white lip, then darkness and sand going down */}
      <mesh position={[0, -0.012, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[CUP_R - 0.012, CUP_R, 48]} />
        <meshStandardMaterial color="#f3ece0" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.6, 0]}>
        <cylinderGeometry args={[CUP_R, CUP_R * 0.9, 1.2, 40, 1, true]} />
        <meshStandardMaterial color="#5a3f28" roughness={1} side={BackSide} />
      </mesh>
      <mesh position={[0, -1.15, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[CUP_R, 32]} />
        <meshBasicMaterial color="#0e0a07" />
      </mesh>
    </group>
  );
}

function Ground({ small }: { small: boolean }) {
  const size = small ? 512 : 1024;
  const [diff, nor] = useTexture([`/tex/grass_diff-${size}.webp`, `/tex/grass_nor-${size}.webp`]);
  const tex = useMemo(() => {
    const make = (repeat: number) => {
      const d = diff.clone();
      const n = nor.clone();
      for (const t of [d, n]) {
        t.wrapS = t.wrapT = RepeatWrapping;
        t.repeat.set(repeat, repeat);
        t.needsUpdate = true;
      }
      d.colorSpace = SRGBColorSpace;
      return { d, n };
    };
    return { fair: make(1224), green: make(9) };
  }, [diff, nor]);

  return (
    <group>
      {/* fairway: a ring around the green, so the cup can be a real hole */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
        {/* wide enough that from the sky its edge is lost in the haze, never seen against the sky */}
        <ringGeometry args={[7.9, 3000, 160, 12]} />
        <meshStandardMaterial map={tex.fair.d} normalMap={tex.fair.n} color="#a7a85e" roughness={0.95} />
      </mesh>
      {/* the green: finer, lighter, with the cup cut out */}
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[CUP_R, 8, 96, 8]} />
        <meshStandardMaterial map={tex.green.d} normalMap={tex.green.n} color="#bfc277" roughness={0.85} />
      </mesh>
    </group>
  );
}

export function Outside({ small }: { small: boolean }) {
  const group = useRef<Group>(null);
  return (
    <group ref={group} name="outside">
      <Sky />
      <hemisphereLight args={["#ffd8a8", "#3d4a22", 0.9]} />
      <directionalLight position={SUN_DIR.clone().multiplyScalar(30).setY(6)} intensity={2.4} color="#ffc98f" />
      <Ground small={small} />
      <Trees />
      <Specks />
      <Cup />
      <Flag />
    </group>
  );
}

