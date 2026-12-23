import { daysBefore } from "@funsona/shared";

/** The streak after a play on `today`, for someone whose last play was on an earlier day. */
export function nextStreak(lastActivityDate: string | null, currentStreak: number, today: string): number {
  return lastActivityDate === daysBefore(today, 1) ? currentStreak + 1 : 1;
}

/** The stored streak is only written on a play, so once a whole day goes by without one it is over. */
export function streakOn(lastActivityDate: string | null, currentStreak: number, today: string): number {
  return (lastActivityDate ?? "") >= daysBefore(today, 1) ? currentStreak : 0;
}
