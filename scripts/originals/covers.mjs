// The covers of the original quizzes, from a folder with two pictures of each to the copies that the site asks for:
//
//   <slug>.png         1280 x 960, the page. A phone shows the 35% in the middle, and the title covers what is under a third of
//                      the height: the subject goes in the middle and at the top
//   <slug>.share.png   1200 x 630, the shared link, with the subject in the middle
//
// It writes cover-<id>.webp and its w640, w1280 and share copies in the folder, the name of the cover in quizzes/<slug>.json and
// the colour in cover-hues.json: the strongest of the picture, or the `hue` of covers.json. With --upload it adds the files to
// R2. The id comes from both pictures, so another picture has another name and nothing on R2 is replaced. Where each one is from,
// and its licence, is in covers.json.
//
// Needs cwebp and ImageMagick (brew install webp imagemagick).
//   node scripts/originals/covers.mjs <folder> [--upload]

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { ROOT } from "../adsense-core/rewrite/lib.mjs";
import { hueOf } from "../media/hue.mjs";

const run = promisify(execFile);
const [given, ...flags] = process.argv.slice(2);
if (!given) throw new Error("Say where the pictures are: covers.mjs <folder> [--upload]");
const folder = resolve(given);
const HUES = join(ROOT, "apps/web/src/lib/cover-hues.json");
const COPIES = [["", 1280, 70], [".w1280", 1280, 68], [".w640", 640, 70], [".share", 1200, 72]];

const sources = JSON.parse(await readFile(join(ROOT, "scripts/originals/covers.json"), "utf8"));
const hues = JSON.parse(await readFile(HUES, "utf8"));
const files = [];
for (const name of (await readdir(folder)).filter((file) => /^[a-z0-9-]+\.png$/.test(file))) {
  const slug = name.replace(/\.png$/, "");
  if (!sources[slug]) throw new Error(`${slug} has no line in covers.json: a cover needs its source and licence`);
  const picture = join(folder, name);
  const shared = join(folder, `${slug}.share.png`);
  const id = createHash("sha256").update(await readFile(picture)).update(await readFile(shared)).digest("hex").slice(0, 16);
  for (const [suffix, width, quality] of COPIES) {
    const file = `cover-${id}${suffix}.webp`;
    const from = suffix === ".share" ? shared : picture;
    await run("cwebp", ["-quiet", "-q", String(quality), "-resize", String(width), "0", from, "-o", join(folder, file)]);
    files.push({ key: `editorial/originals/${file}`, file: join(folder, file) });
  }
  hues[id] = sources[slug].hue ?? (await hueOf(picture));
  const path = join(ROOT, "scripts/originals/quizzes", `${slug}.json`);
  const quiz = JSON.parse(await readFile(path, "utf8"));
  await writeFile(path, `${JSON.stringify({ ...quiz, cover: `cover-${id}.webp` }, null, 2)}\n`);
  console.log(`${slug}: cover-${id}.webp, hue ${hues[id]}`);
}
await writeFile(HUES, `${JSON.stringify(Object.fromEntries(Object.entries(hues).sort()), null, 2)}\n`);

if (flags.includes("--upload")) {
  // One wrangler for the whole list, as in scripts/media/make-variants.mjs.
  const list = join(folder, "upload.json");
  await writeFile(list, JSON.stringify(files));
  await run("pnpm", ["dlx", "wrangler@4", "r2", "bulk", "put", "funsona-quiz-images", "--filename", list, "--remote", "--concurrency", "6",
    "--content-type", "image/webp", "--cache-control", "public, max-age=31536000, immutable"], { cwd: tmpdir(), maxBuffer: 1e8 });
  console.log(`${files.length} files on R2`);
}
