"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { DRIVE, range } from "@/lib/journey/layout";
import { runtime } from "@/lib/journey/state";
import { playSfx } from "@/lib/sound";
import s from "./journey.module.css";

/**
 * Beat 1 (BRIEF.md §5): the golf drive as an image sequence on a canvas, scrubbed by scroll.
 * Frames come from scripts/extract-golf-frames.mjs (public/golf/{720,1080}/NNN.{avif,webp}).
 * The first 30 load first; the rest stream in order. The nearest loaded frame is always drawn.
 *
 * Desktop framing (portrait video on a landscape screen), BRIEF.md §5:
 *   "crop" (default): cover-crop whose focal point follows the man, then the ball, then the sky.
 *   "blur": the whole portrait frame, centred, on a blurred colour-matched extension of itself.
 * Switch with ?framing=blur to compare.
 */
export const FRAME_COUNT = 194;
const SHOT_CUT = 97; // 4.04 s × 24 fps: the wide shot cuts to the close-up
const STRIKE = 103; // ≈ 4.3 s: club meets ball

/** Where the eye should be, as the centre of the visible band (0–1 of the frame height), per frame. */
const FOCUS_Y: [number, number][] = [
  [0, 0.5], // the gate's crop, so Begin → scroll has no jump
  [30, 0.53],
  [96, 0.54], // man addressing the ball: keep his head in frame
  [97, 0.72], // cut: club head and ball at the bottom
  [120, 0.64],
  [145, 0.56],
  [170, 0.47],
  [193, 0.4], // sky above the tree: the seam to 3D
];

function focusY(f: number) {
  for (let i = 1; i < FOCUS_Y.length; i++) {
    const [f1, y1] = FOCUS_Y[i];
    const [f0, y0] = FOCUS_Y[i - 1];
    if (f <= f1) {
      if (f0 < SHOT_CUT && f1 >= SHOT_CUT) return f < SHOT_CUT ? y0 : y1; // never pan across the cut
      const t = (f - f0) / (f1 - f0);
      return y0 + (y1 - y0) * (t * t * (3 - 2 * t));
    }
  }
  return FOCUS_Y[FOCUS_Y.length - 1][1];
}

async function avifSupported() {
  const img = new Image();
  img.src =
    "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=";
  try {
    await img.decode();
    return img.width > 0;
  } catch {
    return false;
  }
}

export function DriveCanvas({ onFirstFrame }: { onFirstFrame?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const back = backRef.current!;
    const framing = new URLSearchParams(location.search).get("framing") === "blur" ? "blur" : "crop";
    // opaque is cheaper; the blur framing needs alpha so the blurred layer shows beside the frame
    const ctx = canvas.getContext("2d", { alpha: framing === "blur" })!;
    const bctx = back.getContext("2d", { alpha: false })!;
    const frames: (HTMLImageElement | null)[] = new Array(FRAME_COUNT).fill(null);
    let cancelled = false;
    let drawn = -1;
    let shown = 0; // smoothed frame position
    let lastFrame = 0;
    let firstDone = false;
    let W = 0;
    let H = 0;
    let lastDrawKey = "";
    let lastT = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingQuality = "high";
      lastDrawKey = "";
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Phones and small screens get 720×1280; big screens 1080×1920
    const big = Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2) > 1500;
    const size = big ? 1080 : 720;

    const load = (i: number, ext: string) =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = "async";
        if (i < 30) img.fetchPriority = "high";
        img.src = `/golf/${size}/${String(i).padStart(3, "0")}.${ext}`;
        img
          .decode()
          .then(() => {
            if (!cancelled) frames[i] = img;
          })
          .catch(() => {})
          .finally(resolve);
      });

    (async () => {
      const ext = (await avifSupported()) ? "avif" : "webp";
      // first 30 in parallel, then the rest in order, a few at a time
      await Promise.all(Array.from({ length: 30 }, (_, i) => load(i, ext)));
      for (let i = 30; i < FRAME_COUNT && !cancelled; i += 6) {
        await Promise.all(Array.from({ length: Math.min(6, FRAME_COUNT - i) }, (_, k) => load(i + k, ext)));
      }
    })();

    const nearestLoaded = (i: number) => {
      for (let d = 0; d < FRAME_COUNT; d++) {
        if (frames[i - d]) return i - d;
        if (frames[i + d]) return i + d;
      }
      return -1;
    };

    const draw = (i: number, alpha = 1) => {
      const img = frames[i]!;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const cover = Math.max(W / iw, H / ih);
      let scale = cover;
      let dx: number;
      let dy: number;
      if (framing === "blur" && W / H > iw / ih) {
        // ease from the gate's cover crop to the whole frame over the first half second of the drive
        const contain = Math.min(W / iw, H / ih);
        const m = range(0, 14, i);
        const e = m * m * (3 - 2 * m);
        scale = cover + (contain - cover) * e;
        const dw = iw * scale;
        const dh = ih * scale;
        dx = (W - dw) / 2;
        const fy = focusY(i);
        dy = Math.min(0, Math.max(H - dh, H / 2 - fy * dh)) * (1 - e) + ((H - dh) / 2) * e;
        bctx.drawImage(img, 0, 0, back.width, back.height);
      } else {
        const dw = iw * scale;
        const dh = ih * scale;
        dx = (W - dw) / 2;
        // put the focal point at the centre of the screen, without showing past the frame's edges
        dy = Math.min(0, Math.max(H - dh, H / 2 - focusY(i) * dh));
      }
      if (framing === "blur" && alpha === 1) ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, dx, dy, iw * scale, ih * scale);
      ctx.globalAlpha = 1;
    };

    const tick = () => {
      const u = runtime.u;
      const p = range(0, DRIVE, u);
      const target = p * (FRAME_COUNT - 1);
      // easing on top of Lenis so touch flicks (native momentum) stay smooth; time-based, so a
      // phone dropping to 30–45 fps eases the same as a 120 Hz screen
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastT) / 1000);
      lastT = now;
      shown += (target - shown) * (1 - Math.exp(-dt * 14));
      if (Math.abs(target - shown) < 0.004) shown = target;
      const want = Math.round(shown);

      if (want >= STRIKE && lastFrame < STRIKE && want - lastFrame < 20) playSfx("strike");
      lastFrame = want;

      // crossfade into the 3D sky (Beat 2)
      const fade = 1 - range(DRIVE, DRIVE + 0.34, u);
      canvas.style.opacity = String(fade);
      back.style.opacity = String(fade);
      const hidden = fade <= 0;
      canvas.style.visibility = hidden ? "hidden" : "visible";
      back.style.visibility = hidden || framing !== "blur" ? "hidden" : "visible";
      if (hidden) return;

      // Blend the two frames either side of the scroll position (24 fps footage stretched over
      // four screens of scroll would otherwise step visibly on a slow drag). Never across the cut.
      const f0 = Math.floor(shown);
      const f1 = Math.min(FRAME_COUNT - 1, f0 + 1);
      const mix = Math.round((shown - f0) * 8) / 8; // 8 blend steps: smooth, and caps redraws
      const blend = mix > 0 && f1 !== SHOT_CUT && frames[f0] && frames[f1];
      const i = blend ? f0 : nearestLoaded(want);
      if (i < 0) return;
      const key = blend ? `${f0}+${mix}:${W}x${H}` : `${i}:${W}x${H}`;
      if (key === lastDrawKey) return;
      lastDrawKey = key;
      drawn = i;
      draw(i);
      if (blend) draw(f1, mix);
      if (!firstDone && drawn === 0) {
        firstDone = true;
        onFirstFrame?.();
      }
    };
    gsap.ticker.add(tick);

    return () => {
      cancelled = true;
      gsap.ticker.remove(tick);
      ro.disconnect();
    };
  }, [onFirstFrame]);

  return (
    <>
      <canvas ref={backRef} width={36} height={64} className={s.driveBack} aria-hidden />
      <canvas ref={canvasRef} className={s.drive} aria-hidden />
    </>
  );
}
