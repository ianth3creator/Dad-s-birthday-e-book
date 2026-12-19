"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Gate } from "@/components/gate/gate";
import { Gallery } from "@/components/gallery/gallery";
import { Letter } from "@/components/gallery/letter";
import { Journey } from "@/components/journey/journey";
import { AddSheet } from "@/components/overlays/add-sheet";
import { Viewer } from "@/components/overlays/viewer";
import { Credits } from "@/components/credits";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import type { NicheSlot } from "@/lib/journey/layout";
import { computeLayout } from "@/lib/journey/layout";
import { runtime, ui, useUi } from "@/lib/journey/state";
import { lockScroll } from "@/lib/lenis";
import type { Memory } from "@/lib/types";
import { carve } from "@/components/journey/scene/memories";
import s from "./journey/journey.module.css";

/* ---------- can this device do the 3D journey? ---------- */
let webgl: boolean | null = null;
function hasWebGL() {
  if (webgl === null) {
    try {
      const c = document.createElement("canvas");
      webgl = Boolean(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      webgl = false;
    }
  }
  return webgl;
}
let lost = false;
const lostListeners = new Set<() => void>();
function subscribeLost(cb: () => void) {
  lostListeners.add(cb);
  const on = () => {
    lost = true;
    lostListeners.forEach((l) => l());
  };
  window.addEventListener("tunnel:webgl-lost", on);
  return () => {
    lostListeners.delete(cb);
    window.removeEventListener("tunnel:webgl-lost", on);
  };
}

function useMode(): "journey" | "flat" {
  const reduced = useReducedMotion();
  const forced = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(location.search).get("mode"),
    () => null,
  );
  const gl = useSyncExternalStore(subscribeLost, () => hasWebGL() && !lost, () => true);
  if (forced === "flat") return "flat";
  return reduced || !gl ? "flat" : "journey";
}

/**
 * QA hook for break-ui (BRIEF.md §10): ?qa-memories=N shows N copies of the seed photos instead of the
 * real list (0, 1 and 60 are the test cases). Client-only and read-only: nothing is written anywhere.
 */
function useQaMemories(real: Memory[]) {
  const n = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(location.search).get("qa-memories"),
    () => null,
  );
  return useMemo(() => {
    if (n === null || !/^\d{1,3}$/.test(n) || real.length === 0) return real;
    return Array.from({ length: Number(n) }, (_, i) => ({ ...real[i % real.length], id: `qa-${i}` }));
  }, [n, real]);
}

/**
 * The page. Phone-first 3D journey (gate → drive → handoff → tunnel → letter), or with reduced motion /
 * no WebGL, the calm 2D version: gate, the drive as a normal video, every memory, the letter
 * (BRIEF.md §2.5, §9). Both share the memory viewer and the add-memory sheet.
 */
export function Experience({ initial: fromServer }: { initial: Memory[] }) {
  const mode = useMode();
  const initial = useQaMemories(fromServer);

  // local copy so a new memory appears immediately; replaced when the server sends the refreshed list
  const [source, setSource] = useState(initial);
  const [memories, setMemories] = useState(initial);
  if (source !== initial) {
    setSource(initial);
    setMemories(initial);
  }
  const layout = useMemo(() => computeLayout(memories), [memories]);

  const viewer = useUi((st) => st.viewer);
  const sheet = useUi((st) => st.sheet);

  const openMemory = useCallback(
    (i: number) => {
      // lean the camera toward the memory if it's the one in front of the ball
      const n = layout.niches.findIndex((x) => x.memory === i);
      runtime.focus = n >= 0 && Math.abs(layout.niches[n].s - runtime.ballS) < 9 ? n : null;
      ui.set({ viewer: i });
    },
    [layout],
  );

  const openAdd = useCallback(
    (slot?: NicheSlot) => {
      // an empty niche that was tapped, or the next niche ahead of the ball
      const target = slot ?? layout.niches.find((n) => n.s > runtime.ballS + 1.5) ?? layout.niches[layout.niches.length - 1];
      const before = layout.niches.filter((n) => n.s < target.s && n.memory !== null).pop();
      const afterId = mode === "flat" ? undefined : before ? memories[before.memory!].id : memories.length ? null : undefined;
      ui.set({ sheet: { afterId, niche: target.n } });
    },
    [layout, memories, mode],
  );

  const added = useCallback(
    (m: Memory, afterId: string | null | undefined) => {
      const next = memories.filter((x) => x.id !== m.id);
      if (afterId === undefined) next.push(m);
      else if (afterId === null) next.unshift(m);
      else next.splice(next.findIndex((x) => x.id === afterId) + 1, 0, m);
      setMemories(next);
      ui.set({ sheet: null });
      // carve it into its niche once the tunnel has been rebuilt with it
      const niche = computeLayout(next).niches.find((n) => n.memory === next.indexOf(m));
      if (niche) window.setTimeout(() => carve(niche.n), 120);
    },
    [memories],
  );

  // scroll stays where it is while the viewer or sheet is open
  useEffect(() => {
    const open = viewer !== null || sheet !== null;
    if (!open) return;
    lockScroll(true);
    return () => lockScroll(false);
  }, [viewer, sheet]);

  const closeViewer = useCallback(() => {
    runtime.focus = null;
    ui.set({ viewer: null });
  }, []);

  return (
    <>
      {mode === "journey" ? (
        <Journey memories={memories} layout={layout} onOpen={openMemory} onAdd={openAdd} />
      ) : (
        <Flat memories={memories} onOpen={openMemory} onAdd={() => openAdd()} />
      )}
      <Credits />
      <Viewer memories={memories} index={viewer} onClose={closeViewer} onIndex={(i) => ui.set({ viewer: i })} />
      <AddSheet open={sheet !== null} afterId={sheet?.afterId} onClose={() => ui.set({ sheet: null })} onAdded={added} />
    </>
  );
}

/** The calm 2D version (reduced motion, no WebGL). */
function Flat({ memories, onOpen, onAdd }: { memories: Memory[]; onOpen: (i: number) => void; onAdd: () => void }) {
  return (
    <main>
      <Gate nextId="drive" />
      <section aria-label="The drive" className="px-6 pt-[14svh] sm:px-[7vw]">
        <video
          id="drive"
          tabIndex={-1}
          className="mx-auto block max-h-[80svh] w-auto max-w-full rounded-sm shadow-[0_30px_90px_-20px_rgb(0_0_0/0.7)]"
          src="/golf/drive-720.mp4"
          poster="/gate/day-1080.webp"
          controls
          muted
          playsInline
          preload="none"
          width={720}
          height={1280}
        />
      </section>
      <Gallery memories={memories} id="moments" onOpen={onOpen} />
      <div className="flex justify-center pb-[8svh]">
        <button type="button" className={s.primary} onClick={onAdd}>
          Add a memory
        </button>
      </div>
      <Letter />
    </main>
  );
}
