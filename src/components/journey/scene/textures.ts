"use client";

import { CanvasTexture, LinearFilter, SRGBColorSpace, Texture, TextureLoader, VideoTexture } from "three";

/** Shared texture caches for the 3D memories. */
const loader = new TextureLoader();
loader.setCrossOrigin("anonymous");
const cache = new Map<string, Promise<Texture | null>>();

export function loadTexture(url: string): Promise<Texture | null> {
  if (!url) return Promise.resolve(null);
  let p = cache.get(url);
  if (!p) {
    p = loader
      .loadAsync(url)
      .then((t) => {
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      })
      .catch(() => null); // a failed memory shows its quiet placeholder, never a broken texture
    cache.set(url, p);
  }
  return p;
}

/** One video decoding at a time on phones (BRIEF.md §9). */
let active: HTMLVideoElement | null = null;
export function videoTexture(url: string) {
  const v = document.createElement("video");
  v.src = url;
  v.crossOrigin = "anonymous";
  v.muted = true;
  v.loop = true;
  v.playsInline = true;
  v.preload = "metadata";
  const tex = new VideoTexture(v);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  return {
    tex,
    video: v,
    play() {
      if (active && active !== v) active.pause();
      active = v;
      void v.play().catch(() => {});
    },
    pause() {
      v.pause();
      if (active === v) active = null;
    },
    dispose() {
      v.pause();
      v.removeAttribute("src");
      v.load();
      tex.dispose();
    },
  };
}

/* ---------- engraved plaques ---------- */
let fontFamily: string | null = null;
let fontSans: string | null = null;
async function fonts() {
  if (fontFamily) return;
  const cs = getComputedStyle(document.documentElement);
  fontFamily = cs.getPropertyValue("--font-instrument").trim() || "Georgia, serif";
  fontSans = cs.getPropertyValue("--font-hanken").trim() || "system-ui, sans-serif";
  try {
    await Promise.all([document.fonts.load(`64px ${fontFamily}`), document.fonts.load(`600 30px ${fontSans}`)]);
  } catch {
    // fall back to whatever is available
  }
}

/**
 * A small aged-brass plate with the caption engraved (dark cut + a highlight along the lower edge).
 * The caption is drawn exactly as written; long captions shrink to fit.
 */
export async function plaqueTexture(caption: string, meta?: string, quiet = false) {
  await fonts();
  const W = 1024;
  const H = 240;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  // brushed brass
  const grd = g.createLinearGradient(0, 0, W, H);
  if (quiet) {
    grd.addColorStop(0, "#5a4532");
    grd.addColorStop(1, "#3f2f21");
  } else {
    grd.addColorStop(0, "#b8935a");
    grd.addColorStop(0.45, "#d4b27a");
    grd.addColorStop(1, "#9c7843");
  }
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.08;
  for (let y = 0; y < H; y += 2) {
    g.fillStyle = y % 4 ? "#fff" : "#000";
    g.fillRect(0, y, W, 1);
  }
  g.globalAlpha = 1;
  // bevel
  g.strokeStyle = "rgba(255,240,210,0.45)";
  g.lineWidth = 4;
  g.strokeRect(6, 6, W - 12, H - 12);
  g.strokeStyle = "rgba(40,25,10,0.35)";
  g.strokeRect(14, 14, W - 28, H - 28);

  const engrave = (text: string, font: string, y: number, color: string) => {
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(255,236,200,0.55)";
    g.fillText(text, W / 2, y + 2);
    g.fillStyle = color;
    g.fillText(text, W / 2, y);
  };

  let size = 84;
  g.font = `${size}px ${fontFamily}`;
  while (g.measureText(caption).width > W - 120 && size > 34) {
    size -= 4;
    g.font = `${size}px ${fontFamily}`;
  }
  const ink = quiet ? "#d9c29c" : "#3b2614";
  if (meta) {
    engrave(caption, `${size}px ${fontFamily}`, H * 0.4, ink);
    engrave(meta.toUpperCase(), `600 28px ${fontSans}`, H * 0.76, quiet ? "#bfa57d" : "#5b3f22");
  } else {
    engrave(caption, `${size}px ${fontFamily}`, H * 0.5, ink);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Soft warm radial glow, shared by the light pools. */
let glow: CanvasTexture | null = null;
export function glowTexture() {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,217,168,1)");
  grd.addColorStop(0.35, "rgba(255,200,140,0.45)");
  grd.addColorStop(1, "rgba(255,190,120,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  glow = new CanvasTexture(c);
  glow.colorSpace = SRGBColorSpace;
  return glow;
}
