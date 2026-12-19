"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { DoubleSide, Group, Matrix4, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import { DRIVE, range } from "@/lib/journey/layout";
import { runtime } from "@/lib/journey/state";
import { BALL0, DRIVE_BEATS, HANDS0, HEAD0, HOSEL0, PIVOT, SHOULDER_L, SHOULDER_R, SWING_AXIS, TEE_TOP, handsAt, swingAt } from "@/lib/journey/drive";

/**
 * The desktop drive: the golfer's own view of the tee, the ball, his hands and the driver.
 * Everything that swings lives in one group whose origin is the hands at address; each frame it is
 * moved to the hands' position and turned about the swing-plane axis (arms + wrist hinge).
 */

const rel = (v: Vector3) => v.clone().sub(HANDS0);

/** A cylinder from a to b (in the group's space). */
function Rod({ a, b, r0, r1 = r0, open = false, children }: { a: Vector3; b: Vector3; r0: number; r1?: number; open?: boolean; children: React.ReactNode }) {
  const { pos, quat, len } = useMemo(() => {
    const d = b.clone().sub(a);
    return {
      pos: a.clone().add(b).multiplyScalar(0.5),
      quat: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize()),
      len: d.length(),
    };
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat}>
      <cylinderGeometry args={[r1, r0, len, 24, 1, open]} />
      {children}
    </mesh>
  );
}

const SKIN = "#3a2417";
const POLO = "#f3f0ea";
const GLOVE = "#f2eee6";

function HandsAndClub() {
  const g = useMemo(() => {
    const u = HANDS0.clone().sub(HOSEL0).normalize(); // up the shaft
    const toTarget = new Vector3(0, 0, -1).addScaledVector(u, u.z).normalize();
    const out = toTarget.clone().cross(u).normalize(); // away from the golfer
    const back = out.clone().cross(u); // toward the golfer's right (away from the target)
    const basis = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(out, u, back));
    const butt = u.clone().multiplyScalar(0.15);
    const gripEnd = u.clone().multiplyScalar(-0.14);
    const hosel = rel(HOSEL0);
    // forearms: from each wrist toward its shoulder, only the part that can be in view
    const wristL = new Vector3(-0.012, 0.11, -0.028).applyQuaternion(basis);
    const wristR = new Vector3(0.004, -0.0, 0.04).applyQuaternion(basis);
    const arm = (wrist: Vector3, shoulder: Vector3) => {
      const sh = rel(shoulder);
      return { wrist, elbow: wrist.clone().lerp(sh, 0.5), cuff: wrist.clone().lerp(sh, 0.72), shoulder: sh };
    };
    return { basis, butt, gripEnd, hosel, head: rel(HEAD0), armL: arm(wristL, SHOULDER_L), armR: arm(wristR, SHOULDER_R) };
  }, []);

  return (
    <>
      {/* the club: grip, graphite shaft, ferrule, and a black driver head sitting square behind the ball */}
      <Rod a={g.gripEnd} b={g.butt} r0={0.0125} r1={0.0145}>
        <meshStandardMaterial color="#1c1c1e" roughness={0.75} />
      </Rod>
      <Rod a={g.hosel} b={g.gripEnd} r0={0.0048} r1={0.0068}>
        <meshStandardMaterial color="#34353a" roughness={0.32} metalness={0.55} />
      </Rod>
      <group position={g.head}>
        <mesh scale={[0.058, 0.028, 0.051]}>
          <sphereGeometry args={[1, 40, 24]} />
          <meshPhysicalMaterial color="#0d0d10" roughness={0.26} clearcoat={1} clearcoatRoughness={0.06} />
        </mesh>
        {/* the face: flat, brushed */}
        <mesh position={[0, -0.001, -0.046]}>
          <boxGeometry args={[0.094, 0.042, 0.008]} />
          <meshStandardMaterial color="#3a3b40" roughness={0.38} metalness={0.85} />
        </mesh>
        {/* sole */}
        <mesh position={[0, -0.02, 0.004]} scale={[0.052, 0.008, 0.044]}>
          <sphereGeometry args={[1, 24, 12]} />
          <meshStandardMaterial color="#8c8d92" roughness={0.3} metalness={0.9} />
        </mesh>
        {/* alignment mark on the crown */}
        <mesh position={[0, 0.0278, -0.03]} rotation-x={-0.12}>
          <boxGeometry args={[0.003, 0.0008, 0.014]} />
          <meshBasicMaterial color="#e9e4da" />
        </mesh>
      </group>
      <Rod a={g.hosel} b={g.hosel.clone().add(new Vector3(0.026, -0.006, 0.006))} r0={0.0062}>
        <meshStandardMaterial color="#0d0d10" roughness={0.3} />
      </Rod>

      {/* hands, in the grip's own frame: y up the shaft, x away from the golfer, z away from the target */}
      <group quaternion={g.basis}>
        {/* left hand, gloved, on top */}
        <mesh position={[0.002, 0.052, -0.012]} scale={[0.039, 0.052, 0.043]}>
          <sphereGeometry args={[1, 32, 20]} />
          <meshPhysicalMaterial color={GLOVE} roughness={0.78} sheen={0.7} sheenColor="#ffffff" sheenRoughness={0.6} />
        </mesh>
        <mesh position={[-0.012, 0.1, -0.028]} scale={[0.031, 0.04, 0.034]}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshPhysicalMaterial color={GLOVE} roughness={0.8} sheen={0.6} sheenColor="#ffffff" />
        </mesh>
        {/* the glove's wrist tab */}
        <mesh position={[-0.02, 0.105, -0.055]} rotation-x={0.4}>
          <boxGeometry args={[0.04, 0.026, 0.006]} />
          <meshStandardMaterial color="#d8d2c6" roughness={0.9} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={`lk${i}`} position={[0.028, 0.024 + i * 0.019, -0.03]}>
            <sphereGeometry args={[0.0115, 16, 12]} />
            <meshPhysicalMaterial color={GLOVE} roughness={0.8} sheen={0.6} sheenColor="#ffffff" />
          </mesh>
        ))}
        {/* right hand below it, bare */}
        <mesh position={[0.0, -0.046, 0.006]} scale={[0.041, 0.053, 0.045]}>
          <sphereGeometry args={[1, 32, 20]} />
          <meshPhysicalMaterial color={SKIN} roughness={0.52} sheen={0.3} sheenColor="#c98a62" />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={`rk${i}`} position={[0.03, -0.074 + i * 0.019, 0.026]}>
            <sphereGeometry args={[0.012, 16, 12]} />
            <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.3} sheenColor="#c98a62" />
          </mesh>
        ))}
        {/* right thumb along the top of the grip */}
        <mesh position={[-0.026, -0.016, -0.006]}>
          <capsuleGeometry args={[0.0115, 0.04, 8, 16]} />
          <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.3} sheenColor="#c98a62" />
        </mesh>
      </group>

      {/* arms: forearm, upper arm, the polo's short sleeve; rounded at the joints so no ends show */}
      {[g.armL, g.armR].map((arm, i) => (
        <group key={i}>
          <Rod a={arm.wrist} b={arm.elbow} r0={0.025} r1={0.037}>
            <meshPhysicalMaterial color={SKIN} roughness={0.62} sheen={0.25} sheenColor="#b07a58" />
          </Rod>
          <mesh position={arm.elbow}>
            <sphereGeometry args={[0.037, 20, 14]} />
            <meshPhysicalMaterial color={SKIN} roughness={0.62} sheen={0.25} sheenColor="#b07a58" />
          </mesh>
          <Rod a={arm.elbow} b={arm.shoulder} r0={0.037} r1={0.046}>
            <meshPhysicalMaterial color={SKIN} roughness={0.62} sheen={0.25} sheenColor="#b07a58" />
          </Rod>
          <Rod a={arm.cuff} b={arm.shoulder} r0={0.058} r1={0.066} open>
            <meshPhysicalMaterial color={POLO} roughness={0.85} sheen={0.5} sheenColor="#ffffff" side={DoubleSide} />
          </Rod>
        </group>
      ))}
    </>
  );
}

function TeeBox({ small }: { small: boolean }) {
  const size = small ? 512 : 1024;
  const [diff, nor] = useTexture([`/tex/grass_diff-${size}.webp`, `/tex/grass_nor-${size}.webp`]);
  const tex = useMemo(() => {
    const d = diff.clone();
    const n = nor.clone();
    for (const t of [d, n]) {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.repeat.set(10, 10);
      t.needsUpdate = true;
    }
    d.colorSpace = SRGBColorSpace;
    return { d, n };
  }, [diff, nor]);
  return (
    <group>
      {/* a mown tee box: finer and a little lighter than the fairway */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.003, BALL0.z]}>
        <planeGeometry args={[9, 9]} />
        <meshStandardMaterial map={tex.d} normalMap={tex.n} color="#b4b56a" roughness={0.9} />
      </mesh>
      {/* tee markers */}
      {[-2.4, 2.4].map((x) => (
        <mesh key={x} position={[x, 0.045, BALL0.z + 0.5]}>
          <sphereGeometry args={[0.05, 20, 14]} />
          <meshStandardMaterial color="#c9a25b" roughness={0.35} metalness={0.4} />
        </mesh>
      ))}
      {/* a broken tee from someone earlier */}
      <mesh position={[0.34, 0.006, BALL0.z + 0.22]} rotation={[Math.PI / 2, 0, 0.9]}>
        <cylinderGeometry args={[0.0045, 0.003, 0.03, 8]} />
        <meshStandardMaterial color="#efe6d2" roughness={0.6} />
      </mesh>
    </group>
  );
}

function Tee() {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    // knocked forward at impact, tumbling
    const k = range(DRIVE_BEATS.impact, DRIVE_BEATS.impact + 0.05, runtime.su / DRIVE);
    g.position.set(BALL0.x + 0.03 * k, 0.12 * k * (1 - k) * 4 * 0.5, BALL0.z - 0.45 * k);
    g.rotation.set(-k * 4.2, 0, k * 0.6);
  });
  return (
    <group ref={ref} position={[BALL0.x, 0, BALL0.z]}>
      <mesh position={[0, (TEE_TOP - 0.004) / 2 - 0.012, 0]}>
        <cylinderGeometry args={[0.0028, 0.0012, TEE_TOP + 0.02, 10]} />
        <meshStandardMaterial color="#f3ece0" roughness={0.55} />
      </mesh>
      <mesh position={[0, TEE_TOP - 0.004, 0]}>
        <cylinderGeometry args={[0.0085, 0.003, 0.009, 16, 1, true]} />
        <meshStandardMaterial color="#f3ece0" roughness={0.55} />
      </mesh>
    </group>
  );
}

const qSwing = new Quaternion();
const handsNow = new Vector3();

/** The golfer's chest and shoulders in a white polo: what the arms grow from at the bottom of the frame. */
function Torso() {
  const c = useMemo(() => PIVOT.clone().add(new Vector3(0.0, -0.12, 0)), []);
  return (
    <group position={c}>
      <mesh scale={[0.12, 0.25, 0.2]}>
        <sphereGeometry args={[1, 40, 24]} />
        <meshPhysicalMaterial color={POLO} roughness={0.85} sheen={0.5} sheenColor="#ffffff" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0.02, 0.14, side * 0.17]}>
          <sphereGeometry args={[0.075, 24, 16]} />
          <meshPhysicalMaterial color={POLO} roughness={0.85} sheen={0.5} sheenColor="#ffffff" />
        </mesh>
      ))}
    </group>
  );
}

export function Drive3D({ small }: { small: boolean }) {
  const root = useRef<Group>(null);
  const rig = useRef<Group>(null);
  const torso = useRef<Group>(null);
  useFrame(() => {
    const su = runtime.su;
    if (root.current) root.current.visible = su < DRIVE + 0.05;
    const r = rig.current;
    if (!r || su >= DRIVE) return;
    const t = su / DRIVE;
    const { a, w } = swingAt(t);
    handsAt(a, handsNow);
    r.position.copy(handsNow);
    r.quaternion.copy(qSwing.setFromAxisAngle(SWING_AXIS, a + w));
    // the hands leave the frame as the camera lifts off after the ball
    r.visible = t < 0.74;
    if (torso.current) torso.current.visible = t < 0.74;
  });
  return (
    <group ref={root} name="drive3d">
      <TeeBox small={small} />
      <Tee />
      <group ref={torso}>
        <Torso />
      </group>
      <group ref={rig} position={HANDS0}>
        <HandsAndClub />
      </group>
    </group>
  );
}
