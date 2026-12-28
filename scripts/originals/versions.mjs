// A quiz has one language. In English it is another quiz, with its own address and its own words, and with the pictures, the points and
// the stickers of the Portuguese one: the same files on R2. Only what has words drawn on it is drawn again, and that is the cover.
//
//   node scripts/originals/versions.mjs text <slug> [...]    the words of each quiz, to be written again in English, in this form:
//
//     === which-pokemon-are-you < qual-pokemon-voce-e
//     title: desc: context: learn: score: notice:            as in compile.mjs, and "//" starts a paragraph
//     W cover | WHICH POKÉMON / ARE YOU? | TAKE THE TEST     the words that are drawn, by picture. The last one of a cover is its button
//     R title | text                                         a result
//     Q question                                             and its answers under it, "- " or "* " for the right one
//     I item                                                 of a tier list
//
//   node scripts/originals/versions.mjs make <file> [...]    quizzes/<slug in English>.json, from that text
//
// Every line of the Portuguese text has its own in the English one, in the same order. Then draw.mjs, pictures.mjs and publish.mjs, as for
// any other quiz: publish.mjs open also tells the Portuguese page that it has a version.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../adsense-core/rewrite/lib.mjs";
import { isEmoji } from "./stickers/assets.mjs";
import { SHAPES } from "./stickers/shapes.mjs";

const fileOf = (slug) => join(ROOT, "scripts/originals/quizzes", `${slug}.json`);
const read = (slug) => JSON.parse(readFileSync(fileOf(slug), "utf8"));
const inLine = (text) => text.replace(/\s*\n\s*\n?\s*/g, " // ");
const paragraphs = (text) => text.trim().split(/\s*\/\/\s*/).join("\n\n");
const FIELDS = { title: "title", desc: "description", context: "context", learn: "what_youll_learn", score: "how_scoring_works", notice: "notice" };
const BUTTON = { pt: "FAZ O TESTE", en: "TAKE THE TEST" };

const TAGS = {
  Personalidade: "Personality", Humor: "Funny", Filmes: "Movies", Séries: "Series", Conhecimentos: "General Knowledge", Amor: "Love", Jogos: "Games",
  Relacionamento: "Relationships", Livros: "Books", Amizade: "Friendship", Desenho: "Cartoon", Música: "Music", Festa: "Party", "Ano Novo": "New Year",
  Amigos: "Friends", Animais: "Animals", História: "History", Brasil: "Brazil", Escola: "School", Mitologia: "Mythology", Carros: "Cars",
  "Estilo de vida": "Lifestyle", Trabalho: "Work", Estilo: "Style", HQ: "Comics", Moda: "Fashion", Comida: "Food", Família: "Family", Signos: "Zodiac",
  Esportes: "Sports", Terror: "Horror", Viagem: "Travel", Fantasia: "Fantasy",
};
/** In a quiz with right answers "Curiosidades" is the name of its category. */
const tagOf = (tag, type) => (tag === "Curiosidades" ? (type === "TRIVIA" ? "Trivia" : "Fun Facts") : (TAGS[tag] ?? tag));

/** An art with each of its words changed. What has no letters ("00:00", "?") says the same in any language. */
function reworded(art, change, { cover = false } = {}) {
  const words = (text) => (/\p{L}/u.test(text) ? change(text) : text);
  const quoted = (text) => text.replace(/"([^"]*)"/g, (_, said) => `"${words(said)}"`);
  if (typeof art === "string") {
    if (!cover) return quoted(art);
    const [head, lines = "", extras = "", go = BUTTON.pt] = art.split("|").map((part) => part.trim());
    return [quoted(head), words(lines), quoted(extras), words(go)].join(" | ");
  }
  // Pieces placed by hand: [what, x, y, size, turn, colour], and ["say", x, y, size, turn, words].
  const piece = (one) => (/^sayl?$/.test(one[0]) ? [...one.slice(0, 5), words(one[5])] : SHAPES[one[0]] || isEmoji(one[0]) ? one : [words(one[0]), ...one.slice(1)]);
  const all = (part, names) => Object.fromEntries(names.filter((name) => part[name]).map((name) => [name, part[name].map(piece)]));
  const { share } = art;
  const lines = share && words(share.words.map(([text]) => text).join(" / ")).split(/\s+\/\s+/);
  if (share && lines.length !== share.words.length) throw new Error(`its cover was placed by hand, with ${share.words.length} lines of words: "${lines.join(" / ")}"`);
  return {
    ...art, ...all(art, ["behind", "stickers"]),
    ...(share && { share: { ...share, ...all(share, ["behind", "stickers"]), words: share.words.map(([, ...place], i) => [lines[i], ...place]), go: words(share.go ?? BUTTON.pt) } }),
  };
}

/** What we wrote in the name of a work. The name of a video is the one that its channel gave it. */
const NAMED = [
  ["Guerreiras do K-Pop", "KPop Demon Hunters"], ["Round 6", "Squid Game"], ["Wandinha", "Wednesday"],
  ["GIF da série", "GIF from the show"], ["GIF do Psyduck", "Psyduck GIF"], [/^GIFs de (.+)$/, "$1 GIFs"], [/^Outros GIFs/, "Other GIFs"],
  [" dos filmes O Ladrão de Raios e O Mar de Monstros", " from the movies The Lightning Thief and Sea of Monsters"],
  [" dos filmes e das séries", " from the movies and shows"], [/^(GIFs|Other GIFs) dos filmes$/, "$1 from the movies"], [/^(GIFs|Other GIFs) da série$/, "$1 from the show"],
  [/^Brasão da (.+), no estúdio dos filmes em Londres$/, "$1 crest, at the film studio in London"],
  ["Grifinória", "Gryffindor"], ["Sonserina", "Slytherin"], ["Corvinal", "Ravenclaw"], ["Lufa-Lufa", "Hufflepuff"],
  [/, no making of de (.+), março de (\d+)$/, ", behind the scenes of $1, March $2"], [", kit de imagens para fãs", " fan kit"], [/, trailer da (.+)$/, ", $1 trailer"],
  ["Afrodite:", "Aphrodite:"], ["Apolo: Apolo, deus da luz", "Apollo: Apollo, God of Light"], ["Atena:", "Athena:"], ["Deméter:", "Demeter:"], ["Dioniso:", "Dionysus:"], ["Hefesto:", "Hephaestus:"],
];
/** "Warner Bros., no YouTube" is where it is, and not a name. */
const creditIn = ({ title, author, ...work }) => ({
  title: NAMED.reduce((name, [from, to]) => name.replace(from, to), title),
  author: author.replace(/, no (YouTube|GIPHY)$/, ", on $1").replace(/, do Dispatch$/, ", Dispatch"),
  ...work,
});
const answersOf = (question) => question.answers ?? question.options;
const nameOf = (one) => ("title" in one ? "title" : "text");
const labelOf = (one) => ("label" in one ? "label" : "text");

/** The quiz as lines, and with `next` the quiz that those lines make: one walk for both, so that they always agree. */
function walk(quiz, next) {
  const { title, description, intro_content: intro, credits, art, questions = [], outcomes, items } = quiz;
  const has = { title, desc: description, ...Object.fromEntries(["context", "learn", "score"].map((name) => [name, intro[FIELDS[name]]])), ...(credits && { notice: credits.notice }) };
  const field = Object.fromEntries(Object.entries(has).map(([name, text]) => [name, paragraphs(next(`${name}:`, inLine(text)))]));
  const drawn = {};
  for (const [id, one] of Object.entries(art)) {
    if (id === "scene") continue;
    const said = [];
    reworded(one, (text) => (said.push(text), text), { cover: id === "cover" });
    if (!said.length) continue;
    const other = next(`W ${id} |`, said.join(" | ")).split("|").map((text) => text.trim());
    if (other.length !== said.length) throw new Error(`W ${id} has ${other.length} texts, and the picture has ${said.length}`);
    const again = reworded(one, () => other.shift(), { cover: id === "cover" });
    if (id === "cover" || JSON.stringify(again) !== JSON.stringify(one)) drawn[id] = again;
  }
  /** A picture with words of its own waits for its drawing. */
  const picture = (id, { image, ...one }) => (image && !drawn[id] ? { ...one, image } : one);
  const results = outcomes?.map((one) => {
    const [name, ...text] = next("R", `${one.title} | ${inLine(one.description)}`).split("|");
    return { ...picture(one.key, one), title: name.trim(), description: paragraphs(text.join("|")) };
  });
  const asked = questions.map((one) => {
    const question = { ...picture(one.id, one), [nameOf(one)]: next("Q", one[nameOf(one)]) };
    const answers = answersOf(one).map((answer) => ({ ...picture(`${one.id}-${answer.id}`, answer), [labelOf(answer)]: next(answer.isCorrect ? "*" : "-", answer[labelOf(answer)]) }));
    return { ...question, [one.answers ? "answers" : "options"]: answers };
  });
  const listed = items?.map((one) => ({ ...one, text: next("I", one.text) }));
  return { field, drawn, results, asked, listed };
}

function textOf(slug) {
  const lines = [`=== NEW-SLUG < ${slug}`];
  walk(read(slug), (mark, text) => (lines.push(`${mark} ${text}`), text));
  return lines.join("\n");
}

function build(slug, from, lines) {
  const quiz = read(from);
  const given = [...lines];
  const next = (mark, portuguese) => {
    const line = given.shift() ?? "";
    if (!line.startsWith(`${mark} `)) throw new Error(`expected "${mark} ${portuguese.slice(0, 60)}" and got "${line.slice(0, 60)}"`);
    return line.slice(mark.length).trim();
  };
  const { field, drawn, results, asked, listed } = walk(quiz, next);
  if (given.length) throw new Error(`a line too many: "${given[0].slice(0, 80)}"`);
  const { scene } = quiz.art;
  const made = {
    slug, language: "en", version_of: from, type: quiz.type, ...(quiz.others_work && { others_work: true }),
    title: field.title, description: field.desc, tags: [...new Set(quiz.tags.map((tag) => tagOf(tag, quiz.type)))], settings: quiz.settings,
    intro_content: { context: field.context, what_youll_learn: field.learn, how_scoring_works: field.score },
    ...(quiz.questions && { questions: asked }), ...(results && { outcomes: results }), ...(listed && { items: listed }),
    ...(quiz.credits && { credits: { notice: field.notice, works: quiz.credits.works?.map(creditIn) } }), art: { ...drawn, ...(scene && { scene }) },
  };
  // Made before, with the same words on the same pictures: they do not have to be drawn again.
  const old = existsSync(fileOf(slug)) && read(slug);
  if (!old) return made;
  const same = (id) => JSON.stringify(old.art[id]) === JSON.stringify(made.art[id]);
  const keep = (id, one, before) => {
    if (drawn[id] && same(id) && before?.image) one.image = before.image;
  };
  for (const [i, one] of (made.outcomes ?? []).entries()) keep(one.key, one, old.outcomes[i]);
  for (const [i, one] of (made.questions ?? []).entries()) {
    keep(one.id, one, old.questions[i]);
    for (const [j, answer] of answersOf(one).entries()) keep(`${one.id}-${answer.id}`, answer, answersOf(old.questions[i])[j]);
  }
  return { ...made, ...(same("cover") && same("scene") && old.cover && { cover: old.cover }) };
}

const [command, ...given] = process.argv.slice(2);
if (command === "text") console.log(given.map(textOf).join("\n\n"));
else if (command === "make") {
  for (const path of given) {
    for (const block of readFileSync(path, "utf8").split(/^===/m).slice(1)) {
      const [head, ...lines] = block.split("\n").map((line) => line.trim()).filter(Boolean);
      const [slug, from] = head.split("<").map((part) => part.trim());
      try {
        const quiz = build(slug, from, lines);
        writeFileSync(fileOf(slug), `${JSON.stringify(quiz, null, 2)}\n`);
        const again = Object.keys(quiz.art).filter((id) => id !== "scene" && id !== "cover");
        console.log(`${slug}: to draw ${quiz.cover ? "nothing" : ["cover", ...again].join(", ")}`);
      } catch (error) {
        console.error(`${slug}: ${error.message}`);
        process.exitCode = 1;
      }
    }
  }
} else {
  console.error("usage: versions.mjs text <slug> [...] | make <file> [...]");
  process.exitCode = 1;
}
