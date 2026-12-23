import type { QuizType } from "@funsona/shared";

/** The types the table takes: `type` has a CHECK in 0001_initial.sql. The editor already draws three more, and they stay
 *  closed here until a migration makes room for them. */
export type StoredQuizType = Extract<QuizType, "TRIVIA" | "PERSONALITY">;

export const TYPE_CLOSED = "Este tipo de quiz ainda não está aberto.";

export const isStoredType = (type: QuizType): type is StoredQuizType => type === "TRIVIA" || type === "PERSONALITY";
