// Seeds the memories listed in SEED_MEMORIES (src/lib/content.ts): uploads public/seed/<file> into Cloudinary's memories
// folder with their captions and wall order written on each photo (the photos are the database).
// Safe to re-run: photos already there are left alone, so captions edited in /admin are never overwritten.
// Usage: npm run seed   (reads .env.local)
import { readFileSync } from "node:fs";
import { v2 as cloudinary } from "cloudinary";

const need = ["NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "NEXT_PUBLIC_CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.join(", ")}`);
  process.exit(1);
}

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const FOLDER = "dad-birthday/memories";
const escape = (v) => String(v).replace(/([=|])/g, "\\$1");

// Captions are read from src/lib/content.ts so there is exactly one copy of the family's words.
const content = readFileSync("src/lib/content.ts", "utf8");
const seeds = [...content.matchAll(/\{ file: "([^"]+)", caption: "([^"]*)", width: (\d+), height: (\d+)(?:, year: (\d+))? \}/g)].map(
  ([, file, caption, , , year]) => ({ file, caption, year: year ?? "" }),
);
if (seeds.length < 7) throw new Error(`Expected at least 7 seed memories in content.ts, found ${seeds.length}`);

for (const [i, seed] of seeds.entries()) {
  const publicId = `${FOLDER}/seed-${seed.file.replace(/\.jpe?g$/i, "").replace(/[^A-Za-z0-9-]/g, "")}`;
  const exists = await cloudinary.api.resource(publicId).then(() => true, () => false);
  if (exists) {
    console.log(`${publicId}: already there, skipped`);
    continue;
  }
  const order = (i + 1) * 10; // gaps of 10 so new memories can slot in between
  await cloudinary.uploader.upload(`public/seed/${seed.file}`, {
    public_id: publicId,
    asset_folder: FOLDER, // newer accounts file by asset folder; older ones by the public id's path
    overwrite: false,
    resource_type: "image",
    context: `caption=${escape(seed.caption)}|from=|year=${seed.year}|order=${order}|hidden=0`,
  });
  console.log(`${publicId}: uploaded with "${seed.caption}"`);
}
console.log("Seed done. Redeploy (or edit any memory) to refresh the cached page.");
