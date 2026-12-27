// Another photo for the drawings: the subject cut out of it, in the cache and on R2, and its line in photos.json.
//
//   node scripts/originals/stickers/photo.mjs find "red panda"                 CC0 photos to choose from, with their addresses
//   node scripts/originals/stickers/photo.mjs add <name> <photo> <page>        the photo is an address or a file, the page says it is CC0
//   node scripts/originals/stickers/photo.mjs upload                           what R2 does not have yet
//
// `add` prints the grid to open: the middle of the face and its width, from 0 to 1, go by hand in the `face` of photos.json. Without
// it the whole cut-out counts as the face. `cover`, `share` and `medal` say where that face goes in each picture, and `pocket` the
// height of the wave that hides a photo that ends in a straight line. Needs a Mac (Vision) with cwebp and ImageMagick.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CACHE, PHOTO_KEY, PHOTOS } from "./assets.mjs";

const LIST = new URL("./photos.json", import.meta.url);
const WIDEST = 1400;
const run = (command, args) => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const save = (photos) => writeFileSync(LIST, `{\n${Object.entries(photos).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, photo]) => `  ${JSON.stringify(name)}: ${JSON.stringify(photo)}`).join(",\n")}\n}\n`);
const get = (url) => fetch(url, { headers: { "User-Agent": "quiz-image-search/1.0" } });

async function find(words) {
  const wordpress = await get(`https://wordpress.org/photos/wp-json/wp/v2/photos?${new URLSearchParams({ search: words, per_page: 8, _fields: "link,content,photo-thumbnail-url" })}`).then((r) => r.json()).catch(() => []);
  for (const photo of wordpress) console.log(photo["photo-thumbnail-url"].replace(/-\d+x\d+(?=\.\w+$)/, ""), photo.link, photo.content.rendered.replace(/<[^>]+>/g, "").trim().slice(0, 80));
  const animals = await get(`https://api.inaturalist.org/v1/observations?${new URLSearchParams({ taxon_name: words, photo_license: "cc0", photos: "true", order_by: "votes", per_page: 8 })}`).then((r) => r.json()).catch(() => ({ results: [] }));
  for (const { photos: [photo], species_guess: species } of animals.results) if (photo.license_code === "cc0") console.log(photo.url.replace("square", "original"), `https://www.inaturalist.org/photos/${photo.id}`, species);
}

async function add(name, photo, page) {
  if (!name || !photo || !/^https:/.test(page ?? "")) throw new Error("add <name> <photo> <page of the licence>");
  const [taken, cut] = [join(tmpdir(), `${name}.photo`), join(tmpdir(), `${name}.png`)];
  if (/^https:/.test(photo)) writeFileSync(taken, Buffer.from(await (await get(photo)).arrayBuffer()));
  run("magick", [`${existsSync(photo) ? photo : taken}[0]`, "-auto-orient", "-strip", "-resize", "1900x1900>", "-quality", "92", `jpg:${taken}`]);
  run("swift", [new URL("./cutout.swift", import.meta.url).pathname, taken, cut]);
  run("magick", [cut, "-resize", `${WIDEST}x${WIDEST}>`, cut]);
  mkdirSync(join(CACHE, "photos"), { recursive: true });
  run("cwebp", ["-quiet", "-q", "86", "-alpha_q", "92", cut, "-o", join(CACHE, `photos/${name}.webp`)]);
  const size = run("magick", ["identify", "-format", "%w %h", cut]).split(" ").map(Number);
  save({ ...PHOTOS, [name]: { source: page, size, face: [0.5, 0.5, 1] } });
  const grid = join(tmpdir(), `${name}-grid.jpg`);
  const lines = Array.from({ length: 9 }, (_, i) => (i + 1) / 10).flatMap((at) => ["-draw", `line ${at * 600},0 ${at * 600},${(600 * size[1]) / size[0]}`, "-draw", `line 0,${(at * 600 * size[1]) / size[0]} 600,${(at * 600 * size[1]) / size[0]}`]);
  run("magick", [cut, "-resize", "600x", "-background", "#ff5aa5", "-flatten", "-stroke", "rgba(0,0,0,.45)", ...lines, grid]);
  console.log(`${name}: ${size.join(" x ")}. Read the face on ${grid}`);
}

async function upload() {
  const missing = [];
  for (const name of Object.keys(PHOTOS)) if (!(await fetch(`https://api.funsona.com/media/quiz-images/${PHOTO_KEY}/${name}.webp`, { method: "HEAD" })).ok) missing.push({ key: `${PHOTO_KEY}/${name}.webp`, file: join(CACHE, `photos/${name}.webp`) });
  if (missing.length) {
    const list = join(tmpdir(), "sticker-photos.json");
    writeFileSync(list, JSON.stringify(missing));
    execFileSync("pnpm", ["dlx", "wrangler@4", "r2", "bulk", "put", "funsona-quiz-images", "--filename", list, "--remote", "--concurrency", "6", "--content-type", "image/webp", "--cache-control", "public, max-age=31536000, immutable"], { cwd: tmpdir(), stdio: "ignore" });
  }
  console.log(`${missing.length} photos added to R2, of ${Object.keys(PHOTOS).length}`);
}

const [command, ...given] = process.argv.slice(2);
await ({ find: () => find(given.join(" ")), add: () => add(...given), upload }[command] ?? (() => console.log(readFileSync(new URL(import.meta.url), "utf8").split("\nimport")[0])))();
