import { Vector3 } from "three";
import { smoothstep } from "./layout";

/**
 * The sky beat, as pure functions of t ∈ [0,1] (its share of scroll), so scrolling back replays it.
 * After the strike the ball climbs into the sunrise; clouds ahead spell the title. The camera
 * chases the ball, slows while the words are readable, the ball punches a hole through them and
 * the camera follows it into the cloud (a warm white-out covers the cut to the green).
 *
 *   0.00–0.30  climbing, the words come into view
 *   0.30–0.62  reading: the camera drifts while the ball flies on toward the words
 *   ~0.66      the ball punches through ("Birthday," on phones, the middle of the line on desktop)
 *   0.62–0.90  the camera follows it in; white-out from 0.79
 */
export const SKY_H = 55;
export const SKY_Z = -40;
/** the lettering's centre: lifted above the flight so the camera looks up at it, clear of the low sun */
export const SKY_TEXT_Y = SKY_H + 12;
/** the middle of the lettering (the ball aims here) */
export const SKY_AIM = new Vector3(0, SKY_TEXT_Y, SKY_Z);
/** the ball's size up here: big enough to follow against the sky */
export const SKY_BALL_R = 0.3;
export const SKY_WHITE = [0.79, 0.9] as const;

type Key = readonly [number, number];

/** Monotone cubic through keys (Fritsch–Carlson): smooth, and it never overshoots between keys. */
function spline(keys: readonly Key[]) {
  const n = keys.length;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const k = 3 / Math.sqrt(h);
      m[i] = k * a * d[i];
      m[i + 1] = k * b * d[i];
    }
  }
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0];
    const s = (t - keys[i][0]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * keys[i][1] +
      (s3 - 2 * s2 + s) * h * m[i] +
      (-2 * s3 + 3 * s2) * keys[i + 1][1] +
      (s3 - s2) * h * m[i + 1]
    );
  };
}

const Z = SKY_Z;
const H = SKY_H;
const camZ = spline([[0, Z + 150], [0.3, Z + 62], [0.62, Z + 46], [0.8, Z + 12], [0.9, Z - 8], [1, Z - 14]]);
const camY = spline([[0, H - 2.6], [0.3, H + 3.2], [0.62, H + 6.2], [0.86, H + 12], [1, H + 12.4]]);
const camX = spline([[0, 2.2], [0.4, 0.5], [0.85, 0], [1, 0]]);
const ballZ = spline([[0, Z + 144], [0.3, Z + 47], [0.62, Z + 6], [0.7, Z - 16], [0.85, Z - 70], [1, Z - 90]]);
const ballY = spline([[0, H - 1.7], [0.3, H + 4.6], [0.62, H + 10.6], [0.7, H + 12.2], [1, H + 13]]);

export function skyBall(t: number, out = new Vector3()) {
  return out.set(0, ballY(t), ballZ(t));
}

const ahead = new Vector3();
export function skyAt(t: number, cam: Vector3, look: Vector3, ball: Vector3) {
  skyBall(t, ball);
  cam.set(camX(t), camY(t), camZ(t));
  // first the ball, then the words, then straight on into the cloud
  look.copy(ball).add(ahead.set(0, 0.3, -20));
  look.lerp(SKY_AIM, smoothstep(0.05, 0.3, t));
  look.lerp(ahead.set(cam.x, cam.y + 0.4, cam.z - 30), smoothstep(0.74, 0.84, t));
}

/** How far the ball has opened the lettering, 0→1, as it passes through. */
export const skyPart = (t: number) => smoothstep(Z + 3, Z - 9, ballZ(t));
export const skyWhite = (t: number) => smoothstep(SKY_WHITE[0], SKY_WHITE[1], t);

/** Where the sky beat starts: the desktop drive ends exactly here. */
export const SKY_CAM0 = new Vector3();
export const SKY_LOOK0 = new Vector3();
export const SKY_BALL0 = new Vector3();
skyAt(0, SKY_CAM0, SKY_LOOK0, SKY_BALL0);
