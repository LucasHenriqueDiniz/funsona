import { useEffect, useRef, type CSSProperties } from "react";
import type { Reveal } from "@funsona/shared";
import "@/styles/games.css";

/** Seven squares each way: see .hidden-tiles. */
const TILES = 49;
/** How many pixels across the picture has at each step. After the last one it is whole. */
const PIXELS = [5, 7, 10, 14, 20, 30, 46, 80];

/** The order in which the squares leave: the same every time for the same picture, and not a line anybody can follow. */
function orderOf(seed: string): number[] {
  let state = [...seed].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
  const order = Array.from({ length: TILES }, (_, i) => i);
  for (let i = TILES - 1; i > 0; i--) {
    state = (state * 1103515245 + 12345) >>> 0;
    const j = state % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

interface HiddenProps {
  id: string;
  src: string;
  effect: Reveal;
  /** From 0, hidden, to 1, whole. */
  shown: number;
  alt: string;
  onLoad?: () => void;
}

/** A picture that shows itself little by little. */
export default function Hidden({ id, src, effect, shown, alt, onLoad }: HiddenProps) {
  const picture = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const loaded = useRef(onLoad);
  loaded.current = onLoad;

  // A picture that is already in the cache may be ready before React listens.
  useEffect(() => {
    if (picture.current?.complete && picture.current.naturalWidth) loaded.current?.();
  }, [src]);

  const step = effect === "pixels" && shown < 1 ? Math.floor(shown * PIXELS.length) : null;
  useEffect(() => {
    const image = picture.current;
    const target = canvas.current;
    if (step === null || !image || !target) return;
    const draw = () => {
      const { width, height } = target.getBoundingClientRect();
      if (!width || !image.naturalWidth) return;
      target.width = PIXELS[step];
      target.height = Math.max(1, Math.round((PIXELS[step] * height) / width));
      const scale = Math.max(target.width / image.naturalWidth, target.height / image.naturalHeight);
      const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
      target.getContext("2d")?.drawImage(image, (target.width - w) / 2, (target.height - h) / 2, w, h);
    };
    draw();
    image.addEventListener("load", draw);
    return () => image.removeEventListener("load", draw);
  }, [step, src]);

  // The first squares leave at once, so that there is something to look at.
  const gone = effect === "tiles" ? (shown >= 1 ? TILES : 3 + Math.floor(shown * (TILES - 9))) : 0;
  return (
    <span className="hidden-picture" data-effect={effect} data-whole={shown >= 1 ? "" : undefined} style={{ "--shown": shown } as CSSProperties}>
      <img ref={picture} src={src} alt={alt} onLoad={() => loaded.current?.()} />
      {step !== null && <canvas ref={canvas} aria-hidden="true" />}
      {effect === "tiles" && (
        <span className="hidden-tiles" aria-hidden="true">
          {orderOf(id).map((place, i) => <i key={i} data-gone={place < gone ? "" : undefined} />)}
        </span>
      )}
    </span>
  );
}
