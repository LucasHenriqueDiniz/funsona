/** The API sets `level = floor(sqrt(xp / 50)) + 1` (`calculateLevel` in apps/api/src/db/client.ts), so level L
 *  runs from 50·(L−1)² XP up to 50·L². The two rules change together. */
export function levelStartXp(level: number) {
  return 50 * Math.max(0, level - 1) ** 2;
}

/** XP that reaches the next level, and how far into the current one `xp` is, in percent. */
export function levelProgress(xp: number, level: number) {
  const start = levelStartXp(level);
  const next = levelStartXp(level + 1);
  const percent = Math.round(((xp - start) / (next - start)) * 100);
  return { next, percent: Math.min(100, Math.max(0, percent)) };
}
