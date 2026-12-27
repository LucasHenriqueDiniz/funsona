import { FRIENDS } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb } from "../db/client.js";

const daysAgo = (days: number) => new Date(Date.now() - days * 864e5).toISOString();

/** Deletes what /privacy says is deleted. Runs once a day, by the cron in wrangler.toml. */
export async function deleteExpired(env: Env["Bindings"]) {
  const db = getDb(env);
  await db.batch([
    db.prepare("DELETE FROM contact_messages WHERE created_at < ?").bind(daysAgo(180)),
    db.prepare("DELETE FROM friend_plays WHERE created_at < ?").bind(daysAgo(FRIENDS.days)),
    // Longer than a browser keeps a play that it could not send (apps/web/src/lib/pending-plays.ts), or one could count twice.
    db.prepare("DELETE FROM visitor_plays WHERE created_at < ?").bind(daysAgo(40)),
    // What somebody wrote in a report goes 180 days after it is closed, and so does who the owner of the rights is. The address of a visitor, even as a hash, goes
    // after 30 days in any case.
    db.prepare("UPDATE content_reports SET details = NULL WHERE details IS NOT NULL AND resolved_at < ?").bind(daysAgo(180)),
    db.prepare("DELETE FROM rights_requests WHERE report_id IN (SELECT id FROM content_reports WHERE resolved_at < ?)").bind(daysAgo(180)),
    db.prepare("UPDATE content_reports SET visitor_key = NULL WHERE visitor_key IS NOT NULL AND created_at < ?").bind(daysAgo(30)),
  ]);
}
