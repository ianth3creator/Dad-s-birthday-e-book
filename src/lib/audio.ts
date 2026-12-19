"use client";

import type { Howl as HowlType } from "howler";

/**
 * Browsers only allow sound after a tap. The gate's Begin button calls unlockAudio() inside its
 * click handler; Howler must already be loaded by then (preloadAudio() on gate mount), because an
 * async import would lose the tap's user activation on iOS Safari.
 */

// a few samples of silence (8-bit mono WAV)
const SILENCE =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA";

let howler: typeof import("howler") | null = null;
let unlocked = false;

export async function preloadAudio() {
  if (!howler) howler = await import("howler");
}

/** Call synchronously from a tap/click handler. Safe to call more than once. */
export function unlockAudio() {
  if (unlocked || !howler) return;
  unlocked = true;
  const blip: HowlType = new howler.Howl({ src: [SILENCE], volume: 0, html5: false });
  blip.once("end", () => blip.unload());
  blip.play();
  void howler.Howler.ctx?.resume?.();
}

export const audioUnlocked = () => unlocked;
