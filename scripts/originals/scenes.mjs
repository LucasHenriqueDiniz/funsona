// Scenes of somebody's work, from the channels of whoever owns it, on one numbered sheet to choose from. Nothing is copied to our
// server: the page shows them from GIPHY and from YouTube, and the credits link each video.
//
//   node scripts/originals/scenes.mjs <folder> <jobs file> [<slug> ...]
//
// The jobs file has one line for each quiz:   the-slug: damon = y@WarnerBrosTV damon; morty*12 = g@rickandmorty morty, g@adultswim morty
// "g@channel words" searches a channel of GIPHY, and "y@Channel words" one of YouTube, where each video gives three frames. "label*12"
// takes twelve pictures, and eight when it does not say. Only the owner's channels: the studio, the publisher, who shows the series.
//
// Writes <folder>/<slug>.jpg and <folder>/<slug>.json. In the text of the quiz, {#12} is the picture 12 (compile.mjs --scenes <folder>).

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const HEADERS = { "User-Agent": "Mozilla/5.0 (Macintosh) Chrome/140", "Accept-Language": "en-US,en" };
const AT_ONCE = 4;
const PER_LABEL = 8;
const FRAMES = [2, 1, 3];

const page = async (url) => {
  for (let tries = 0; tries < 2; tries++) {
    const answer = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(25_000) }).catch(() => null);
    if (answer?.ok) return answer.text();
    if (answer?.status === 404) return "";
  }
  return "";
};

const plain = (text) => text.replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replaceAll("&#39;", "'").replaceAll("&quot;", '"');

async function gifs(channel, words) {
  const html = await page(`https://giphy.com/search/${encodeURIComponent(`@${channel} ${words}`.replaceAll(" ", "-"))}`);
  const found = html.matchAll(/data-giphy-id="(\w+)" data-giphy-is-sticker="0".*?alt="([^"]*)"/gs);
  return [...found].map(([, gif, alt]) => ({ gif, title: plain(alt), author: plain(alt).match(/ by (.+)$/)?.[1] ?? channel, channel, thumb: `https://media.giphy.com/media/${gif}/200w_s.gif` }));
}

function* rendered(node) {
  if (!node || typeof node !== "object") return;
  if (node.videoRenderer?.videoId) yield node.videoRenderer;
  for (const child of Object.values(node)) yield* rendered(child);
}

const seconds = (length) => length.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);

/** An old video has its frames only in a small size, and the page asks for the large one. */
const isLarge = async ({ videoId }) => (await fetch(`https://i.ytimg.com/vi_webp/${videoId}/maxres2.webp`, { method: "HEAD", signal: AbortSignal.timeout(20_000) }).catch(() => null))?.ok;

/** Three frames of each video. The short ones, and the ones with a hashtag, are left out: they stand, and a scene lies. */
async function frames(channel, words) {
  const html = await page(`https://www.youtube.com/@${channel}/search?query=${encodeURIComponent(words)}`);
  const data = JSON.parse(html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1] ?? "{}");
  const author = data.metadata?.channelMetadataRenderer?.title;
  const lying = [...rendered(data)].filter(({ lengthText, title }) => seconds(lengthText?.simpleText ?? "0") > 62 && !title.runs.some(({ text }) => text.includes("#")));
  const large = await inTurns(lying, isLarge);
  return lying
    .filter((_, i) => large[i])
    .flatMap(({ videoId, title }) =>
      FRAMES.map((n) => ({ still: `${videoId}.${n}`, title: title.runs.map(({ text }) => text).join(""), author, thumb: `https://i.ytimg.com/vi/${videoId}/mq${n}.jpg` })),
    );
}

async function inTurns(jobs, run) {
  const done = [];
  const waiting = [...jobs.entries()];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) done[next[0]] = await run(next[1]);
  }));
  return done;
}

const [folder, jobsFile, ...wanted] = process.argv.slice(2);
if (!jobsFile) throw new Error("usage: scenes.mjs <folder> <jobs file> [<slug> ...]");
mkdirSync(folder, { recursive: true });
const lines = readFileSync(jobsFile, "utf8").split("\n").filter((line) => /^[a-z0-9-]+:/.test(line));

for (const line of lines) {
  const slug = line.slice(0, line.indexOf(":"));
  if (wanted.length && !wanted.includes(slug)) continue;
  const labels = line.slice(slug.length + 1).split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
    const [name, searches] = part.split("=");
    const [label, most = PER_LABEL] = name.trim().split("*");
    return { label, most: Number(most), searches: searches.split(",").map((search) => search.trim()) };
  });
  const answers = await inTurns(labels.flatMap(({ searches }) => searches), async (search) => {
    const [, site, channel, words] = search.match(/^([gy])@(\S+)\s+(.+)$/) ?? [];
    if (!site) throw new Error(`${slug}: "${search}" is not g@channel words, nor y@channel words`);
    return (site === "g" ? gifs : frames)(channel, words);
  });
  const seen = new Set();
  const scenes = labels.flatMap(({ label, most, searches }) => {
    const found = answers.splice(0, searches.length).flat().filter(({ gif, still }) => !seen.has(gif ?? still));
    const taken = found.slice(0, most);
    for (const { gif, still } of taken) seen.add(gif ?? still);
    if (!taken.length) console.log(`${slug}: nothing for ${label}`);
    return taken.map((scene) => ({ label, ...scene }));
  });
  if (!scenes.length) continue;
  const temporary = mkdtempSync(join(tmpdir(), "scenes-"));
  const files = await inTurns(scenes, async ({ thumb }) => {
    const answer = await fetch(thumb, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    return answer?.ok ? Buffer.from(await answer.arrayBuffer()) : null;
  });
  const cells = scenes.flatMap(({ label }, i) => {
    const file = join(temporary, `${i}.img`);
    if (files[i]) writeFileSync(file, files[i]);
    return ["-label", `${i + 1} ${label}`, files[i] ? `${file}[0]` : "xc:#400"];
  });
  execFileSync("magick", ["montage", "-font", "/System/Library/Fonts/Supplemental/Arial.ttf", ...cells, "-tile", "11x", "-geometry", "138x80+2+1", "-pointsize", "13", "-background", "#222", "-fill", "white", "-quality", "74", join(folder, `${slug}.jpg`)], { stdio: ["ignore", "ignore", "ignore"] });
  rmSync(temporary, { recursive: true });
  writeFileSync(join(folder, `${slug}.json`), JSON.stringify(scenes.map(({ thumb, ...scene }) => scene), null, 1));
  console.log(`${slug}: ${scenes.length} pictures`);
}
