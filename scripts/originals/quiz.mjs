// What a quiz of quizzes/ is, what it may not have, and the row it becomes.

import { publishProblems } from "../../packages/shared/dist/index.js";
import { emojiCode } from "./stickers/assets.mjs";

const MEDIA = "https://api.funsona.com/media/quiz-images/editorial/originals/";
const STICKERS = "https://api.funsona.com/media/quiz-images/editorial/stickers/";
/** The addresses apps/web/src/lib/picture.ts knows as the scenes of somebody else's work: a GIF, and a frame of a video. */
const GIPHY = (id) => `https://media.giphy.com/media/${id}/giphy.webp`;
const YOUTUBE = (frame) => `https://i.ytimg.com/vi_webp/${frame.replace(/\.(\d)$/, "/maxres$1.webp")}`;
/** Longer than this and the two halves of a poll become a list: SIDE_LETTERS in PollPlay.tsx. */
const SIDE_LETTERS = 32;
/** Google cuts a description near here. */
const DESCRIPTION = 160;
const INTRO = { context: 2000, what_youll_learn: 1000, how_scoring_works: 1000 };
/** A result has to come out of a real share of the plays, or it is there for nobody. */
const RAREST = 0.02;

/** The words that promise a person or a number we do not have. */
const FALSE_CLAIM = /\b(psic[oó]log[oa]s? (aprov|cri)|comprovad|cientificamente|milh(ões|ares) de (pessoas|usuári)|psychologists? (approv|creat|design)|scientifically|(thousand|million)s of (people|users))/i;
/** What an English text does not have, and a line that was left in Portuguese does. */
const PORTUGUESE = /[ãõç]|\b(você|não|que|uma|dos|das|pra|quem|qual|filmes?|série|outros|making of de|trailer da)\b/i;

/** As storedType() in apps/api/src/domain/quiz-types.ts: the newer games are stored as a personality quiz with a game. */
const storedType = (type) => (["TRIVIA", "PERSONALITY"].includes(type) ? { type, game: null } : { type: "PERSONALITY", game: type });

/** The file holds the name of a picture, the id of a GIF or a frame of a video ("id.2"), and the database its address. */
const withPicture = (field) => ({ image, gif, still, ...entry }) => {
  const address = gif ? GIPHY(gif) : still ? YOUTUBE(still) : image && MEDIA + image;
  return address ? { ...entry, [field]: address } : entry;
};

/** The emoji of an answer, as the address of its sticker. */
const withSticker = ({ sticker, ...answer }) => (sticker ? { ...answer, imageUrl: `${STICKERS}${emojiCode(sticker)}.webp` } : answer);
const withStickers = ({ answers, options, ...question }) => ({ ...question, ...(answers && { answers: answers.map(withSticker) }), ...(options && { options: options.map(withPicture("imageUrl")) }) });

/** The scene that goes on a drawn cover is at the end of its address: a list knows nothing else of the quiz. */
const coverOf = ({ cover, art }) => (cover ? `${MEDIA}${cover}${art?.scene ? `#${art.scene}` : ""}` : null);

/** `versions` has the addresses of the quiz in each language, once it has more than one: publish.mjs knows them. */
export function toRow(quiz) {
  const { type, game } = storedType(quiz.type);
  const content = {
    questions: (quiz.questions ?? []).map(withPicture("imageUrl")).map(withStickers),
    ...(quiz.outcomes && { outcomes: quiz.outcomes.map(withPicture("imageUrl")) }),
    ...(quiz.items && { items: quiz.items.map(withPicture("image_url")) }),
  };
  return {
    slug: quiz.slug, title: quiz.title, description: quiz.description, cover_url: coverOf(quiz),
    type, game, content: JSON.stringify(content), intro_content: JSON.stringify(quiz.intro_content),
    settings: JSON.stringify({ ...quiz.settings, ...(quiz.credits && { credits: quiz.credits }), ...(quiz.versions && { versions: quiz.versions }) }),
    language: quiz.language ?? "pt", tags: JSON.stringify(quiz.tags),
    others_work: quiz.others_work ? 1 : 0,
  };
}

/** How often each result comes out of answers taken at random, the way personalityResult() adds them up. */
export function shares({ questions, outcomes }, plays = 4000) {
  const won = Object.fromEntries(outcomes.map(({ key }) => [key, 0]));
  let seed = 7;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < plays; i++) {
    const points = {};
    for (const { answers } of questions) {
      const { outcomeWeights } = answers[Math.floor(random() * answers.length)];
      for (const [key, weight] of Object.entries(outcomeWeights)) points[key] = (points[key] ?? 0) + weight;
    }
    won[Object.entries(points).sort((a, b) => b[1] - a[1])[0][0]] += 1 / plays;
  }
  return won;
}

/** What has art in the file and no picture yet: the cover, a question, a result, a side or an item, by its id. */
export function undrawn({ art = {}, cover, questions = [], outcomes = [], items = [] }) {
  const { cover: words, scene, ...inside } = art;
  const sides = questions.flatMap(({ id, options = [] }) => options.map((one) => ({ ...one, id: `${id}-${one.id}` })));
  const drawn = new Set([...questions, ...sides, ...outcomes, ...items].filter(({ image, gif, still }) => image || gif || still).map(({ key, id }) => key ?? id));
  return [...(words && !cover ? ["cover"] : []), ...Object.keys(inside).filter((id) => !drawn.has(id))];
}

/** Every reason the quiz may not be written. An empty list is the only pass. */
export function problemsOf(quiz) {
  const problems = [];
  // The credits are links, and some owners give the words of the notice. An address may be in another language.
  const { credits, art, version_of, versions, ...words } = quiz;
  const text = JSON.stringify(words);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(quiz.slug ?? "")) problems.push("the slug is not words with hyphens");
  if (!quiz.description || quiz.description.length > DESCRIPTION) problems.push(`the description is empty or over ${DESCRIPTION} letters`);
  if (!quiz.tags?.length) problems.push("no tags: it would be in no category");
  for (const [key, most] of Object.entries(INTRO)) {
    const length = quiz.intro_content?.[key]?.trim().length ?? 0;
    if (length < 120 || length > most) problems.push(`intro_content.${key} has ${length} letters (120 to ${most})`);
  }
  if (/https?:\/\//.test(text)) problems.push("a link in the text");
  if (JSON.stringify(quiz).includes("undefined")) problems.push("a name is missing: the page would say undefined");
  if (/—/.test(text)) problems.push("a long dash");
  if (FALSE_CLAIM.test(text)) problems.push(`a claim nobody can back: ${text.match(FALSE_CLAIM)[0]}`);
  const all = [text, credits?.notice, ...(credits?.works ?? []).map(({ title }) => title)].join(" ");
  if (quiz.language === "en" && PORTUGUESE.test(all)) problems.push(`Portuguese in an English quiz: ${all.slice(Math.max(0, all.search(PORTUGUESE) - 30)).slice(0, 80)}`);
  if (quiz.others_work && !credits?.notice) problems.push("it is about somebody else's work and does not say whose it is");
  const scenes = [...(art?.scene ? [art.scene] : []), ...["questions", "outcomes", "items"].flatMap((part) => (quiz[part] ?? []).flatMap(({ gif, still }) => gif ?? still ?? []))];
  const videos = scenes.filter((scene) => /^[\w-]{11}\.[123]$/.test(scene)).map((frame) => frame.slice(0, 11));
  const gifs = scenes.filter((scene) => /^[A-Za-z0-9]{8,24}$/.test(scene));
  if (videos.length + gifs.length < scenes.length) problems.push("a scene that is not the id of a GIF nor a frame of a video");
  // Its owner lets people show it, and not earn with it: others_work keeps the ads out of the page.
  if (scenes.length && !quiz.others_work) problems.push("it shows scenes of a channel, and is not others_work");
  if (gifs.length && !/giphy/i.test(JSON.stringify(credits ?? ""))) problems.push("it does not say in the credits that its GIFs come from GIPHY");
  const uncredited = videos.filter((id) => !credits?.works?.some(({ source }) => source?.includes(id)));
  if (uncredited.length) problems.push(`no credit for the video ${uncredited.join(", ")}`);
  for (const { title, author, source } of credits?.works ?? []) if (!title || !author || !/^https:\/\//.test(source ?? "")) problems.push(`a credit without a title, an author or a source: ${title}`);
  problems.push(...publishProblems({ status: "PUBLISHED", type: quiz.type, content: JSON.parse(toRow(quiz).content) }).map(({ message }) => message));

  const repeated = (values) => values.filter((value, i) => values.indexOf(value) !== i);
  for (const { id, answers = [], options = [] } of quiz.questions ?? []) {
    for (const label of repeated([...answers.map((a) => a.label), ...options.map((o) => o.text)])) problems.push(`${id}: the same answer twice: ${label}`);
  }
  if (quiz.type === "DUEL") {
    for (const { id, options } of quiz.questions) for (const { text: side } of options) if (side.length > SIDE_LETTERS) problems.push(`${id}: "${side}" does not fit half of the screen`);
  }
  if (quiz.type === "PERSONALITY") {
    const keys = quiz.outcomes.map(({ key }) => key);
    for (const { id, answers } of quiz.questions) {
      for (const { label, outcomeWeights } of answers) {
        const unknown = Object.keys(outcomeWeights ?? {}).filter((key) => !keys.includes(key));
        if (unknown.length || !Object.keys(outcomeWeights ?? {}).length) problems.push(`${id}: "${label}" points to ${unknown.join(", ") || "nothing"}`);
      }
    }
    if (problems.length === 0) for (const [key, share] of Object.entries(shares(quiz))) if (share < RAREST) problems.push(`the result ${key} comes out of ${(share * 100).toFixed(1)}% of random plays`);
  }
  return problems;
}
