"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor, useEnvironment } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Color, FogExp2, Group, Matrix4, PerspectiveCamera, Vector3 } from "three";
import type { Layout, NicheSlot } from "@/lib/journey/layout";
import { DRIVE, HANDOFF_START, TUNNEL_START, range, smoothstep, unitsToS } from "@/lib/journey/layout";
import { ballAt, cameraAt, HANDOFF_BEATS } from "@/lib/journey/handoff";
import { DRIVE_BALL_R, DRIVE_BEATS, driveBall, driveCamera } from "@/lib/journey/drive";
import { SKY_BALL_R, skyAt, skyWhite } from "@/lib/journey/sky";
import { BALL_R, TunnelPath, blankFrame } from "@/lib/journey/path";
import { runtime, ui } from "@/lib/journey/state";
import { buildTunnel, frameSize, nicheTransform, ALCOVE_DEPTH } from "@/lib/journey/tunnel-geometry";
import { playSfx } from "@/lib/sound";
import type { Memory } from "@/lib/types";
import { Ball } from "./ball";
import { Outside, OUT_BALL_R } from "./outside";
import { Tunnel } from "./tunnel";
import { Niches } from "./memories";
import { Ants, Chambers, Dust, FinalChamber, Pebbles, Roots, Shafts, Worms } from "./life";
import { Clouds } from "./clouds";
import { Drive3D } from "./drive3d";

export type SceneProps = {
  layout: Layout;
  memories: Memory[];
  active: boolean;
  small: boolean;
  iris: React.RefObject<HTMLDivElement | null>;
  /** the warm white-out as the camera flies into the cloud */
  white: React.RefObject<HTMLDivElement | null>;
  /** desktop: the drive is this 3D scene, not the video */
  drive3d: boolean;
  /** the scene has compiled and drawn: the gate can hand over */
  onReady: () => void;
  onOpen: (memoryIndex: number) => void;
  onAddHere: (slot: NicheSlot) => void;
  onAdd: () => void;
  onEnterChamber: (i: number) => void;
};

const OUT_FOG = new Color("#e8c29a");
const IN_FOG = new Color("#120c08");
/** the sky's horizon colour: up high (and down the fairway) the ground melts into it */
const HAZE = new Color("#f6cd99");

function Rig({ layout, path, iris, white, drive3d, outside, tunnel, ballGroup }: {
  layout: Layout;
  path: TunnelPath;
  iris: SceneProps["iris"];
  white: SceneProps["white"];
  drive3d: boolean;
  outside: React.RefObject<Group | null>;
  tunnel: React.RefObject<Group | null>;
  ballGroup: React.RefObject<Group | null>;
}) {
  const { camera, scene, size } = useThree();
  const env = useEnvironment({ files: "/tex/golf_course_sunrise_1k.hdr" });
  const tmp = useMemo(
    () => ({
      pos: new Vector3(),
      look: new Vector3(),
      ball: new Vector3(),
      prevBall: new Vector3(),
      f: blankFrame(),
      dir: new Vector3(),
      right: new Vector3(),
      focusPos: new Vector3(),
      focusLook: new Vector3(),
      m: new Matrix4(),
      back: new Vector3(),
      up: new Vector3(0, 1, 0),
      glanceAt: new Vector3(),
    }),
    [],
  );
  const st = useRef({ spin: 0, focusW: 0, chamberW: 0, lastT: 0, lastD: 0, lastChamber: 0, focusN: -1, glance: 0 });
  // what the camera glances at: every niche (memories and waiting ones)
  const glances = useMemo(
    () => [
      ...layout.niches.map((n) => ({ s: n.s, centre: nicheTransform(path, n.s, n.side).centre })),
      ...layout.chambers.map((c) => ({ s: c.s, centre: nicheTransform(path, c.s, c.side, ALCOVE_DEPTH - 0.15).centre })),
    ],
    [layout, path],
  );

  useLayoutEffect(() => {
    scene.fog = new FogExp2(OUT_FOG.getHex(), 0.012);
    scene.background = new Color("#0e0a07");
  }, [scene]);

  // a wider lens on portrait phones, so the tunnel walls stay in view
  useEffect(() => {
    const cam = camera as PerspectiveCamera;
    const aspect = size.width / size.height;
    cam.fov = aspect < 1 ? 72 : Math.max(46, (2 * Math.atan(Math.tan((31 * Math.PI) / 180) / aspect) * 180) / Math.PI);
    cam.near = 0.03;
    cam.far = 600;
    cam.updateProjectionMatrix();
  }, [camera, size]);

  useFrame((state, dt) => {
    const d = Math.min(dt, 0.05);
    // softer through the desktop swing and climb, so one wheel notch glides through it instead of jumping
    const rate = drive3d && runtime.u < HANDOFF_START ? 4.5 : 9;
    runtime.su += (runtime.u - runtime.su) * (1 - Math.exp(-d * rate));
    if (Math.abs(runtime.u - runtime.su) < 1e-4) runtime.su = runtime.u;
    const su = runtime.su;
    const T = tmp;
    const S = st.current;
    const cam = camera as PerspectiveCamera;
    const fog = scene.fog as FogExp2;
    const isOutside = su < TUNNEL_START;

    if (outside.current) outside.current.visible = isOutside;
    if (tunnel.current) tunnel.current.visible = !isOutside;
    scene.environment = isOutside ? env : null;

    const bg = ballGroup.current;
    const spinMesh = bg?.getObjectByName("ball-spin");
    const shadow = bg?.getObjectByName("ball-shadow");

    let whiteOut = 0;
    if (su < HANDOFF_START) {
      // the drive (desktop: the golfer's view) and the climb through the lettered clouds
      let r = SKY_BALL_R;
      if (drive3d && su < DRIVE) {
        const t = range(0, DRIVE, su);
        driveBall(t, T.ball);
        driveCamera(t, T.ball, T.pos, T.look, T.up);
        r = DRIVE_BALL_R;
        // the club meets the ball: play on any forward pass through impact (only a big jump, like a reload, skips it)
        if (S.lastD < DRIVE_BEATS.impact && t >= DRIVE_BEATS.impact && t - S.lastD < 0.3) playSfx("strike");
        S.lastD = t;
        fog.density = 0.008;
      } else {
        const t = range(DRIVE, HANDOFF_START, su);
        skyAt(t, T.pos, T.look, T.ball);
        T.up.set(0, 1, 0);
        whiteOut = skyWhite(t);
        fog.density = 0.008;
      }
      fog.color.copy(HAZE);
      if (bg) {
        bg.position.copy(T.ball);
        bg.quaternion.identity();
        bg.scale.setScalar(r / BALL_R);
        if (spinMesh) spinMesh.rotation.x = -su * 30; // backspin
        if (shadow) shadow.visible = false;
      }
      S.lastT = 0;
      runtime.ballS = 0;
    } else if (isOutside) {
      const t = range(HANDOFF_START, TUNNEL_START, su);
      whiteOut = 1 - smoothstep(0, HANDOFF_BEATS.fade, t);
      ballAt(t, T.ball);
      cameraAt(t, T.pos, T.look);
      T.up.set(0, 1, 0);
      if (bg) {
        bg.position.copy(T.ball);
        bg.quaternion.identity();
        bg.scale.setScalar(OUT_BALL_R / BALL_R);
        const moved = T.ball.distanceTo(T.prevBall);
        if (moved < 1) S.spin += (t >= S.lastT ? 1 : -1) * (moved / OUT_BALL_R);
        if (spinMesh) spinMesh.rotation.x = -S.spin;
        if (shadow) shadow.visible = T.ball.y < 0.4 && t < HANDOFF_BEATS.roll + 0.02;
      }
      T.prevBall.copy(T.ball);
      // sounds as the ball lands and drops in (forward only)
      if (S.lastT < HANDOFF_BEATS.land && t >= HANDOFF_BEATS.land) playSfx("land");
      if (S.lastT < HANDOFF_BEATS.roll + 0.02 && t >= HANDOFF_BEATS.roll + 0.02) playSfx("cup");
      S.lastT = t;
      fog.color.copy(OUT_FOG);
      fog.density = 0.012;
      runtime.ballS = 0;
    } else {
      const s = unitsToS(su, layout);
      runtime.ballS = s;
      path.ball(s, T.ball, T.f);
      const f = T.f;
      if (bg) {
        bg.position.copy(T.ball);
        bg.scale.setScalar(1);
        T.back.copy(f.t).negate();
        T.m.makeBasis(f.side, f.up, T.back);
        bg.quaternion.setFromRotationMatrix(T.m);
        if (spinMesh) spinMesh.rotation.x = -s / BALL_R;
        if (shadow) shadow.visible = f.level > 0.6;
      }
      T.pos.copy(T.ball).addScaledVector(f.t, -1.7).addScaledVector(f.up, 0.62);
      T.look.copy(T.ball).addScaledVector(f.t, 2.6).addScaledVector(f.up, 0.2);
      T.up.copy(f.up);

      // the camera turns to each memory as the ball comes up to it, then lets go as it passes,
      // like walking a gallery (the side walls are outside a phone's narrow view otherwise)
      let glance = 0;
      for (const g of glances) {
        const dd = g.s - s;
        if (dd > 10 || dd < -3) continue;
        const w = smoothstep(9.5, 3.2, dd) * (1 - smoothstep(0.6, -1.8, dd));
        if (w > glance) {
          glance = w;
          T.glanceAt.copy(g.centre);
        }
      }
      S.glance += (glance - S.glance) * (1 - Math.exp(-d * 5));
      if (S.glance > 0.001) T.look.lerp(T.glanceAt, S.glance * (size.width < size.height ? 0.82 : 0.6));

      // the letter: the camera rises and draws back a little as the letter scrolls over
      const letter = range(layout.tunnelEnd, layout.tunnelEnd + 3, su);
      if (letter > 0) {
        const e = letter * letter * (3 - 2 * letter);
        T.pos.addScaledVector(f.up, 0.7 * e).addScaledVector(f.t, -0.8 * e);
        T.look.addScaledVector(f.up, 0.9 * e);
      }

      // the viewer: lean toward the memory
      const focus = runtime.focus;
      if (focus !== null) {
        const n = layout.niches[focus];
        if (n && S.focusN !== focus) {
          const tr = nicheTransform(path, n.s, n.side);
          S.focusN = focus;
          T.focusLook.copy(tr.centre);
          T.focusPos.copy(tr.centre).addScaledVector(tr.facing, 1.35).addScaledVector(tr.up, 0.05);
        }
      }
      S.focusW += ((focus !== null ? 1 : 0) - S.focusW) * (1 - Math.exp(-d * 4.5));
      if (S.focusW > 0.001) {
        T.pos.lerp(T.focusPos, S.focusW * 0.85);
        T.look.lerp(T.focusLook, S.focusW);
      } else S.focusN = -1;

      // a side chamber: turn in to watch
      const ch = runtime.chamber;
      if (ch !== null) S.lastChamber = ch;
      S.chamberW += ((ch !== null ? 1 : 0) - S.chamberW) * (1 - Math.exp(-d * 3));
      if (S.chamberW > 0.001) {
        const c = layout.chambers[S.lastChamber];
        if (c) {
          const cf = path.frame(c.s);
          const screen = nicheTransform(path, c.s, c.side, ALCOVE_DEPTH - 0.15).centre;
          const e = S.chamberW * S.chamberW * (3 - 2 * S.chamberW);
          T.pos.lerp(cf.p.clone().addScaledVector(cf.side, c.side * 0.5).addScaledVector(cf.up, 0.05), e);
          T.look.lerp(screen, e);
        }
      }

      // the final chamber is warmer and clearer
      const warm = smoothstep(layout.restS - 12, layout.restS, s);
      fog.color.copy(IN_FOG).lerp(new Color("#2a1a10"), warm);
      fog.density = 0.07 - 0.04 * warm;
    }

    // look around (drag / gyro), springing back when released
    runtime.yaw += (runtime.targetYaw - runtime.yaw) * (1 - Math.exp(-d * 7));
    runtime.pitch += (runtime.targetPitch - runtime.pitch) * (1 - Math.exp(-d * 7));
    T.dir.subVectors(T.look, T.pos);
    if (Math.abs(runtime.yaw) > 1e-4 || Math.abs(runtime.pitch) > 1e-4) {
      T.dir.applyAxisAngle(T.up, runtime.yaw);
      T.right.crossVectors(T.dir, T.up).normalize();
      T.dir.applyAxisAngle(T.right, runtime.pitch);
    }
    cam.position.copy(T.pos);
    cam.up.copy(T.up);
    cam.lookAt(T.dir.add(T.pos));

    if (white.current) {
      white.current.style.opacity = String(whiteOut);
      white.current.style.visibility = whiteOut > 0.002 ? "visible" : "hidden";
    }

    // iris: the screen closes as the camera dives into the cup, opens in the shaft
    if (iris.current) {
      const close = range(TUNNEL_START - 0.24, TUNNEL_START - 0.02, su);
      const open = 1 - range(TUNNEL_START + 0.02, TUNNEL_START + 0.45, su);
      iris.current.style.opacity = String(su < TUNNEL_START ? close : Math.max(0, open));
    }

    // what the DOM shows, and the music chapter
    const phase = su < DRIVE ? "drive" : isOutside ? "outside" : su < layout.tunnelEnd ? "tunnel" : "letter";
    if (ui.get().phase !== phase && ui.get().begun) ui.set({ phase });
    let near: number | null = null;
    if (!isOutside) layout.chambers.forEach((c, i) => Math.abs(c.s - runtime.ballS) < 4.5 && (near = i));
    if (ui.get().nearChamber !== near) ui.set({ nearChamber: near });
    const up = runtime.pitch > 0.43;
    if (ui.get().lookingUp !== up) ui.set({ lookingUp: up });
  });

  return null;
}

/** Compiles every material once the scene has loaded, during the drive, so the seam doesn't stutter. */
function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera, advance } = useThree();
  useEffect(() => {
    gl.compile(scene, camera);
    advance(performance.now());
    const id = requestAnimationFrame(() => requestAnimationFrame(onReady));
    return () => cancelAnimationFrame(id);
  }, [gl, scene, camera, advance, onReady]);
  return null;
}

function World(props: SceneProps & { fx: boolean }) {
  const { layout, memories, small } = props;
  const path = useMemo(() => new TunnelPath(layout.length), [layout.length]);
  const sizes = useMemo(() => {
    const m = new Map<number, { w: number; h: number }>();
    memories.forEach((mem, i) => m.set(i, frameSize(mem.width, mem.height)));
    return m;
  }, [memories]);
  const chunks = useMemo(() => buildTunnel(path, layout, sizes), [path, layout, sizes]);
  const outside = useRef<Group>(null);
  const tunnel = useRef<Group>(null);
  const ball = useRef<Group>(null);

  return (
    <>
      <Rig layout={layout} path={path} iris={props.iris} white={props.white} drive3d={props.drive3d} outside={outside} tunnel={tunnel} ballGroup={ball} />
      <group ref={outside}>
        <Outside small={small} />
        {props.drive3d && <Drive3D small={small} />}
        <Clouds small={small} />
      </group>
      <group ref={tunnel} visible={false}>
        <ambientLight color="#ffd2a0" intensity={0.09} />
        <hemisphereLight args={["#6b4a30", "#1a120b", 0.25]} />
        <Tunnel chunks={chunks} small={small} />
        <Niches layout={layout} path={path} memories={memories} onOpen={props.onOpen} onAddHere={props.onAddHere} />
        <Chambers layout={layout} path={path} memories={memories} onEnter={props.onEnterChamber} />
        <Ants layout={layout} path={path} />
        <Roots layout={layout} path={path} />
        <Worms layout={layout} path={path} />
        <Pebbles layout={layout} path={path} />
        <Shafts layout={layout} path={path} />
        <Dust />
        <FinalChamber layout={layout} path={path} />
        <BallLight ball={ball} />
      </group>
      <Ball ref={ball} radius={BALL_R} onAdd={props.onAdd} />
      {props.fx && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.82} luminanceSmoothing={0.2} />
        </EffectComposer>
      )}
      <Warmup onReady={props.onReady} />
    </>
  );
}

/** A soft lamp just ahead of the ball, so the walls nearby read even between memories. */
function BallLight({ ball }: { ball: React.RefObject<Group | null> }) {
  const ref = useRef<import("three").PointLight>(null);
  useFrame(() => {
    const b = ball.current;
    const l = ref.current;
    if (!b || !l) return;
    l.position.copy(b.position);
    l.position.y += 0.9;
  });
  return <pointLight ref={ref} color="#ffcf9c" intensity={2.4} distance={6.5} decay={1.5} />;
}

export default function JourneyScene(props: SceneProps) {
  const [dpr, setDpr] = useState(props.small ? 1.25 : 1.5);
  const [fx, setFx] = useState(!props.small);

  return (
    <Canvas
      frameloop={props.active ? "always" : "never"}
      dpr={dpr}
      gl={{ antialias: !props.small, powerPreference: "high-performance", alpha: false, stencil: false }}
      camera={{ fov: 60, near: 0.03, far: 600, position: [1.4, 1.7, 14] }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          window.dispatchEvent(new Event("tunnel:webgl-lost"));
        });
      }}
    >
      <PerformanceMonitor
        onDecline={() => {
          setFx(false);
          setDpr((d) => Math.max(1, d - 0.25));
        }}
        onIncline={() => {
          if (!props.small) setFx(true);
          setDpr((d) => Math.min(props.small ? 1.5 : 2, d + 0.25));
        }}
      />
      <Suspense fallback={null}>
        <World {...props} fx={fx} />
      </Suspense>
    </Canvas>
  );
}
