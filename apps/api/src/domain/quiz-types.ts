import type { QuizType } from "@funsona/shared";

/** How a quiz is stored: `type` has a CHECK with two types (0001), so a newer one goes in `game` and `type` keeps the one
 *  that counts points like it. */
export type StoredType = { type: "TRIVIA" | "PERSONALITY"; game: "DUEL" | "GUESS" | "TIER" | null };

export function storedType(type: QuizType): StoredType {
  if (type === "TRIVIA" || type === "PERSONALITY") return { type, game: null };
  return { type: type === "GUESS" ? "TRIVIA" : "PERSONALITY", game: type };
}

export const typeOf = ({ type, game }: { type: string; game?: string | null }) => (game ?? type) as QuizType;
