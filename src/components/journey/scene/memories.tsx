"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Points,
  PointsMaterial,
  Shape,
  SpotLight,
  Vector3,
  type Texture,
} from "three";
import type { Layout, NicheSlot } from "@/lib/journey/layout";
import { smoothstep } from "@/lib/journey/layout";
import type { TunnelPath } from "@/lib/journey/path";
import { runtime, ui } from "@/lib/journey/state";
import { frameSize, nicheTransform } from "@/lib/journey/tunnel-geometry";
import { memoryImageUrl, memoryVideoUrl } from "@/lib/media";
import { playSfx } from "@/lib/sound";
import type { Memory } from "@/lib/types";
import { glowTexture, loadTexture, plaqueTexture, videoTexture } from "./textures";

/** Proximity of something at s to the ball: 1 when close ahead, fading behind. */
export function proximity(s: number) {
  const d = s - runtime.ballS;
  return d >= 0 ? smoothstep(17, 3.5, d) : smoothstep(-7, -1.2, d);
}

export type NicheInfo = { s: number; centre: Vector3; facing: Vector3; up: Vector3; n: number; memory: number | null };

const frameGeoCache = new Map<string, ExtrudeGeometry>();
function frameGeometry(w: number, h: number, border: number) {
  const key = `${w.toFixed(3)}x${h.toFixed(3)}x${border}`;
  let g = frameGeoCache.get(key);
  if (!g) {
    const W = w / 2 + border;
    const H = h / 2 + border;
    const outer = new Shape().moveTo(-W, -H).lineTo(W, -H).lineTo(W, H).lineTo(-W, H).closePath();
    const hole = new Shape().moveTo(-w / 2, -h / 2).lineTo(-w / 2, h / 2).lineTo(w / 2, h / 2).lineTo(w / 2, -h / 2).closePath();
    outer.holes.push(hole);
    g = new ExtrudeGeometry(outer, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 2 });
    frameGeoCache.set(key, g);
  }
  return g;
}

const oak = new MeshStandardMaterial({ color: "#6e4527", roughness: 0.52, metalness: 0 });
const brass = new MeshStandardMaterial({ color: "#b48a47", roughness: 0.32, metalness: 0.65 });
const sandSpill = new MeshStandardMaterial({ color: "#a98257", roughness: 1 });

type NicheProps = {
  slot: NicheSlot;
  memory: Memory | null;
  info: NicheInfo;
  onOpen: (memoryIndex: number) => void;
  onAddHere: (slot: NicheSlot) => void;
};

function Niche({ slot, memory, info, onOpen, onAddHere }: NicheProps) {
  const group = useRef<Group>(null);
  const reveal = useRef<Group>(null);
  const photo = useRef<Mesh>(null);
  const glowMesh = useRef<Mesh>(null);
  const dust = useRef<Points>(null);
  const [lod, setLod] = useState<0 | 1 | 2>(0);
  const [tex, setTex] = useState<Texture | null>(null);
  const [plaque, setPlaque] = useState<Texture | null>(null);
  const video = useRef<ReturnType<typeof videoTexture> | null>(null);
  const [videoTex, setVideoTex] = useState<Texture | null>(null);

  const size = memory ? frameSize(memory.width, memory.height) : { w: 0.7, h: 0.9 };
  const isVideo = memory?.type === "video" && Boolean(memoryVideoUrl(memory));

  const matrix = useMemo(() => {
    const x = new Vector3().crossVectors(info.up, info.facing).normalize();
    return new Matrix4().makeBasis(x, info.up, info.facing).setPosition(info.centre);
  }, [info]);

  const photoMat = useMemo(
    () => new MeshStandardMaterial({ color: "#2b1d13", roughness: 0.82, emissive: "#ffffff", emissiveIntensity: 0 }),
    [],
  );
  const glowMat = useMemo(
    () => new MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 }),
    [],
  );

  // textures by distance: nothing far away, a tiny one in range, full size near the ball
  useEffect(() => {
    if (!memory || lod === 0) return;
    let live = true;
    void loadTexture(memoryImageUrl(memory, lod === 2 ? 828 : 96)).then((t) => live && t && setTex(t));
    return () => {
      live = false;
    };
  }, [memory, lod]);

  useEffect(() => {
    if (!tex) return;
    photoMat.map = tex;
    photoMat.emissiveMap = tex;
    photoMat.color.set("#ffffff");
    photoMat.needsUpdate = true;
  }, [tex, photoMat]);

  useEffect(() => {
    if (!videoTex) return;
    photoMat.map = videoTex;
    photoMat.emissiveMap = videoTex;
    photoMat.color.set("#ffffff");
    photoMat.needsUpdate = true;
    return () => {
      if (tex) {
        photoMat.map = tex;
        photoMat.emissiveMap = tex;
        photoMat.needsUpdate = true;
      }
    };
  }, [videoTex, photoMat, tex]);

  // the engraved plaque
  useEffect(() => {
    let live = true;
    const meta = memory ? [memory.from, memory.year].filter(Boolean).join(", ") : "Tap to add yours";
    const caption = memory ? memory.caption : "A place for a memory";
    if (!caption && !meta) return;
    void plaqueTexture(caption || " ", meta || undefined, !memory).then((t) => live && setPlaque(t));
    return () => {
      live = false;
    };
  }, [memory]);

  useEffect(
    () => () => {
      video.current?.dispose();
      photoMat.dispose();
      glowMat.dispose();
    },
    [photoMat, glowMat],
  );

  const dustGeo = useMemo(() => {
    const n = 90;
    const p = new Float32Array(n * 3);
    const v = new Float32Array(n * 3);
    let seed = 1234567;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      p[i * 3] = (rand() - 0.5) * size.w;
      p[i * 3 + 1] = (rand() - 0.5) * size.h;
      v[i * 3] = (rand() - 0.5) * 0.8;
      v[i * 3 + 1] = rand() * 0.5 - 0.1;
      v[i * 3 + 2] = 0.3 + rand() * 0.9;
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(p.slice(), 3));
    g.userData.start = p;
    g.userData.vel = v;
    return g;
  }, [size.w, size.h]);

  useFrame(() => {
    const d = Math.abs(slot.s - runtime.ballS);
    const want: 0 | 1 | 2 = d < 20 ? 2 : d < 70 ? 1 : 0;
    if (want > lod) setLod(want);

    let lit = proximity(slot.s);
    const carved = runtime.carved && runtime.carved.n === slot.n ? (performance.now() / 1000 - runtime.carved.at) / 1.8 : 2;

    // the carve-in reveal: the frame pushes out of the sand, dust falls, the light comes on
    if (reveal.current) {
      const k = Math.min(1, Math.max(0, carved));
      const e = 1 - Math.pow(1 - k, 3);
      reveal.current.position.z = -0.32 * (1 - e);
      reveal.current.scale.setScalar(0.92 + 0.08 * e);
      if (carved < 1) lit *= smoothstep(0.35, 1, k);
    }
    if (dust.current) {
      const visible = carved >= 0 && carved < 1.6;
      dust.current.visible = visible;
      if (visible) {
        const t = carved * 1.8;
        const start = dustGeo.userData.start as Float32Array;
        const vel = dustGeo.userData.vel as Float32Array;
        const pos = dustGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < pos.length; i += 3) {
          pos[i] = start[i] + vel[i] * t;
          pos[i + 1] = start[i + 1] + vel[i + 1] * t - 0.9 * t * t;
          pos[i + 2] = vel[i + 2] * t;
        }
        dustGeo.attributes.position.needsUpdate = true;
        (dust.current.material as PointsMaterial).opacity = 0.8 * (1 - carved / 1.6);
      }
    }

    photoMat.emissiveIntensity = tex || videoTex ? 0.05 + 0.42 * lit : 0;
    glowMat.opacity = (memory ? 0.5 : 0.22) * lit;

    // videos play muted when the ball is near, pause when far
    if (isVideo && memory) {
      const near = d < 6;
      if (near && !video.current) {
        video.current = videoTexture(memoryVideoUrl(memory, runtime.small ? 540 : 720));
        setVideoTex(video.current.tex);
      }
      if (video.current) {
        if (near && ui.get().viewer === null) video.current.play();
        else video.current.pause();
      }
    }
  });

  const tap = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8) return; // that was a drag (look-around), not a tap
    e.stopPropagation();
    if (memory) onOpen(slot.memory!);
    else onAddHere(slot);
  };
  const hover = (on: boolean) => () => {
    document.body.style.cursor = on ? "pointer" : "";
  };

  const border = memory?.type === "video" ? 0.045 : 0.06;
  return (
    <group ref={group} matrixAutoUpdate={false} matrix={matrix}>
      {/* the light pool on the back of the niche */}
      <mesh ref={glowMesh} material={glowMat} position-z={-0.02} renderOrder={2}>
        <planeGeometry args={[size.w + 1.3, size.h + 1.3]} />
      </mesh>
      <group ref={reveal}>
        {memory && (
          <>
            <mesh geometry={frameGeometry(size.w, size.h, border)} material={memory.type === "video" ? brass : oak} position-z={-0.01} />
            <mesh ref={photo} material={photoMat} position-z={0.045} onClick={tap} onPointerOver={hover(true)} onPointerOut={hover(false)}>
              <planeGeometry args={[size.w, size.h]} />
            </mesh>
          </>
        )}
        {!memory && (
          <mesh position-z={0.0} onClick={tap} onPointerOver={hover(true)} onPointerOut={hover(false)}>
            <planeGeometry args={[size.w, size.h]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        )}
        {plaque && (
          <mesh position={[0, memory ? -size.h / 2 - 0.15 : -0.05, 0.03]} onClick={tap}>
            <planeGeometry args={[0.5, 0.117]} />
            <meshStandardMaterial map={plaque} roughness={0.38} metalness={memory ? 0.55 : 0.1} emissiveMap={plaque} emissive="#ffffff" emissiveIntensity={0.08} />
          </mesh>
        )}
      </group>
      {/* sand spilling over the lip of the niche */}
      <mesh material={sandSpill} position={[0, -size.h / 2 - 0.26, 0.16]} scale={[size.w * 0.5 + 0.18, 0.06, 0.17]}>
        <sphereGeometry args={[1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <points ref={dust} geometry={dustGeo} visible={false}>
        <pointsMaterial color="#d8b98e" size={0.025} transparent opacity={0} depthWrite={false} />
      </points>
    </group>
  );
}

/**
 * Three real spotlights, handed to the three niches nearest the ball (the rest glow via their light
 * pools). Each light's intensity follows its niche's proximity, so a hand-over happens in the dark.
 */
function SpotPool({ infos }: { infos: NicheInfo[] }) {
  const lights = useRef<(SpotLight | null)[]>([]);
  const targets = useMemo(() => [new Object3D(), new Object3D(), new Object3D()], []);
  const assigned = useRef<(number | null)[]>([null, null, null]);

  useFrame(() => {
    const ranked = infos
      .map((info, i) => ({ i, p: proximity(info.s) * (info.memory === null ? 0.5 : 1) }))
      .filter((x) => x.p > 0.001)
      .sort((a, b) => b.p - a.p)
      .slice(0, 3);
    const chosen = ranked.map((r) => r.i);
    // keep lights on the niches they already have; give free lights to new niches
    const next = assigned.current.map((a) => (a !== null && chosen.includes(a) ? a : null));
    for (const c of chosen) if (!next.includes(c)) next[next.indexOf(null)] = c;
    assigned.current = next;

    next.forEach((idx, k) => {
      const l = lights.current[k];
      if (!l) return;
      if (idx === null) {
        l.intensity = 0;
        return;
      }
      const info = infos[idx];
      l.position.copy(info.centre).addScaledVector(info.facing, 1.5).addScaledVector(info.up, 1.25);
      targets[k].position.copy(info.centre).addScaledVector(info.up, -0.1);
      targets[k].updateMatrixWorld();
      l.intensity = 26 * proximity(info.s) * (info.memory === null ? 0.4 : 1);
    });
  });

  return (
    <>
      {targets.map((t, k) => (
        <group key={k}>
          <primitive object={t} />
          <spotLight
            ref={(l) => {
              lights.current[k] = l;
            }}
            target={t}
            color="#ffd9a8"
            angle={0.42}
            penumbra={0.75}
            distance={7}
            decay={1.6}
            intensity={0}
          />
        </group>
      ))}
    </>
  );
}

export function Niches({
  layout,
  path,
  memories,
  onOpen,
  onAddHere,
}: {
  layout: Layout;
  path: TunnelPath;
  memories: Memory[];
  onOpen: (i: number) => void;
  onAddHere: (slot: NicheSlot) => void;
}) {
  const infos = useMemo<NicheInfo[]>(
    () =>
      layout.niches.map((n) => {
        const t = nicheTransform(path, n.s, n.side);
        return { s: n.s, centre: t.centre, facing: t.facing, up: t.up, n: n.n, memory: n.memory };
      }),
    [layout, path],
  );
  return (
    <group name="niches">
      {layout.niches.map((slot, i) => (
        <Niche
          key={`${slot.n}:${slot.memory !== null ? memories[slot.memory].id : "empty"}`}
          slot={slot}
          memory={slot.memory !== null ? memories[slot.memory] : null}
          info={infos[i]}
          onOpen={onOpen}
          onAddHere={onAddHere}
        />
      ))}
      <SpotPool infos={infos} />
    </group>
  );
}

/** Play the crumble when a niche is carved (called by the journey after an upload). */
export function carve(n: number) {
  runtime.carved = { n, at: performance.now() / 1000 };
  playSfx("crumble");
}

