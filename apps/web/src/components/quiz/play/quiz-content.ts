import { keepsNoResult, type Credits, type QuizTheme, type QuizType, type Reveal } from "@funsona/shared";
import { type Language, say, text } from "@/lib/say";

// What a quiz holds, read the same way for the play screen and the result. Older imported quizzes name the fields
// differently (`title`/`answers`/`label` against `text`/`options`/`text`), so both names are read.

interface RawOption {
  id: string;
  text?: string;
  label?: string;
  image_url?: string;
  imageUrl?: string;
  is_correct?: boolean;
  isCorrect?: boolean;
  outcome_key?: string;
  outcomeWeights?: Record<string, number>;
}

interface RawQuestion {
  id: string;
  text?: string;
  title?: string;
  image_url?: string;
  imageUrl?: string;
  options?: RawOption[];
  answers?: RawOption[];
}

interface RawOutcome {
  key?: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  image_url?: string;
}

/** Something to put in a row of a tier list. */
export interface Item {
  id: string;
  text: string;
  image_url?: string | null;
}

export interface QuizPayload {
  id: string;
  slug: string;
  title: string;
  description?: string;
  cover_url?: string | null;
  author_id?: string;
  type: QuizType;
  content: { questions?: RawQuestion[]; outcomes?: RawOutcome[]; items?: Item[]; reveal?: Reveal };
  /** The right answers come after the result only where the platform asks for them: who shares a test may want to use it again. */
  settings?: { theme?: QuizTheme | null; private_result?: boolean; credits?: Credits; show_correct_answers?: boolean; versions?: Partial<Record<Language, string>> } | null;
  tags?: string[];
  // Community quizzes publish instantly with no review, so ads are gated separately from publishing: only quizzes an
  // admin has vetted (or the platform's own catalog) render AdSlot. See migration 0004_ads_eligible.sql.
  ads_eligible?: boolean;
  others_work?: boolean | null;
}

export interface Option {
  id: string;
  label: string;
  imageUrl?: string;
  right?: boolean;
}

export interface Question {
  id: string;
  title: string;
  imageUrl?: string;
  options: Option[];
}

/** Somebody the person can turn out to be. */
export interface CastMember {
  title: string;
  imageUrl?: string;
}

/** A possible result, and how many points the answers gave it. */
export interface Affinity {
  key: string;
  title: string;
  imageUrl?: string;
  points: number;
}

export interface TriviaResult {
  type: "score";
  value: string;
  title: string;
  description: string;
  correct: number;
  total: number;
}

export interface PersonalityResult {
  type: "outcome";
  value: string;
  title: string;
  description: string;
  imageUrl?: string;
  /** Every result the answers gave points to, the winner first. */
  affinities: Affinity[];
}

/** The end of a poll: the title is the one of the quiz, because the result is everybody's. */
export interface PollResult {
  type: "poll";
  /** What is stored: in how many questions the person voted like most people, out of the ones with other votes. */
  value: string;
  /** The words over the title, such as "12 pessoas votaram". */
  name: string;
  title: string;
  description: string;
  /** What the votes say about the person. */
  lead: string;
}

/** The end of hidden pictures or of a tier list. Each game says it in its own words. */
export interface GameResult {
  type: "game";
  /** What is stored. */
  value: string;
  /** The words over the title, such as "Sua tier list". */
  name: string;
  title: string;
  description: string;
  score?: { value: string; label: string };
}

export type QuizResult = TriviaResult | PersonalityResult | GameResult | PollResult;

/** A result in one line, and its picture. */
export const inShort = (result: QuizResult) => ({
  title: result.type === "score" ? `${result.value}, ${result.title}` : result.title,
  imageUrl: result.type === "outcome" ? result.imageUrl : undefined,
});

/** What is kept of a result, here and in the API. A quiz that keeps no result leaves only that it was played. */
export const toKeep = (quiz: Pick<QuizPayload, "title" | "settings">, result: TriviaResult | PersonalityResult): TriviaResult | PersonalityResult =>
  keepsNoResult(quiz) ? { ...result, value: "", title: quiz.title, ...(result.type === "outcome" && { imageUrl: undefined }) } : result;

/** Question id to option id. */
export type Answers = Record<string, string>;

const optionsOf = (question: RawQuestion) => question.options || question.answers || [];
const pictureOf = (item: { imageUrl?: string; image_url?: string }) => item.imageUrl || item.image_url || undefined;

export function questionsOf(quiz: QuizPayload): Question[] {
  return (quiz?.content?.questions || []).map((question) => ({
    id: question.id,
    title: question.title || question.text || "",
    imageUrl: pictureOf(question),
    options: optionsOf(question).map((option) => ({
      id: option.id,
      label: option.label || option.text || say("Opção"),
      imageUrl: pictureOf(option),
      right: option.is_correct ?? option.isCorrect,
    })),
  }));
}

/** How many parts a quiz has, in the words of its type. */
export function partsOf(quiz: { type: QuizType; content?: QuizPayload["content"] | null }): { count: number; name: string } {
  const [one, many] = { GUESS: [text("imagem"), text("imagens")], TIER: [text("item"), text("itens")], DUEL: null, TRIVIA: null, PERSONALITY: null }[quiz.type] ?? [text("pergunta"), text("perguntas")];
  const count = (quiz.type === "TIER" ? quiz.content?.items : quiz.content?.questions)?.length ?? 0;
  return { count, name: say(count === 1 ? one : many) };
}

/** The pictures of the possible results, for the screens that show them before the end. */
export function outcomePictures(quiz: Pick<QuizPayload, "content">): string[] {
  return (quiz?.content?.outcomes || []).map(pictureOf).filter((url): url is string => Boolean(url));
}

export const castOf = (quiz: Pick<QuizPayload, "content">): CastMember[] =>
  (quiz?.content?.outcomes || []).flatMap((outcome) => (outcome.title ? [{ title: outcome.title, imageUrl: pictureOf(outcome) }] : []));

const chosen = (question: RawQuestion, answers: Answers) =>
  optionsOf(question).find((option) => option.id === answers[question.id]);

function triviaResult(quiz: QuizPayload, answers: Answers): TriviaResult {
  const questions = quiz.content.questions || [];
  const total = questions.length;
  const correct = questions.filter((question) => {
    const option = chosen(question, answers);
    return option?.is_correct ?? option?.isCorrect;
  }).length;

  let title = say("Continue praticando");
  if (correct === total) title = say("Perfeito!");
  else if (correct > total / 2) title = say("Muito bem!");

  return {
    type: "score",
    value: `${correct}/${total}`,
    title,
    description: say("Você acertou {0} de {1} perguntas.", correct, total),
    correct,
    total,
  };
}

function personalityResult(quiz: QuizPayload, answers: Answers): PersonalityResult {
  const points: Record<string, number> = {};
  for (const question of quiz.content.questions || []) {
    const option = chosen(question, answers);
    if (option?.outcome_key) points[option.outcome_key] = (points[option.outcome_key] || 0) + 1;
    // Imported quizzes weigh each option instead of naming one outcome.
    for (const [key, weight] of Object.entries(option?.outcomeWeights ?? {})) points[key] = (points[key] || 0) + weight;
  }

  const outcomes = quiz.content.outcomes || [];
  const outcomeOf = (key: string | undefined) => outcomes.find((outcome) => outcome.key === key || outcome.title === key);
  // The sort is stable: on a tie the first outcome to score wins, as it always has.
  const ranking = Object.entries(points).sort((a, b) => b[1] - a[1]);
  const topKey = ranking[0]?.[0];
  const outcome = outcomeOf(topKey);

  return {
    type: "outcome",
    value: topKey || "unknown",
    title: outcome?.title || say("Seu resultado"),
    description: outcome?.description || say("Obrigado por jogar!"),
    imageUrl: outcome && pictureOf(outcome),
    affinities: ranking.flatMap(([key, value]) => {
      const scored = outcomeOf(key);
      return scored?.title && value > 0 ? [{ key, title: scored.title, imageUrl: pictureOf(scored), points: value }] : [];
    }),
  };
}

export function resultOf(quiz: QuizPayload, answers: Answers): TriviaResult | PersonalityResult {
  return quiz.type === "TRIVIA" ? triviaResult(quiz, answers) : personalityResult(quiz, answers);
}
