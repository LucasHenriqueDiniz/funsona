import { NO_STREAK, type StreakState } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb } from "./client.js";

/** The streak as the last play left it. What it is worth today is streakOn(), in packages/shared. */
export async function readStreak(env: Env["Bindings"], userId: string): Promise<StreakState> {
  const row = await getDb(env)
    .prepare("SELECT current_streak AS days, longest_streak AS best, last_activity_date AS last, run FROM user_streaks WHERE user_id = ?")
    .bind(userId)
    .first<Omit<StreakState, "run"> & { run: string | null }>();
  return row ? { ...row, run: row.run ?? "P".repeat(Math.min(row.days, 7)) } : NO_STREAK;
}

export async function saveStreak(env: Env["Bindings"], userId: string, { days, best, last, run }: StreakState) {
  // Of two plays at the same time, both wrote the same day: the second changes nothing.
  await getDb(env)
    .prepare(
      `INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date, run, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(user_id) DO UPDATE SET
         current_streak = excluded.current_streak, longest_streak = MAX(longest_streak, excluded.longest_streak),
         last_activity_date = excluded.last_activity_date, run = excluded.run, updated_at = excluded.updated_at
       WHERE COALESCE(last_activity_date, '') <= excluded.last_activity_date`
    )
    .bind(userId, days, best, last, run, new Date().toISOString())
    .run();
}
