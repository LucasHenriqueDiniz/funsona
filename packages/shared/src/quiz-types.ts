/** What a quiz can be. The catalogue has only the first two; the others came with the new editor. DUEL is the poll: it had two
 *  sides at first, and it still splits the screen when a question has two options. */
export const QUIZ_TYPES = ["TRIVIA", "PERSONALITY", "DUEL", "GUESS", "TIER"] as const;
export type QuizType = (typeof QUIZ_TYPES)[number];

/** The rows of a tier list, the best one first. */
export const TIERS = ["S", "A", "B", "C", "D"] as const;
export type Tier = (typeof TIERS)[number];

/** How a hidden picture comes into view: squares that leave, pixels that get smaller, or a close-up that opens. */
export const REVEALS = ["tiles", "pixels", "zoom"] as const;
export type Reveal = (typeof REVEALS)[number];

/** How long a picture takes to show itself, and what a right answer is worth at the start and after that. */
export const GUESS = { seconds: 15, most: 100, least: 20 } as const;

/** What a right answer is worth after so many seconds. It never runs out: with the picture whole it still counts. */
export function guessPoints(seconds: number): number {
  const spent = Math.min(1, Math.max(0, seconds / GUESS.seconds));
  return Math.round((GUESS.most - (GUESS.most - GUESS.least) * spent) / 5) * 5;
}

/** How many times each choice was made, by question (or item) and by option (or tier). */
export type QuizTally = Record<string, Record<string, number>>;

/** The colours and the place of a quiz, when its author does not want the ones of the cover. */
export interface QuizTheme {
  /** One of the site's scenes, by name. Null keeps the cover. */
  scene: string | null;
  /** An OKLCH hue. Null keeps the one of the scene. */
  hue: number | null;
}

/** The fewest parts each type needs to be worth playing. */
export const FEWEST = { DUEL: 1, GUESS: 3, TIER: 5 } as const;
/** The most options in a question of a poll: more do not fit a phone together with their votes. */
export const MOST_CHOICES = 6;
/** The most items a tier list takes: more than this do not fit a phone or a shared picture. */
export const MOST_ITEMS = 40;
