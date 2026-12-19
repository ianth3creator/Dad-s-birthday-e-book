import { Quaternion, Vector3 } from "three";
import { lerp, range, smoothstep } from "./layout";
import { SKY_BALL0, SKY_CAM0, SKY_LOOK0 } from "./sky";

/**
 * The desktop drive (Beat 1 on landscape screens): the golfer's own view. Pure functions of t ∈ [0,1]
 * (the drive's share of scroll), so scrolling back plays the swing backwards.
 *
 * World: the tee is 262 m behind the green (the green's cup is the origin), the target is −z. The golfer
 * is right-handed, so he faces +x with the target on his left: looking down, the target is screen-left.
 *
 *   0.00–0.14  looking down the fairway into the sunrise
 *   0.14–0.30  the head turns down to the ball; gloved hands on the grip
 *   0.34–0.56  backswing (the club leaves the frame up and to the right)
 *   0.56–0.62  downswing, accelerating; impact at 0.62
 *   0.62–0.72  follow-through; the head stays down a moment, then turns to watch
 *   0.66–1.00  the camera lifts off and chases the ball up into the sky beat
 */
export const DRIVE_BEATS = { turn: 0.14, address: 0.3, back: 0.34, top: 0.56, impact: 0.62, finish: 0.72 };

export const DRIVE_BALL_R = 0.024;
export const TEE_TOP = 0.034;
export const BALL0 = new Vector3(0, TEE_TOP + DRIVE_BALL_R, 262);

/** the golfer's feet (centre of the stance) */
const G = new Vector3(-0.64, 0, 262.1);
const at = (x: number, y: number, z: number) => G.clone().add(new Vector3(x, y, z));
export const EYE = at(0.15, 1.52, 0.1);
export const PIVOT = at(0.04, 1.3, 0.02);
export const HANDS0 = at(0.32, 0.84, -0.06);
/** where the shaft meets the head, and the head's centre (behind the ball, face square to the target) */
export const HOSEL0 = new Vector3(-0.056, 0.04, 262.066);
export const HEAD0 = new Vector3(0.0, 0.031, 262.088);
/** shoulders: the forearms run from the hands toward these */
export const SHOULDER_L = at(0.08, 1.26, -0.2);
export const SHOULDER_R = at(0.12, 1.12, 0.16);

/**
 * The swing plane holds the target line and the line from the shoulders to the ball. Rotating about its
 * normal by a positive angle moves the hands toward the target.
 */
export const SWING_AXIS = new Vector3(0, 0, 1).cross(BALL0.clone().sub(PIVOT)).normalize();

const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/** Arm rotation (about the shoulders) and wrist hinge (about the hands), radians. */
export function swingAt(t: number) {
  const { back, top, impact, finish, address } = DRIVE_BEATS;
  let a = 0;
  let w = 0;
  if (t < back) {
    // a small waggle at address
    const k = range(address, back, t);
    a = -0.05 * Math.sin(k * Math.PI);
  } else if (t < top) {
    const k = easeInOut(range(back, top, t));
    a = -2.3 * k;
    w = 1.45 * smoothstep(0.25, 1, k);
  } else if (t < impact) {
    const k = range(top, impact, t);
    a = -2.3 * (1 - k * k); // accelerating into the ball
    w = 1.45 * (1 - k * k * k * k); // the wrists hold their angle and release late
  } else {
    const k = range(impact, finish, t);
    const e = 1 - (1 - k) * (1 - k);
    a = 2.5 * e;
    w = 0.9 * e;
  }
  return { a, w };
}

const qa = new Quaternion();
const tmp = new Vector3();
/** The hands' position for an arm angle. */
export function handsAt(a: number, out = new Vector3()) {
  qa.setFromAxisAngle(SWING_AXIS, a);
  return out.copy(HANDS0).sub(PIVOT).applyQuaternion(qa).add(PIVOT);
}

/** The ball: on the tee, then a launch that is fastest off the face, climbing into the sky beat. */
export function driveBall(t: number, out = new Vector3()) {
  const k = range(DRIVE_BEATS.impact, 1, t);
  if (k <= 0) return out.copy(BALL0);
  const s = Math.pow(k, 0.72);
  out.x = lerp(BALL0.x, SKY_BALL0.x, s);
  out.z = lerp(BALL0.z, SKY_BALL0.z, s);
  out.y = lerp(BALL0.y, SKY_BALL0.y, 1 - Math.pow(1 - s, 1.7));
  return out;
}

const FAIRWAY_LOOK = new Vector3(-2.5, 2.2, 100);
const ADDRESS_LOOK = BALL0.clone().lerp(HANDS0, 0.34);
const UP_Y = new Vector3(0, 1, 0);
const UP_X = new Vector3(1, 0, 0);
const look2 = new Vector3();

/** The golfer's eyes, then the chase camera; up is +x while looking down so the target sits screen-left. */
export function driveCamera(t: number, ball: Vector3, pos: Vector3, look: Vector3, up: Vector3) {
  const { turn, address, impact } = DRIVE_BEATS;
  const down = easeInOut(range(turn, address, t));
  pos.copy(EYE);
  look.copy(FAIRWAY_LOOK).lerp(ADDRESS_LOOK, down);
  up.copy(UP_Y).lerp(UP_X, down);

  // after impact: the head stays down a beat, then turns to watch the ball go
  const watch = smoothstep(impact + 0.025, impact + 0.085, t);
  look2.copy(ball).add(tmp.set(0, 0.3, -20).multiplyScalar(smoothstep(0.66, 1, t)));
  look.lerp(look2, watch);
  up.lerp(UP_Y, watch);

  // then the camera lifts off and chases it, arriving exactly at the sky beat's first pose
  const fly = smoothstep(0.66, 1, t);
  pos.lerp(tmp.copy(ball).add(SKY_CAM0).sub(SKY_BALL0), fly * fly);
  if (t >= 1) {
    pos.copy(SKY_CAM0);
    look.copy(SKY_LOOK0);
  }
  up.normalize();
}
