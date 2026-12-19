"use client";

import type { Howl as HowlT } from "howler";
import { ui } from "@/lib/journey/state";

/**
 * The music: Ian's two songs as a playlist, each from its first second. Burna Boy starts with the
 * Begin tap; when a song ends the next one starts; "Next" (look up in the tunnel) skips. Songs stream
 * (HTML5 audio) so they start at once instead of after a full download. Plus a few SFX.
 * Howler is loaded and the first song preloaded on gate mount (preloadMusic), so Begin can call
 * play() synchronously inside the tap, which iOS Safari requires.
 */
export const TRACKS = [
  // Ian (19 Dec): Igwe opens
  { src: "/audio/flavour-igwe.mp3", title: "Igwe · Flavour" },
  { src: "/audio/burna-boy-love.mp3", title: "Love · Burna Boy" },
] as const;

const SFX = {
  strike: { src: "/audio/strike.mp3", volume: 0.85 }, // has to cut through the music
  land: { src: "/audio/land.mp3", volume: 0.35 },
  cup: { src: "/audio/cup.mp3", volume: 0.45 },
  crumble: { src: "/audio/crumble.mp3", volume: 0.5 },
  dig: { src: "/audio/dig.mp3", volume: 0.35 },
} as const;
export type SfxName = keyof typeof SFX;

const MUSIC_VOLUME = 0.8;
const SKIP_FADE = 450;
const MUTE_KEY = "tunnel:muted";

let H: typeof import("howler") | null = null;
const music: (HowlT | null)[] = TRACKS.map(() => null);
const sfx: Partial<Record<SfxName, HowlT>> = {};
let current = -1;
let started = false;
/** songs that couldn't load (often while preloading, before anything plays) are skipped from then on */
const broken = new Set<number>();
/** songs that failed to play in a row: stop once every song has failed, rather than looping */
let failures = 0;

function skipBroken() {
  failures += 1;
  if (failures >= TRACKS.length) return;
  playTrack((current + 1) % TRACKS.length);
}

function song(i: number) {
  if (!H) return null;
  if (!music[i]) {
    const h = new H.Howl({ src: [TRACKS[i].src], html5: true, preload: true, volume: MUSIC_VOLUME });
    h.on("end", () => current === i && playTrack((i + 1) % TRACKS.length));
    h.on("play", () => (failures = 0));
    // the fallback: a song that can't load or play hands over to the other one
    h.on("loaderror", () => {
      broken.add(i);
      if (current === i) skipBroken();
    });
    h.on("playerror", () => {
      // usually the browser still wants a tap: try again on Howler's unlock, else move on
      h.once("unlock", () => h.play());
      setTimeout(() => current === i && !h.playing() && skipBroken(), 4000);
    });
    music[i] = h;
  }
  return music[i];
}

/** On gate mount: load Howler and start buffering the first song. */
export async function preloadMusic() {
  if (!H) H = await import("howler");
  song(0);
}

/** Starts song i from the beginning; the one playing fades out quickly. */
function playTrack(i: number) {
  // the fallback: step past any song known not to load
  for (let n = 0; n < TRACKS.length && broken.has(i); n++) i = (i + 1) % TRACKS.length;
  if (broken.has(i)) return;
  const prev = current >= 0 ? music[current] : null;
  current = i;
  ui.set({ track: i });
  if (prev && prev !== music[i]) {
    prev.fade(prev.volume(), 0, SKIP_FADE);
    prev.once("fade", () => {
      prev.stop();
      prev.volume(MUSIC_VOLUME);
    });
  }
  const next = song(i);
  if (!next) return;
  next.stop();
  next.volume(MUSIC_VOLUME);
  next.play();
  // buffer the song after this one, so the change never waits on the network
  song((i + 1) % TRACKS.length);
}

/** Called synchronously from the Begin tap: the first song plays from 0:00. */
export function startMusic() {
  if (started) return;
  const go = (h: typeof import("howler")) => {
    H = h;
    const muted = localStorage.getItem(MUTE_KEY) === "1";
    h.Howler.mute(muted);
    ui.set({ muted });
    for (const k of Object.keys(SFX) as SfxName[]) sfx[k] ??= new h.Howl({ src: [SFX[k].src], volume: SFX[k].volume });
    started = true;
    playTrack(0);
  };
  if (H) go(H);
  else void import("howler").then(go);
}

export function nextTrack() {
  if (started) playTrack((current + 1) % TRACKS.length);
}

export function playSfx(name: SfxName, volume?: number) {
  const s = sfx[name];
  if (!s) return;
  const id = s.play();
  if (volume !== undefined) s.volume(volume * SFX[name].volume, id);
}

export function setMuted(muted: boolean) {
  H?.Howler.mute(muted);
  localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  ui.set({ muted });
}

/** Pause everything while the tab is hidden; resume where it was. */
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!H || !started) return;
    if (document.hidden) H.Howler.mute(true);
    else H.Howler.mute(ui.get().muted);
  });
}
