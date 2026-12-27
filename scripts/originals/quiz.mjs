// What a quiz of quizzes/ is, what it may not have, and the row it becomes.

import { publishProblems } from "../../packages/shared/dist/index.js";

const MEDIA = "https://api.funsona.com/media/quiz-images/editorial/originals/";
/** Longer than this and the two halves of a poll become a list: SIDE_LETTERS in PollPlay.tsx. */
const SIDE_LETTERS = 32;
/** Google cuts a description near here. */
const DESCRIPTION = 160;
const INTRO = { context: 2000, what_youll_learn: 1000, how_scoring_works: 1000 };
/** A result has to come out of a real share of the plays, or it is there for nobody. */
const RAREST = 0.02;

/** The words that promise a person or a number we do not have. */
const FALSE_CLAIM = /\b(psic[oó]log[oa]s? (aprov|cri)|comprovad|cientificamente|milh(ões|ares) de (pessoas|usuári))/i;

/** As storedType() in apps/api/src/domain/quiz-types.ts: the newer games are stored as a personality quiz with a game. */
const storedType = (type) => (["TRIVIA", "PERSONALITY"].includes(type) ? { type, game: null } : { type: "PERSONALITY", game: type });

/** The file holds the name of a picture, and the database its address. */
const withPicture = (field) => ({ image, ...entry }) => (image ? { ...entry, [field]: MEDIA + image } : entry);

export function toRow(quiz) {
  const { type, game } = storedType(quiz.type);
  const content = {
    questions: (quiz.questions ?? []).map(withPicture("imageUrl")),
    ...(quiz.outcomes && { outcomes: quiz.outcomes.map(withPicture("imageUrl")) }),
    ...(quiz.items && { items: quiz.items.map(withPicture("image_url")) }),
  };
  return {
    slug: quiz.slug, title: quiz.title, description: quiz.description, cover_url: quiz.cover ? MEDIA + quiz.cover : null,
    type, game, content: JSON.stringify(content), intro_content: JSON.stringify(quiz.intro_content),
    settings: JSON.stringify({ ...quiz.settings, ...(quiz.credits && { credits: quiz.credits }), ...(quiz.video && { video: quiz.video }) }), tags: JSON.stringify(quiz.tags),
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

/** Every reason the quiz may not be written. An empty list is the only pass. */
export function problemsOf(quiz) {
  const problems = [];
  // The credits are links, some owners give the words of the notice, and the title of a video is theirs.
  const { credits, video, ...words } = quiz;
  const text = JSON.stringify(words);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(quiz.slug ?? "")) problems.push("the slug is not words with hyphens");
  if (!quiz.description || quiz.description.length > DESCRIPTION) problems.push(`the description is empty or over ${DESCRIPTION} letters`);
  if (!quiz.tags?.length) problems.push("no tags: it would be in no category");
  for (const [key, most] of Object.entries(INTRO)) {
    const length = quiz.intro_content?.[key]?.trim().length ?? 0;
    if (length < 120 || length > most) problems.push(`intro_content.${key} has ${length} letters (120 to ${most})`);
  }
  if (/https?:\/\//.test(text)) problems.push("a link in the text");
  if (/—/.test(text)) problems.push("a long dash");
  if (FALSE_CLAIM.test(text)) problems.push(`a claim nobody can back: ${text.match(FALSE_CLAIM)[0]}`);
  if (quiz.others_work && !credits?.notice) problems.push("it is about somebody else's work and does not say whose it is");
  if (video && !(/^[\w-]{11}$/.test(video.id ?? "") && video.title && video.channel)) problems.push("a video without its id on YouTube, its title or its channel");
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
