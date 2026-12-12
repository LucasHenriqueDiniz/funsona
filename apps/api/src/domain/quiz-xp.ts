/** XP for one play, from the quiz itself and the result. QuizPlay.tsx shows the same number on the
 *  result screen, so the two rules change together. */
export function quizXp(type: "TRIVIA" | "PERSONALITY", questionCount: number, resultValue: string | null): number {
  if (type === "PERSONALITY") return questionCount * 5;
  // A trivia result is "<score>/<questions>".
  const score = Math.min(Math.max(parseInt(resultValue ?? "", 10) || 0, 0), questionCount);
  return score * 10 + questionCount * 2;
}
