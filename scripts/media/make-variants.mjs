// Smaller copies of the editorial quiz pictures, and one colour per cover.
//
// The catalogue's covers are 1200 to 1600 px wide (up to 430 KB) and its outcome pictures are 1024 px squares of
// about 1.3 MB, so a page that shows a quiz's outcomes would weigh 10 MB. This reads the public listing, writes the
// copies to a local folder and, with --upload, adds them to R2 next to the originals:
//
//   cover-<hash>.webp      -> cover-<hash>.w640.webp, cover-<hash>.w1280.webp
//   outcome-0-<hash>.webp  -> outcome-0-<hash>.m120.webp, outcome-0-<hash>.m240.webp, outcome-0-<hash>.m640.webp
//
// An outcome is a round medal drawn on black, a little inside its square. The "m" copies cut 4% of each side, so
// the medal reaches the edge and a round crop shows no black ring.
//
// Nothing is replaced or deleted: the keys are new, and apps/web/src/lib/picture.ts asks for them only for
// pictures under quiz-images/editorial/. To undo, delete the keys listed in <folder>/uploaded.txt.
//
// Needs cwebp and ImageMagick (brew install webp imagemagick).
//   node scripts/media/make-variants.mjs <folder> [--upload]
import { execFile } from "node:child_process";
import { appendFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const API = "https://api.funsona.com/api";
const EDITORIAL = "/media/quiz-images/editorial/";
const BUCKET = "funsona-quiz-images";
const COPIES = {
  cover: [{ name: "w640", width: 640, quality: 70 }, { name: "w1280", width: 1280, quality: 68 }],
  outcome: [{ name: "m120", width: 120, quality: 72 }, { name: "m240", width: 240, quality: 74 }, { name: "m640", width: 640, quality: 78 }],
};
const MEDAL_TRIM = 0.04;

const [folder, ...flags] = process.argv.slice(2);
if (!folder) throw new Error("Say where to write the copies: make-variants.mjs <folder> [--upload]");
const upload = flags.includes("--upload");

const exists = (path) => stat(path).then(() => true, () => false);

async function catalogue() {
  const quizzes = [];
  for (let page = 1; ; page++) {
    const { data, meta } = await (await fetch(`${API}/quizzes?limit=50&page=${page}`)).json();
    quizzes.push(...data);
    if (quizzes.length >= meta.total || data.length === 0) return quizzes;
  }
}

async function inParallel(items, workers, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) await work(item);
  }));
}

/** The cover's strongest colour, as an OKLCH hue. The page picks lightness and chroma, so text on it stays legible. */
async function hueOf(file) {
  const { stdout } = await run("magick", [file, "-resize", "64x64!", "-depth", "8", "rgb:-"], { encoding: "buffer", maxBuffer: 1e6 });
  let x = 0;
  let y = 0;
  for (let i = 0; i < stdout.length; i += 3) {
    const [r, g, b] = [0, 1, 2].map((k) => {
      const v = stdout[i + k] / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const chroma = Math.hypot(A, B);
    // Squared again, so a small vivid area outweighs a large dull one.
    x += A * chroma * chroma;
    y += B * chroma * chroma;
  }
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

const pictures = new Map();
const quizzes = await catalogue();
for (const quiz of quizzes) {
  const add = (url, kind) => {
    if (!url?.includes(EDITORIAL)) return;
    pictures.set(url, { url, kind, key: url.slice(url.indexOf("quiz-images/") + "quiz-images/".length) });
  };
  add(quiz.cover_url, "cover");
  for (const outcome of quiz.content?.outcomes ?? []) add(outcome.image_url ?? outcome.imageUrl, "outcome");
}

const hues = {};
const made = [];
await inParallel(pictures.values(), 3, async ({ url, kind, key }) => {
  const original = join(folder, key);
  await mkdir(dirname(original), { recursive: true });
  if (!(await exists(original))) await writeFile(original, Buffer.from(await (await fetch(url)).arrayBuffer()));
  for (const { name, width, quality } of COPIES[kind]) {
    const named = (path) => path.replace(/\.\w+$/, `.${name}.webp`);
    const copy = named(original);
    if (!(await exists(copy))) {
      const { stdout } = await run("magick", ["identify", "-format", "%w", original]);
      const trim = Math.round(Number(stdout) * MEDAL_TRIM);
      const side = String(Number(stdout) - 2 * trim);
      const crop = kind === "outcome" ? ["-crop", String(trim), String(trim), side, side] : [];
      await run("cwebp", ["-quiet", "-q", String(quality), ...crop, "-resize", String(width), "0", original, "-o", copy]);
    }
    made.push({ copy, key: named(key) });
  }
  if (kind === "cover") hues[key.split("/").at(-1).replace(/^cover-|\.\w+$/g, "")] = await hueOf(original);
});

await writeFile(
  join(root, "apps/web/src/lib/cover-hues.json"),
  `${JSON.stringify(Object.fromEntries(Object.entries(hues).sort()), null, 2)}\n`,
);
console.log(`${quizzes.length} quizzes, ${pictures.size} pictures, ${made.length} copies in ${folder}`);

if (upload) {
  const log = join(folder, "uploaded.txt");
  const done = new Set((await readFile(log, "utf8").catch(() => "")).split("\n"));
  const waiting = made.filter(({ key }) => !done.has(key));
  // One wrangler for the whole list. The repo's wrangler 3 sends one object per process, which stalled the machine.
  const list = join(folder, "upload.json");
  await writeFile(list, JSON.stringify(waiting.map(({ copy, key }) => ({ key, file: copy }))));
  await run("pnpm", ["dlx", "wrangler@4", "r2", "bulk", "put", BUCKET, "--filename", list, "--remote", "--concurrency", "6",
    "--content-type", "image/webp", "--cache-control", "public, max-age=31536000, immutable"], { cwd: tmpdir(), maxBuffer: 1e8 });
  await appendFile(log, waiting.map(({ key }) => `${key}\n`).join(""));
  console.log(`uploaded, listed in ${log}`);
}
