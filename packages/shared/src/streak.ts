import { daysBefore, mondayOf } from "./brazil-day.js";

// Days in a row with at least one quiz. Each week has one shield: a single missed day does not end the run. The API keeps it
// for who has an account and signs it for who does not (apps/api/src/lib/play-ticket.ts), and both sides read it from here.
// Days are "YYYY-MM-DD", in Brasília.

export interface StreakState {
  days: number;
  best: number;
  last: string | null;
  /** The last seven days of the run up to `last`, one letter each: P for a day with a play, S for one the shield held. */
  run: string;
}
export const NO_STREAK: StreakState = { days: 0, best: 0, last: null, run: "" };

const WEEK = 7;

/** The day of each letter of a run that ends on `last`. */
const daysOf = (run: string, last: string) => [...run].map((mark, i) => ({ mark, day: daysBefore(last, run.length - 1 - i) }));
const shieldUsed = (run: string, last: string, week: string) => daysOf(run, last).some(({ mark, day }) => mark === "S" && mondayOf(day) === week);

/** The run as `today` finds it: still going, still going because the shield held yesterday, or over. */
function found({ last, run }: StreakState, today: string): { alive: boolean; held: boolean } {
  const yesterday = daysBefore(today, 1);
  // `>=`: rows written when the day was still UTC's can be one day ahead.
  if (last && last >= yesterday) return { alive: true, held: false };
  const held = last === daysBefore(today, 2) && !shieldUsed(run, last, mondayOf(yesterday));
  return { alive: held, held };
}

/** The streak after a play on `today`. The same object when the day already counted. A play that arrives after a later one gives its
 *  day back to the shield. */
export function playOn(state: StreakState, today: string): StreakState {
  if (state.last && state.last >= today) {
    const held = daysOf(state.run, state.last).findIndex(({ mark, day }) => mark === "S" && day === today);
    if (held < 0) return state;
    const days = state.days + 1;
    return { ...state, days, best: Math.max(state.best, days), run: `${state.run.slice(0, held)}P${state.run.slice(held + 1)}` };
  }
  const { alive, held } = found(state, today);
  const days = alive ? state.days + 1 : 1;
  return { days, best: Math.max(state.best, days), last: today, run: `${alive ? state.run : ""}${held ? "S" : ""}P`.slice(-WEEK) };
}

export interface StreakDay {
  day: string;
  /** `now` is today before a play, and `next` a day to come. */
  state: "played" | "shield" | "now" | "next";
}
export interface StreakView {
  /** 0 once the run is over. */
  days: number;
  best: number;
  /** Whether today already counts. */
  today: boolean;
  /** Yesterday was missed and the shield held it. It holds until the end of today. */
  held: boolean;
  /** Whether the shield of this week is still there. */
  shield: boolean;
  /** Seven days to draw: the end of the run, today and what comes next. A run that ended is not in it. */
  week: StreakDay[];
}

/** The stored streak is only written on a play, so this is what it is worth on `today`. */
export function streakOn(state: StreakState, today: string): StreakView {
  const { alive, held } = found(state, today);
  const played = alive && !held && state.last! >= today;
  const run = alive ? `${state.run}${held ? "S" : ""}` : "";
  // Tomorrow is always there to come back to.
  const shown = [...(played ? run : `${run}N`)].slice(-(WEEK - 1));
  return {
    days: alive ? state.days : 0,
    best: state.best,
    today: played,
    held,
    shield: !shieldUsed(run, played ? today : daysBefore(today, 1), mondayOf(today)),
    week: Array.from({ length: WEEK }, (_, i) => ({
      day: daysBefore(today, shown.length - 1 - i),
      state: ({ P: "played", S: "shield", N: "now" } as const)[shown[i] as "P"] ?? "next",
    })),
  };
}

/** One streak from two: who played on a device before signing in to an account that had its own. */
export function joinStreaks(a: StreakState, b: StreakState, today: string): StreakState {
  const grown = (one: StreakState, other: StreakState) =>
    daysOf(other.run, other.last ?? today).filter(({ mark, day }) => mark === "P" && day > (one.last ?? "")).reduce((state, { day }) => playOn(state, day), one);
  const [left, right] = [grown(a, b), grown(b, a)];
  const longer = streakOn(right, today).days > streakOn(left, today).days ? right : left;
  return { ...longer, best: Math.max(left.best, right.best) };
}
