import type { QuizType, StoredQuizContent } from "@funsona/shared";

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
};

export interface Question {
  id: string;
  text: string;
  image_url?: string | null;
  options: { id: string; text: string; image_url?: string | null; is_correct?: boolean; outcome_key?: string }[];
}

export interface Outcome {
  key: string;
  title: string;
  description: string;
  image_url?: string | null;
}

const optionsOf = (question: NonNullable<StoredQuizContent["questions"]>[number]) => question.options ?? question.answers ?? [];

/** The questions and results in the form the editor keeps. Null for a personality quiz whose options give points, as
 *  the oldest ones do: the editor links an option to one result, so saving would change who gets what. */
export function editableContent(
  type: QuizType,
  { questions, outcomes }: StoredQuizContent
): { questions: Question[]; outcomes: Outcome[] } | null {
  if (type === "PERSONALITY" && questions?.some((question) => optionsOf(question).some((option) => option.outcomeWeights))) {
    return null;
  }

  const results = (outcomes ?? []).map(({ imageUrl, ...outcome }) => ({
    ...outcome,
    key: outcome.key ?? crypto.randomUUID(),
    title: outcome.title ?? "",
    description: outcome.description ?? "",
    image_url: imageUrl || outcome.image_url || null,
  }));
  // The game also accepts the title of a result here. The editor does not, because titles change.
  const keyOf = (link: string) => results.find(({ key }) => key === link)?.key ?? results.find(({ title }) => title === link)?.key;

  return {
    questions: (questions ?? []).map((question) => ({
      id: question.id ?? crypto.randomUUID(),
      text: question.title || question.text || "",
      image_url: question.imageUrl || question.image_url || null,
      options: optionsOf(question).map((option) => ({
        id: option.id ?? crypto.randomUUID(),
        text: option.label || option.text || "",
        image_url: option.imageUrl || option.image_url || null,
        is_correct: option.is_correct ?? option.isCorrect ?? undefined,
        outcome_key: option.outcome_key ? keyOf(option.outcome_key) : undefined,
      })),
    })),
    outcomes: results,
  };
}
