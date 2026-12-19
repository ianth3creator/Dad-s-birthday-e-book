#!/usr/bin/env node
/**
 * Beat 1 (BRIEF.md §5): turns the golf drive into an image sequence for the scroll-scrubbed canvas.
 *
 *   node scripts/extract-golf-frames.mjs            → public/golf/{720,1080}/NNN.{avif,webp} + manifest.json
 *   node scripts/extract-golf-frames.mjs --upload   → also uploads every frame to Cloudinary dad-birthday/golf-frames
 *                                                     (needs the Cloudinary keys in .env.local; run with --env-file)
 *
 * Every source frame is kept (24 fps × 8.08 s = 194). Needs ffmpeg with libaom-av1 and libwebp on PATH.
 */
import { spawn } from "node:child_process";
import { mkdir, readdir, rm, writeFile, stat } from "node:fs/promises";
import { cpus, tmpdir } from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "assets-source", "golf_draft_shot1-2.mp4");
const OUT = path.join(ROOT, "public", "golf");
const SIZES = [
  { w: 720, h: 1280, avifCrf: 36, webpQ: 70 },
  { w: 1080, h: 1920, avifCrf: 34, webpQ: 72 },
];

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(" ")}\n${err}`))));
  });
}

async function pool(items, limit, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

const tmp = path.join(tmpdir(), "golf-frames-src");
await rm(tmp, { recursive: true, force: true });
await mkdir(tmp, { recursive: true });

console.log("Decoding every frame…");
await run("ffmpeg", ["-v", "error", "-i", SRC, "-fps_mode", "passthrough", path.join(tmp, "%03d.png")]);
const pngs = (await readdir(tmp)).filter((f) => f.endsWith(".png")).sort();
console.log(`${pngs.length} frames`);

for (const s of SIZES) {
  await rm(path.join(OUT, String(s.w)), { recursive: true, force: true });
  await mkdir(path.join(OUT, String(s.w)), { recursive: true });
}

const jobs = pngs.flatMap((png, index) => SIZES.map((s) => ({ png, index, s })));
let done = 0;
await pool(jobs, Math.max(2, cpus().length - 1), async ({ png, index, s }) => {
  const input = path.join(tmp, png);
  const name = String(index).padStart(3, "0");
  const dir = path.join(OUT, String(s.w));
  const scale = `scale=${s.w}:${s.h}:flags=lanczos`;
  await run("ffmpeg", [
    "-v", "error", "-y", "-i", input, "-vf", `${scale},format=yuv420p10le`,
    "-c:v", "libaom-av1", "-still-picture", "1", "-crf", String(s.avifCrf), "-cpu-used", "6",
    path.join(dir, `${name}.avif`),
  ]);
  await run("ffmpeg", [
    "-v", "error", "-y", "-i", input, "-vf", scale, "-c:v", "libwebp", "-quality", String(s.webpQ),
    path.join(dir, `${name}.webp`),
  ]);
  if (++done % 40 === 0) console.log(`${done}/${jobs.length}`);
});

const bytes = {};
for (const s of SIZES) {
  for (const ext of ["avif", "webp"]) {
    let total = 0;
    for (const f of await readdir(path.join(OUT, String(s.w)))) if (f.endsWith(ext)) total += (await stat(path.join(OUT, String(s.w), f))).size;
    bytes[`${s.w}.${ext}`] = total;
  }
}

const manifest = { count: pngs.length, fps: 24, seam: 4.04, sizes: SIZES.map((s) => s.w), bytes };
await writeFile(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(manifest);
await rm(tmp, { recursive: true, force: true });

if (process.argv.includes("--upload")) {
  const { v2: cloudinary } = await import("cloudinary");
  cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  console.log("Uploading the 1080 WebP frames to Cloudinary (it derives AVIF and smaller sizes on delivery)…");
  const files = (await readdir(path.join(OUT, "1080"))).filter((f) => f.endsWith(".webp"));
  await pool(files, 6, async (f) => {
    await cloudinary.uploader.upload(path.join(OUT, "1080", f), {
      folder: "dad-birthday/golf-frames",
      public_id: path.parse(f).name,
      overwrite: true,
      resource_type: "image",
    });
  });
  console.log("Uploaded. Set NEXT_PUBLIC_GOLF_FRAMES=cloudinary to serve from there.");
}
