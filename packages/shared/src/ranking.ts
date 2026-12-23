import type { Outfit } from "./cosmetics.js";

export type RankingWindow = "weekly" | "monthly" | "all_time";

/** A person as the ranking, the comments and the profile show them. */
export interface PlayerLook {
  handle: string;
  display_name: string;
  avatar_url?: string | null;
  level?: number | null;
  is_premium?: boolean;
  outfit?: Partial<Outfit> | null;
}

export interface RankedPlayer {
  rank: number;
  xp: number;
  player: PlayerLook;
}

/** The ranking at a glance, for the column beside the quizzes. An empty week gives way to the month, and an empty month
 *  to all time: `window` says which one this is. */
export interface RankingGlance {
  window: RankingWindow;
  /** When the week or the month starts over. */
  ends_at: string | null;
  top: RankedPlayer[];
  /** Who asks, when signed in. `rank` is null before the first XP of the window. */
  me: { rank: number | null; xp: number; player: PlayerLook; next: RankedPlayer | null } | null;
  /** Premium is on sale and who asks does not have it. */
  offer?: boolean;
}

/** What a saved result did to the person's place. */
export interface RankingClimb {
  window: RankingWindow;
  /** The place before this play, or null for the first XP of the window. */
  from: number | null;
  to: number;
  /** From the one just above the person down to the last one they passed, in order. The person is in it, as `mine`. */
  around: (RankedPlayer & { mine?: boolean })[];
}

export const RANKING_NAMES: Record<RankingWindow, string> = {
  weekly: "Ranking da semana",
  monthly: "Ranking do mês",
  all_time: "Ranking geral",
};
