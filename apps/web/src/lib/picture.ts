import hues from "./cover-hues.json";

// Smaller copies exist only for the editorial pictures, made by scripts/media/make-variants.mjs. A picture somebody
// uploaded is asked for as it is.
const EDITORIAL = "/media/quiz-images/editorial/";

/** 240 and 640 for an outcome (a square), 640 and 1280 for a cover. */
export function picture(url: string, width: 240 | 640 | 1280): string;
export function picture(url: string | null | undefined, width: 240 | 640 | 1280): string | undefined;
export function picture(url: string | null | undefined, width: 240 | 640 | 1280): string | undefined {
  if (!url) return undefined;
  return url.includes(EDITORIAL) ? url.replace(/\.\w+$/, `.w${width}.webp`) : url;
}

/** Violet, for a quiz with no cover or a cover somebody uploaded. */
const DEFAULT_HUE = 285;

/** The OKLCH hue of the cover's strongest colour. The stylesheet picks lightness and chroma. */
export function coverHue(url: string | null | undefined): number {
  const id = url?.match(/\/cover-(\w+)\.\w+$/)?.[1];
  return (hues as Record<string, number>)[id ?? ""] ?? DEFAULT_HUE;
}
