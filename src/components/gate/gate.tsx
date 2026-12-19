"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { lockScroll } from "@/lib/lenis";
import { preloadAudio, unlockAudio } from "@/lib/audio";
import { SUBLINE } from "@/lib/content";
import { ui } from "@/lib/journey/state";
import { preloadMusic, startMusic } from "@/lib/sound";
import s from "./gate.module.css";

/** A plate of the drive's first frame, AVIF with WebP fallback, two sizes. */
function Plate({ name, className }: { name: "night" | "day"; className: string }) {
  return (
    <picture className={`${s.plate} ${className}`}>
      <source type="image/avif" srcSet={`/gate/${name}-720.avif 720w, /gate/${name}-1080.avif 1080w`} sizes="(min-aspect-ratio: 9/16) 100vw, 56svh" />
      <img
        src={`/gate/${name}-720.webp`}
        srcSet={`/gate/${name}-720.webp 720w, /gate/${name}-1080.webp 1080w`}
        sizes="(min-aspect-ratio: 9/16) 100vw, 56svh"
        width={1080}
        height={1920}
        alt=""
        fetchPriority={name === "night" ? "high" : "auto"}
        decoding="async"
      />
    </picture>
  );
}

/**
 * Beat 0 (BRIEF.md §5). Pre-dawn over the course; Begin unlocks audio, raises the sun and
 * opens the page. The lit frame is frame 0 of the scroll-scrubbed drive (Phase 2).
 */
export function Gate({ nextId, overlay = false }: { nextId: string; overlay?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const [begun, setBegun] = useState(false);

  useEffect(() => {
    // A reload mid-page should land back on the gate, not behind it
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    lockScroll(true);
    void preloadAudio();
    void preloadMusic();

    const gate = root.current!;
    const img = gate.querySelector<HTMLImageElement>(`.${s.night} img`);
    const ready = () => gate.setAttribute("data-ready", "");
    const fallback = window.setTimeout(ready, 2500);
    if (!img || img.complete) ready();
    else {
      img.addEventListener("load", ready, { once: true });
      img.addEventListener("error", ready, { once: true });
    }
    return () => {
      window.clearTimeout(fallback);
      img?.removeEventListener("load", ready);
      img?.removeEventListener("error", ready);
      lockScroll(false);
    };
  }, []);

  const { contextSafe } = useGSAP(
    () => {
      // After Begin: as the page scrolls away, the cue goes first and the frame drifts up slower than the page
      gsap.to(`.${s.cueOuter}`, {
        autoAlpha: 0,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "+=140", scrub: true },
      });
      // standalone (2D page): the frame drifts up slower than the page. Over the journey the
      // drive canvas takes the frame's place instead (handOver below).
      if (!overlay)
        gsap.to(`.${s.frameWrap}`, {
          yPercent: 18,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
    },
    { scope: root },
  );

  // contextSafe is applied at tap time (not during render) so the tweens join the gate's GSAP context
  const begin = () => contextSafe(sunrise)();

  function sunrise() {
    if (begun) return;
    unlockAudio(); // must run synchronously inside the tap
    setBegun(true);
    ui.set({ begun: true, phase: "drive" });
    startMusic();

    const q = gsap.utils.selector(root);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // hand the elements from their CSS entrance to GSAP
    gsap.set(q(`.${s.ember}`), { animation: "none", opacity: 0.6 });

    const tl = gsap.timeline({
      onComplete: () => {
        document.getElementById(nextId)?.focus({ preventScroll: true });
        if (overlay) handOver();
      },
    });

    // Over the journey: once the lit plate is showing, the drive canvas underneath draws the very same
    // frame, so the plate fades away and the canvas carries on from there when the page scrolls.
    function handOver() {
      if (!document.documentElement.hasAttribute("data-drive-ready")) {
        window.setTimeout(contextSafe(handOver), 200);
        return;
      }
      gsap.to(q(`.${s.frameWrap}, .${s.floor}`), { autoAlpha: 0, duration: 0.5, ease: "power1.out" });
      root.current?.setAttribute("data-handed-over", "");
    }

    if (reduced) {
      tl.to(q(`.${s.content}`), { autoAlpha: 0, duration: 0.4, ease: "power1.out" }, 0)
        .to(q(`.${s.shade}`), { opacity: 0, duration: 1.2, ease: "power1.inOut" }, 0)
        .to(q(`.${s.day}`), { opacity: 1, duration: 1.2, ease: "power1.inOut" }, 0)
        .to(q(`.${s.ember}`), { opacity: 0, duration: 1.2 }, 0)
        .call(() => lockScroll(false), [], 0.4)
        .to(q(`.${s.cue}`), { autoAlpha: 1, duration: 0.4 }, 1);
      return;
    }

    // The sunrise: text leaves fast (system responding), the light comes up slowly (the moment itself)
    tl.to(q(`.${s.content}`), { y: -12, autoAlpha: 0, duration: 0.4, ease: "power3.out" }, 0)
      .to(q(`.${s.frame}`), { scale: 1, duration: 2.6, ease: "power2.inOut" }, 0)
      .to(q(`.${s.shade}`), { opacity: 0, duration: 1.6, ease: "power2.inOut" }, 0.1)
      .to(q(`.${s.ember}`), { scale: 2.4, opacity: 1, duration: 1.1, ease: "power2.out" }, 0.1)
      .to(q(`.${s.day}`), { opacity: 1, duration: 1.9, ease: "power2.inOut" }, 0.15)
      .to(q(`.${s.ember}`), { opacity: 0, duration: 1, ease: "power2.inOut" }, 1.1)
      .call(() => lockScroll(false), [], 0.9)
      .fromTo(q(`.${s.cue}`), { y: 8 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: "power3.out" }, 1.5);
  }

  return (
    <section ref={root} className={s.gate} data-overlay={overlay || undefined} aria-labelledby="gate-title">
      <div className={s.frameWrap} aria-hidden>
        <div className={s.frame}>
          <Plate name="night" className={s.night} />
          <Plate name="day" className={s.day} />
          <div className={s.ember} />
        </div>
      </div>
      <div className={s.shade} aria-hidden />
      <div className={s.floor} aria-hidden />

      <div className={s.content}>
        <h1 id="gate-title" className={s.title}>
          <span className={s.line}>
            <span>Happy Birthday,</span>
          </span>{" "}
          <span className={s.line}>
            <span>Dad</span>
          </span>
        </h1>
        <p className={s.sub}>{SUBLINE}</p>
        <button type="button" className={s.begin} onClick={begin} disabled={begun}>
          <span className={s.dot} aria-hidden />
          Begin
        </button>
      </div>

      <div className={s.cueOuter} aria-hidden>
        <div className={s.cue}>
          Scroll
          <span className={s.rail} />
        </div>
      </div>
    </section>
  );
}
