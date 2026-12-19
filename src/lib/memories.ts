import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { imageUrl, videoPosterUrl } from "@/lib/cloudinary";
import { SEED_MEMORIES } from "@/lib/content";
import { listStored, storeConfigured, type StoredMemory } from "@/lib/memory-store";
import type { Memory } from "@/lib/types";

export const MEMORIES_TAG = "memories";

/** The bundled seed photos, used until Cloudinary is set up and seeded, so the site is never empty or broken. */
function seedMemories(): Memory[] {
  return SEED_MEMORIES.map((m, i) => ({
    id: `seed-${i + 1}`,
    type: "image",
    caption: m.caption,
    width: m.width,
    height: m.height,
    publicId: null,
    year: "year" in m ? m.year : undefined,
    src: `/seed/${m.file}`,
  }));
}

export function toMemory(d: StoredMemory): Memory {
  return {
    id: d.publicId,
    type: d.type,
    caption: d.caption,
    from: d.from,
    year: d.year,
    width: d.width,
    height: d.height,
    publicId: d.publicId,
    src: d.type === "video" ? videoPosterUrl(d.publicId, 1080) : imageUrl(d.publicId, 1080),
  };
}

/**
 * Visible memories in wall order, read from Cloudinary (server-side, with the API secret).
 * Cached until a memory is added or edited (updateTag(MEMORIES_TAG)).
 */
export async function getMemories(): Promise<Memory[]> {
  "use cache";
  cacheTag(MEMORIES_TAG);

  if (!storeConfigured) {
    cacheLife("max");
    return seedMemories();
  }
  try {
    const visible = (await listStored()).filter((m) => !m.hidden);
    cacheLife("max");
    // an empty folder means it hasn't been seeded yet (npm run seed): show the bundled photos meanwhile
    return visible.length ? visible.map(toMemory) : seedMemories();
  } catch (err) {
    // A bad key must not take the birthday page down; try again in a few minutes.
    console.error("[memories] Cloudinary read failed, using seed photos", err);
    cacheLife("minutes");
    return seedMemories();
  }
}

export type AdminMemory = Memory & { hidden: boolean; order: number };

/** Every memory including hidden ones, for /admin (not cached: Ian sees edits straight away). */
export async function getAllMemoriesForAdmin(): Promise<AdminMemory[]> {
  if (!storeConfigured) return [];
  return (await listStored()).map((d) => ({ ...toMemory(d), hidden: d.hidden, order: d.order }));
}
