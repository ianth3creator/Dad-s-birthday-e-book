"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteMemory, moveMemory, saveMemory, signOut } from "@/app/admin/actions";
import { memoryImageUrl } from "@/lib/media";
import type { AdminMemory } from "@/lib/memories";

export function MemoryList({ memories }: { memories: AdminMemory[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div className="mt-10">
      <div className="mb-6 flex items-center justify-between gap-4 text-sm text-sand/80">
        <span>{memories.length} {memories.length === 1 ? "memory" : "memories"}</span>
        <button
          type="button"
          className="min-h-11 rounded-full border border-bone/20 px-4 text-bone"
          onClick={() => start(async () => {
            await signOut();
            router.refresh();
          })}
        >
          Sign out
        </button>
      </div>
      {memories.length === 0 && <p className="text-sand">No memories yet. Run `npm run seed` to add the first seven.</p>}
      <ol className="m-0 grid list-none gap-4 p-0" aria-busy={pending}>
        {memories.map((m, i) => (
          <Row key={m.id} memory={m} first={i === 0} last={i === memories.length - 1} pending={pending} start={start} />
        ))}
      </ol>
    </div>
  );
}

function Row({
  memory: m,
  first,
  last,
  pending,
  start,
}: {
  memory: AdminMemory;
  first: boolean;
  last: boolean;
  pending: boolean;
  start: (fn: () => Promise<void>) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = (form: FormData) =>
    start(async () => {
      setError(null);
      const yearRaw = String(form.get("year") ?? "").trim();
      const res = await saveMemory(m.id, {
        caption: String(form.get("caption") ?? ""),
        from: String(form.get("from") ?? ""),
        year: yearRaw ? Number(yearRaw) : null,
        hidden: form.get("hidden") === "on",
      });
      if (!res.ok) setError(res.error);
      else setSaved(true);
    });

  const field = "min-h-11 w-full rounded-lg border border-bone/15 bg-soot/60 px-3 text-base text-bone";
  const small = "min-h-11 rounded-full border border-bone/20 px-4 text-sm text-bone disabled:opacity-40";
  const thumb = memoryImageUrl(m, 96);

  return (
    <li className={`rounded-xl border border-bone/10 bg-umber/50 p-4 ${m.hidden ? "opacity-60" : ""}`}>
      <form action={save} onChange={() => setSaved(false)} className="grid grid-cols-[4.5rem_1fr] gap-4">
        <div className="aspect-[4/5] w-[4.5rem] overflow-hidden rounded bg-soot">
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny admin thumbnail */}
          {thumb && <img src={thumb} alt="" className="size-full object-cover" />}
        </div>
        <div className="grid gap-2">
          <label className="text-xs font-semibold tracking-[0.12em] text-sand uppercase">
            Caption
            <input name="caption" defaultValue={m.caption} maxLength={80} className={`${field} mt-1 normal-case tracking-normal font-normal`} />
          </label>
          <div className="grid grid-cols-[1fr_6rem] gap-2">
            <label className="text-xs font-semibold tracking-[0.12em] text-sand uppercase">
              From
              <input name="from" defaultValue={m.from ?? ""} maxLength={40} className={`${field} mt-1 normal-case tracking-normal font-normal`} />
            </label>
            <label className="text-xs font-semibold tracking-[0.12em] text-sand uppercase">
              Year
              <input name="year" defaultValue={m.year ?? ""} inputMode="numeric" maxLength={4} className={`${field} mt-1 normal-case tracking-normal font-normal`} />
            </label>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm text-sand">
            <input type="checkbox" name="hidden" defaultChecked={m.hidden} className="size-5 accent-[#c9a25b]" />
            Hidden from the wall
          </label>
          {error && (
            <p role="alert" className="m-0 text-sm text-[#f0b39a]">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={`${small} border-brass bg-brass/15`}>
              {saved ? "Saved" : "Save"}
            </button>
            <button type="button" disabled={pending || first} className={small} onClick={() => start(() => moveMemory(m.id, -1))} aria-label="Move earlier in the tunnel">
              ↑ Earlier
            </button>
            <button type="button" disabled={pending || last} className={small} onClick={() => start(() => moveMemory(m.id, 1))} aria-label="Move later in the tunnel">
              ↓ Later
            </button>
            <button
              type="button"
              disabled={pending}
              className={`${small} ml-auto text-[#f0b39a]`}
              onClick={() => {
                if (confirm("Delete this memory for good? Hiding it keeps it safe instead.")) start(() => deleteMemory(m.id));
              }}
            >
              Delete
            </button>
          </div>
        </div>
      </form>
    </li>
  );
}
