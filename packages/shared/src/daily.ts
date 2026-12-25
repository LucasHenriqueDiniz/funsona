import type { QuizTheme, QuizType } from "./quiz-types.js";
import type { StreakState } from "./streak.js";

// The challenge of the day: one quiz, the same for everybody, until midnight in Brasília.

export const DAILY = {
  /** What the XP of the first play of the day is multiplied by. */
  times: 2,
  /** Who started before midnight and finished after it still played the challenge of the day before. */
  graceMinutes: 60,
} as const;

/** A play that had no connection to be saved counts on the day that it was played, within these limits. */
export const LATE = {
  /** From the start of the play until it arrives. */
  days: 7,
  /** From the start of the play to its end. */
  hours: 2,
} as const;

export interface DailyChallenge {
  day: string;
  /** Milliseconds left when the API answered. The clock of a phone may be wrong. */
  left_ms: number;
  quiz: {
    id: string;
    slug: string;
    title: string;
    type: QuizType;
    cover_url: string | null;
    settings: { theme?: QuizTheme | null };
    questions: number;
    /** The most that it is worth today, already multiplied. */
    xp: number;
  };
  /** Null for who has no account: their streak is on the device. */
  mine: { done: boolean; streak: StreakState } | null;
}

/** What a saved play did to the day of who played. */
export interface PlayedDay {
  today: string;
  streak: StreakState;
  /** False when today already counted. */
  grew: boolean;
  /** When the quiz was the challenge. `doubled` is false from the second play on. */
  daily: { day: string; doubled: boolean } | null;
  /** For who has no account: the streak, signed, to send with the next play and with the sign-up. */
  token?: string;
}
