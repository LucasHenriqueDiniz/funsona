// What the drawings are made of, kept in .cache/stickers (not in git) and fetched the first time it is asked for:
// - photos/<name>.webp   the subject of a CC0 photo with nothing behind it, from R2. photos.json says where each photo is from
// - emoji/<codes>.webp   Microsoft's Fluent emoji in 3D (MIT), from the package @lobehub/fluent-emoji-3d
// - sofia-900.woff2      the font of the site's titles, Sofia Sans Extra Condensed (OFL)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "../../adsense-core/rewrite/lib.mjs";

export const CACHE = join(ROOT, ".cache/stickers");
export const PHOTOS = JSON.parse(readFileSync(new URL("./photos.json", import.meta.url), "utf8"));
export const PHOTO_KEY = "editorial/stickers/photos";
const OURS = "https://api.funsona.com/media/quiz-images";
const CDN = "https://cdn.jsdelivr.net/npm";

async function kept(file, url) {
  const path = join(CACHE, file);
  if (existsSync(path)) return path;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.from(await answer.arrayBuffer()));
  return path;
}

export const photoFile = (name) => kept(`photos/${name}.webp`, `${OURS}/${PHOTO_KEY}/${name}.webp`);
export const fontFile = () => kept("sofia-900.woff2", `${CDN}/@fontsource/sofia-sans-extra-condensed@5.3.1/files/sofia-sans-extra-condensed-latin-900-normal.woff2`);

export const isEmoji = (text) => /\p{Extended_Pictographic}|[\u{1f1e6}-\u{1f1ff}]|\u20e3/u.test(text);
/** The name of an emoji on R2: its code points, without the mark that asks for colour. */
export const emojiCode = (text) => [...text].map((c) => c.codePointAt(0).toString(16)).filter((code) => code !== "fe0f").join("-");
/** The package writes that mark in some names and not in others. */
export async function emojiFile(text) {
  const code = emojiCode(text);
  const path = join(CACHE, `emoji/${code}.webp`);
  if (existsSync(path)) return path;
  const asked = [...text].map((c) => c.codePointAt(0).toString(16)).join("-");
  for (const name of new Set([asked, code, `${code}-fe0f`])) {
    const file = await kept(`emoji/${code}.webp`, `${CDN}/@lobehub/fluent-emoji-3d@1.1.0/assets/${name}.webp`).catch(() => null);
    if (file) return file;
  }
  throw new Error(`no emoji ${text} (${asked}) in the set`);
}
