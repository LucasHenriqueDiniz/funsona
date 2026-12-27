import { sharedCover } from "./picture";

/** The picture a shared link shows. WhatsApp, Facebook and X draw JPG, PNG and WebP, and ignore SVG and AVIF. */
export const DEFAULT_SHARE_IMAGE = "/og-default.png";

export function quizShareImage(coverUrl: string | null | undefined): string {
  return coverUrl && /\.(jpe?g|png|webp)(\?|#|$)/i.test(coverUrl) ? sharedCover(coverUrl) : DEFAULT_SHARE_IMAGE;
}
