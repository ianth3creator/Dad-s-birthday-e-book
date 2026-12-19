import { Vector3 } from "three";
import { range, smoothstep } from "./layout";

/**
 * Beat 2 as pure functions of t ∈ [0,1] (the handoff's share of scroll). Deterministic, so scrolling
 * back replays it exactly in reverse. The ball path is a hand-tuned "physics" curve: a falling arc,
 * one bounce (restitution ≈ 0.35), a decelerating roll and the drop.
 *
 *   0.00–0.13  hold on the sky while the video fades into it
 *   0.13–0.42  camera tilts down; the ball falls into view and lands
 *   0.42–0.53  one bounce
 *   0.53–0.86  the roll, slowing, toward the cup
 *   0.86–0.90  it drops in
 *   0.90–1.00  the camera follows it into the cup (the screen closes to dark)
 */
export const HANDOFF_BEATS = { fade: 0.13, land: 0.42, bounce: 0.53, roll: 0.86, drop: 0.9 };

const R = 0.085;
const A = new Vector3(0.55, R, 6.4); // landing
const B = new Vector3(0.38, R, 4.9); // after the bounce
const C = new Vector3(0.09, R, 0.02); // the cup's edge, beside the flagstick
const START = new Vector3(2.2, 13, 16);

export function ballAt(t: number, out = new Vector3()) {
  const { fade, land, bounce, roll, drop } = HANDOFF_BEATS;
  if (t < land) {
    const k = range(fade - 0.04, land, t);
    out.lerpVectors(START, A, k);
    out.y = R + (START.y - R) * (1 - k * k); // falling from the top of its arc
    return out;
  }
  if (t < bounce) {
    const k = range(land, bounce, t);
    out.lerpVectors(A, B, k);
    out.y = R + 0.5 * 4 * k * (1 - k);
    return out;
  }
  if (t < roll) {
    const k = range(bounce, roll, t);
    out.lerpVectors(B, C, k * (1.7 - 0.7 * k)); // slowing, but still rolling as it reaches the cup
    return out;
  }
  const k = range(roll, drop, t);
  out.copy(C);
  out.x -= 0.09 * smoothstep(0, 0.4, k);
  out.y = R - 0.5 * k * k;
  return out;
}

const K0 = new Vector3(1.4, 1.7, 14);
const L0 = new Vector3(1.2, 1.7 + 0.82 * 9, 14 - 9); // pitched up ~38°
const K1 = new Vector3(1.5, 1.35, 11.2);
const ABOVE = new Vector3(0.28, 1.05, 1.05);
const INSIDE = new Vector3(0.04, 0.06, 0.05);

const tmpBall = new Vector3();
const chase = new Vector3();
const chaseLook = new Vector3();

export function cameraAt(t: number, pos: Vector3, look: Vector3) {
  const { fade, land, roll, drop } = HANDOFF_BEATS;
  const ball = ballAt(t, tmpBall);
  chase.copy(ball).add(new Vector3(0.5, 0.62, 2.1));
  chaseLook.copy(ball).add(new Vector3(-0.04, 0.02, -1.3));

  pos.copy(K0);
  look.copy(L0);
  const tilt = smoothstep(fade, land + 0.02, t);
  pos.lerp(K1, tilt);
  look.lerp(new Vector3(A.x, 0.2, A.z), tilt);
  const follow = smoothstep(land - 0.08, land + 0.1, t);
  pos.lerp(chase, follow);
  look.lerp(chaseLook, follow);
  const over = smoothstep(roll - 0.06, drop + 0.02, t);
  pos.lerp(ABOVE, over);
  look.lerp(new Vector3(0, -0.2, 0), over);
  const dive = smoothstep(drop, 1, t);
  pos.lerp(INSIDE, dive);
  look.lerp(new Vector3(0, -2, -0.02), dive);
}
