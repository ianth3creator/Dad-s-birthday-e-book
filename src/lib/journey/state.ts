"use client";

import { useSyncExternalStore } from "react";

/**
 * Two kinds of state:
 *  - `runtime`: written and read every frame (scroll progress, look-around). Plain mutable object,
 *    never triggers React renders.
 *  - `ui`: things the DOM shows (viewer, sheet, sound). A tiny external store; components subscribe
 *    to the slice they use.
 */
export const runtime = {
  /** scroll progress in lvh units from the top of the journey */
  u: 0,
  /** smoothed copy of u used by the 3D scene */
  su: 0,
  /** ball position along the tunnel (m), written by the camera rig */
  ballS: 0,
  /** true on small/touch screens (fewer effects, one video at a time) */
  small: false,
  /** look-around offsets (radians), target and current */
  yaw: 0,
  pitch: 0,
  targetYaw: 0,
  targetPitch: 0,
  /** memory index the camera leans toward while the viewer is open */
  focus: null as number | null,
  /** side chamber the camera has turned into (index into layout.chambers) */
  chamber: null as number | null,
  /** niche (layout index) that was just carved: drives the reveal */
  carved: null as { n: number; at: number } | null,
};

export type UiState = {
  begun: boolean;
  /** memory index open in the viewer */
  viewer: number | null;
  /** the add-memory sheet; `afterId` is the memory the new one goes after (null = first) */
  sheet: { afterId: string | null | undefined; niche: number | null } | null;
  chamber: number | null;
  /** a side chamber is right beside the ball: offer "Look inside" */
  nearChamber: number | null;
  muted: boolean;
  /** the visitor is looking up (pitch past ~25°): show the music control */
  lookingUp: boolean;
  track: number;
  /** which part of the journey is on screen */
  phase: "gate" | "drive" | "outside" | "tunnel" | "letter";
};

let state: UiState = {
  begun: false,
  viewer: null,
  sheet: null,
  chamber: null,
  nearChamber: null,
  muted: false,
  lookingUp: false,
  track: 0,
  phase: "gate",
};
const listeners = new Set<() => void>();

export const ui = {
  get: () => state,
  set(patch: Partial<UiState>) {
    let changed = false;
    for (const k in patch) if (patch[k as keyof UiState] !== state[k as keyof UiState]) changed = true;
    if (!changed) return;
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useUi<T>(select: (s: UiState) => T): T {
  return useSyncExternalStore(
    ui.subscribe,
    () => select(state),
    () => select(state),
  );
}
