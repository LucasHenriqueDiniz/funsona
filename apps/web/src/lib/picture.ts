import hues from "./cover-hues.json";

// Smaller copies exist only for the editorial pictures, made by scripts/media/make-variants.mjs. A picture somebody
// uploaded is asked for as it is.
const EDITORIAL = "/media/quiz-images/editorial/";

const copy = (url: string, name: string) => (url.includes(EDITORIAL) ? url.replace(/\.\w+(#[\w.-]+)?$/, `.${name}.webp`) : url);

export const coverPicture = (url: string, width: 640 | 1280) => copy(url, `w${width}`);

/** A cover of an original quiz has its subject at the top, over the title, so a shared link shows another crop of the picture
 *  (scripts/originals/pictures.mjs makes both). */
export const sharedCover = (url: string) => (url.includes(`${EDITORIAL}originals/`) ? copy(url, "share") : url);

/** A cover drawn as a sticker (scripts/originals/stickers) comes with two cards that have the title written on them, one for a place
 *  that is wider than tall and one for the others, and with the cover of a computer, whose subject leaves room for the title. */
export const hasCards = (url: string | null | undefined) => /\/originals\/cover-s\w+\.webp/.test(url ?? "");
export const cardPicture = (url: string, shape: "wide" | "tall" | "desk") => copy(url, shape);

/** The scene that goes on a drawn cover, when the quiz is about somebody else's work. The end of the address of the cover says which:
 *  the id of a GIF of the owner's channel, or a video of the owner's and one of its three frames. */
export function coverScene(url: string | null | undefined): string | null {
  const [, id, frame] = (hasCards(url) && url?.match(/#([\w-]+)(?:\.([123]))?$/)) || [];
  if (!id) return null;
  return frame ? `https://i.ytimg.com/vi_webp/${id}/maxres${frame}.webp` : `https://media.giphy.com/media/${id}/giphy.webp`;
}

/** A small picture beside the words of an answer, and not a picture that is the answer. */
export const isSticker = (url: string | null | undefined) => Boolean(url?.includes(`${EDITORIAL}stickers/`));

/** A GIF from the channel of whoever owns it. It plays straight from GIPHY, which asks nobody to keep a copy, and the end of the
 *  address says which of its sizes. */
export const isGif = (url: string) => /^https:\/\/media\.giphy\.com\/media\/\w+\/giphy\.webp$/.test(url);
const gifAs = (url: string, size: string) => url.replace("giphy.webp", size);

/** A picture of somebody else's work, wider than tall: a GIF, or a frame of a video of the owner's channel, straight from YouTube. */
export const isScene = (url: string) => isGif(url) || url.startsWith("https://i.ytimg.com/vi_webp/");

/** The first frame, for who asks for less motion. */
export const stillGif = (url: string) => gifAs(url, "giphy_s.gif");

/** The first frame at 480 px, for a list. */
export const cardGif = (url: string) => gifAs(url, "480w_s.jpg");

/** An outcome, cut so that the medal in it fills a round frame. The small one of a GIF is six frames of it. */
export function medalPicture(url: string, width: 240 | 640): string {
  if (!isScene(url)) return copy(url, `m${width}`);
  return width === 640 ? url : isGif(url) ? gifAs(url, "200_d.webp") : url.replace("/maxres", "/mq");
}

/** Violet, for a quiz with no cover or a cover somebody uploaded. */
const DEFAULT_HUE = 285;

/** The OKLCH hue of the cover's strongest colour. The stylesheet picks lightness and chroma. */
export function coverHue(url: string | null | undefined): number {
  const id = url?.match(/\/cover-(\w+)\.\w+(?:#[\w.-]+)?$/)?.[1];
  return (hues as Record<string, number>)[id ?? ""] ?? DEFAULT_HUE;
}
