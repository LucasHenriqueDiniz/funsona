import type { Env } from "../index.js";
import { SEED_AUTHOR_ID } from "@funsona/shared";
import { getDb } from "../db/client.js";

// What people upload for their quizzes goes to `<profile id>/` in the bucket of the quiz pictures, before any quiz has it.
// `editorial/` and the folder of the account that owns the catalogue are the site's own: the cleaning never looks at them.

const DAY = 864e5;
const folderOf = (profileId: string) => `${profileId}/`;
/** Room for some 400 pictures, as the browser sends them. */
export const MAX_BYTES = 200 * 1024 * 1024;
/** A quiz that somebody did not finish waits in their browser, with the addresses of its pictures. */
const UNUSED_DAYS = 30;
/** What is older was stored before anybody cleaned, and only goes with a list that a person looked at. */
const CLEANED_SINCE = Date.parse("2026-12-24T12:00:00Z");
/** People looked at in one night. The next night goes on from there. */
const PEOPLE_A_NIGHT = 40;

async function listAll(bucket: R2Bucket, prefix: string): Promise<R2Object[]> {
  const found: R2Object[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, cursor });
    found.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return found;
}

/** Whether one more picture of `bytes` still fits in what a person may store. */
export async function hasRoomFor(env: Env["Bindings"], profileId: string, bytes: number): Promise<boolean> {
  const stored = await listAll(env.QUIZ_IMAGES, folderOf(profileId));
  return stored.reduce((sum, { size }) => sum + size, bytes) <= MAX_BYTES;
}

/** Deletes the pictures that somebody uploaded and that nothing shows. Runs once a day, by the cron in wrangler.toml. */
export async function deleteUnusedPictures(env: Env["Bindings"], { now = Date.now(), since = CLEANED_SINCE } = {}): Promise<number> {
  const folders: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.QUIZ_IMAGES.list({ delimiter: "/", cursor });
    folders.push(...page.delimitedPrefixes.map((prefix) => prefix.slice(0, -1)));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  const db = getDb(env);
  const { results: people } = await db
    .prepare("SELECT id FROM profiles WHERE id IN (SELECT value FROM json_each(?)) AND id <> ? ORDER BY id")
    .bind(JSON.stringify(folders), SEED_AUTHOR_ID)
    .all<{ id: string }>();
  const first = people.length > PEOPLE_A_NIGHT ? (Math.floor(now / DAY) * PEOPLE_A_NIGHT) % people.length : 0;

  let deleted = 0;
  for (const { id } of [...people.slice(first), ...people.slice(0, first)].slice(0, PEOPLE_A_NIGHT)) {
    const old = (await listAll(env.QUIZ_IMAGES, folderOf(id)))
      .filter(({ uploaded }) => uploaded.getTime() >= since && uploaded.getTime() < now - UNUSED_DAYS * DAY)
      .map(({ key }) => key);
    if (old.length === 0) continue;

    // Anybody's quiz can show it, and a profile too: a picture is an address, and addresses are copied.
    const { results: shown } = await db
      .prepare(
        `SELECT text FROM (
           SELECT COALESCE(cover_url, '') || ' ' || content || ' ' || COALESCE(intro_content, '') || ' ' || COALESCE(settings, '') AS text FROM quizzes
           UNION ALL SELECT COALESCE(avatar_url, '') || ' ' || COALESCE(banner_url, '') FROM profiles
         ) WHERE instr(text, ?) > 0`
      )
      .bind(folderOf(id))
      .all<{ text: string }>();
    const unused = old.filter((key) => !shown.some(({ text }) => text.includes(key)));
    // One delete takes up to 1000.
    for (let i = 0; i < unused.length; i += 1000) await env.QUIZ_IMAGES.delete(unused.slice(i, i + 1000));
    deleted += unused.length;
  }
  if (deleted > 0) console.log("unused pictures deleted", { deleted });
  return deleted;
}
