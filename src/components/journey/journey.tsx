"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { Gate } from "@/components/gate/gate";
import { LETTER, TITLE } from "@/lib/content";
import type { Layout, NicheSlot } from "@/lib/journey/layout";
import { DRIVE, TUNNEL_START } from "@/lib/journey/layout";
import { runtime, ui, useUi } from "@/lib/journey/state";
import { getLenis, lockScroll } from "@/lib/lenis";
import { TRACKS, nextTrack, setMuted } from "@/lib/sound";
import type { Memory } from "@/lib/types";
import { DriveCanvas } from "./drive-canvas";
import s from "./journey.module.css";

const noop = () => () => {};

/**
 * Landscape screens get the 3D drive (the golfer's view); portrait phones keep the video, which is
 * shot portrait. Decided once per visit; `?drive=3d` or `?drive=video` forces either.
 */
let driveMode: boolean | null = null;
const drive3dSnapshot = () => {
  if (driveMode === null) {
    const q = new URLSearchParams(location.search).get("drive");
    driveMode = q ? q === "3d" : window.innerWidth > window.innerHeight;
  }
  return driveMode;
};

const JourneyScene = dynamic(() => import("./scene/journey-scene"), { ssr: false });

const YAW = (60 * Math.PI) / 180;
const PITCH = (35 * Math.PI) / 180;

type Props = {
  memories: Memory[];
  layout: Layout;
  onOpen: (memoryIndex: number) => void;
  onAdd: (slot?: NicheSlot) => void;
};

export function Journey({ memories, layout, onOpen, onAdd }: Props) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const iris = useRef<HTMLDivElement>(null);
  const white = useRef<HTMLDivElement>(null);
  const drive3d = useSyncExternalStore(noop, drive3dSnapshot, () => false);
  const begun = useUi((st) => st.begun);
  const [active, setActive] = useState(false);
  const gyroOn = useRef(false);
  const small = useSyncExternalStore(
    noop,
    () => window.matchMedia("(max-width: 820px), (pointer: coarse)").matches,
    () => false,
  );
  useEffect(() => {
    runtime.small = small;
  }, [small]);

  // scroll → runtime.u, before anything else reads it this tick
  useEffect(() => {
    const tick = () => {
      const st = stage.current;
      const sec = section.current;
      if (!st || !sec) return;
      const unit = st.offsetHeight || window.innerHeight;
      runtime.u = Math.max(0, (window.scrollY - sec.offsetTop) / unit);
      const on = drive3d || runtime.u > DRIVE - 0.8;
      setActive((a) => (a === on ? a : on));
    };
    gsap.ticker.add(tick, false, true);
    tick();
    return () => gsap.ticker.remove(tick);
  }, [drive3d]);

  /* ---------- look around: drag (mouse: both axes; touch: sideways only). The view follows the hand:
     drag right → look right, drag up → look up. ---------- */
  useEffect(() => {
    const el = stage.current!;
    let start: { x: number; y: number; yaw: number; pitch: number; id: number } | null = null;
    const allowed = () => {
      const p = ui.get().phase;
      return (p === "tunnel" || p === "letter") && ui.get().viewer === null;
    };
    const down = (e: PointerEvent) => {
      if (!allowed() || (e.pointerType === "mouse" && e.button !== 0)) return;
      if ((e.target as HTMLElement).closest("button, a, input, [role=dialog]")) return;
      start = { x: e.clientX, y: e.clientY, yaw: runtime.targetYaw, pitch: runtime.targetPitch, id: e.pointerId };
    };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = (e.clientX - start.x) / el.clientWidth;
      const dy = (e.clientY - start.y) / el.clientHeight;
      runtime.targetYaw = gsap.utils.clamp(-YAW, YAW, start.yaw - dx * 2.4);
      if (e.pointerType === "mouse") runtime.targetPitch = gsap.utils.clamp(-PITCH, PITCH, start.pitch - dy * 1.6);
    };
    const up = () => {
      if (!start) return;
      start = null;
      if (!gyroOn.current) {
        runtime.targetYaw = 0;
        runtime.targetPitch = 0;
      }
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  /* ---------- look around: phone tilt (opt-in) ---------- */
  const [gyro, setGyro] = useState(false);
  const gyroAvailable = useSyncExternalStore(
    noop,
    () => typeof DeviceOrientationEvent !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
  useEffect(() => {
    if (!gyro) return;
    let base: { b: number; g: number } | null = null;
    const on = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      base ??= { b: e.beta, g: e.gamma };
      runtime.targetYaw = gsap.utils.clamp(-YAW, YAW, -((e.gamma - base.g) * Math.PI) / 180);
      runtime.targetPitch = gsap.utils.clamp(-PITCH, PITCH, ((e.beta - base.b) * Math.PI) / 180);
    };
    window.addEventListener("deviceorientation", on);
    return () => {
      window.removeEventListener("deviceorientation", on);
      runtime.targetYaw = 0;
      runtime.targetPitch = 0;
    };
  }, [gyro]);
  const toggleGyro = async () => {
    if (gyro) {
      gyroOn.current = false;
      setGyro(false);
      return;
    }
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (D.requestPermission && (await D.requestPermission().catch(() => "denied")) !== "granted") return;
    gyroOn.current = true;
    setGyro(true);
  };

  /* ---------- side chambers ---------- */
  const chamber = useUi((st) => st.chamber);
  const enterChamber = useCallback((i: number) => {
    runtime.chamber = i;
    ui.set({ chamber: i });
    lockScroll(true);
  }, []);
  const leaveChamber = useCallback(() => {
    runtime.chamber = null;
    ui.set({ chamber: null });
    lockScroll(false);
  }, []);
  useEffect(() => {
    if (chamber === null) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && leaveChamber();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [chamber, leaveChamber]);

  // if the 3D context dies, the experience falls back to the 2D page (Experience listens)
  const onFirstFrame = useCallback(() => document.documentElement.setAttribute("data-drive-ready", ""), []);
  const onSceneReady = useMemo(() => (drive3d ? onFirstFrame : () => {}), [drive3d, onFirstFrame]);

  const backThroughTunnel = () => {
    const unit = stage.current?.offsetHeight ?? window.innerHeight;
    const y = (TUNNEL_START + 0.6) * unit;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: 5, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  return (
    <section ref={section} className={s.journey} aria-label="The memory tunnel">
      <div ref={stage} className={s.stage} id="journey" tabIndex={-1} aria-label="The drive and the memory tunnel">
        <div className={s.three}>
          {begun && (
            <JourneyScene
              layout={layout}
              memories={memories}
              active={active}
              small={small}
              iris={iris}
              white={white}
              drive3d={drive3d}
              onReady={onSceneReady}
              onOpen={onOpen}
              onAddHere={(slot) => onAdd(slot)}
              onAdd={() => onAdd()}
              onEnterChamber={enterChamber}
            />
          )}
        </div>
        {!drive3d && <DriveCanvas onFirstFrame={onFirstFrame} />}
        <div ref={white} className={s.white} aria-hidden />
        <div ref={iris} className={s.iris} aria-hidden />
        <div className={s.vignette} aria-hidden />
        <div className={s.grain} aria-hidden />
        <Hud
          chamber={chamber}
          onLeaveChamber={leaveChamber}
          gyro={gyro}
          gyroAvailable={gyroAvailable}
          onGyro={toggleGyro}
          memories={memories}
          onOpen={onOpen}
          onEnterChamber={enterChamber}
        />
      </div>

      <div className={s.gateLayer}>
        <Gate nextId="journey" overlay />
      </div>

      <div className={s.spacer} style={{ height: `${layout.tunnelEnd * 100}lvh` }} aria-hidden />

      <LetterChamber onAdd={() => onAdd()} onBack={backThroughTunnel} />
    </section>
  );
}

function Hud({
  chamber,
  onLeaveChamber,
  gyro,
  gyroAvailable,
  onGyro,
  memories,
  onOpen,
  onEnterChamber,
}: {
  chamber: number | null;
  onLeaveChamber: () => void;
  onEnterChamber: (i: number) => void;
  gyro: boolean;
  gyroAvailable: boolean;
  onGyro: () => void;
  memories: Memory[];
  onOpen: (i: number) => void;
}) {
  const begun = useUi((st) => st.begun);
  const muted = useUi((st) => st.muted);
  const phase = useUi((st) => st.phase);
  const lookingUp = useUi((st) => st.lookingUp);
  const track = useUi((st) => st.track);
  const busy = useUi((st) => st.viewer !== null || st.sheet !== null);
  const nearChamber = useUi((st) => st.nearChamber);
  const inTunnel = phase === "tunnel" || phase === "letter";

  return (
    <div className={s.hud}>
      <div className={`${s.topRight} ${!begun || busy ? s.hidden : ""}`}>
        {gyroAvailable && inTunnel && (
          <button type="button" className={s.round} aria-pressed={gyro} aria-label="Look around by tilting your phone" onClick={onGyro}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <rect x="7" y="3" width="10" height="18" rx="2" />
              <path d="M3 9c-1 2-1 4 0 6M21 9c1 2 1 4 0 6" />
            </svg>
          </button>
        )}
        <button type="button" className={s.round} aria-pressed={muted} aria-label={muted ? "Turn sound on" : "Mute sound"} onClick={() => setMuted(!muted)}>
          {muted ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M4 9h4l5-4v14l-5-4H4z" />
              <path d="M17 9l4 6M21 9l-4 6" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M4 9h4l5-4v14l-5-4H4z" />
              <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
            </svg>
          )}
        </button>
      </div>

      {/* look up past ~25° and the sky shows what's playing */}
      <div className={s.music} data-shown={lookingUp && inTunnel && !busy} aria-hidden={!(lookingUp && inTunnel)}>
        <span>
          <small>Now playing</small>
          {TRACKS[track]?.title}
        </span>
        <button type="button" className={s.pill} onClick={nextTrack} tabIndex={lookingUp ? 0 : -1}>
          Next
        </button>
      </div>

      <button type="button" className={`${s.pill} ${s.back} ${chamber === null ? s.hidden : ""}`} onClick={onLeaveChamber} tabIndex={chamber === null ? -1 : 0}>
        Back to the tunnel
      </button>
      <button
        type="button"
        className={`${s.pill} ${s.back} ${nearChamber === null || chamber !== null || busy ? s.hidden : ""}`}
        onClick={() => nearChamber !== null && onEnterChamber(nearChamber)}
        tabIndex={nearChamber === null || chamber !== null ? -1 : 0}
      >
        Look inside
      </button>

      {inTunnel && (
        <ul className={s.index} aria-label="Memories">
          {memories.map((m, i) => (
            <li key={m.id}>
              <button type="button" className={s.pill} onClick={() => onOpen(i)}>
                Open memory: {m.caption || "untitled"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Beat 4: the letter on a pale slab over the final chamber, rising line by line as it's read. */
function LetterChamber({ onAdd, onBack }: { onAdd: () => void; onBack: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const items = root.current!.querySelectorAll<HTMLElement>(`.${s.reveal}`);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // shown once its top passes 70% of the viewport; hidden again if you scroll back below it
          const shown = e.isIntersecting || e.boundingClientRect.top < 0;
          e.target.setAttribute("data-shown", String(shown));
        }
      },
      { rootMargin: "0px 0px -30% 0px" },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className={s.letter}>
      <article className={s.slab} aria-labelledby="letter-title">
        <h2 id="letter-title" className={s.reveal}>
          {LETTER.salutation}
        </h2>
        <div className={s.body}>
          {LETTER.paragraphs.map((p) => (
            <p key={p.slice(0, 24)} className={s.reveal}>
              {p}
            </p>
          ))}
        </div>
        <p className={`${s.sign} ${s.reveal}`}>
          {LETTER.signOff}
          <br />
          <span>{LETTER.signature}</span>
        </p>
      </article>
      <div className={s.finale}>
        <p className={s.reveal}>{TITLE}</p>
        <div className={`${s.actions} ${s.reveal}`}>
          <button type="button" className={s.primary} onClick={onAdd}>
            Add a memory
          </button>
          <button type="button" className={s.pill} onClick={onBack}>
            Go back through the tunnel
          </button>
        </div>
      </div>
    </div>
  );
}
