"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { setLenis } from "@/lib/lenis";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Lenis is the only smooth scroll. GSAP's ticker drives Lenis, so ScrollTrigger and Lenis share
 * one clock (pattern from Ian's portfolio). Never add ScrollSmoother on top of this.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // lerp 0.1 gives scroll-scrubbed scenes their easing; touch keeps native momentum (syncTouch off)
    const lenis = new Lenis({ autoRaf: false, lerp: 0.1, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    setLenis(lenis);

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      setLenis(null);
    };
  }, []);

  return <>{children}</>;
}
