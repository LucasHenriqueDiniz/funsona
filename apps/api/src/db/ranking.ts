import { rankingEnd, rankingStart, type PlayerLook, type RankedPlayer, type RankingClimb, type RankingGlance, type RankingWindow } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb } from "./client.js";
import { PLAYER_COLUMNS, playerLook, type PlayerRow } from "./player.js";

// The ranking of the week, of the month and of all time. A place is the position in the list, and of two people with the
// same XP the one who got there first is in front: to pass somebody takes more XP than they have.

type Bindings = Env["Bindings"];

const WINDOWS: readonly RankingWindow[] = ["weekly", "monthly", "all_time"];
export const rankingWindow = (name: string | undefined, fallback: RankingWindow): RankingWindow => WINDOWS.find((one) => one === name) ?? fallback;

/** Everybody with XP in the window, one row each: user_id, xp and when they got to it. Takes `?1`, the start of the window. */
const SINCE = `SELECT user_id, SUM(xp_gained) AS xp, MAX(created_at) AS since FROM quiz_results
  WHERE created_at >= ?1 AND xp_gained > 0 AND user_id IS NOT NULL GROUP BY user_id`;
/** The same of all time, where `?1` is null. */
const EVER = "SELECT user_id, xp_all_time AS xp, updated_at AS since FROM leaderboard WHERE ?1 IS NULL AND xp_all_time > 0";
const ORDER = "ORDER BY xp DESC, since, user_id";

type RankedRow = PlayerRow & { user_id: string; xp: number; rank: number };
const ranked = (row: RankedRow): RankedPlayer => ({ rank: row.rank, xp: row.xp, player: playerLook(row) });

function rankingQuery(env: Bindings, window: RankingWindow, where: string, ...values: unknown[]) {
  const start = rankingStart(window, new Date());
  return getDb(env)
    .prepare(
      `WITH totals AS (${start ? SINCE : EVER}),
            places AS (SELECT user_id, xp, ROW_NUMBER() OVER (${ORDER}) AS rank FROM totals)
       SELECT r.user_id, r.xp, r.rank, ${PLAYER_COLUMNS} FROM places r JOIN profiles p ON p.id = r.user_id ${where} ORDER BY r.rank`
    )
    .bind(start, ...values);
}

export async function getRanking(env: Bindings, window: RankingWindow, limit: number, offset: number) {
  const { results } = await rankingQuery(env, window, "WHERE r.rank > ?2 AND r.rank <= ?2 + ?3", offset, limit).all<RankedRow>();
  return results.map((row) => ({ user_id: row.user_id, ...ranked(row) }));
}

/** The person's own place, and who is just in front. Null before the first XP of the window. */
export async function getMyPlace(env: Bindings, userId: string, window: RankingWindow): Promise<{ me: RankedPlayer; next: RankedPlayer | null } | null> {
  const { results } = await rankingQuery(
    env, window,
    "WHERE r.rank BETWEEN (SELECT rank - 1 FROM places WHERE user_id = ?2) AND (SELECT rank FROM places WHERE user_id = ?2)",
    userId
  ).all<RankedRow>();
  const me = results.at(-1);
  return me ? { me: ranked(me), next: results.length > 1 ? ranked(results[0]) : null } : null;
}

const GLANCE = 5;

/** The first ones and the person's own place. A week with nobody gives way to the month, and an empty month to all time. */
export async function rankingGlance(env: Bindings, me: PlayerLook & { id: string } | null): Promise<RankingGlance> {
  for (const window of WINDOWS) {
    const [top, place] = await Promise.all([getRanking(env, window, GLANCE, 0), me && getMyPlace(env, me.id, window)]);
    if (top.length === 0 && window !== "all_time") continue;
    return {
      window,
      ends_at: rankingEnd(window, new Date()),
      top: top.map(({ rank, xp, player }) => ({ rank, xp, player })),
      me: me && { rank: place?.me.rank ?? null, xp: place?.me.xp ?? 0, player: place?.me.player ?? playerLookOf(me), next: place?.next ?? null },
    };
  }
  throw new Error("unreachable: all time always answers");
}
const playerLookOf = ({ handle, display_name, avatar_url, level, is_premium, outfit }: PlayerLook): PlayerLook => ({ handle, display_name, avatar_url, level, is_premium, outfit });

/** The most rows a climb shows under the person. */
const MOST_PASSED = 6;

/**
 * What new XP does, or would do, to somebody's place in the week. `playIds` are the plays that brought it, already saved. With
 * no `userId` nothing was saved: it is the place a visitor would take with this XP.
 */
export async function weeklyClimb(env: Bindings, player: PlayerLook, gained: number, saved?: { userId: string; playIds: string[] }): Promise<RankingClimb> {
  const db = getDb(env);
  const start = rankingStart("weekly", new Date());
  const userId = saved?.userId ?? "";
  // Where they were: the same week without these plays.
  const before = saved
    ? await db
        .prepare(
          `SELECT COALESCE(SUM(xp_gained), 0) AS xp, MAX(created_at) AS since FROM quiz_results
           WHERE user_id = ?1 AND created_at >= ?2 AND xp_gained > 0 AND id NOT IN (SELECT value FROM json_each(?3))`
        )
        .bind(userId, start, JSON.stringify(saved.playIds))
        .first<{ xp: number; since: string | null }>()
    : null;
  const had = before?.xp ?? 0;
  const xp = had + gained;

  // The others alone, so that the person can be put among them where they were and where they are.
  const others = `WITH totals AS (${SINCE}), others AS (SELECT * FROM totals WHERE user_id <> ?2),
                       places AS (SELECT user_id, xp, ROW_NUMBER() OVER (${ORDER}) AS rank FROM others)`;
  const [count, rows] = await db.batch<Record<string, number> | RankedRow>([
    db
      .prepare(
        `${others} SELECT count(*) AS everybody, COALESCE(SUM(xp >= ?3), 0) AS ahead,
                          COALESCE(SUM(xp > ?4 OR (xp = ?4 AND since <= ?5)), 0) AS were_ahead FROM others`
      )
      .bind(start, userId, xp, had, before?.since ?? ""),
    db
      .prepare(
        `${others} SELECT r.user_id, r.xp, r.rank, ${PLAYER_COLUMNS} FROM places r JOIN profiles p ON p.id = r.user_id
         WHERE r.rank BETWEEN (SELECT count(*) FROM others WHERE xp >= ?3) AND (SELECT count(*) FROM others WHERE xp >= ?3) + ?4
         ORDER BY r.rank`
      )
      .bind(start, userId, xp, MOST_PASSED),
  ]);
  const { everybody, ahead, were_ahead } = count.results[0] as Record<string, number>;
  const from = had > 0 ? were_ahead + 1 : null;
  const last = from === null ? everybody : were_ahead;
  const list = (rows.results as RankedRow[]).filter((row) => row.rank <= Math.max(last, ahead));
  return {
    window: "weekly",
    from,
    to: ahead + 1,
    around: [
      ...list.filter((row) => row.rank <= ahead).map(ranked),
      { rank: ahead + 1, xp, player, mine: true },
      ...list.filter((row) => row.rank > ahead).map((row) => ({ ...ranked(row), rank: row.rank + 1 })),
    ],
  };
}
