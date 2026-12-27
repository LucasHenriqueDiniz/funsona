import type { PlayerLook } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb } from "./client.js";
import { PLAYER_COLUMNS, playerLook, type PlayerRow } from "./player.js";

type Bindings = Env["Bindings"];

export type Comment = {
  id: string;
  content: string;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
  likes: number;
  liked: boolean;
  user: PlayerLook & { id: string };
};

type CommentRow = PlayerRow & { id: string; content: string; parent_id: string | null; created_at: string; updated_at: string; user_id: string; likes: number; liked: number };

const SHOWN = "c.hidden = 0 AND c.deleted_at IS NULL";
/** `?1` is who asks, or null. */
const COMMENT = `SELECT c.id, c.content, c.parent_id, c.created_at, c.updated_at, c.user_id, ${PLAYER_COLUMNS},
    (SELECT count(*) FROM comment_likes l WHERE l.comment_id = c.id) AS likes,
    EXISTS (SELECT 1 FROM comment_likes l WHERE l.comment_id = c.id AND l.user_id = ?1) AS liked
  FROM quiz_comments c JOIN profiles p ON p.id = c.user_id`;

const serialize = ({ id, content, parent_id, created_at, updated_at, user_id, likes, liked, ...player }: CommentRow): Comment => ({
  id, content, parent_id, created_at, updated_at, likes, liked: Boolean(liked), user: { id: user_id, ...playerLook(player) },
});

/** One page of comments, the newest first, and after them the answers to those comments. `more` says whether there is another. */
export async function listQuizComments(env: Bindings, quizId: string, limit: number, offset: number, viewer: string | null) {
  const db = getDb(env);
  // A hidden comment takes its answers with it.
  const [page, count] = await db.batch<CommentRow | { n: number }>([
    db.prepare(`${COMMENT} WHERE c.quiz_id = ?2 AND c.parent_id IS NULL AND ${SHOWN} ORDER BY c.created_at DESC LIMIT ?3 OFFSET ?4`).bind(viewer, quizId, limit + 1, offset),
    db
      .prepare(
        `SELECT count(*) AS n FROM quiz_comments c LEFT JOIN quiz_comments parent ON parent.id = c.parent_id
         WHERE c.quiz_id = ? AND ${SHOWN} AND (c.parent_id IS NULL OR (parent.hidden = 0 AND parent.deleted_at IS NULL))`
      )
      .bind(quizId),
  ]);
  const comments = (page.results as CommentRow[]).slice(0, limit);
  const { results: answers } = await db
    .prepare(`${COMMENT} WHERE c.parent_id IN (SELECT value FROM json_each(?2)) AND ${SHOWN} ORDER BY c.created_at LIMIT 500`)
    .bind(viewer, JSON.stringify(comments.map(({ id }) => id)))
    .all<CommentRow>();
  return { data: [...comments, ...answers].map(serialize), total: (count.results as { n: number }[])[0]?.n ?? 0, more: page.results.length > limit };
}

export async function createQuizComment(env: Bindings, quizId: string, userId: string, content: string, parentId: string | null): Promise<Comment> {
  const db = getDb(env);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db
    .prepare("INSERT INTO quiz_comments (id, quiz_id, user_id, content, parent_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, quizId, userId, content, parentId, now, now)
    .run();
  return serialize((await db.prepare(`${COMMENT} WHERE c.id = ?2`).bind(userId, id).first<CommentRow>())!);
}

/** The comment an answer hangs from: the one answered, or the one that it answers. Null when it is not on this quiz. */
export async function threadOf(env: Bindings, quizId: string, commentId: string): Promise<string | null> {
  const row = await getDb(env)
    .prepare(`SELECT c.id, c.parent_id FROM quiz_comments c WHERE c.id = ? AND c.quiz_id = ? AND ${SHOWN}`)
    .bind(commentId, quizId)
    .first<{ id: string; parent_id: string | null }>();
  return row && (row.parent_id ?? row.id);
}

export async function getCommentOwner(env: Bindings, commentId: string) {
  const row = await getDb(env).prepare("SELECT user_id FROM quiz_comments WHERE id = ?").bind(commentId).first<{ user_id: string }>();
  return row?.user_id ?? null;
}

/** Deletes a comment and the answers to it, and closes what was reported about any of them. */
export async function deleteComment(env: Bindings, commentId: string) {
  const db = getDb(env);
  await db.batch([
    db
      .prepare(
        `UPDATE content_reports SET resolved_at = ?2, resolved_action = 'deleted', visitor_key = NULL
         WHERE target_type = 'comment' AND resolved_at IS NULL AND target_id IN (SELECT id FROM quiz_comments WHERE id = ?1 OR parent_id = ?1)`
      )
      .bind(commentId, new Date().toISOString()),
    db.prepare("DELETE FROM quiz_comments WHERE id = ?").bind(commentId),
  ]);
}

/** False when there is no such comment. */
export async function likeComment(env: Bindings, commentId: string, userId: string): Promise<boolean> {
  const db = getDb(env);
  if (!(await db.prepare(`SELECT 1 FROM quiz_comments c WHERE c.id = ? AND ${SHOWN}`).bind(commentId).first())) return false;
  await db.prepare("INSERT OR IGNORE INTO comment_likes (comment_id, user_id, created_at) VALUES (?, ?, ?)").bind(commentId, userId, new Date().toISOString()).run();
  return true;
}

export async function unlikeComment(env: Bindings, commentId: string, userId: string) {
  await getDb(env).prepare("DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?").bind(commentId, userId).run();
}
