import { DAILY, dayInBrazil, KEEPS_NO_RESULT_SQL } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb, LISTED } from "./client.js";

// Which quiz is the challenge of a day. Nobody chooses: it is the one that was not the challenge for the longest time.

/** What the public lists in Portuguese show: the challenge is one, and whoever plays it reads Portuguese. A quiz that leaves them during its
 *  day gives the place to another. */
const OPEN = `${LISTED} AND audience IS NULL AND language = 'pt'`;
/** A poll is out: people vote in it once, and it has no result to compare. A report keeps a quiz from being chosen, and does not take
 *  the challenge down in the middle of the day, or one person could change it for everybody. */
const MAY_BE = `${OPEN} AND game IS NOT 'DUEL' AND NOT ${KEEPS_NO_RESULT_SQL} AND NOT EXISTS (SELECT 1 FROM content_reports r WHERE r.target_type = 'quiz' AND r.target_id = quizzes.id AND r.resolved_at IS NULL)`;

/** A quiz about what the person lives with somebody ("Devo terminar meu namoro?") is not a game to open the day with, nor a result to
 *  send to friends. One about loving a character is. */
const ABOUT_LOVE = /"(love|amor|romance|crush|relationship|relacionamento)"/i;
const IN_A_STORY = /"(movies?|filmes?|tv|series|anime|games?|jogos)"/i;
const isIntimate = (tags: string | null) => ABOUT_LOVE.test(tags ?? "") && !IN_A_STORY.test(tags ?? "");

/** The same order for everybody who asks at the same time, and another one each day. */
const lot = (text: string) => [...text].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** The quiz of `today`, chosen now if this is the first visit of the day. Null when no quiz can be one. */
export async function dailyQuizId(env: Env["Bindings"], today: string): Promise<string | null> {
  const db = getDb(env);
  const kept = await db.prepare(`SELECT id FROM quizzes WHERE id = (SELECT quiz_id FROM daily_quizzes WHERE day = ?) AND ${OPEN}`).bind(today).first<{ id: string }>();
  if (kept) return kept.id;

  const { results } = await db
    .prepare(`SELECT id, tags, (SELECT MAX(day) FROM daily_quizzes d WHERE d.quiz_id = quizzes.id) AS last FROM quizzes WHERE ${MAY_BE}`)
    .all<{ id: string; tags: string | null; last: string | null }>();
  const [chosen] = results
    .filter(({ tags }) => !isIntimate(tags))
    .map(({ id, last }) => ({ id, last: last ?? "", lot: lot(today + id) }))
    .sort((a, b) => a.last.localeCompare(b.last) || a.lot - b.lot);
  if (!chosen) return null;
  await db.prepare("INSERT INTO daily_quizzes (day, quiz_id) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET quiz_id = excluded.quiz_id").bind(today, chosen.id).run();
  return chosen.id;
}

/** The day whose challenge a play belongs to, or null. */
export async function challengeDay(env: Env["Bindings"], quizId: string, ended: Date): Promise<string | null> {
  const day = dayInBrazil(ended);
  // Only today's is chosen here: a day that went by with nobody asking had no challenge.
  if (day === dayInBrazil(new Date()) && (await dailyQuizId(env, day)) === quizId) return day;
  const before = dayInBrazil(new Date(ended.getTime() - DAILY.graceMinutes * 60e3));
  const late = await getDb(env).prepare("SELECT day FROM daily_quizzes WHERE quiz_id = ? AND day IN (?, ?) ORDER BY day DESC").bind(quizId, day, before).first<{ day: string }>();
  return late?.day ?? null;
}

/** Whether the person already had the double XP of a day. */
export async function hadDaily(env: Env["Bindings"], userId: string, day: string): Promise<boolean> {
  return Boolean(await getDb(env).prepare("SELECT 1 FROM quiz_results WHERE user_id = ? AND daily = ? LIMIT 1").bind(userId, day).first());
}
