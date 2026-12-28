// The pictures of the original quizzes, drawn as stickers from the `art` of quizzes/<slug>.json, in the folder pictures.mjs reads.
// layout.mjs says how to write `art`. One headless Chrome draws them all, about two a second.
//
//   node scripts/originals/stickers/draw.mjs <folder> [slug | slug.cover | slug.<result key> | slug.<question id>] ...
//   node scripts/originals/stickers/draw.mjs --sheet <folder> <sheet.jpg> [part of the names]      a contact sheet, to look at

import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { ROOT } from "../../adsense-core/rewrite/lib.mjs";
import { emojiFile, fontFile, photoFile } from "./assets.mjs";
import { page } from "./kit.mjs";
import { covers, medal, question, side, SIZES } from "./layout.mjs";

const QUIZZES = join(ROOT, "scripts/originals/quizzes");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function sheet([folder, out, part = ""]) {
  const files = readdirSync(folder).filter((name) => name.endsWith(".png") && name.includes(part)).sort();
  execFileSync("magick", ["montage", "-font", "/System/Library/Fonts/Supplemental/Arial.ttf", "-pointsize", "13", "-label", "%t", ...files.map((name) => `${join(folder, name)}[340x300]`),
    "-tile", files.length > 24 ? "7x" : "5x", "-geometry", "+5+4", "-background", "#222", "-fill", "white", "-quality", "82", out]);
  console.log(`${files.length} pictures on ${out}`);
}

function jobsOf(slug, wanted) {
  const quiz = JSON.parse(readFileSync(join(QUIZZES, `${slug}.json`), "utf8"));
  const { cover, scene, ...inside } = quiz.art ?? {};
  const jobs = [];
  const add = (part, name, size, body) => {
    if (wanted.length === 0 || wanted.some((one) => one === slug || one === `${slug}.${part}`)) jobs.push({ name, size, body });
  };
  if (cover) for (const [format, body] of Object.entries(covers(cover, scene))) add("cover", format === "cover" ? slug : `${slug}.${format}`, SIZES[format], body);
  for (const [id, art] of Object.entries(inside)) {
    const number = quiz.questions?.findIndex((one) => one.id === id) ?? -1;
    if (number >= 0) add(id, `${slug}.${id}`, SIZES.question, () => question(art, number));
    else if (quiz.type === "DUEL" && /^q\d+-a[12]$/.test(id)) add(id, `${slug}.${id}`, SIZES.side, () => side(art));
    else if (quiz.outcomes?.some(({ key }) => key === id)) add(id, `${slug}.${id}`, SIZES.medal, () => medal(art));
    else throw new Error(`${slug}: the art of "${id}" is of no result or question`);
  }
  return jobs;
}

/** The files the pieces asked for by name. */
async function withFiles(html) {
  const found = new Map();
  for (const [whole, kind, name] of html.matchAll(/data-(photo|emoji)="([^"]+)"/g)) if (!found.has(whole)) found.set(whole, kind === "photo" ? await photoFile(name) : await emojiFile(name));
  return html.replace(/data-(?:photo|emoji)="[^"]+"/g, (whole) => `src="file://${found.get(whole)}"`);
}

/** Runs in the page: a word takes the size that was asked, or the one that fits. */
function fit() {
  const resize = (w, px) => {
    w.style.fontSize = `${px}px`;
    w.style.webkitTextStrokeWidth = `${Math.round(px * 0.13)}px`;
  };
  for (const w of document.querySelectorAll("[data-most]")) {
    const most = Number(w.dataset.most);
    if (w.offsetWidth > most) resize(w, (parseFloat(w.style.fontSize) * most) / w.offsetWidth);
    const left = parseFloat(w.style.left) - w.offsetWidth / 2;
    if (!w.closest(".stack") && left < Number(w.dataset.from)) w.style.left = `${Number(w.dataset.from) + w.offsetWidth / 2}px`;
  }
  for (const s of document.querySelectorAll(".stack")) {
    const high = [...s.children].reduce((sum, w) => sum + w.offsetHeight + 6, 0);
    if (high > s.clientHeight) for (const w of s.children) resize(w, (parseFloat(w.style.fontSize) * s.clientHeight) / high);
  }
}

async function chrome() {
  // The browser says in its folder which port it got: with one chosen here, two of these at a time could draw on the same page.
  const profile = mkdtempSync(join(tmpdir(), "stickers-"));
  const child = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--allow-file-access-from-files", "about:blank"], { stdio: "ignore" });
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  let tab;
  for (let i = 0; i < 200 && !tab; i++) {
    await sleep(250);
    try {
      const [port] = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n");
      tab = (await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json())).find(({ type }) => type === "page");
    } catch {
      // Not open yet.
    }
  }
  if (!tab) throw new Error(`Chrome did not open: ${CHROME}`);
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done) => (socket.onopen = done));
  let last = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  };
  const send = (method, params = {}) => new Promise((done) => {
    waiting.set(++last, done);
    socket.send(JSON.stringify({ id: last, method, params }));
  });
  const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
  /** Chrome writes in its folder until it ends, so the folder goes after it. */
  const close = async () => {
    const ended = new Promise((done) => child.once("exit", done));
    socket.close();
    child.kill();
    await ended;
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  return { send, run, sleep, close };
}

const [first, ...rest] = process.argv.slice(2);
if (first === "--sheet") {
  sheet(rest);
  process.exit(0);
}
if (!first) throw new Error("Say where the pictures go: draw.mjs <folder> [slug] ...");
const folder = resolve(first);
mkdirSync(folder, { recursive: true });
const slugs = rest.length ? [...new Set(rest.map((one) => one.split(".")[0]))] : readdirSync(QUIZZES).map((file) => file.replace(".json", ""));
const jobs = slugs.flatMap((slug) => jobsOf(slug, rest));
const font = readFileSync(await fontFile()).toString("base64");
const html = join(mkdtempSync(join(tmpdir(), "sticker-pages-")), "page.html");
const { send, run, sleep, close } = await chrome();
let failed = 0;
try {
  for (const [i, { name, size, body }] of jobs.entries()) {
    try {
      writeFileSync(html, await withFiles(page(size, font, body())));
      await send("Emulation.setDeviceMetricsOverride", { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
      await send("Page.navigate", { url: `file://${html}?${i}` });
      for (let tries = 0; tries < 100; tries++) {
        await sleep(50);
        if (await run(`location.search === "?${i}" && document.readyState === "complete"`)) break;
      }
      const broken = await run(`document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().then(() => 0, () => i.src)))).then((all) => all.filter(Boolean).join(" "))`);
      if (broken) throw new Error(`does not open: ${broken}`);
      await run(`(${fit})()`);
      const { result } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(folder, `${name}.png`), Buffer.from(result.data, "base64"));
    } catch (error) {
      failed += 1;
      console.log(`${name}: ${error.message}`);
    }
  }
} finally {
  await close();
  rmSync(dirname(html), { recursive: true, force: true });
}
console.log(`${jobs.length - failed} pictures in ${folder}${failed ? `, ${failed} FAILED` : ""}`);
process.exitCode = failed ? 1 : 0;
