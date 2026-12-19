"use client";

import { useEffect } from "react";
import { lockScroll } from "@/lib/lenis";

/** The root layout starts locked for the gate; pages without a gate open it straight away. */
export function UnlockScroll() {
  useEffect(() => lockScroll(false), []);
  return null;
}
