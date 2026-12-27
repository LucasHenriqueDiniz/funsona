import hues from "./cover-hues.json";

// Smaller copies exist only for the editorial pictures, made by scripts/media/make-variants.mjs. A picture somebody
// uploaded is asked for as it is.
const EDITORIAL = "/media/quiz-images/editorial/";

const copy = (url: string, name: string) => (url.includes(EDITORIAL) ? url.replace(/\.\w+$/, `.${name}.webp`) : url);

export const coverPicture = (url: string, width: 640 | 1280) => copy(url, `w${width}`);

/** A cover of an original quiz has its subject at the top, over the title, so a shared link shows another crop of the picture
 *  (scripts/originals/pictures.mjs makes both). */
export const sharedCover = (url: string) => (url.includes(`${EDITORIAL}originals/`) ? copy(url, "share") : url);

/** An outcome, cut so that the medal in it fills a round frame. */
export const medalPicture = (url: string, width: 240 | 640) => copy(url, `m${width}`);

/** Violet, for a quiz with no cover or a cover somebody uploaded. */
const DEFAULT_HUE = 285;

/** The OKLCH hue of the cover's strongest colour. The stylesheet picks lightness and chroma. */
export function coverHue(url: string | null | undefined): number {
  const id = url?.match(/\/cover-(\w+)\.\w+$/)?.[1];
  return (hues as Record<string, number>)[id ?? ""] ?? DEFAULT_HUE;
}
