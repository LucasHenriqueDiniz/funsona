import type { QuizType, StoredQuizContent } from "@funsona/shared";

const TIER_LIST_XP = 50;

/** What the first play of a quiz is worth, from the quiz itself and the result. insertQuizResult() decides
 *  whether this play is the first, and the result screen shows what it saved. */
export function quizXp(type: QuizType, questionCount: number, resultValue: string | null): number {
  // The size of a tier list is up to its author, and placing an item takes a second.
  if (type === "TIER") return TIER_LIST_XP;
  if (type === "PERSONALITY" || type === "DUEL") return questionCount * 5;
  // The result of a trivia, and of a picture to guess, is "<right>/<questions>".
  const score = Math.min(Math.max(parseInt(resultValue ?? "", 10) || 0, 0), questionCount);
  return score * 10 + questionCount * 2;
}

/** How many questions a play goes through. A tier list is one board. */
export const partsOf = (type: QuizType, { questions }: StoredQuizContent) => (type === "TIER" ? 1 : (questions ?? []).length);
