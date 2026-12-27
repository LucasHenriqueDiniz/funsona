// From the `art` of a quiz to the drawings of it. Each entry of `art` is a line, or an object when somebody placed the pieces by hand.
//
//   cover        "red bull | VOCÊ É / CORNO? | 💔 ❓ | FAZ O TESTE"     colour and subject | words, 1 to 3 lines | stickers | button
//   <result key> "cyan seal 💧 ❄️"                                        colour, subject, and up to four small stickers
//   <question id> `indigo 📱 "00:00" say"oi, sumida"`                    the same
//   <question id>-a1, -a2                                                the same, for the two sides of a duel
//
// The colour is one of shapes.mjs, two of them or two hex colours with "+" between them, or "rainbow". The subject and the stickers are
// a photo of photos.json ("bull", or "bull~" in a mirror), a shape ("flag", or "flag:#fff" in another colour), an emoji, "words" or
// say"words" (sayl has the tail at the right, and " / " breaks the line). "*1.3" at the end makes any of them larger.
//
// `art.scene` is the id of a GIF from the owner's channel: the page puts it on the cover, over the rays, and the subject of the
// line stays on the picture of a shared link only.

import { isEmoji, PHOTOS } from "./assets.mjs";
import { button, front, ground, lights, sticker, subject, word } from "./kit.mjs";
import { COLOURS, SHAPES } from "./shapes.mjs";

export const SIZES = { cover: [1280, 960], desk: [1600, 900], share: [1200, 630], wide: [1280, 880], tall: [960, 1280], medal: [640, 640], question: [1024, 576], side: [1024, 768] };
const YELLOW = "#ffe11a";
const RAINBOW = ["#ff2036", "#ff8a00", "#ffd000", "#20bf55", "#1b8cff", "#8f2be8"];

const raysOf = (name) => {
  if (name === "rainbow") return RAINBOW;
  if (!name.includes("+")) return COLOURS[name] ?? fail(`"${name}" is not a colour`);
  return name.split("+").map((one) => (one.startsWith("#") ? one : (COLOURS[one] ?? fail(`"${one}" is not a colour`))[0]));
};
const fail = (why) => {
  throw new Error(why);
};
const list = (one) => (one === undefined ? [] : [one].flat());
const pieces = (line) => line.trim().match(/(?:sayl?)?"[^"]*"(?:\*[\d.]+)?|\S+/g) ?? [];

/** A piece of a line, at a place: `main` says how large each kind is in the middle of the picture. */
function draw(piece, [x, y, size, turn = 0], { photoWide, wordSize, most }) {
  const [, name, times = 1] = piece.match(/^(.*?)(?:\*([\d.]+))?$/);
  if (PHOTOS[name.replace("~", "")]) return subject({ photo: name, wide: photoWide * times }, [x, y]);
  const spoken = name.match(/^(sayl?)"(.*)"$/);
  if (spoken) return sticker([spoken[1], x, y, size * 1.6 * times, turn * 0.6, spoken[2].replace(/ \/ /g, "<br>")]);
  if (name.startsWith('"')) return word([name.slice(1, -1), x, y, wordSize * times, turn, YELLOW], most);
  const [shape, colour] = name.split(":");
  if (SHAPES[shape]) return sticker([shape, x, y, size * times, turn, colour]);
  return isEmoji(name) ? sticker([name, x, y, size * times, turn]) : fail(`"${name}" is no photo, shape, emoji or "words"`);
}

// ── Covers ────────────────────────────────────────────────────────────────────

const CORNERS = [[175, 250, 220, -12], [1108, 235, 200, 12], [1095, 585, 210, -6], [215, 590, 185, 9]];
const LINES = {
  1: [[250, 300]],
  2: [[160, 215], [345, 250]],
  3: [[125, 170], [275, 210], [430, 170]],
};

/** A line, as the object somebody would have written by hand. */
export function coverOf(line) {
  const [head, words = "", extras = "", go] = line.split("|").map((part) => part.trim());
  const [colour, main] = pieces(head);
  const [, name, times = 1] = main?.match(/^(.*?)(?:\*([\d.]+))?$/) ?? [];
  const rays = raysOf(colour);
  const texts = words.split(/\s+\/\s+/).filter(Boolean);
  const rows = LINES[texts.length] ?? fail(`one to three lines of words, and not ${texts.length}: ${line}`);
  const loud = /^(yellow|gold)/.test(colour) ? "#ff2447" : YELLOW;
  const photo = PHOTOS[name?.replace("~", "")];
  const small = pieces(extras);
  const [cx, cy, cw] = photo?.cover ?? [640, 220, 390];
  const [sx, sy, sw] = photo?.share ?? [850, 245, 350];
  const place = (piece, at) => ({ piece, at });
  return {
    rays,
    subject: photo ? [{ photo: name, at: [cx, cy], wide: cw * times, share: [sx, sy, sw * times] }] : [],
    // Something with no face goes in the middle as it is.
    behind: photo || !main ? [] : [place(main, [640, 285, 470, -4])],
    pocket: photo?.pocket,
    stickers: small.slice(0, 4).map((piece, i) => place(piece, CORNERS[i])),
    share: {
      words: texts.map((text, i) => [text, ...rows[i], i === (texts.length === 1 ? 0 : 1) ? loud : "#fff"]),
      behind: photo || !main ? [] : [place(main, [870, 260, 420, -4])],
      stickers: small.slice(0, 1).map((piece) => place(piece, [1110, 125, 150, 12])),
      go, goAt: [290, { 1: 470, 2: 530, 3: 560 }[texts.length]],
    },
  };
}

const SMALL = { photoWide: 170, wordSize: 150, most: 330 };
const put = (one) => (Array.isArray(one) ? sticker(one) : draw(one.piece, one.at, SMALL));
/** The same piece at another place and size. */
const moved = (one, move) => (Array.isArray(one) ? [one[0], ...move(one.slice(1, 4)), ...one.slice(4)] : { ...one, at: [...move(one.at.slice(0, 3)), one.at[3]] });

const wave = (c) => c.pocketColour ?? c.rays[0];
const wordsOf = (c) => c.share?.words ?? [];
const wordX = ([, , , , x = 300]) => x;

const DRAW = {
  /** With no words: the page writes the title over it, and puts the scene of a brand in the middle. */
  cover(c, size) {
    const [W, H] = size;
    return ground(c) + (c.lights ? lights(c.lights, W) : "")
      + (c.scene ? "" : list(c.behind).map(put).join("") + list(c.subject).map((one) => subject(one, one.at, 12)).join("") + front(c.pocket, wave(c), W, H) + list(c.stickers).map(put).join(""));
  },
  /** The same for a computer: the title goes at the left, so the subject is at the right. */
  desk(c, size) {
    const [W, H] = size;
    const s = c.share;
    const [X, Y] = [(x) => x * 1.32 + 40, (y) => y * 1.3 + 75];
    const move = ([x, y, wide]) => [X(x), Y(y), wide * 1.4];
    const pocket = s.pocket ?? (c.pocket ? 470 : 0);
    return ground({ ...c, at: [72, 42] }) + (c.lights ? lights(70, W) : "")
      + (c.scene ? "" : list(s.behind).map((one) => put(moved(one, move))).join("")
        + list(s.subject ?? c.subject).map(({ share: [x, y, wide], ...one }) => subject({ ...one, wide: wide * 1.4 }, [X(x), Y(y)], 12)).join("") + front(pocket && Y(pocket) + 20, wave(c), W, H)
        + list(s.stickers).map((one) => put(moved(one, move))).join(""));
  },
  share(c, size) {
    const [W, H] = size;
    const s = c.share;
    return ground({ ...c, at: [66, 40] }) + (c.lights ? lights(-6, W) : "") + list(s.behind).map(put).join("")
      + list(s.subject ?? c.subject).map(({ share: [x, y, wide], ...one }) => subject({ ...one, wide }, [x, y])).join("")
      + front(s.pocket ?? (c.pocket ? 470 : 0), wave(c), W, H) + list(s.stickers).map(put).join("")
      + wordsOf(c).map((row) => word([row[0], wordX(row), row[1], row[2], row[5] ?? -3, row[3]], s.most ?? 545)).join("")
      + button(s.go ?? "FAZ O TESTE", s.goAt ?? [300, 556]);
  },
  /** The card of a list that is wider than tall: the shared link, with room for the cut of 16:9.5 to 4:3.4. */
  wide(c, size) {
    const [W, H] = size;
    const s = c.share;
    const [X, Y] = [(x) => x * 0.93 + 66, (y) => y * 1.13 + 88];
    const move = ([x, y, wide]) => [X(x), Y(y), wide * 1.1];
    const pocket = s.pocket ?? (c.pocket ? 470 : 0);
    const [goX, goY] = s.goAt ?? [300, 556];
    return ground({ ...c, at: [66, 42] }) + (c.lights ? lights(20, W) : "")
      + (c.scene ? "" : list(s.behind).map((one) => put(moved(one, move))).join("")
        + list(s.subject ?? c.subject).map(({ share: [x, y, wide], ...one }) => subject({ ...one, wide: wide * 1.12 }, [X(x), Y(y)])).join("") + front(pocket && Y(pocket), wave(c), W, H)
        + list(s.stickers).map((one) => put(moved(one, move))).join(""))
      + wordsOf(c).map((row) => word([row[0], X(wordX(row)), Y(row[1]), row[2] * 1.1, row[5] ?? -3, row[3]], (s.most ?? 545) * 0.98, 120)).join("")
      + button(s.go ?? "FAZ O TESTE", [X(goX), Math.min(778, Y(goY) + 14)], 60);
  },
  /** The card that is taller than wide: the subject above, and the words below. */
  tall(c, size) {
    const [W, H] = size;
    const t = c.tall ?? {};
    const X = (x) => 480 + (x - 640) * 0.72;
    const move = ([x, y, wide]) => [X(x), y * 0.92 + 105, wide * 0.8];
    const above = (one) => (Array.isArray(one) ? one[2] : one.at[1]) < 480;
    const top = t.pocket ?? 700;
    return ground({ ...c, at: [50, 27] }) + (c.lights ? lights(90, W) : "")
      + (c.scene ? "" : list(c.behind).map((one) => put(moved(one, move))).join("")
        + list(c.subject).map(({ at: [x, y], wide, ...one }) => subject({ ...one, wide: wide * (t.grow ?? 1.12) }, t.at ?? [X(x), y + 125], 12)).join("")
        + list(c.stickers).filter(above).map((one) => put(moved(one, move))).join(""))
      + front(top, wave(c), W, H)
      + `<div class="stack" style="top:${top + 34}px;height:${H - top - 150}px">${wordsOf(c).map(([text, , px, colour = "#fff"]) => word([text, 0, 0, Math.max(200, px * 1.25), -2.5, colour === wave(c) ? YELLOW : colour], 790).replace("translate(-50%,-50%) ", "")).join("")}</div>`
      + button(c.share?.go ?? "FAZ O TESTE", [480, 1195], 62);
  },
};

/** The four pictures of a cover. */
export function covers(art, scene) {
  const c = { ...(typeof art === "string" ? coverOf(art) : { ...art, rays: raysOf(art.rays) }), scene };
  return Object.fromEntries(Object.entries(DRAW).map(([name, one]) => [name, () => one(c, SIZES[name])]));
}

// ── Results and questions ─────────────────────────────────────────────────────

/** The page cuts a medal round: the corners are inside the circle. */
const ROUND = [[508, 172, 130, 12], [132, 205, 112, -12], [520, 470, 116, 10], [118, 478, 112, -8]];
export function medal(art) {
  if (typeof art !== "string") {
    const { rays, ...m } = art;
    return ground({ rays: raysOf(rays), glow: "rgba(255,255,255,.6)", at: [50, 45], many: 24 }) + list(m.subject).map((one) => subject(one, one.at)).join("") + list(m.stickers).map(put).join("");
  }
  const [colour, main, ...others] = pieces(art);
  const [x, y, wide] = PHOTOS[main.match(/^[a-z-]+/)?.[0]]?.medal ?? [320, 305, 340];
  return ground({ rays: raysOf(colour), glow: "rgba(255,255,255,.6)", at: [50, 45], many: 24 })
    + draw(main, [x, y, 400, -4], { photoWide: wide, wordSize: 260, most: 520 }) + others.slice(0, 4).map((piece, i) => draw(piece, ROUND[i], { photoWide: 90, wordSize: 90, most: 190 })).join("");
}

/** Three ways to place the pieces, so that two questions in a row do not look the same. */
const PLACES = [
  { main: [512, 290, 340, -4], others: [[185, 165, 195, -8], [842, 160, 195, 8], [195, 425, 180, 7], [835, 425, 180, -7]] },
  { main: [345, 295, 370, -6], others: [[745, 180, 235, 8], [850, 420, 190, -8], [610, 430, 150, 6], [925, 130, 120, 12]] },
  { main: [680, 295, 370, 6], others: [[275, 180, 235, -8], [175, 420, 190, 8], [415, 430, 150, -6], [100, 130, 120, -12]] },
];
/** The small pieces go behind the main one, except words, which must be read, and except when it is a photo, which is larger than its place. */
const around = (main, large, small) => {
  const over = ([piece]) => piece.startsWith('"') || Boolean(PHOTOS[main.match(/^[a-z-]+/)?.[0]]);
  const drawn = (which) => which.map(([, html]) => html).join("");
  return drawn(small.filter((one) => !over(one))) + large + drawn(small.filter(over));
};
export function question(art, number) {
  const [colour, main, ...others] = pieces(art);
  const { main: at, others: corners } = PLACES[others.length > 3 ? 0 : number % 3];
  const small = others.slice(0, 4).map((piece, i) => [piece, draw(piece, corners[i], { photoWide: 140, wordSize: 130, most: 300 })]);
  return ground({ rays: raysOf(colour), at: [(at[0] / 1024) * 100, 50] }) + around(main, draw(main, at, { photoWide: 270, wordSize: 250, most: 600 }), small);
}

/** Half of the screen in a duel: its name goes at the bottom, and the screen may cut the sides or the top. */
export function side(art) {
  const [colour, main, ...others] = pieces(art);
  const small = others.slice(0, 2).map((piece, i) => [piece, draw(piece, [[265, 235, 165, -10], [765, 245, 165, 10]][i], { photoWide: 150, wordSize: 130, most: 300 })]);
  return ground({ rays: raysOf(colour), at: [50, 45] }) + around(main, draw(main, [512, 345, 380, -3], { photoWide: 300, wordSize: 250, most: 620 }), small);
}
