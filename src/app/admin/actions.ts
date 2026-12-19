"use server";

import { cookies } from "next/headers";
import { updateTag } from "next/cache";
import { z } from "zod";
import { ADMIN_COOKIE, ADMIN_MAX_AGE, adminCookieValue, adminPasscodeMatches, requireAdmin } from "@/lib/auth";
import { destroyStored, listStored, writeStored } from "@/lib/memory-store";
import { MEMORIES_TAG } from "@/lib/memories";

export async function signIn(password: string) {
  if (!adminPasscodeMatches(String(password ?? "").slice(0, 128))) {
    await new Promise((r) => setTimeout(r, 700)); // slow down guessing
    return { ok: false as const, error: "That isn't the password." };
  }
  (await cookies()).set(ADMIN_COOKIE, adminCookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_MAX_AGE,
  });
  return { ok: true as const };
}

export async function signOut() {
  (await cookies()).delete(ADMIN_COOKIE);
}

const edit = z.object({
  caption: z.string().trim().max(80),
  from: z.string().trim().max(40),
  year: z.number().int().min(1900).max(2100).nullable(),
  hidden: z.boolean(),
});

/** Finds a memory by id (its Cloudinary public id) among the stored ones, so only real memories are touched. */
async function find(id: string) {
  const all = await listStored();
  const i = all.findIndex((m) => m.publicId === id);
  return { all, i, memory: i >= 0 ? all[i] : null };
}

export async function saveMemory(id: string, input: unknown) {
  await requireAdmin();
  const parsed = edit.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: z.prettifyError(parsed.error) };
  const { memory } = await find(id);
  if (!memory) return { ok: false as const, error: "That memory isn't there any more." };
  const { caption, from, year, hidden } = parsed.data;
  await writeStored({ ...memory, caption, from: from || undefined, year: year ?? undefined, hidden });
  updateTag(MEMORIES_TAG);
  return { ok: true as const };
}

/** Swap a memory with its neighbour (up = earlier in the tunnel). */
export async function moveMemory(id: string, dir: -1 | 1) {
  await requireAdmin();
  const { all, i } = await find(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= all.length) return;
  const a = all[i];
  const b = all[j];
  // equal orders (e.g. two dropped in by hand) still swap
  const [oa, ob] = a.order === b.order ? [b.order + dir, a.order] : [b.order, a.order];
  await Promise.all([writeStored({ ...a, order: oa }), writeStored({ ...b, order: ob })]);
  updateTag(MEMORIES_TAG);
}

export async function deleteMemory(id: string) {
  await requireAdmin();
  const { memory } = await find(id);
  if (!memory) return;
  await destroyStored(memory);
  updateTag(MEMORIES_TAG);
}
