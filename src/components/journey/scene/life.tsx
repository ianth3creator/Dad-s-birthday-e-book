"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DodecahedronGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SpotLight,
  Vector3,
  type Texture,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { ChamberSlot, Layout } from "@/lib/journey/layout";
import { NICHE_SPACING, smoothstep } from "@/lib/journey/layout";
import { FLOOR, R, TunnelPath, blankFrame } from "@/lib/journey/path";
import { runtime, ui, useUi } from "@/lib/journey/state";
import { ALCOVE_DEPTH, frameSize, nicheTransform } from "@/lib/journey/tunnel-geometry";
import { memoryImageUrl, memoryVideoUrl } from "@/lib/media";
import { playSfx } from "@/lib/sound";
import type { Memory } from "@/lib/types";
import { proximity } from "./memories";
import { glowTexture, loadTexture, videoTexture } from "./textures";

/** deterministic random */
function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/* ======================= side chambers ======================= */

function basis(facing: Vector3, up: Vector3, at: Vector3) {
  const x = new Vector3().crossVectors(up, facing).normalize();
  return new Matrix4().makeBasis(x, up, facing).setPosition(at);
}

function Mole({ chamber, path }: { chamber: ChamberSlot; path: TunnelPath }) {
  const group = useRef<Group>(null);
  const dust = useRef<Points>(null);
  const fired = useRef(false);
  const t0 = useRef(-10);

  const { matrix, dustGeo } = useMemo(() => {
    const f = path.frame(chamber.s - 1.9);
    const at = f.p.clone().addScaledVector(f.up, -R * FLOOR + 0.02).addScaledVector(f.side, chamber.side * 1.05);
    const facing = f.side.clone().multiplyScalar(-chamber.side).addScaledVector(f.t, -0.6).normalize();
    const n = 70;
    const p = new Float32Array(n * 3);
    const v = new Float32Array(n * 3);
    const r = rng(chamber.n * 97 + 5);
    for (let i = 0; i < n; i++) {
      v[i * 3] = (r() - 0.5) * 1.2;
      v[i * 3 + 1] = 0.6 + r() * 1.2;
      v[i * 3 + 2] = (r() - 0.5) * 1.2;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(p, 3));
    g.userData.vel = v;
    return { matrix: basis(facing, f.up.clone(), at), dustGeo: g };
  }, [chamber, path]);

  useFrame(() => {
    const now = performance.now() / 1000;
    const d = chamber.s - runtime.ballS;
    // he breaks through once as the ball approaches, then stays curious while it's near
    if (!fired.current && d < 9 && d > 2) {
      fired.current = true;
      t0.current = now;
      playSfx("dig");
      window.setTimeout(() => playSfx("crumble", 0.6), 350);
    }
    if (d > 14) fired.current = false;
    const k = now - t0.current;
    const out = d < 10 && d > -3 ? smoothstep(0.2, 1.2, k) : 0;
    const g = group.current;
    if (g) {
      g.position.y = -0.22 + 0.22 * out;
      g.rotation.y = Math.sin(now * 1.3) * 0.25 * out;
      g.rotation.x = Math.sin(now * 7) * 0.03 * out;
      g.visible = out > 0.01;
    }
    const p = dust.current;
    if (p) {
      const vis = k < 1.6;
      p.visible = vis;
      if (vis) {
        const pos = dustGeo.attributes.position.array as Float32Array;
        const vel = dustGeo.userData.vel as Float32Array;
        for (let i = 0; i < pos.length; i += 3) {
          pos[i] = vel[i] * k * 0.6;
          pos[i + 1] = vel[i + 1] * k * 0.5 - 1.2 * k * k;
          pos[i + 2] = vel[i + 2] * k * 0.6;
        }
        dustGeo.attributes.position.needsUpdate = true;
        (p.material as PointsMaterial).opacity = 0.7 * (1 - k / 1.6);
      }
    }
  });

  const velvet = useMemo(() => new MeshStandardMaterial({ color: "#2a2320", roughness: 1 }), []);
  const pink = useMemo(() => new MeshStandardMaterial({ color: "#c08a7c", roughness: 0.7 }), []);
  return (
    <group matrixAutoUpdate={false} matrix={matrix}>
      {/* the mound he digs out of */}
      <mesh position-y={-0.02} scale={[0.32, 0.12, 0.3]}>
        <sphereGeometry args={[1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#6e4d31" roughness={1} />
      </mesh>
      <group ref={group}>
        <mesh material={velvet} position={[0, 0.1, 0]} scale={[0.14, 0.12, 0.2]}>
          <sphereGeometry args={[1, 20, 14]} />
        </mesh>
        <mesh material={pink} position={[0, 0.11, 0.21]} rotation-x={Math.PI / 2}>
          <coneGeometry args={[0.03, 0.08, 10]} />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} material={pink} position={[sx * 0.12, 0.05, 0.12]} rotation={[0.3, 0, sx * 0.6]} scale={[0.065, 0.02, 0.05]}>
            <sphereGeometry args={[1, 12, 8]} />
          </mesh>
        ))}
      </group>
      <points ref={dust} geometry={dustGeo} visible={false} position-y={0.1}>
        <pointsMaterial color="#c9a57a" size={0.03} transparent opacity={0} depthWrite={false} />
      </points>
    </group>
  );
}

function ChamberScreen({ memory, w, h, near, active }: { memory: Memory; w: number; h: number; near: () => boolean; active: boolean }) {
  const [tex, setTex] = useState<Texture | null>(null);
  const vid = useRef<ReturnType<typeof videoTexture> | null>(null);
  const [vTex, setVTex] = useState<Texture | null>(null);
  const mat = useMemo(() => new MeshStandardMaterial({ color: "#1b120c", roughness: 0.9, emissive: "#fff", emissiveIntensity: 0 }), []);

  useEffect(() => {
    let live = true;
    void loadTexture(memoryImageUrl(memory, 828)).then((t) => live && t && setTex(t));
    return () => {
      live = false;
    };
  }, [memory]);
  useEffect(() => {
    const t = vTex ?? tex;
    if (!t) return;
    mat.map = t;
    mat.emissiveMap = t;
    mat.color.set("#fff");
    mat.needsUpdate = true;
  }, [tex, vTex, mat]);
  useEffect(() => () => vid.current?.dispose(), []);

  useFrame(() => {
    const isNear = near();
    const url = memoryVideoUrl(memory, 720);
    if (url && isNear && !vid.current) {
      vid.current = videoTexture(url);
      setVTex(vid.current.tex);
    }
    if (vid.current) {
      if (isNear && ui.get().viewer === null) vid.current.play();
      else vid.current.pause();
      vid.current.video.muted = !(active && !ui.get().muted);
    }
    mat.emissiveIntensity = (tex || vTex ? 0.15 : 0) + (active ? 0.5 : 0.3);
  });

  return (
    <mesh material={mat} position-z={0.05}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
}

function Chamber({
  chamber,
  index,
  path,
  memories,
  onEnter,
}: {
  chamber: ChamberSlot;
  index: number;
  path: TunnelPath;
  memories: Memory[];
  onEnter: (i: number) => void;
}) {
  const active = useUi((st) => st.chamber === index);
  const t = useMemo(() => nicheTransform(path, chamber.s, chamber.side, ALCOVE_DEPTH - 0.15), [path, chamber]);
  const matrix = useMemo(() => basis(t.facing, t.up, t.centre.clone().addScaledVector(t.up, -0.05)), [t]);
  const mouth = useMemo(() => {
    const m = nicheTransform(path, chamber.s, chamber.side, 0.1);
    return basis(m.facing, m.up, m.centre);
  }, [path, chamber]);

  const video = chamber.video !== null ? memories[chamber.video] : null;
  const vs = video ? frameSize(video.width, video.height) : null;
  const scr = useMemo(() => (vs ? { w: vs.w * 1.6, h: vs.h * 1.6 } : null), [vs?.w, vs?.h]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8) return;
    e.stopPropagation();
    onEnter(index);
  };

  const frameGeo = useMemo(() => {
    if (!scr) return null;
    const W = scr.w / 2 + 0.06;
    const H = scr.h / 2 + 0.06;
    const s = new Shape().moveTo(-W, -H).lineTo(W, -H).lineTo(W, H).lineTo(-W, H).closePath();
    s.holes.push(new Shape().moveTo(-scr.w / 2, -scr.h / 2).lineTo(-scr.w / 2, scr.h / 2).lineTo(scr.w / 2, scr.h / 2).lineTo(scr.w / 2, -scr.h / 2).closePath());
    return new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
  }, [scr]);

  return (
    <group>
      <group matrixAutoUpdate={false} matrix={matrix}>
        {video && scr && frameGeo && (
          <>
            <mesh geometry={frameGeo}>
              <meshStandardMaterial color="#b48a47" roughness={0.32} metalness={0.65} />
            </mesh>
            <ChamberScreen memory={video} w={scr.w} h={scr.h} near={() => Math.abs(chamber.s - runtime.ballS) < 5 || runtime.chamber === index} active={active} />
          </>
        )}
        {!video &&
          chamber.cluster.map((mi, k) => {
            const m = memories[mi];
            const fs = frameSize(m.width, m.height);
            const x = (k - (chamber.cluster.length - 1) / 2) * 0.95;
            return (
              <group key={m.id} position={[x, (k % 2) * 0.12 - 0.05, 0]} rotation-z={(k - 1) * 0.035} scale={0.72}>
                <ClusterPhoto memory={m} w={fs.w} h={fs.h} />
              </group>
            );
          })}
        <mesh position={[0, 0, 0.02]} renderOrder={2}>
          <planeGeometry args={[3.4, 2.6]} />
          <meshBasicMaterial map={glowTexture()} transparent blending={AdditiveBlending} depthWrite={false} opacity={0.45} />
        </mesh>
      </group>
      {/* the opening is the button: tap it to turn in */}
      <mesh matrixAutoUpdate={false} matrix={mouth} onClick={tap} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <planeGeometry args={[2.6, 2.4]} />
        <meshBasicMaterial visible={false} side={DoubleSide} />
      </mesh>
      <Mole chamber={chamber} path={path} />
    </group>
  );
}

function ClusterPhoto({ memory, w, h }: { memory: Memory; w: number; h: number }) {
  const [tex, setTex] = useState<Texture | null>(null);
  useEffect(() => {
    let live = true;
    void loadTexture(memoryImageUrl(memory, 384)).then((t) => live && t && setTex(t));
    return () => {
      live = false;
    };
  }, [memory]);
  return (
    <>
      <mesh position-z={-0.02}>
        <boxGeometry args={[w + 0.1, h + 0.1, 0.05]} />
        <meshStandardMaterial color="#6e4527" roughness={0.55} />
      </mesh>
      <mesh position-z={0.01}>
        <planeGeometry args={[w, h]} />
        {tex ? (
          <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#fff" emissiveIntensity={0.3} roughness={0.85} />
        ) : (
          <meshStandardMaterial color="#2b1d13" />
        )}
      </mesh>
    </>
  );
}

export function Chambers({ layout, path, memories, onEnter }: { layout: Layout; path: TunnelPath; memories: Memory[]; onEnter: (i: number) => void }) {
  const light = useRef<PointLight>(null);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    let best = -1;
    let bp = 0;
    layout.chambers.forEach((c, i) => {
      const p = runtime.chamber === i ? 1 : proximity(c.s);
      if (p > bp) {
        bp = p;
        best = i;
      }
    });
    if (best < 0) {
      l.intensity = 0;
      return;
    }
    const c = layout.chambers[best];
    const t = nicheTransform(path, c.s, c.side, ALCOVE_DEPTH * 0.55);
    l.position.copy(t.centre).addScaledVector(t.up, 0.8);
    l.intensity = 16 * bp;
  });
  return (
    <group name="chambers">
      {layout.chambers.map((c, i) => (
        <Chamber key={`${c.n}:${c.video}`} chamber={c} index={i} path={path} memories={memories} onEnter={onEnter} />
      ))}
      <pointLight ref={light} color="#ffcf98" distance={6} decay={1.4} intensity={0} />
    </group>
  );
}

/* ======================= ants ======================= */

const antGeometry = (() => {
  const parts = [
    new SphereGeometry(0.009, 8, 6).scale(1, 0.85, 1.25).translate(0, 0.008, 0.016),
    new SphereGeometry(0.007, 8, 6).scale(1, 0.9, 1.3).translate(0, 0.008, 0),
    new SphereGeometry(0.012, 8, 6).scale(1, 0.9, 1.45).translate(0, 0.009, -0.022),
  ];
  return mergeGeometries(parts)!;
})();

export function Ants({ layout, path }: { layout: Layout; path: TunnelPath }) {
  const ref = useRef<InstancedMesh>(null);
  const PER = 14;
  const trails = useMemo(() => {
    const r = rng(11);
    return layout.niches
      .filter((_, i) => i % 2 === 0)
      .map((n) => ({ s0: n.s - 2.2, len: 4.4, side: n.side, speed: 0.06 + r() * 0.03, phase: r() * 10 }));
  }, [layout]);
  const o = useMemo(() => new Object3D(), []);
  const f = useMemo(() => blankFrame(), []);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    trails.forEach((tr, ti) => {
      if (Math.abs(tr.s0 - runtime.ballS) > 16) return;
      for (let k = 0; k < PER; k++) {
        const along = ((t * tr.speed + k / PER + tr.phase) % 1) * tr.len;
        const s = tr.s0 + along;
        path.frame(s, f);
        const wig = Math.sin(t * 3 + k * 2.3) * 0.015;
        o.position.copy(f.p).addScaledVector(f.up, -R * FLOOR + 0.004).addScaledVector(f.side, tr.side * (0.98 + wig + (k % 3) * 0.01));
        o.up.copy(f.up);
        o.lookAt(o.position.clone().add(f.t).addScaledVector(f.side, wig * 2));
        o.scale.setScalar(1);
        o.updateMatrix();
        m.setMatrixAt(ti * PER + k, o.matrix);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[antGeometry, undefined, trails.length * PER]} frustumCulled={false}>
      <meshStandardMaterial color="#1a100a" roughness={0.45} />
    </instancedMesh>
  );
}

/* ======================= roots ======================= */

function rootGeometry() {
  const pts = [new Vector3(0, 0, 0), new Vector3(0.04, -0.25, 0.02), new Vector3(-0.03, -0.5, 0.05), new Vector3(0.02, -0.75, 0.01), new Vector3(0.05, -0.95, -0.02)];
  const rings = 14;
  const seg = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  const along: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const k = t * (pts.length - 1);
    const a = pts[Math.floor(k)];
    const b = pts[Math.min(pts.length - 1, Math.floor(k) + 1)];
    const c = a.clone().lerp(b, k - Math.floor(k));
    const r = 0.034 * Math.pow(1 - t, 1.2) + 0.003;
    for (let j = 0; j < seg; j++) {
      const th = (j / seg) * Math.PI * 2;
      pos.push(c.x + Math.cos(th) * r, c.y, c.z + Math.sin(th) * r);
      along.push(t);
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j;
      const b = i * seg + ((j + 1) % seg);
      idx.push(a, a + seg, b, b, a + seg, b + seg);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("aAlong", new BufferAttribute(new Float32Array(along), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function Roots({ layout, path }: { layout: Layout; path: TunnelPath }) {
  const ref = useRef<InstancedMesh>(null);
  const geo = useMemo(() => rootGeometry(), []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({ color: "#3e2a1a", roughness: 0.9 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nattribute float aAlong;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 0.9;
float sw = aAlong * aAlong;
transformed.x += sin(uTime * 0.9 + ph) * 0.05 * sw;
transformed.z += cos(uTime * 0.7 + ph) * 0.035 * sw;`,
        );
    };
    return m;
  }, [uniforms]);

  const count = useMemo(() => Math.floor((layout.length - 6) / 1.05), [layout]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(42);
    const o = new Object3D();
    const f = blankFrame();
    for (let i = 0; i < count; i++) {
      const s = 6 + i * 1.05 + r() * 0.8;
      path.frame(s, f);
      const th = (r() - 0.5) * 1.5;
      const rr = R * 0.97;
      o.position.copy(f.p).addScaledVector(f.up, Math.cos(th) * rr).addScaledVector(f.side, Math.sin(th) * rr);
      o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), f.up);
      o.rotateY(r() * Math.PI * 2);
      const sc = 0.5 + r() * 1.1;
      o.scale.set(sc, sc * (0.6 + r() * 0.9), sc);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [count, path]);

  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime;
  });
  return <instancedMesh ref={ref} args={[geo, material, count]} frustumCulled={false} />;
}

/* ======================= worms ======================= */

export function Worms({ layout, path }: { layout: Layout; path: TunnelPath }) {
  const spots = useMemo(() => {
    const r = rng(7);
    return layout.niches
      .filter((_, i) => i % 3 === 1)
      .map((n) => {
        const s = n.s + NICHE_SPACING * 0.5;
        const side = (n.side * -1) as 1 | -1;
        const a = -0.3 + r() * 0.9;
        const f = path.frame(s);
        const b = side * Math.sqrt(Math.max(0, (R * 0.98) ** 2 - a * a));
        const at = f.p.clone().addScaledVector(f.up, a).addScaledVector(f.side, b);
        const normal = f.side.clone().multiplyScalar(-side);
        return { s, at, normal, up: f.up.clone(), phase: r() * 6 };
      });
  }, [layout, path]);

  const geo = useMemo(() => {
    const g = new SphereGeometry(1, 10, 18).scale(0.016, 0.016, 0.24);
    return g;
  }, []);
  const mat = useMemo(() => new MeshStandardMaterial({ color: "#8d5b4b", roughness: 0.38 }), []);
  const refs = useRef<(Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    spots.forEach((w, i) => {
      const m = refs.current[i];
      if (!m) return;
      const near = Math.abs(w.s - runtime.ballS) < 14;
      m.visible = near;
      if (!near) return;
      // slowly out of the wall, a long look around, slowly back in
      const cyc = (Math.sin(t * 0.22 + w.phase) * 0.5 + 0.5) ** 2;
      m.position.copy(w.at).addScaledVector(w.normal, -0.16 + 0.22 * cyc);
      m.lookAt(m.position.clone().add(w.normal).addScaledVector(w.up, Math.sin(t * 0.8 + w.phase) * 0.6));
      m.scale.set(1, 1, 0.9 + 0.12 * Math.sin(t * 2.2 + w.phase));
    });
  });

  return (
    <group name="worms">
      {spots.map((w, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} geometry={geo} material={mat} />
      ))}
    </group>
  );
}

/* ======================= dust motes ======================= */

export function Dust() {
  const ref = useRef<Points>(null);
  const N = 320;
  const BOX = new Vector3(5, 3.6, 9);
  const geo = useMemo(() => {
    const p = new Float32Array(N * 3);
    const r = rng(3);
    for (let i = 0; i < N; i++) {
      p[i * 3] = r() * BOX.x;
      p[i * 3 + 1] = r() * BOX.y;
      p[i * 3 + 2] = r() * BOX.z;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(N * 3), 3));
    g.userData.base = p;
    return g;
    // BOX is constant
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame(({ camera, clock }) => {
    const base = geo.userData.base as Float32Array;
    const pos = geo.attributes.position.array as Float32Array;
    const t = clock.elapsedTime;
    const c = camera.position;
    const wrap = (v: number, size: number) => ((v % size) + size) % size - size / 2;
    for (let i = 0; i < N; i++) {
      const bx = base[i * 3] + Math.sin(t * 0.13 + i) * 0.3;
      const by = base[i * 3 + 1] - t * 0.03 * ((i % 5) + 1) * 0.3;
      const bz = base[i * 3 + 2] + Math.cos(t * 0.1 + i * 1.3) * 0.3;
      pos[i * 3] = c.x + wrap(bx - c.x, BOX.x);
      pos[i * 3 + 1] = c.y + wrap(by - c.y, BOX.y);
      pos[i * 3 + 2] = c.z + wrap(bz - c.z, BOX.z);
    }
    geo.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#ffd7a6" size={0.018} transparent opacity={0.5} depthWrite={false} blending={AdditiveBlending} map={glowTexture()} />
    </points>
  );
}

/* ======================= daylight shafts ======================= */

const beamMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { uColor: { value: new Color("#ffd9a0") }, uOpacity: { value: 0.32 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(vN, vV)), 1.6);
        float fall = smoothstep(0.0, 0.85, vUv.y);
        gl_FragColor = vec4(uColor, edge * fall * uOpacity);
      }`,
  });

export function Shafts({ layout, path }: { layout: Layout; path: TunnelPath }) {
  const spots = useMemo(
    () =>
      layout.niches
        .filter((n, i) => i % 3 === 1 && i < layout.niches.length - 1)
        .map((n) => {
          const s = n.s + NICHE_SPACING / 2;
          const f = path.frame(s);
          const top = f.p.clone().addScaledVector(f.up, R * 0.95);
          const bottom = f.p.clone().addScaledVector(f.up, -R * FLOOR + 0.01);
          return { s, top, bottom, up: f.up.clone() };
        }),
    [layout, path],
  );
  const light = useRef<SpotLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const mats = useMemo(() => spots.map(() => beamMaterial()), [spots]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);

  useFrame(({ clock }) => {
    let best = -1;
    let bp = 0;
    spots.forEach((sp, i) => {
      const p = proximity(sp.s);
      mats[i].uniforms.uOpacity.value = 0.12 + 0.24 * p * (0.92 + 0.08 * Math.sin(clock.elapsedTime * 0.6 + i));
      if (p > bp) {
        bp = p;
        best = i;
      }
    });
    const l = light.current;
    if (!l) return;
    if (best < 0) {
      l.intensity = 0;
      return;
    }
    const sp = spots[best];
    l.position.copy(sp.top).addScaledVector(sp.up, 0.4);
    target.position.copy(sp.bottom);
    target.updateMatrixWorld();
    l.intensity = 30 * bp;
  });

  return (
    <group name="shafts">
      {spots.map((sp, i) => {
        const len = sp.top.distanceTo(sp.bottom);
        const mid = sp.top.clone().lerp(sp.bottom, 0.5);
        const q = new Object3D();
        q.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), sp.up);
        return (
          <group key={i}>
            <mesh position={mid} quaternion={q.quaternion} material={mats[i]}>
              <cylinderGeometry args={[0.32, 0.85, len, 32, 1, true]} />
            </mesh>
            {/* the hole in the ceiling, full of sky */}
            <mesh position={sp.top.clone().addScaledVector(sp.up, 0.04)} quaternion={q.quaternion} rotation-x={0}>
              <cylinderGeometry args={[0.3, 0.36, 0.12, 24]} />
              <meshBasicMaterial color="#ffe6bc" toneMapped={false} />
            </mesh>
            {/* where it lands on the floor */}
            <mesh position={sp.bottom.clone().addScaledVector(sp.up, 0.01)} quaternion={q.quaternion}>
              <mesh rotation-x={-Math.PI / 2}>
                <circleGeometry args={[0.95, 32]} />
                <meshBasicMaterial map={glowTexture()} transparent blending={AdditiveBlending} depthWrite={false} opacity={0.35} />
              </mesh>
            </mesh>
          </group>
        );
      })}
      <primitive object={target} />
      <spotLight ref={light} target={target} color="#ffe2b4" angle={0.38} penumbra={0.8} distance={7} decay={1.3} intensity={0} />
    </group>
  );
}

/* ======================= pebbles ======================= */

export function Pebbles({ layout, path }: { layout: Layout; path: TunnelPath }) {
  const ref = useRef<InstancedMesh>(null);
  const count = useMemo(() => Math.floor(layout.length * 2.2), [layout]);
  const geo = useMemo(() => new DodecahedronGeometry(1, 0), []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(99);
    const o = new Object3D();
    const f = blankFrame();
    const col = new Color();
    for (let i = 0; i < count; i++) {
      const s = 9 + r() * (layout.restS - 9);
      path.frame(s, f);
      const b = (r() * 2 - 1) * 1.05;
      // keep the ball's lane clear
      const lane = Math.abs(b) < 0.25 ? Math.sign(b || 1) * 0.3 : b;
      o.position.copy(f.p).addScaledVector(f.up, -R * FLOOR + 0.01).addScaledVector(f.side, lane);
      o.rotation.set(r() * 3, r() * 3, r() * 3);
      const sc = 0.012 + r() * r() * 0.06;
      o.scale.set(sc, sc * 0.7, sc * 1.1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      col.setHSL(0.07 + r() * 0.03, 0.25 + r() * 0.2, 0.22 + r() * 0.3);
      m.setColorAt(i, col);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [count, layout, path]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.9} />
    </instancedMesh>
  );
}

/* ======================= final chamber ======================= */

export function FinalChamber({ layout, path }: { layout: Layout; path: TunnelPath }) {
  const light = useRef<PointLight>(null);
  const fill = useRef<PointLight>(null);
  const { rest, centre, up } = useMemo(() => {
    const f = path.frame(layout.restS);
    const rest = f.p.clone().addScaledVector(f.up, -R * FLOOR + 0.02);
    const fc = path.frame(layout.restS + 3);
    return { rest, centre: fc.p.clone().addScaledVector(fc.up, 1.2), up: f.up.clone() };
  }, [layout, path]);
  const q = useMemo(() => new Object3D().quaternion.setFromUnitVectors(new Vector3(0, 1, 0), up), [up]);

  useFrame(() => {
    const k = smoothstep(layout.restS - 14, layout.restS, runtime.ballS);
    if (light.current) light.current.intensity = 14 * k;
    if (fill.current) fill.current.intensity = 5 * k;
  });

  return (
    <group name="final-chamber">
      {/* the cradle the ball comes to rest in */}
      <mesh position={rest} quaternion={q}>
        <mesh rotation-x={Math.PI / 2} position-y={0.03}>
          <torusGeometry args={[0.16, 0.05, 12, 40]} />
          <meshStandardMaterial color="#8f7255" roughness={0.75} />
        </mesh>
      </mesh>
      <pointLight ref={light} position={centre} color="#ffd2a0" distance={16} decay={1.2} intensity={0} />
      <pointLight ref={fill} position={rest.clone().addScaledVector(up, 2.2)} color="#ffe1bc" distance={8} decay={1.4} intensity={0} />
    </group>
  );
}

