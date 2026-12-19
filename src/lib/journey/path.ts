import { CatmullRomCurve3, Vector3 } from "three";
import { smoothstep } from "./layout";

/** Tunnel radius and the ball (metres). The floor is flattened to FLOOR × R. */
export const R = 1.8;
export const FLOOR = 0.84;
export const BALL_R = 0.13;

export type Frame = { p: Vector3; t: Vector3; up: Vector3; side: Vector3; /** 0 in the vertical shaft, 1 when level */ level: number };

/**
 * The tunnel's centre line: straight down out of the cup, a bend, then a gently winding
 * near-level run. Sampled every STEP metres into a table so per-frame lookups are cheap.
 */
const STEP = 0.1;

export class TunnelPath {
  readonly length: number;
  private readonly table: Frame[];

  constructor(length: number) {
    const pts = [
      new Vector3(0, 0, 0),
      new Vector3(0, -3, 0),
      new Vector3(0, -6, -0.5),
      new Vector3(0, -8.2, -3.4),
      new Vector3(0, -8.9, -8),
    ];
    let z = -8;
    let k = 0;
    // control points every 7 m; the wobble is small enough that the chase cam always sees ahead
    while (-z < length + 30) {
      z -= 7;
      k++;
      const settle = Math.min(1, k / 3);
      pts.push(new Vector3(2.6 * Math.sin(k * 0.55) * settle, -8.9 + 0.5 * Math.sin(k * 0.33) * settle, z));
    }
    const curve = new CatmullRomCurve3(pts, false, "centripetal");
    curve.arcLengthDivisions = Math.ceil(curve.getLength() * 3);
    const total = curve.getLength();
    this.length = length;

    const n = Math.ceil(length / STEP) + 2;
    const table: Frame[] = [];
    const down = new Vector3(0, 0, -1);
    const worldUp = new Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const u = Math.min(1, (i * STEP) / total);
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      const level = smoothstep(0.25, 0.97, 1 - Math.abs(t.y));
      // "up" turns from the shaft's forward wall to the sky as the shaft bends level
      const ref = down.clone().lerp(worldUp, level).normalize();
      const up = ref.sub(t.clone().multiplyScalar(t.dot(ref))).normalize();
      const side = new Vector3().crossVectors(t, up).normalize();
      table.push({ p, t, up, side, level });
    }
    this.table = table;
  }

  /** Interpolated frame at s metres. `out` is reused to avoid allocations in the render loop. */
  frame(s: number, out: Frame = blankFrame()): Frame {
    const x = Math.min(Math.max(s / STEP, 0), this.table.length - 1.001);
    const i = Math.floor(x);
    const f = x - i;
    const a = this.table[i];
    const b = this.table[i + 1];
    out.p.lerpVectors(a.p, b.p, f);
    out.t.lerpVectors(a.t, b.t, f).normalize();
    out.up.lerpVectors(a.up, b.up, f).normalize();
    out.side.lerpVectors(a.side, b.side, f).normalize();
    out.level = a.level + (b.level - a.level) * f;
    return out;
  }

  /** Ball centre: rides the floor once level, falls down the middle of the shaft. */
  ball(s: number, out = new Vector3(), f = blankFrame()) {
    this.frame(s, f);
    return out.copy(f.p).addScaledVector(f.up, -(R * FLOOR - BALL_R) * f.level);
  }
}

export const blankFrame = (): Frame => ({
  p: new Vector3(),
  t: new Vector3(),
  up: new Vector3(),
  side: new Vector3(),
  level: 0,
});
