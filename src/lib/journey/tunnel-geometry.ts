import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import type { Layout } from "./layout";
import { smoothstep } from "./layout";
import { FLOOR, R, TunnelPath, blankFrame } from "./path";

/* ---------- small deterministic noise ---------- */
function hash(x: number, y: number, z: number) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), l(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    l(l(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), l(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}
const fbm = (x: number, y: number, z: number) =>
  noise3(x, y, z) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.15;

/* ---------- niche geometry shared with the memory frames ---------- */
export const NICHE_Y = 0.12; // frame centre height above the tunnel centre line
export const NICHE_DEPTH = 0.34;
export const ALCOVE_DEPTH = 3.4;

/** Frame size (m) for a memory of the given pixel size. */
export function frameSize(w: number, h: number) {
  const a = w / h;
  if (a >= 1) return { w: 1.36, h: Math.max(0.7, 1.36 / a) };
  return { w: Math.max(0.62, 1.16 * a), h: 1.16 };
}

type Cut = { s: number; side: 1 | -1; halfW: number; y0: number; y1: number; depth: number; soft: number };

const softBox = (x: number, a: number, b: number, soft: number) => smoothstep(a - soft, a + soft * 0.2, x) * (1 - smoothstep(b - soft * 0.2, b + soft, x));

/** Radius multiplier for the final chamber: the tunnel opens up, then closes in a dome. */
export function chamberScale(s: number, layout: Layout) {
  const open = smoothstep(layout.restS - 11, layout.restS - 1, s);
  const close = smoothstep(layout.length - 7, layout.length, s);
  return 1 + 1.35 * open - 0.55 * close;
}

export type TunnelChunk = { geometry: BufferGeometry; s0: number; s1: number };

const RING = 0.15; // metres between rings
const SEG = 64; // vertices around

/**
 * Builds the tunnel as one continuous grid (so normals match across chunk seams), then splits it
 * into ~24 m chunks that three.js frustum-culls on its own.
 *
 * Attributes: position, normal, uv (u along / v around, for the normal map), color (strata tint),
 * aFloor (0 wall → 1 floor, blends the sand texture in the shader).
 */
export function buildTunnel(path: TunnelPath, layout: Layout, sizes: Map<number, { w: number; h: number }>): TunnelChunk[] {
  const cuts: Cut[] = [];
  for (const n of layout.niches) {
    const size = n.memory !== null ? sizes.get(n.memory) ?? { w: 0.8, h: 1 } : { w: 0.78, h: 0.98 };
    cuts.push({
      s: n.s,
      side: n.side,
      halfW: size.w / 2 + 0.2,
      y0: NICHE_Y - size.h / 2 - 0.22,
      y1: NICHE_Y + size.h / 2 + 0.2,
      depth: NICHE_DEPTH,
      soft: 0.12,
    });
  }
  for (const c of layout.chambers) {
    cuts.push({ s: c.s, side: c.side, halfW: 1.45, y0: -R * FLOOR + 0.05, y1: 1.15, depth: ALCOVE_DEPTH, soft: 0.45 });
  }
  cuts.sort((a, b) => a.s - b.s);

  const rings = Math.ceil(layout.length / RING) + 1;
  const count = rings * (SEG + 1);
  const pos = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const col = new Float32Array(count * 3);
  const floor = new Float32Array(count);
  const f = blankFrame();

  for (let i = 0; i < rings; i++) {
    const s = Math.min(i * RING, layout.length);
    path.frame(s, f);
    const m = chamberScale(s, layout);
    const near = cuts.filter((c) => Math.abs(c.s - s) < c.halfW + c.soft + 0.2);
    // walls get smoother in the final chamber
    const rough = 1 - 0.65 * smoothstep(layout.restS - 8, layout.restS, s);
    // vertical shaft: start narrow like the cup, widen as it drops
    const shaft = smoothstep(0, 4, s);
    for (let j = 0; j <= SEG; j++) {
      const th = (j / SEG) * Math.PI * 2;
      const cy = Math.cos(th);
      const sx = Math.sin(th);
      const down = Math.max(0, -cy);
      let r = R * (1 - (1 - FLOOR) * down * down) * (0.35 + 0.65 * shaft);
      // lumpy walls, quieter on the floor so the ball rides smoothly
      const wx = f.p.x + f.up.x * cy * R + f.side.x * sx * R;
      const wy = f.p.y + f.up.y * cy * R + f.side.y * sx * R;
      const wz = f.p.z + f.up.z * cy * R + f.side.z * sx * R;
      const n = fbm(wx * 0.9, wy * 0.9, wz * 0.9) - 0.5;
      r += n * (0.24 - 0.2 * down) * rough;

      let a = cy * r; // along up
      let b = sx * r; // along side
      a = a < 0 ? Math.max(a * m, -R * FLOOR - n * 0.02) : a * m;
      b *= m;

      for (const c of near) {
        if (b * c.side <= 0) continue;
        const mask = softBox(s - c.s, -c.halfW, c.halfW, c.soft) * softBox(a, c.y0, c.y1, c.soft);
        if (mask <= 0) continue;
        const back = R + c.depth;
        const cur = b * c.side;
        b = c.side * Math.max(cur, cur + (back - cur) * mask);
      }

      const k = i * (SEG + 1) + j;
      pos[k * 3] = f.p.x + f.up.x * a + f.side.x * b;
      pos[k * 3 + 1] = f.p.y + f.up.y * a + f.side.y * b;
      pos[k * 3 + 2] = f.p.z + f.up.z * a + f.side.z * b;
      uv[k * 2] = s / 2.4;
      uv[k * 2 + 1] = (j / SEG) * ((Math.PI * 2 * R) / 2.4);

      // strata: bands by depth, warped by noise; pale sand near the floor
      const band = fbm(wx * 0.15, wy * 1.6 + n * 1.8, wz * 0.15);
      const t = smoothstep(0.3, 0.7, band);
      const lightness = 0.62 + 0.5 * t + 0.25 * smoothstep(layout.restS - 10, layout.restS, s);
      col[k * 3] = Math.min(1.25, 0.9 * lightness);
      col[k * 3 + 1] = Math.min(1.2, 0.84 * lightness);
      col[k * 3 + 2] = Math.min(1.1, 0.76 * lightness);
      floor[k] = smoothstep(0.55, 0.85, down);
    }
  }

  // normals from the grid (central differences), pointing into the tunnel
  const nor = new Float32Array(count * 3);
  const P = (i: number, j: number, out: Vector3) => {
    i = Math.max(0, Math.min(rings - 1, i));
    j = ((j % SEG) + SEG) % SEG;
    const k = i * (SEG + 1) + j;
    return out.set(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  };
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3(), nn = new Vector3();
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j <= SEG; j++) {
      P(i + 1, j, a).sub(P(i - 1, j, b)); // along
      P(i, j + 1, c).sub(P(i, j - 1, d)); // around
      nn.crossVectors(c, a).normalize();
      const k = i * (SEG + 1) + j;
      nor[k * 3] = nn.x;
      nor[k * 3 + 1] = nn.y;
      nor[k * 3 + 2] = nn.z;
    }
  }
  // make sure they point inward (toward the centre line), and wind triangles to match
  let flipped = false;
  {
    const mid = Math.floor(rings / 2) * (SEG + 1) + SEG / 4;
    path.frame(Math.floor(rings / 2) * RING, f);
    const toCentre = new Vector3(f.p.x - pos[mid * 3], f.p.y - pos[mid * 3 + 1], f.p.z - pos[mid * 3 + 2]);
    const n0 = new Vector3(nor[mid * 3], nor[mid * 3 + 1], nor[mid * 3 + 2]);
    if (n0.dot(toCentre) < 0) {
      flipped = true;
      for (let k = 0; k < nor.length; k++) nor[k] = -nor[k];
    }
  }

  // split into chunks
  const CHUNK = Math.round(24 / RING);
  const chunks: TunnelChunk[] = [];
  for (let r0 = 0; r0 < rings - 1; r0 += CHUNK) {
    const r1 = Math.min(rings - 1, r0 + CHUNK);
    const nr = r1 - r0 + 1;
    const v0 = r0 * (SEG + 1);
    const vc = nr * (SEG + 1);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos.slice(v0 * 3, (v0 + vc) * 3), 3));
    g.setAttribute("normal", new BufferAttribute(nor.slice(v0 * 3, (v0 + vc) * 3), 3));
    g.setAttribute("uv", new BufferAttribute(uv.slice(v0 * 2, (v0 + vc) * 2), 2));
    g.setAttribute("color", new BufferAttribute(col.slice(v0 * 3, (v0 + vc) * 3), 3));
    g.setAttribute("aFloor", new BufferAttribute(floor.slice(v0, v0 + vc), 1));
    const idx: number[] = [];
    for (let i = 0; i < nr - 1; i++) {
      for (let j = 0; j < SEG; j++) {
        const p0 = i * (SEG + 1) + j;
        const p1 = p0 + 1;
        const p2 = p0 + SEG + 1;
        const p3 = p2 + 1;
        if (flipped) idx.push(p0, p2, p1, p1, p2, p3);
        else idx.push(p0, p1, p2, p1, p3, p2);
      }
    }
    g.setIndex(idx);
    g.computeBoundingSphere();
    chunks.push({ geometry: g, s0: r0 * RING, s1: r1 * RING });
  }
  chunks.push({ geometry: endWall(path, layout, pos, rings, flipped), s0: layout.length - 1, s1: layout.length });
  return chunks;
}

/** The final chamber's back wall: a gently concave, lumpy disc closing the last ring. */
function endWall(path: TunnelPath, layout: Layout, pos: Float32Array, rings: number, flipped: boolean) {
  const f = path.frame(layout.length);
  const last = (rings - 1) * (SEG + 1);
  const LAYERS = 10;
  const v: number[] = [];
  const nrm: number[] = [];
  const uvs: number[] = [];
  const col: number[] = [];
  const fl: number[] = [];
  const centre = f.p.clone().addScaledVector(f.t, 0.9);
  for (let l = 0; l <= LAYERS; l++) {
    const k = l / LAYERS; // 0 at the rim, 1 at the centre
    for (let j = 0; j <= SEG; j++) {
      const q = last + j;
      const rim = new Vector3(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]);
      const p = rim.clone().lerp(centre, k);
      // bulge back (concave from inside) and add a little lumpiness
      p.addScaledVector(f.t, Math.sin(k * Math.PI * 0.5) * 0.9 * (1 - k) + (fbm(p.x, p.y, p.z) - 0.5) * 0.15);
      v.push(p.x, p.y, p.z);
      nrm.push(-f.t.x, -f.t.y, -f.t.z);
      uvs.push(p.x / 2.4, p.y / 2.4);
      col.push(1.02, 0.95, 0.85);
      const a = p.clone().sub(f.p).dot(f.up);
      fl.push(smoothstep(-R * FLOOR + 0.25, -R * FLOOR, a));
    }
  }
  const idx: number[] = [];
  for (let l = 0; l < LAYERS; l++)
    for (let j = 0; j < SEG; j++) {
      const p0 = l * (SEG + 1) + j;
      const p1 = p0 + 1;
      const p2 = p0 + SEG + 1;
      const p3 = p2 + 1;
      if (flipped) idx.push(p0, p2, p1, p1, p2, p3);
      else idx.push(p0, p1, p2, p1, p3, p2);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(v), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  g.setAttribute("aFloor", new BufferAttribute(new Float32Array(fl), 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Where a niche's frame sits: centre, facing direction (into the tunnel), and the tunnel's up. */
export function nicheTransform(path: TunnelPath, s: number, side: 1 | -1, depth = NICHE_DEPTH) {
  const f = path.frame(s);
  const back = R + depth - 0.04;
  const centre = f.p.clone().addScaledVector(f.up, NICHE_Y).addScaledVector(f.side, back * side);
  const facing = f.side.clone().multiplyScalar(-side);
  return { centre, facing, up: f.up.clone(), along: f.t.clone() };
}
