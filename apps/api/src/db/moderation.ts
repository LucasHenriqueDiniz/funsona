import { RIGHTS_REASON, type ReportReason } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb } from "./client.js";

// Reports, what moderation does about them, the keys of its agents and the messages of the contact form.

type Bindings = Env["Bindings"];
export type TargetType = "comment" | "quiz";
export type ModerationAction = "hide" | "restore" | "dismiss";
/** Who acts: an admin, or an agent with a key. */
export type Moderator = { adminId: string } | { keyId: string };

const now = () => new Date().toISOString();

// ─── Reports ────────────────────────────────────────────────────────────────

type Reporter = { profileId: string } | { visitorKey: string };

/** One open report per person and content: a second one changes nothing. */
export async function createReport(env: Bindings, target: { type: TargetType; id: string }, reporter: Reporter, reason: ReportReason | null, details: string | null) {
  await getDb(env)
    .prepare(
      `INSERT INTO content_reports (id, target_type, target_id, reporter_id, visitor_key, reason, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`
    )
    .bind(
      crypto.randomUUID(), target.type, target.id,
      "profileId" in reporter ? reporter.profileId : null,
      "visitorKey" in reporter ? reporter.visitorKey : null,
      reason, details, now()
    )
    .run();
}

/** What the owner of a work, a brand or a picture asked at /rights. It never merges with another report, and who asks is only
 *  what they typed: no account and no address. */
export async function saveRightsRequest(env: Bindings, quizId: string, { link, who, email, why }: { link: string; who: string; email: string | null; why: string }) {
  const db = getDb(env);
  const id = crypto.randomUUID();
  const at = now();
  await db.batch([
    db.prepare("INSERT INTO content_reports (id, target_type, target_id, reason, details, created_at) VALUES (?, 'quiz', ?, ?, ?, ?)").bind(id, quizId, RIGHTS_REASON, why, at),
    db.prepare("INSERT INTO rights_requests (report_id, link, who, email, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, link, who, email, at),
  ]);
}

/** Closes the reports of content that its owner, or an admin, deleted. */
export async function closeReportsOfDeleted(env: Bindings, type: TargetType, id: string) {
  await getDb(env)
    .prepare("UPDATE content_reports SET resolved_at = ?, resolved_action = 'deleted', visitor_key = NULL WHERE target_type = ? AND target_id = ? AND resolved_at IS NULL")
    .bind(now(), type, id)
    .run();
}

export type QueueItem = {
  target_type: TargetType;
  target_id: string;
  /** The comment, or the title and the description of the quiz. Of one for friends, the questions, and for an admin the nicknames
   *  on the board. Null when it is gone. */
  content: string | null;
  hidden: boolean;
  /** A quiz of the catalogue, which only an admin takes down. */
  catalogue: boolean;
  /** `friends`: it only opens by its link, at another address. */
  quiz: { slug: string; title: string; friends: boolean } | null;
  /** Why something hidden came down. `by` is null when it was not a decision of this screen, such as a script, and then `at` is
   *  the last change of the quiz. Only for an admin: a note may name an owner of rights. */
  down: { by: "admin" | "agent" | null; agent: string | null; note: string | null; reasons: string[]; at: string | null } | null;
  reports: {
    id: string;
    reason: string | null;
    details: string | null;
    created_at: string;
    signed_in: boolean;
    /** Who asked, in a request from the owner of the rights. */
    owner: { link: string; who: string; email: string | null } | null;
  }[];
};

const FOR_FRIENDS = `q.title
  || char(10) || 'Perguntas: ' || (SELECT group_concat(json_extract(a.value, '$.text') || ' (' || (SELECT group_concat(json_extract(o.value, '$.text'), ', ') FROM json_each(a.value, '$.options') o) || ')', ' | ') FROM json_each(q.content, '$.questions') a)
  || CASE WHEN ?1 = 'admin' THEN COALESCE(char(10) || 'Apelidos: ' || (SELECT group_concat(f.name, ', ') FROM friend_plays f WHERE f.quiz_id = q.id), '') ELSE '' END`;

/** What waits for a decision: the requests of owners of rights, and then the most reported. Nobody who reported or wrote is
 *  named. An owner is, and that is why an agent never gets their requests. */
export async function moderationQueue(env: Bindings, limit: number, reader: "admin" | "agent"): Promise<QueueItem[]> {
  const { results } = await getDb(env)
    .prepare(
      `SELECT r.target_type, r.target_id,
              CASE WHEN r.target_type = 'comment' THEN c.content WHEN q.audience = 'friends' THEN ${FOR_FRIENDS} ELSE q.title || COALESCE(char(10) || q.description, '') END AS content,
              CASE r.target_type WHEN 'comment' THEN c.hidden ELSE q.status = 'ARCHIVED' END AS hidden,
              r.target_type = 'quiz' AND COALESCE(q.ads_eligible, 0) AS catalogue,
              q.slug, q.title, COALESCE(q.audience = 'friends', 0) AS friends,
              CASE WHEN ?1 = 'admin' THEN (
                SELECT CASE a.action WHEN 'hide' THEN json_object('by', CASE WHEN a.admin_id IS NULL THEN 'agent' ELSE 'admin' END, 'agent', k.name, 'note', a.note, 'at', a.created_at,
                  'reasons', (SELECT json_group_array(DISTINCT x.reason) FROM content_reports x WHERE x.reason IS NOT NULL AND x.id IN (SELECT value FROM json_each(a.report_ids)))) END
                FROM moderation_actions a LEFT JOIN moderation_keys k ON k.id = a.key_id
                WHERE a.target_type = r.target_type AND a.target_id = r.target_id AND a.action <> 'dismiss' AND a.undone_at IS NULL
                ORDER BY a.rowid DESC LIMIT 1) END AS decision,
              CASE r.target_type WHEN 'quiz' THEN q.updated_at END AS changed_at,
              json_group_array(json_object('id', r.id, 'reason', r.reason, 'details', r.details, 'created_at', r.created_at, 'signed_in', r.reporter_id IS NOT NULL,
                'owner', CASE WHEN o.report_id IS NOT NULL THEN json_object('link', o.link, 'who', o.who, 'email', o.email) END)) AS reports
       FROM content_reports r
       LEFT JOIN rights_requests o ON o.report_id = r.id
       LEFT JOIN quiz_comments c ON r.target_type = 'comment' AND c.id = r.target_id
       LEFT JOIN quizzes q ON q.id = CASE r.target_type WHEN 'comment' THEN c.quiz_id ELSE r.target_id END
       WHERE r.resolved_at IS NULL AND (?1 = 'admin' OR r.reason IS NOT '${RIGHTS_REASON}')
       GROUP BY r.target_type, r.target_id
       ORDER BY max(r.reason IS '${RIGHTS_REASON}') DESC, count(*) DESC, min(r.created_at)
       LIMIT ?2`
    )
    .bind(reader, limit)
    .all<{ target_type: TargetType; target_id: string; content: string | null; hidden: number | null; catalogue: number; friends: number; slug: string | null; title: string | null; decision: string | null; changed_at: string | null; reports: string }>();
  return results.map(({ slug, title, friends, reports, hidden, catalogue, decision, changed_at, ...item }) => ({
    ...item,
    hidden: Boolean(hidden),
    catalogue: Boolean(catalogue),
    // The address of a quiz for friends is a secret, and the questions are what an agent decides on.
    quiz: slug && title && !(friends && reader === "agent") ? { slug, title, friends: Boolean(friends) } : null,
    down: !hidden || reader === "agent" ? null : decision ? JSON.parse(decision) as QueueItem["down"] : { by: null, agent: null, note: null, reasons: [], at: changed_at },
    reports: (JSON.parse(reports) as (Omit<QueueItem["reports"][number], "signed_in"> & { signed_in: number })[]).map((report) => ({ ...report, signed_in: Boolean(report.signed_in) })),
  }));
}

// ─── Actions ────────────────────────────────────────────────────────────────

/** How the content is. A quiz its author took back is not hidden: they can publish it again. */
const STATES = ["public", "hidden", "draft"] as const;
type State = (typeof STATES)[number];
const QUIZ_STATUS = { public: "PUBLISHED", hidden: "ARCHIVED", draft: "DRAFT" };
/** `adminOnly`: a quiz of the catalogue, or one that came down because the owner of the rights asked. */
type Target = { state: State; adminOnly: boolean };

export async function moderationTarget(env: Bindings, type: TargetType, id: string): Promise<Target | null> {
  const row = await getDb(env)
    .prepare(
      type === "comment"
        ? "SELECT CASE WHEN hidden THEN 'hidden' ELSE 'public' END AS state, 0 AS admin_only FROM quiz_comments WHERE id = ? AND deleted_at IS NULL"
        : `SELECT CASE status WHEN 'PUBLISHED' THEN 'public' WHEN 'ARCHIVED' THEN 'hidden' ELSE 'draft' END AS state,
                  ads_eligible OR EXISTS (SELECT 1 FROM content_reports WHERE target_type = 'quiz' AND target_id = quizzes.id AND reason = '${RIGHTS_REASON}' AND resolved_action = 'hidden') AS admin_only
           FROM quizzes WHERE id = ?`
    )
    .bind(id)
    .first<{ state: State; admin_only: number }>();
  return row && { state: row.state, adminOnly: Boolean(row.admin_only) };
}

/** Only what is hidden comes back: a draft is up to its author. */
const setState = (db: D1Database, type: TargetType, id: string, state: State) =>
  type === "comment"
    ? db.prepare("UPDATE quiz_comments SET hidden = ? WHERE id = ?").bind(state === "hidden" ? 1 : 0, id)
    : db.prepare("UPDATE quizzes SET status = ?1, updated_at = ?2 WHERE id = ?3 AND (?1 = 'ARCHIVED' OR status = 'ARCHIVED')").bind(QUIZ_STATUS[state], now(), id);

interface Decision {
  action: ModerationAction;
  type: TargetType;
  id: string;
  note?: string | null;
  /** The reports that were read. Hiding closes every open one; dismissing closes only these, so that one nobody has seen
   *  stays in the queue. */
  reportIds: string[];
}

/** Does it and writes it down, together. Returns the id that undoes it. */
export async function moderate(env: Bindings, who: Moderator, before: Target, { action, type, id, note, reportIds }: Decision): Promise<string> {
  const db = getDb(env);
  const actionId = crypto.randomUUID();
  const at = now();
  const { results: open } = await db
    // Only an admin closes the request of an owner of rights: an agent does not see it.
    .prepare(`SELECT id FROM content_reports WHERE target_type = ? AND target_id = ? AND resolved_at IS NULL${"keyId" in who ? ` AND reason IS NOT '${RIGHTS_REASON}'` : ""}`)
    .bind(type, id)
    .all<{ id: string }>();
  const closes = action === "restore" ? [] : open.map((report) => report.id).filter((one) => action === "hide" || reportIds.includes(one));

  await db.batch([
    db
      .prepare(
        `INSERT INTO moderation_actions (id, key_id, admin_id, action, target_type, target_id, note, was_hidden, report_ids, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(actionId, "keyId" in who ? who.keyId : null, "adminId" in who ? who.adminId : null, action, type, id, note ?? null, STATES.indexOf(before.state), JSON.stringify(closes), at),
    ...(action === "dismiss" ? [] : [setState(db, type, id, action === "hide" ? "hidden" : "public")]),
    db
      .prepare("UPDATE content_reports SET resolved_at = ?, resolved_action = ?, visitor_key = NULL WHERE id IN (SELECT value FROM json_each(?)) AND resolved_at IS NULL")
      .bind(at, action === "hide" ? "hidden" : "dismissed", JSON.stringify(closes)),
  ]);
  return actionId;
}

export type LoggedAction = {
  id: string;
  /** The name of the agent's key, or null when an admin did it. */
  agent: string | null;
  action: ModerationAction;
  target_type: TargetType;
  target_id: string;
  content: string | null;
  note: string | null;
  created_at: string;
  undone_at: string | null;
};

export async function moderationLog(env: Bindings, limit: number, keyId?: string): Promise<LoggedAction[]> {
  const { results } = await getDb(env)
    .prepare(
      `SELECT a.id, k.name AS agent, a.action, a.target_type, a.target_id, a.note, a.created_at, a.undone_at,
              CASE a.target_type WHEN 'comment' THEN c.content ELSE q.title END AS content
       FROM moderation_actions a
       LEFT JOIN moderation_keys k ON k.id = a.key_id
       LEFT JOIN quiz_comments c ON a.target_type = 'comment' AND c.id = a.target_id
       LEFT JOIN quizzes q ON a.target_type = 'quiz' AND q.id = a.target_id
       WHERE ?1 IS NULL OR a.key_id = ?1
       ORDER BY a.created_at DESC LIMIT ?2`
    )
    .bind(keyId ?? null, limit)
    .all<LoggedAction>();
  return results;
}

/** Puts the content and its reports back as they were. An agent undoes only what its own key did, and what was decided later
 *  about the same content stands: that is the one to undo first. */
export async function undoModeration(env: Bindings, id: string, keyId?: string): Promise<"undone" | "missing" | "already" | "later"> {
  const db = getDb(env);
  const row = await db
    .prepare(
      `SELECT action, target_type, target_id, was_hidden, report_ids, undone_at,
              EXISTS (SELECT 1 FROM moderation_actions l WHERE l.target_type = a.target_type AND l.target_id = a.target_id
                      AND l.action <> 'dismiss' AND l.undone_at IS NULL AND l.rowid > a.rowid) AS later
       FROM moderation_actions a WHERE id = ?1 AND (?2 IS NULL OR key_id = ?2)`
    )
    .bind(id, keyId ?? null)
    .first<{ action: ModerationAction; target_type: TargetType; target_id: string; was_hidden: number; report_ids: string; undone_at: string | null; later: number }>();
  if (!row) return "missing";
  if (row.undone_at) return "already";
  if (row.later && row.action !== "dismiss") return "later";
  await db.batch([
    db.prepare("UPDATE moderation_actions SET undone_at = ? WHERE id = ?").bind(now(), id),
    ...(row.action === "dismiss" ? [] : [setState(db, row.target_type, row.target_id, STATES[row.was_hidden])]),
    // OR IGNORE: the same person may have reported it again since, and has one open report already.
    db
      .prepare("UPDATE OR IGNORE content_reports SET resolved_at = NULL, resolved_action = NULL WHERE id IN (SELECT value FROM json_each(?))")
      .bind(row.report_ids),
  ]);
  return "undone";
}

// ─── Keys ───────────────────────────────────────────────────────────────────

const PREFIX = "fsmod_";

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The only time the key exists outside the hands of whoever asked for it. */
export async function createModerationKey(env: Bindings, adminId: string, name: string): Promise<{ id: string; key: string }> {
  const random = crypto.getRandomValues(new Uint8Array(32));
  const key = PREFIX + Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const id = crypto.randomUUID();
  await getDb(env)
    .prepare("INSERT INTO moderation_keys (id, name, hash, created_by, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(id, name, await sha256(key), adminId, now())
    .run();
  return { id, key };
}

export async function listModerationKeys(env: Bindings) {
  const { results } = await getDb(env)
    .prepare("SELECT id, name, created_at, last_used_at FROM moderation_keys WHERE revoked_at IS NULL ORDER BY created_at DESC")
    .all<{ id: string; name: string; created_at: string; last_used_at: string | null }>();
  return results;
}

export async function revokeModerationKey(env: Bindings, id: string): Promise<boolean> {
  const { meta } = await getDb(env).prepare("UPDATE moderation_keys SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL").bind(now(), id).run();
  return meta.changes > 0;
}

/** The id of a key that still works: not revoked, and created by somebody who is still an admin. */
export async function findModerationKey(env: Bindings, key: string): Promise<string | null> {
  if (!key.startsWith(PREFIX)) return null;
  const row = await getDb(env)
    .prepare(
      `UPDATE moderation_keys SET last_used_at = ?1
       WHERE hash = ?2 AND revoked_at IS NULL AND created_by IN (SELECT id FROM profiles WHERE is_admin = 1)
       RETURNING id`
    )
    .bind(now(), await sha256(key))
    .first<{ id: string }>();
  return row?.id ?? null;
}

// ─── Messages ───────────────────────────────────────────────────────────────

export async function saveMessage(env: Bindings, email: string, message: string) {
  await getDb(env)
    .prepare("INSERT INTO contact_messages (id, email, message, created_at) VALUES (?, ?, ?, ?)")
    .bind(crypto.randomUUID(), email, message, now())
    .run();
}

export async function listMessages(env: Bindings, limit: number) {
  const { results } = await getDb(env)
    .prepare("SELECT id, email, message, created_at FROM contact_messages WHERE handled_at IS NULL ORDER BY created_at LIMIT ?")
    .bind(limit)
    .all<{ id: string; email: string; message: string; created_at: string }>();
  return results;
}

export async function markMessageHandled(env: Bindings, id: string): Promise<boolean> {
  const { meta } = await getDb(env).prepare("UPDATE contact_messages SET handled_at = ? WHERE id = ? AND handled_at IS NULL").bind(now(), id).run();
  return meta.changes > 0;
}

const FROM_VISITORS = {
  contact: "contact_messages WHERE",
  report: `content_reports WHERE reporter_id IS NULL AND reason IS NOT '${RIGHTS_REASON}' AND`,
  rights: "rights_requests WHERE",
};

/** How many rows visitors left in the last day, for the ceiling that no single address reaches. */
export async function visitorRowsToday(env: Bindings, what: keyof typeof FROM_VISITORS): Promise<number> {
  const since = new Date(Date.now() - 864e5).toISOString();
  const row = await getDb(env)
    .prepare(`SELECT count(*) AS n FROM ${FROM_VISITORS[what]} created_at > ?`)
    .bind(since)
    .first<{ n: number }>();
  return row?.n ?? 0;
}
