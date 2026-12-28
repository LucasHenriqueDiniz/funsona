// The pictures of the original quizzes, from a folder of PNG files to the copies that the site asks for:
//
//   <slug>.png         the cover, 1280 x 960, or wider with the same height. A phone shows the 35% in the middle, and the title
//                      covers what is under a third of the height: the subject goes in the middle and at the top
//   <slug>.share.png   the shared link, 1200 x 630, with the subject in the middle
//   <slug>.desk.png    the cover for a computer, 1600 x 900, with the subject at the right
//   <slug>.wide.png    the cards of the lists, 1280 x 880 and 960 x 1280, with the title written on them. Only the drawn covers of
//   <slug>.tall.png    stickers/ have these three, and the page knows it by the "s" in the name of the cover
//   <slug>.<id>.png    what belongs to a result (its key), a question or an item of a tier list (its id). A result is a square of
//                      640 or more that the page cuts round, a question is 1024 x 576 and an item is a square of 240. The two
//                      sides of a duel are q1-a1 and q1-a2, 1024 x 768
//
// The emoji beside an answer (its `sticker`) becomes a sticker with a white edge, one file for all the quizzes.
//
// It writes the webp copies in the folder, the name of each in quizzes/<slug>.json and the colour of the cover, the strongest of the
// picture, in cover-hues.json, where the colour of a drawn cover that no quiz has any more goes away. With --upload it adds the
// files to R2. A name comes from what is in the file, so another picture has another name and nothing on R2 is replaced. Where a
// photo is from, and its licence, is in stickers/photos.json. What needs a credit on the page is in the `credits` of the quiz.
//
// Needs cwebp and ImageMagick (brew install webp imagemagick).
//   node scripts/originals/pictures.mjs <folder> [--upload]

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { ROOT } from "../adsense-core/rewrite/lib.mjs";
import { hueOf } from "../media/hue.mjs";
import { emojiCode, emojiFile } from "./stickers/assets.mjs";

const run = promisify(execFile);
const [given, ...flags] = process.argv.slice(2);
if (!given) throw new Error("Say where the pictures are: pictures.mjs <folder> [--upload]");
const folder = resolve(given);
const HUES = join(ROOT, "apps/web/src/lib/cover-hues.json");
/** The end of the name, the height and the quality of each copy. The page asks for the ends of apps/web/src/lib/picture.ts. */
const COPIES = {
  cover: [["", 960, 70], [".w1280", 960, 68], [".w640", 480, 70]],
  share: [[".share", 630, 72]],
  desk: [[".desk", 900, 70]],
  wide: [[".wide", 616, 74]],
  tall: [[".tall", 960, 72]],
  outcomes: [["", 640, 78], [".m640", 640, 78], [".m240", 240, 74]],
  questions: [["", 576, 72]],
  items: [["", 240, 80]],
  sides: [["", 768, 70]],
};

const hues = JSON.parse(await readFile(HUES, "utf8"));
const files = [];

/** A name says what is in the file, so a copy that is there is the right one. */
async function copies(kind, name, from) {
  for (const [suffix, height, quality] of COPIES[kind]) {
    const file = `${name}${suffix}.webp`;
    if (!existsSync(join(folder, file))) await run("cwebp", ["-quiet", "-q", String(quality), "-resize", "0", String(height), from, "-o", join(folder, file)]);
    files.push({ key: `editorial/originals/${file}`, file: join(folder, file) });
  }
}
/** Some at a time: each of them is a process. */
async function each(list, one, many = 4) {
  const queue = [...list];
  await Promise.all(Array.from({ length: many }, async () => {
    while (queue.length) await one(queue.shift());
  }));
}
const idOf = async (...paths) => {
  const hash = createHash("sha256");
  for (const path of paths) hash.update(await readFile(path));
  return hash.digest("hex").slice(0, 16);
};

const stickers = new Set();
async function sticker(emoji) {
  const name = `${emojiCode(emoji)}.webp`;
  if (stickers.has(name)) return;
  stickers.add(name);
  const file = join(folder, `sticker-${name}`);
  // The edge is the shape of the emoji, grown and white, under it.
  if (!existsSync(file)) await run("magick", [await emojiFile(emoji), "-resize", "112x112", "-gravity", "center", "-background", "none", "-extent", "132x132",
    "(", "+clone", "-alpha", "extract", "-morphology", "Dilate", "Disk:5.3", "-blur", "0x0.8", "-background", "white", "-alpha", "shape", ")", "+swap", "-composite", "-quality", "82", file]);
  files.push({ key: `editorial/stickers/${name}`, file });
}

// The key of a result may have an underscore. A picture that no quiz takes stops the script, since a result without one looks fine here.
const NAME = /^([a-z0-9-]+)\.(?:([a-z0-9_-]+)\.)?png$/;
const names = (await readdir(folder)).filter((name) => name.endsWith(".png"));
const odd = names.filter((name) => !NAME.test(name));
if (odd.length) throw new Error(`The name of a picture is <slug>.<result, question or format>.png, and not ${odd.join(", ")}`);
const EXTRA = ["share", "desk", "wide", "tall"];
for (const slug of new Set(names.map((name) => name.match(NAME)[1]))) {
  const path = join(ROOT, "scripts/originals/quizzes", `${slug}.json`);
  const quiz = JSON.parse(await readFile(path, "utf8"));

  if (names.includes(`${slug}.png`)) {
    const picture = join(folder, `${slug}.png`);
    const extra = EXTRA.filter((kind) => names.includes(`${slug}.${kind}.png`));
    const pathOf = (kind) => join(folder, `${slug}.${kind}.png`);
    const id = `${extra.includes("wide") ? "s" : ""}${await idOf(picture, ...extra.map(pathOf))}`;
    await copies("cover", `cover-${id}`, picture);
    for (const kind of extra) await copies(kind, `cover-${id}`, pathOf(kind));
    hues[id] = await hueOf(picture);
    quiz.cover = `cover-${id}.webp`;
  }

  const own = names.map((name) => name.match(NAME)).filter(([, of, id]) => of === slug && id && !EXTRA.includes(id)).map(([, , id]) => id);
  await each(own, async (id) => {
    const [, asked, chosen] = id.match(/^(q\d+)-(a\d)$/) ?? [];
    const side = quiz.questions?.find((one) => one.id === asked)?.options?.find((one) => one.id === chosen);
    const kind = side ? "sides" : ["outcomes", "questions", "items"].find((part) => quiz[part]?.some((entry) => (entry.key ?? entry.id) === id));
    if (!kind) throw new Error(`${slug} has no result, question or item named ${id}`);
    const picture = join(folder, `${slug}.${id}.png`);
    const name = `${kind.slice(0, -1)}-${await idOf(picture)}`;
    await copies(kind, name, picture);
    (side ?? quiz[kind].find((entry) => (entry.key ?? entry.id) === id)).image = `${name}.webp`;
  });
  // A version in another language has the stickers of the original, which are on R2.
  if (!quiz.version_of) await each((quiz.questions ?? []).flatMap(({ answers = [] }) => answers.flatMap(({ sticker: emoji }) => emoji ?? [])), sticker);
  await writeFile(path, `${JSON.stringify(quiz, null, 2)}\n`);
  console.log(`${slug}: ${quiz.cover ?? "no cover"}, and ${own.length} pictures inside`);
}
const QUIZZES = join(ROOT, "scripts/originals/quizzes");
const used = new Set((await Promise.all((await readdir(QUIZZES)).map((name) => readFile(join(QUIZZES, name), "utf8")))).map((text) => JSON.parse(text).cover?.slice(6, -5)));
const kept = Object.entries(hues).filter(([id]) => !/^s[0-9a-f]{16}$/.test(id) || used.has(id));
await writeFile(HUES, `${JSON.stringify(Object.fromEntries(kept.sort()), null, 2)}\n`);

if (flags.includes("--upload")) {
  // One wrangler for the whole list, as in scripts/media/make-variants.mjs.
  const list = join(folder, "upload.json");
  await writeFile(list, JSON.stringify(files));
  await run("pnpm", ["dlx", "wrangler@4", "r2", "bulk", "put", "funsona-quiz-images", "--filename", list, "--remote", "--concurrency", "6",
    "--content-type", "image/webp", "--cache-control", "public, max-age=31536000, immutable"], { cwd: tmpdir(), maxBuffer: 1e8 });
  console.log(`${files.length} files on R2`);
}
