/** What the first play of a quiz is worth, from the quiz itself and the result. insertQuizResult() decides
 *  whether this play is the first, and the result screen shows what it saved. */
export function quizXp(type: "TRIVIA" | "PERSONALITY", questionCount: number, resultValue: string | null): number {
  if (type === "PERSONALITY") return questionCount * 5;
  // A trivia result is "<score>/<questions>".
  const score = Math.min(Math.max(parseInt(resultValue ?? "", 10) || 0, 0), questionCount);
  return score * 10 + questionCount * 2;
}
