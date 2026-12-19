import type Lenis from "lenis";

/**
 * The page's Lenis instance (created in components/providers/smooth-scroll.tsx).
 * Null with reduced motion, where the page uses native scroll.
 *
 * Scroll can be locked before Lenis exists (the gate mounts first: child effects run
 * before parent effects), so the lock is kept here and applied when Lenis arrives.
 */
let instance: Lenis | null = null;
let locked = false;

function apply() {
  if (typeof document === "undefined") return;
  document.documentElement.toggleAttribute("data-scroll-locked", locked);
  if (!instance) return;
  if (locked) instance.stop();
  else instance.start();
}

export const setLenis = (lenis: Lenis | null) => {
  instance = lenis;
  apply();
};

export const getLenis = () => instance;

export function lockScroll(value: boolean) {
  locked = value;
  apply();
}
