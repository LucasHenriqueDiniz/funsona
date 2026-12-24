import { shownOutfit, type Outfit, type PlayerLook } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb } from "./client.js";

// A person as the ranking, the comments and the profile show them.

/** What a query needs of `profiles p` to draw a person. */
export const PLAYER_COLUMNS = "p.handle, p.display_name, p.avatar_url, p.level, p.is_premium, p.outfit";

export type PlayerRow = {
  handle: string;
  display_name: string;
  avatar_url: string | null;
  level: number | null;
  is_premium: number | boolean | null;
  outfit: string | null;
};

/** What was kept, without what is Premium when the person no longer is. It stays in the database for when they come back. */
export function outfitOf({ outfit, is_premium }: Pick<PlayerRow, "outfit" | "is_premium">): Partial<Outfit> | null {
  if (!outfit) return null;
  try {
    return shownOutfit(JSON.parse(outfit) as Partial<Outfit>, Boolean(is_premium));
  } catch {
    return null;
  }
}

/** Keeps what the person chose now over what they had. The rest stays, what is Premium after the subscription ended too. */
export async function saveOutfit(env: Env["Bindings"], userId: string, chosen: Partial<Outfit>): Promise<Partial<Outfit> | null> {
  const row = await getDb(env)
    .prepare("UPDATE profiles SET outfit = json_patch(COALESCE(outfit, '{}'), ?1), updated_at = ?2 WHERE id = ?3 RETURNING outfit, is_premium")
    .bind(JSON.stringify(chosen), new Date().toISOString(), userId)
    .first<Pick<PlayerRow, "outfit" | "is_premium">>();
  return row && outfitOf(row);
}

export const playerLook = (row: PlayerRow): PlayerLook => ({
  handle: row.handle,
  display_name: row.display_name,
  avatar_url: row.avatar_url,
  level: row.level ?? 1,
  is_premium: Boolean(row.is_premium),
  outfit: outfitOf(row),
});
