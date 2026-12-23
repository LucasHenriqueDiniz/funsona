/** The level somebody has with this much XP. */
export const calculateLevel = (xp: number) => Math.max(1, Math.floor(Math.sqrt(xp / 50)) + 1);

/** The XP at which a level starts: calculateLevel() the other way round. */
export const xpOfLevel = (level: number) => 50 * (level - 1) ** 2;
