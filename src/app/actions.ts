"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { familyConfigured, isFamily } from "@/lib/family";
import { getStored, listStored, storeConfigured, writeStored } from "@/lib/memory-store";
import { MEMORIES_TAG, toMemory } from "@/lib/memories";
import type { Memory } from "@/lib/types";

/** What the add-memory sheet needs to know before it shows the form. */
export async function familyStatus() {
  const uploads = familyConfigured() && storeConfigured;
  return { uploads, family: uploads ? await isFamily() : false };
}

const input = z.object({
  type: z.enum(["image", "video"]),
  publicId: z.string().min(1).max(200),
  caption: z.string().trim().max(80).default(""),
  from: z.string().trim().max(40).default(""),
  year: z.number().int().min(1900).max(2100).optional(),
  /** the memory the new one goes after; null puts it first; undefined appends */
  afterId: z.string().max(200).nullable().optional(),
  // sent by the sheet; the server reads the real size from Cloudinary
  width: z.number().optional(),
  height: z.number().optional(),
});

export type AddResult = { ok: true; memory: Memory } | { ok: false; error: string };

/**
 * Adds a memory after a signed upload to Cloudinary (BRIEF.md §8): live immediately, placed where the
 * family member asked (the niche ahead of the ball), so it's carved into the wall right in front of them.
 * The details are written onto the uploaded asset itself (see lib/memory-store).
 */
export async function addMemory(raw: unknown): Promise<AddResult> {
  if (!(await isFamily())) return { ok: false, error: "Enter the family word first." };
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Something about that memory didn't look right. Try again." };
  const d = parsed.data;

  const asset = await getStored(d.publicId, d.type);
  if (!asset) return { ok: false, error: "That upload didn't arrive. Try again." };

  // all memories except this one, in wall order
  const wall = (await listStored()).filter((m) => m.publicId !== d.publicId);
  let order: number;
  if (d.afterId === undefined || wall.length === 0) {
    order = (wall.at(-1)?.order ?? 0) + 10;
  } else if (d.afterId === null) {
    order = wall[0].order - 10;
  } else {
    const i = wall.findIndex((m) => m.publicId === d.afterId);
    if (i < 0) order = (wall.at(-1)?.order ?? 0) + 10;
    else order = i + 1 < wall.length ? (wall[i].order + wall[i + 1].order) / 2 : wall[i].order + 10;
  }

  const stored = { ...asset, caption: d.caption, from: d.from || undefined, year: d.year, order, hidden: false };
  await writeStored(stored);
  updateTag(MEMORIES_TAG);
  return { ok: true, memory: toMemory(stored) };
}
