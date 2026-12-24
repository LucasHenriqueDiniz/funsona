import { useEffect, useState } from "react";
import type { Reveal } from "@funsona/shared";
import Hidden from "../play/Hidden";

const STEP_MS = 140;
/** It opens, stays open for a while and starts again. */
const OPEN = 34;
const TOTAL = 48;

/** One of the ways a picture shows itself, over and over. */
export default function RevealDemo({ effect, src }: { effect: Reveal; src: string }) {
  const [tick, setTick] = useState(12);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      if (!document.hidden) setTick((before) => (before + 1) % TOTAL);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, []);
  return <Hidden id="exemplo" src={src} effect={effect} shown={Math.min(1, tick / OPEN)} alt="" />;
}
