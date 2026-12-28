// From a short text to quizzes/<slug>.json, so that writing a quiz costs its words and little else:
//
//   === the-slug | SCALE | private              TRIVIA, PERSONALITY, SCALE or DUEL, and the marks "others" (somebody else's work) and "private"
//   title: desc: tags: context: learn: score:   one line each, and "//" starts a paragraph
//   notice: and works:                          the credits: title ~ author ~ address || title ~ author ~ address
//   cover: red bull | VOCÊ É / CORNO? | 💔 ❓   the art of the cover, and `scene:` the id of the GIF that goes on it
//   R key {cyan seal} | title | text            a result, with the art of its medal. In a SCALE they are the steps, from the lowest
//   Q question {indigo 📱 "00:00" | 👵 ⚽ 😴}     the art of the question, and a sticker for each answer in the order below
//   > answer @ a b                              PERSONALITY: two points for a, one for b. "a*40" is an answer that decides on its own
//   > answer @ 3                                SCALE: most of the points for step 3, and the rest for its neighbours
//   * right answer   - wrong answer             TRIVIA: the order is drawn here, and numbers go from the smallest
//   - side                                      DUEL, and "Q question {red 🐔 | blue 🐟}" has the art of each side
//
// To dress a quiz that exists, "=== the-slug | ART" and only the art: `cover:`, `scene:`, "R key | {art}", and "Q {art | stickers}"
// for each of its questions, in the order of the file ("Q -" leaves one as it is). No word of the quiz changes.
//
// {#12} in the place of an art, and "scene: #12", is the picture 12 of the sheet that scenes.mjs made of the work: a GIF or a frame of a
// video of the owner's channel, and the credits get its address. {g:ID} is a GIF by its id. With `owner:` (whose work it is) the notice
// writes itself. How to write an art is in stickers/layout.mjs. What the text does not say (the names of the pictures, an art placed by
// hand) stays as it is in the file.
//
//   node scripts/originals/compile.mjs <file> [...] [--scenes <folder of scenes.mjs>]

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../adsense-core/rewrite/lib.mjs";

const FIELDS = /^(title|desc|tags|context|learn|score|notice|owner|works|cover|scene):\s*(.*)$/;
const paragraphs = (text) => text.trim().split(/\s*\/\/\s*/).join("\n\n");

/** What is between braces at the end: the art, or a GIF, and the stickers of the answers. */
function tail(text) {
  const [, words, inside] = text.match(/^(.*?)\s*(?:\{([^{}]*)\})?$/);
  const sides = (inside ?? "").split("|").map((part) => part.trim());
  const [art, stickers = ""] = sides;
  return { words, ...(art.startsWith("g:") ? { gif: art.slice(2) } : /^#\d{1,3}$/.test(art) ? { scene: art } : art && { art }), stickers: stickers.split(/\s+/).filter(Boolean), sides };
}

/** The pictures of the sheet in the places that name them, and whose they are in the credits. */
function withScenes(quiz, folder, wrong) {
  const file = folder && join(folder, `${quiz.slug}.json`);
  const sheet = file && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const works = new Map();
  const picture = (number) => {
    const scene = sheet[Number(number.slice(1)) - 1];
    if (!scene) return void wrong.push(`the sheet has no picture ${number}`);
    const { gif, still, title, author, channel } = scene;
    if (gif && !(author && channel)) return void wrong.push(`picture ${number} does not say whose channel it is from`);
    if (still) works.set(still.slice(0, 11), { title: title.replace(/https?:\S+/g, "").trim(), author: `${author}, no YouTube`, source: `https://www.youtube.com/watch?v=${still.slice(0, 11)}` });
    else works.set(channel, { title: "GIFs", author: `${author}, no GIPHY`, source: `https://giphy.com/${channel}` });
    return gif ? { gif } : { still };
  };
  const placed = ({ scene, ...one }) => ({ ...one, ...(scene && picture(scene)) });
  const cover = quiz.scene?.startsWith("#") && picture(quiz.scene);
  const [results, questions] = [quiz.results.map(placed), quiz.questions.map(placed)];
  return { ...quiz, results, questions, ...(cover && { scene: cover.gif ?? cover.still }), sources: [...works.values()] };
}

/** What the page says of whose work it is. */
const noticeOf = ({ owner, notice }) =>
  notice ?? (owner && `Quiz de fã, sem ligação com ${owner}. As cenas são dos canais oficiais e aparecem direto do GIPHY e do YouTube, sem cópia aqui.`);

/** In a duel each side has a picture, and the question has none. */
function wearSides(art, id, sides) {
  if (sides.length === 2) sides.forEach((side, i) => side && (art[`${id}-a${i + 1}`] = side));
}

function* quizzesOf(path) {
  let quiz;
  for (const [i, raw] of readFileSync(path, "utf8").split("\n").entries()) {
    const line = raw.trim();
    const stop = (why) => {
      throw new Error(`${path}:${i + 1}: ${why}: ${line.slice(0, 90)}`);
    };
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("===")) {
      if (quiz) yield quiz;
      const [slug, kind, marks = ""] = line.slice(3).split("|").map((part) => part.trim());
      quiz = { slug, kind, marks: marks.split(/[\s,]+/), results: [], questions: [] };
    } else if (FIELDS.test(line)) {
      const [, name, text] = line.match(FIELDS);
      quiz[name] = text;
    } else if (line.startsWith("R ")) {
      const [, key, art = "", title, text = ""] = line.slice(2).match(quiz.kind === "ART" ? /^([a-z0-9_-]+)\s*()\|\s*(.*)$/ : /^([a-z0-9_-]+)\s*(\{[^{}]*\})?\s*\|\s*((?:\{[^{}]*\}|[^|])*?)\s*\|\s*(.*)$/) ?? stop("a result has key | title | text");
      quiz.results.push({ key, ...tail(`${title} ${art}`.trim()), text });
    } else if (line.startsWith("Q ")) quiz.questions.push({ ...tail(line.slice(2)), answers: [] });
    else if (/^[>*-] /.test(line)) quiz.questions.at(-1).answers.push({ mark: line[0], text: line.slice(2).trim() });
    else stop("what is this");
  }
  if (quiz) yield quiz;
}

function weightsOf(quiz, spec) {
  const keys = quiz.results.map(({ key }) => key);
  if (quiz.kind !== "SCALE") {
    return Object.fromEntries(spec.split(/\s+/).map((one, i) => {
      const [key, points = i === 0 ? 2 : 1] = one.split("*");
      return [key, Number(points)];
    }));
  }
  const at = Number(spec) - 1;
  // The two ends have one neighbour only, so their own answers are worth one point more.
  const points = [at === 0 || at === keys.length - 1 ? 5 : 4, 3, 1];
  return Object.fromEntries(keys.flatMap((key, i) => (points[Math.abs(i - at)] ? [[key, points[Math.abs(i - at)]]] : [])));
}

/** The same order every time the same quiz is written, and the right one never twice in a row in the same place. */
function shuffler(slug) {
  let seed = [...slug].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) % 2147483647, 7);
  let last = -1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const number = (text) => text.match(/^\D{0,3}(\d[\d.,]*)/)?.[1].replace(/[.,]$/, "").replaceAll(".", "").replace(",", ".");
  return (answers) => {
    let order = [...answers];
    if (answers.every(({ text }) => number(text))) order.sort((a, b) => number(a.text) - number(b.text));
    else {
      for (let tries = 0; tries < 9; tries++) {
        order = order.map((one) => [random(), one]).sort(([a], [b]) => a - b).map(([, one]) => one);
        if (order.findIndex(({ mark }) => mark === "*") !== last) break;
      }
    }
    last = order.findIndex(({ mark }) => mark === "*");
    return order;
  };
}

function build(quiz, wrong) {
  const type = quiz.kind === "SCALE" ? "PERSONALITY" : quiz.kind;
  const shuffle = shuffler(quiz.slug);
  const art = { ...(quiz.cover && { cover: quiz.cover }), ...(quiz.scene && { scene: quiz.scene }) };
  const questions = quiz.questions.map(({ words, gif, still, art: drawn, stickers, sides, answers }, i) => {
    const id = `q${i + 1}`;
    if (type === "DUEL") {
      wearSides(art, id, sides);
      return { id, text: words, options: answers.map(({ text }, j) => ({ id: `a${j + 1}`, text })) };
    }
    if (stickers.length && stickers.length !== answers.length) wrong.push(`${id}: ${stickers.length} stickers for ${answers.length} answers`);
    if (type === "TRIVIA" && answers.filter(({ mark }) => mark === "*").length !== 1) wrong.push(`${id}: it has one right answer`);
    if (drawn) art[id] = drawn;
    const withStickers = answers.map((answer, j) => ({ ...answer, ...(stickers[j] && stickers[j] !== "-" && { sticker: stickers[j] }) }));
    const rows = (type === "TRIVIA" ? shuffle(withStickers) : withStickers).map(({ mark, text, sticker }, j) => {
      const own = { id: `a${j + 1}`, ...(sticker && { sticker }) };
      if (type === "TRIVIA") return { ...own, label: text, isCorrect: mark === "*" };
      const [, label = text, spec = ""] = text.match(/^(.*)@([^@]*)$/) ?? [];
      if (!spec) wrong.push(`${id}: "${text}" does not say where its points go`);
      return { ...own, label: label.trim(), outcomeWeights: weightsOf(quiz, spec.trim()) };
    });
    return { id, title: words, ...(gif && { gif }), ...(still && { still }), answers: rows };
  });
  const outcomes = quiz.results.map(({ key, words, gif, still, art: drawn, text }) => {
    if (drawn) art[key] = drawn;
    return { key, title: words, description: paragraphs(text), ...(gif && { gif }), ...(still && { still }) };
  });
  const written = (quiz.works ?? "").split("||").filter((one) => one.trim()).map((one) => {
    const [title, author, source] = one.split(" ~ ").map((part) => part.trim());
    return { title, author, source };
  });
  const notice = noticeOf(quiz);
  const works = [...written, ...(quiz.sources ?? [])];
  return {
    slug: quiz.slug, type, ...(quiz.marks.includes("others") && { others_work: true }),
    title: quiz.title, description: quiz.desc, tags: quiz.tags.split(",").map((tag) => tag.trim()),
    settings: { ...(quiz.marks.includes("private") && { private_result: true }), ...(type === "TRIVIA" && { show_correct_answers: true }) },
    intro_content: { context: paragraphs(quiz.context), what_youll_learn: paragraphs(quiz.learn), how_scoring_works: paragraphs(quiz.score) },
    questions, ...(outcomes.length && { outcomes }), ...(notice && { credits: { notice, works } }), art,
  };
}

/** The pictures have their names in the file, and the text knows nothing of them. */
function withPicturesOf(old, quiz) {
  const picturesOf = (part, id) => new Map((old[part] ?? []).map((one) => [one[id], one.image]));
  for (const [part, id] of [["questions", "id"], ["outcomes", "key"]]) {
    const had = picturesOf(part, id);
    for (const one of quiz[part] ?? []) if (had.get(one[id]) && !one.gif && !one.still) one.image = had.get(one[id]);
  }
  for (const { id, options = [] } of quiz.questions) for (const side of options) side.image = old.questions?.find((one) => one.id === id)?.options?.find((one) => one.id === side.id)?.image;
  return { ...quiz, ...(old.cover && { cover: old.cover }), art: { ...old.art, ...quiz.art } };
}

/** The same quiz with other clothes. */
function dressed(old, { cover, scene, results, questions }, wrong) {
  const art = { ...old.art, ...(cover && { cover }), ...(scene && { scene }) };
  const wear = (one, id, { gif, still, art: drawn }) => {
    if (drawn) art[id] = drawn;
    if (drawn || still) delete one.gif;
    if (drawn || gif) delete one.still;
    if (gif || still) Object.assign(one, { ...(gif ? { gif } : { still }), image: undefined });
  };
  for (const result of results) {
    const outcome = old.outcomes.find(({ key }) => key === result.key);
    if (outcome) wear(outcome, result.key, result);
    else wrong.push(`it has no result ${result.key}`);
  }
  if (questions.length && questions.length !== old.questions.length) return wrong.push(`art for ${questions.length} of ${old.questions.length} questions`);
  for (const [i, { stickers, sides, ...question }] of questions.entries()) {
    const { id, answers, ...own } = old.questions[i];
    if (old.type === "DUEL") {
      wearSides(art, id, sides);
      continue;
    }
    if (stickers.length && stickers.length !== answers.length) wrong.push(`${id}: ${stickers.length} stickers for ${answers.length} answers`);
    wear(own, id, question);
    old.questions[i] = { id, ...own, answers: answers.map(({ sticker, ...answer }, j) => ({ ...answer, ...(!stickers.length ? sticker && { sticker } : stickers[j] !== "-" && { sticker: stickers[j] }) })) };
  }
  return { ...old, art };
}

const given = process.argv.slice(2);
const at = given.indexOf("--scenes");
const [, folder] = at < 0 ? [] : given.splice(at, 2);

for (const path of given) {
  for (const read of quizzesOf(path)) {
    const wrong = [];
    const written = withScenes(read, folder, wrong);
    const file = join(ROOT, "scripts/originals/quizzes", `${written.slug}.json`);
    const old = existsSync(file) && JSON.parse(readFileSync(file, "utf8"));
    const quiz = written.kind === "ART" ? dressed(old, written, wrong) : old ? withPicturesOf(old, build(written, wrong)) : build(written, wrong);
    if (wrong.length) {
      console.error(wrong.map((why) => `${written.slug} ${why}`).join("\n"));
      process.exitCode = 1;
      continue;
    }
    writeFileSync(file, `${JSON.stringify(quiz, null, 2)}\n`);
    const { questions = [], outcomes = [] } = quiz;
    const drawn = questions.filter(({ id, gif, still, image }) => gif || still || image || quiz.art[id] || quiz.art[`${id}-a1`]).length;
    console.log(`${quiz.slug}: ${questions.length} questions (${drawn} with a picture), ${outcomes.length} results`);
  }
}
