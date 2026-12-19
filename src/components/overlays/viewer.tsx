"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { imageSrcSet } from "@/lib/cloudinary";
import { memoryImageUrl, memoryVideoUrl } from "@/lib/media";
import type { Memory } from "@/lib/types";
import s from "./overlays.module.css";

type Props = { memories: Memory[]; index: number | null; onClose: () => void; onIndex: (i: number) => void };

/**
 * A memory, full-screen (BRIEF.md §5 Beat 3: tap a memory). Swipe or arrow keys for the next and
 * previous, Esc or ✕ to close; scroll position is untouched (scroll is locked while it's open).
 */
export function Viewer({ memories, index, onClose, onIndex }: Props) {
  const open = index !== null && memories[index] !== undefined;
  const reduced = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  const [dir, setDir] = useState(0);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      (opener.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
    // go() only depends on index/memories, which re-run this effect via `open`/`index`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, index]);

  function go(d: number) {
    if (index === null || memories.length < 2) return;
    setDir(d);
    onIndex((index + d + memories.length) % memories.length);
  }

  // swipe: a quick flick is enough (velocity), or a long drag
  const swipe = useRef<{ x: number; t: number } | null>(null);
  const down = (e: React.PointerEvent) => {
    swipe.current = { x: e.clientX, t: performance.now() };
  };
  const up = (e: React.PointerEvent) => {
    const st = swipe.current;
    swipe.current = null;
    if (!st) return;
    const dx = e.clientX - st.x;
    const v = Math.abs(dx) / (performance.now() - st.t);
    if (Math.abs(dx) > 70 || (v > 0.4 && Math.abs(dx) > 20)) go(dx < 0 ? 1 : -1);
  };

  const m = open ? memories[index] : null;
  const meta = m ? [m.from, m.year].filter(Boolean).join(", ") : "";

  return (
    <AnimatePresence>
      {open && m && (
        <>
          <motion.div
            key="backdrop"
            className={s.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.22 } }}
            transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
            onClick={onClose}
          />
          <motion.div
            key="viewer"
            role="dialog"
            aria-modal="true"
            aria-label={m.caption || "A memory"}
            className={s.viewer}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.3 }}
            onPointerDown={down}
            onPointerUp={up}
            data-lenis-prevent
          >
            <div className={s.bar}>
              <button ref={closeRef} type="button" className={s.icon} onClick={onClose} aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className={s.stageArea} onClick={(e) => e.target === e.currentTarget && onClose()}>
              <AnimatePresence initial={false} custom={dir} mode="popLayout">
                <motion.div
                  key={m.id}
                  className={s.mediaBox}
                  custom={dir}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, x: dir * 40 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: dir * -40, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
                >
                  <Media memory={m} />
                </motion.div>
              </AnimatePresence>
              {memories.length > 1 && (
                <>
                  <button type="button" className={`${s.icon} ${s.nav} ${s.prev}`} onClick={() => go(-1)} aria-label="Previous memory">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                      <path d="M15 5l-7 7 7 7" />
                    </svg>
                  </button>
                  <button type="button" className={`${s.icon} ${s.nav} ${s.next}`} onClick={() => go(1)} aria-label="Next memory">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                      <path d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </>
              )}
            </div>
            <div className={s.caption}>
              {m.caption && <p>{m.caption}</p>}
              {meta && <span>{meta}</span>}
              {memories.length > 1 && (
                <div className={s.count}>
                  {index! + 1} of {memories.length}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function Media({ memory }: { memory: Memory }) {
  const [failed, setFailed] = useState(false);
  const video = memoryVideoUrl(memory, 1080);
  if (failed) return <div className={s.placeholder}>Still developing</div>;
  if (video) {
    return (
      <video
        className={s.media}
        src={video}
        poster={memoryImageUrl(memory, 1080)}
        controls
        playsInline
        autoPlay
        muted
        onError={() => setFailed(true)}
      />
    );
  }
  const src = memoryImageUrl(memory, 1080);
  const srcSet = memory.publicId
    ? imageSrcSet(memory.publicId)
    : [828, 1080, 1920].map((w) => `${memoryImageUrl(memory, w as 828 | 1080 | 1920)} ${w}w`).join(", ");
  return (
    // eslint-disable-next-line @next/next/no-img-element -- srcset is built per source (Cloudinary or the Next optimizer)
    <img
      className={s.media}
      src={src}
      srcSet={srcSet}
      sizes="100vw"
      alt={memory.caption || "A family memory"}
      width={memory.width}
      height={memory.height}
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
