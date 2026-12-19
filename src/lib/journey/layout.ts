import type { Memory } from "@/lib/types";

/**
 * The journey's scroll layout, in "units" of one large viewport height (lvh). BRIEF.md §5:
 * the intro is fixed, the tunnel grows with the number of memories.
 *
 *   0 ── drive ── DRIVE ── sky ── HANDOFF_START ── handoff ── TUNNEL_START ── tunnel ── TUNNEL_END
 *   then the letter scrolls over the final chamber (its own DOM height).
 */
export const DRIVE = 4; // the golf drive: the video on phones, the 3D swing on desktop
export const SKY = 2.2; // the ball climbs through clouds that spell the title
export const HANDOFF = 2.6; // sky → course → ball into the cup
export const HANDOFF_START = DRIVE + SKY;
export const TUNNEL_START = HANDOFF_START + HANDOFF;

/** Tunnel geometry in metres. */
export const NICHE_SPACING = 5.5;
export const CHAMBER_SPACING = 7; // extra room taken by a side chamber
export const SHAFT = 9; // the drop from the cup into the horizontal tunnel
export const FIRST_NICHE = SHAFT + 5;
export const MIN_NICHES = 6;
export const CHAMBER_EVERY = 5;
export const ARRIVAL = 13; // last niche → ball at rest in the final chamber
export const DOME = 9; // ball at rest → end wall of the final chamber

/** Scroll units per metre of tunnel: one niche per 2.2 lvh. BRIEF.md said 120 vh per memory; Ian found that too fast (19 Dec). */
export const UNITS_PER_METRE = 2.2 / NICHE_SPACING;

export type NicheSlot = {
  kind: "niche";
  /** position along the tunnel (m) */
  s: number;
  /** +1 right wall, -1 left wall */
  side: 1 | -1;
  /** index into memories, or null for an empty niche waiting for a memory */
  memory: number | null;
  /** niche number along the tunnel (0-based) */
  n: number;
};

export type ChamberSlot = {
  kind: "chamber";
  s: number;
  side: 1 | -1;
  /** a video memory that plays large here, or null */
  video: number | null;
  /** photo cluster when there is no video */
  cluster: number[];
  n: number;
};

export type Layout = {
  niches: NicheSlot[];
  chambers: ChamberSlot[];
  /** where the ball comes to rest (m) */
  restS: number;
  /** total tunnel length including the dome (m) */
  length: number;
  /** scroll units */
  tunnelUnits: number;
  tunnelEnd: number;
};

/**
 * Memories fill wall niches in order; a side chamber after every 5 niches takes the next video,
 * and is left out when there is no video for it
 * (BRIEF.md §8). Fewer than 6 memories → the rest are carved, waiting niches; one waiting niche is
 * always left at the end so there's somewhere for the next memory to go.
 */
export function computeLayout(memories: Pick<Memory, "type">[]): Layout {
  const niches: NicheSlot[] = [];
  const chambers: ChamberSlot[] = [];

  const queue = memories.map((_, i) => i);
  const wall: (number | null)[] = [];
  const chamberVideos: { after: number; video: number | null }[] = [];

  // Walk the memories, pulling the next video into each chamber slot
  while (queue.length) {
    if (wall.length > 0 && wall.length % CHAMBER_EVERY === 0 && chamberVideos.length < wall.length / CHAMBER_EVERY) {
      const vi = queue.findIndex((i) => memories[i].type === "video");
      // Ian (19 Dec): a chamber holds a video or nothing; no photo-cluster stand-ins
      if (vi >= 0) chamberVideos.push({ after: wall.length, video: queue.splice(vi, 1)[0] });
      else chamberVideos.push({ after: -1, video: null }); // marks this slot as passed
      continue;
    }
    wall.push(queue.shift()!);
  }
  while (wall.length < MIN_NICHES) wall.push(null);
  wall.push(null); // the waiting niche

  let s = FIRST_NICHE;
  let side: 1 | -1 = 1;
  let n = 0;
  for (let i = 0; i < wall.length; i++) {
    const chamber = chamberVideos.find((c) => c.after === i && i < wall.length - 1);
    if (chamber) {
      s += CHAMBER_SPACING / 2;
      const prev = wall.slice(Math.max(0, i - 3), i).filter((x): x is number => x !== null);
      chambers.push({ kind: "chamber", s, side, video: chamber.video, cluster: chamber.video === null ? prev : [], n: n++ });
      s += CHAMBER_SPACING / 2 + NICHE_SPACING * 0.4;
      side = side === 1 ? -1 : 1;
    }
    niches.push({ kind: "niche", s, side, memory: wall[i], n: n++ });
    side = side === 1 ? -1 : 1;
    s += NICHE_SPACING;
  }

  const restS = s - NICHE_SPACING + ARRIVAL;
  const length = restS + DOME;
  const tunnelUnits = restS * UNITS_PER_METRE;
  return { niches, chambers, restS, length, tunnelUnits, tunnelEnd: TUNNEL_START + tunnelUnits };
}

/** Scroll units → metres along the tunnel (clamped to the ball's rest point). */
export const unitsToS = (u: number, layout: Layout) =>
  Math.min(layout.restS, Math.max(0, (u - TUNNEL_START) / UNITS_PER_METRE));

export const sToUnits = (s: number) => TUNNEL_START + s * UNITS_PER_METRE;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0→1 over [a,b] */
export const range = (a: number, b: number, x: number) => clamp01((x - a) / (b - a));
