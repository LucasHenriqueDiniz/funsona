import { hasPointOptions, type CreateQuiz, type Credits, type QuizTheme, type QuizType, type Reveal, type StoredQuizContent } from "@funsona/shared";
import { language } from "@/lib/say";

/** A quiz as the API sends it to the page that edits it. */
export type SavedQuiz = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  cover_url: string | null;
  type: QuizType;
  intro_content: { context?: string; what_youll_learn?: string; how_scoring_works?: string } | null;
  tags: string[];
  content: StoredQuizContent;
  settings?: { theme?: QuizTheme | null; private_result?: boolean; credits?: Credits } | null;
  others_work?: boolean | null;
  language?: CreateQuiz["language"];
};

export interface Option {
  id: string;
  text: string;
  image_url?: string | null;
  is_correct?: boolean;
  outcome_key?: string;
}

export interface Question {
  id: string;
  text: string;
  image_url?: string | null;
  options: Option[];
}

export interface Outcome {
  key: string;
  title: string;
  description: string;
  image_url?: string | null;
}

/** A hidden picture. With `wrong` null, the wrong answers are the right ones of the other pictures. */
export interface Picture {
  id: string;
  image_url: string | null;
  answer: string;
  wrong: string[] | null;
}

export interface TierItem {
  id: string;
  text: string;
  image_url?: string | null;
}

/** Everything the editor keeps. Each type has its own part, so somebody who changes the type and comes back finds what
 *  they had written. */
export interface Draft {
  type: QuizType;
  title: string;
  description: string;
  context: string;
  coverUrl: string;
  tags: string;
  theme: QuizTheme | null;
  /** Whether it is about a work or a brand of somebody else. Null until the author answers, and it counts as a yes. */
  othersWork: boolean | null;
  /** The one it is written in. The lists of the site in that language are the ones that show it. */
  language: CreateQuiz["language"];
  /** TRIVIA and PERSONALITY. */
  questions: Question[];
  outcomes: Outcome[];
  /** DUEL, the poll. A question of it has no right answer, no result and no picture of its own. */
  duels: Question[];
  /** GUESS. */
  ask: string;
  pictures: Picture[];
  reveal: Reveal;
  /** TIER. */
  items: TierItem[];
}

const newId = () => crypto.randomUUID();
export const newOption = (): Option => ({ id: newId(), text: "" });
export const newQuestion = (): Question => ({ id: newId(), text: "", options: [newOption(), newOption()] });
export const newOutcome = (): Outcome => ({ key: newId(), title: "", description: "" });
export const newPicture = (): Picture => ({ id: newId(), image_url: null, answer: "", wrong: null });
export const newItem = (): TierItem => ({ id: newId(), text: "" });

/** An item, or an option of a poll, that nobody wrote yet. */
export const isEmptyItem = ({ text, image_url }: { text: string; image_url?: string | null }) => !text.trim() && !image_url;

const many = <T,>(n: number, make: () => T) => Array.from({ length: n }, make);

export const emptyDraft = (type: QuizType): Draft => ({
  type, title: "", description: "", context: "", coverUrl: "", tags: "", theme: null, othersWork: null, language: language(),
  questions: [newQuestion()], outcomes: [],
  duels: [newQuestion()],
  ask: "", pictures: many(4, newPicture), reveal: "tiles",
  items: many(6, newItem),
});

const isBlank = (question: Question) => isEmptyItem(question) && question.options.every(isEmptyItem);

/** The draft with another type. What was written stays where it was, and questions go along: from a quiz to a poll and back, while
 *  the other side has none of its own. */
export function asType(draft: Draft, type: QuizType): Draft {
  const [from, to] = draft.type === "DUEL" ? (["duels", "questions"] as const) : (["questions", "duels"] as const);
  const written = draft[from].filter((question) => !isBlank(question));
  const goAlong = (type === "DUEL" || draft.type === "DUEL") && isAsked(type) && isAsked(draft.type) && written.length > 0 && draft[to].every(isBlank);
  return {
    ...draft,
    type,
    ...(goAlong ? { [to]: written.map(({ id, text, options }) => ({ id, text, options: options.map(({ id, text, image_url }) => ({ id, text, image_url })) })) } : {}),
  };
}
const isAsked = (type: QuizType) => type === "TRIVIA" || type === "PERSONALITY" || type === "DUEL";

/** Whether somebody already wrote something worth keeping. */
export const isWritten = (draft: Draft) =>
  Boolean(draft.title.trim() || draft.description.trim() || draft.context.trim() || draft.coverUrl) ||
  [...draft.questions, ...draft.duels].some((question) => !isBlank(question)) ||
  draft.pictures.some(({ answer, image_url }) => answer.trim() || image_url) ||
  draft.items.some(({ text, image_url }) => text.trim() || image_url);

const optionsOf = (question: NonNullable<StoredQuizContent["questions"]>[number]) => question.options ?? question.answers ?? [];

/** Null for a personality quiz whose options give points: the editor links an option to one result, so saving would
 *  change who gets what. */
function contentOf(type: QuizType, content: StoredQuizContent): Partial<Draft> | null {
  if (hasPointOptions(type, content)) return null;

  const { questions, outcomes } = content;
  if (type === "TIER") {
    return { items: (content.items ?? []).map((item) => ({ id: item.id ?? newId(), text: item.text ?? "", image_url: item.image_url ?? null })) };
  }
  if (type === "GUESS") {
    return {
      ask: questions?.[0]?.text ?? "",
      reveal: (content.reveal as Reveal) ?? "tiles",
      pictures: (questions ?? []).map((question) => {
        const options = optionsOf(question) as (Option & { borrowed?: boolean })[];
        const wrong = options.filter((option) => !option.is_correct);
        return {
          id: question.id ?? newId(),
          image_url: question.image_url ?? null,
          answer: options.find((option) => option.is_correct)?.text ?? "",
          wrong: wrong.every((option) => option.borrowed) ? null : wrong.map(({ text }) => text),
        };
      }),
    };
  }

  const results = (outcomes ?? []).map(({ imageUrl, ...outcome }) => ({
    ...outcome,
    key: outcome.key ?? newId(),
    title: outcome.title ?? "",
    description: outcome.description ?? "",
    image_url: imageUrl || outcome.image_url || null,
  }));
  // The game also accepts the title of a result here. The editor does not, because titles change.
  const keyOf = (link: string) => results.find(({ key }) => key === link)?.key ?? results.find(({ title }) => title === link)?.key;
  const read = (questions ?? []).map((question) => ({
    id: question.id ?? newId(),
    text: question.title || question.text || "",
    image_url: question.imageUrl || question.image_url || null,
    options: optionsOf(question).map((option) => ({
      id: option.id ?? newId(),
      text: option.label || option.text || "",
      image_url: option.imageUrl || option.image_url || null,
      is_correct: option.is_correct ?? option.isCorrect ?? undefined,
      outcome_key: option.outcome_key ? keyOf(option.outcome_key) : undefined,
    })),
  }));
  return type === "DUEL" ? { duels: read } : { questions: read, outcomes: results };
}

/** The quiz in the form the editor keeps, and whether its questions and results have to stay as they are. */
export function draftOf(quiz: SavedQuiz): { draft: Draft; contentLocked: boolean } {
  const content = contentOf(quiz.type, quiz.content);
  return {
    contentLocked: content === null,
    draft: {
      ...emptyDraft(quiz.type),
      title: quiz.title,
      description: quiz.description ?? "",
      context: quiz.intro_content?.context ?? "",
      coverUrl: quiz.cover_url ?? "",
      tags: quiz.tags.join(", "),
      theme: quiz.settings?.theme ?? null,
      othersWork: quiz.others_work ?? null,
      language: quiz.language ?? "pt",
      ...content,
    },
  };
}

/** Three wrong answers for a picture, from the right ones of the others. The ones that come right after it in the list, so
 *  each answer turns up about as often as any other. */
function borrowed(pictures: Picture[], at: number): string[] {
  const mine = pictures[at].answer.trim().toLowerCase();
  const others = [...pictures.slice(at + 1), ...pictures.slice(0, at)].map(({ answer }) => answer.trim()).filter(Boolean);
  const different = others.filter((answer, i) => answer.toLowerCase() !== mine && others.findIndex((other) => other.toLowerCase() === answer.toLowerCase()) === i);
  return different.slice(0, 3);
}

/** Leaves out the places at the end that nobody filled in. One in the middle stays, and the list of problems asks for it. */
function upToLast<T>(list: T[], isEmpty: (one: T) => boolean): T[] {
  let end = list.length;
  while (end > 0 && isEmpty(list[end - 1])) end--;
  return list.slice(0, end);
}

function contentToSave(draft: Draft): CreateQuiz["content"] {
  const { type } = draft;
  if (type === "TIER") return { questions: [], items: upToLast(draft.items, isEmptyItem).map((item) => ({ ...item, image_url: item.image_url || null })) };
  if (type === "GUESS") {
    const pictures = upToLast(draft.pictures, ({ answer, image_url }) => !answer.trim() && !image_url);
    return {
      reveal: draft.reveal,
      questions: pictures.map((picture, i) => ({
        id: picture.id,
        text: draft.ask.trim(),
        image_url: picture.image_url,
        // The ids are places, so the same answers always make the same content and nothing looks changed.
        options: [
          { id: "certa", text: picture.answer, is_correct: true },
          ...(picture.wrong ? picture.wrong.filter((text) => text.trim()).map((text, n) => ({ id: `errada-${n}`, text, is_correct: false })) : borrowed(pictures, i).map((text, n) => ({ id: `errada-${n}`, text, is_correct: false, borrowed: true }))),
        ],
      })),
    };
  }
  if (type === "DUEL") {
    // The first one stays even when it is blank: that is where the list of problems takes the author.
    const [first, ...others] = draft.duels;
    const asked = first ? [first, ...upToLast(others, isBlank)] : [];
    return { questions: asked.map((question) => ({ id: question.id, text: question.text, image_url: null, options: question.options.map(({ id, text, image_url }) => ({ id, text, image_url: image_url || null })) })) };
  }
  return {
    questions: draft.questions.map((question) => ({
      ...question,
      image_url: question.image_url || null,
      options: question.options.map((option) => ({
        ...option,
        image_url: option.image_url || null,
        is_correct: type === "TRIVIA" ? option.is_correct || false : undefined,
        outcome_key: type === "PERSONALITY" ? option.outcome_key : undefined,
        points: type === "TRIVIA" ? (option.is_correct ? 1 : 0) : undefined,
      })),
    })),
    outcomes: type === "PERSONALITY" ? draft.outcomes : undefined,
  };
}

/** What goes to the API. `quiz` is the one being edited: it may have texts that the editor does not show. */
export function quizToSave(draft: Draft, quiz?: SavedQuiz): CreateQuiz {
  const intro = { ...quiz?.intro_content, context: draft.context.trim() || undefined };
  return {
    title: draft.title,
    description: draft.description || null,
    intro_content: Object.values(intro).some(Boolean) ? intro : null,
    cover_url: draft.coverUrl || null,
    type: draft.type,
    status: "PUBLISHED",
    content: contentToSave(draft),
    // Null takes the look off. Without the key, the API leaves what the quiz has.
    settings: { show_correct_answers: true, randomize_questions: false, theme: draft.theme },
    language: draft.language,
    tags: draft.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
    others_work: draft.othersWork ?? undefined,
  };
}

// ─── The drafts kept in this browser ────────────────────────────────────────
// Only of quizzes that do not exist yet: one that is published is edited over what is on the site.

const DRAFTS_KEY = "funsona:quiz-drafts";

export interface KeptDraft {
  id: string;
  draft: Draft;
}

/** The last one written comes first. */
export function readQuizDrafts(): KeptDraft[] {
  try {
    const kept = JSON.parse(localStorage.getItem(DRAFTS_KEY) ?? "[]") as KeptDraft[];
    return kept.filter(({ draft }) => isWritten(draft)).map(({ id, draft }) => ({ id, draft: { ...emptyDraft(draft.type), ...draft } }));
  } catch {
    return [];
  }
}

/** Null takes it out. False when the browser refuses to keep it. */
export function keepQuizDraft(id: string, draft: Draft | null): boolean {
  try {
    const others = readQuizDrafts().filter((kept) => kept.id !== id);
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(draft ? [{ id, draft }, ...others] : others));
    return true;
  } catch {
    return false;
  }
}
