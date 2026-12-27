import { useEffect, useRef, useState } from "react";

const GATHER_MS = 650;
const TURN_MS = 1700;
const STAY_MS = 750;
/** A second tap of a double tap on "Ver resultado" is not somebody who wants to skip this. */
const DEAF_MS = 400;

/** The moment before the result: the cast makes a ring, the light goes round, slows down and stays on who the person is.
 *  A tap or a key goes straight to the result. */
export function useReveal(active: boolean, count: number, winner: number, onEnd: () => void) {
  const [light, setLight] = useState<{ on: number | null; won: boolean }>({ on: null, won: false });
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });

  useEffect(() => {
    if (!active) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    // Whole laps and then on to the winner. Each step takes longer than the one before.
    const steps = count * (count > 6 ? 1 : 2) + winner + 1;
    const weights = Array.from({ length: steps }, (_, k) => 0.25 + (k / steps) ** 3 * 3);
    const unit = TURN_MS / weights.reduce((sum, weight) => sum + weight, 0);
    let at = GATHER_MS;
    weights.forEach((weight, k) => {
      timers.push(setTimeout(() => setLight({ on: k % count, won: false }), at));
      at += weight * unit;
    });
    timers.push(setTimeout(() => setLight({ on: winner, won: true }), at));
    timers.push(setTimeout(() => end.current(), at + STAY_MS));

    const opened = performance.now();
    const skip = (event: Event) => {
      if (performance.now() - opened < DEAF_MS) return;
      if (event instanceof KeyboardEvent && (event.repeat || !["Enter", " ", "Escape"].includes(event.key))) return;
      event.preventDefault();
      end.current();
    };
    document.addEventListener("pointerdown", skip);
    document.addEventListener("keydown", skip);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("pointerdown", skip);
      document.removeEventListener("keydown", skip);
      setLight({ on: null, won: false });
    };
  }, [active, count, winner]);

  return light;
}
