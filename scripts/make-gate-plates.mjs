// Builds the gate's two plates from frame 0 of the drive (needs ffmpeg on PATH):
//   day   = the true frame (also frame 0 of the Phase 2 scrub)
//   night = the same frame graded to pre-dawn: crushed mids, warm highlights so the sun stays an ember
// Output: public/gate/{day,night}-{720,1080}.{avif,webp}
// Usage: node scripts/make-gate-plates.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const SRC = "assets-source/golf_draft_shot1-2.mp4";
const OUT = "public/gate";
const NIGHT =
  "curves=r='0/0 0.5/0.095 0.85/0.3 1/0.62':g='0/0 0.5/0.085 0.85/0.24 1/0.45':b='0/0.01 0.5/0.095 0.85/0.2 1/0.34',eq=saturation=0.7";

mkdirSync(OUT, { recursive: true });
const ff = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", "-i", SRC, "-frames:v", "1", ...args], { stdio: "inherit" });

for (const [name, grade] of [["day", ""], ["night", NIGHT]]) {
  for (const w of [720, 1080]) {
    const vf = [grade, `scale=${w}:-2`].filter(Boolean).join(",");
    // 10-bit AVIF keeps the dark night gradients free of banding
    ff("-vf", `${vf},format=yuv420p10le`, "-c:v", "libaom-av1", "-still-picture", "1", "-crf", name === "night" ? "18" : "26", "-cpu-used", "4", `${OUT}/${name}-${w}.avif`);
    ff("-vf", vf, "-c:v", "libwebp", "-quality", "80", `${OUT}/${name}-${w}.webp`);
    console.log(`${name}-${w} done`);
  }
}
