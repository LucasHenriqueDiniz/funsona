import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../index.js";
import { authMiddleware, requireAuth, currentUserId } from "../middleware/auth.js";
import { pageNumber } from "../lib/page.js";
import { takeReport } from "../lib/report.js";
import { writeLimit } from "../lib/write-limit.js";
import { getQuizBySlug } from "../db/client.js";
import { createQuizComment, deleteComment, getCommentOwner, likeComment, listQuizComments, threadOf, unlikeComment } from "../db/comments.js";

const commentsApp = new Hono<Env>();

const CreateCommentSchema = z.object({
  content: z.string().min(1).max(1000),
  /** The comment it answers. */
  parent_id: z.string().max(100).optional(),
});

// List comments for a quiz
commentsApp.get("/", authMiddleware, async (c) => {
  const quizSlug = c.req.param("slug");
  const { page = "1", limit = "20" } = c.req.query();
  const pageNum = pageNumber(page);
  // `|| default`: parseInt of a non-number is NaN, which D1 refused to bind, so ?limit=abc was a 500.
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (pageNum - 1) * limitNum;

  const quiz = quizSlug ? await getQuizBySlug(c.env, quizSlug) : null;
  if (!quiz) {
    return c.json({ success: false, error: "Quiz not found" }, 404);
  }

  const { data, total, more } = await listQuizComments(c.env, quiz.id, limitNum, offset, c.get("userId") ?? null);

  return c.json({
    success: true,
    data,
    meta: { page: pageNum, limit: limitNum, total, more },
  });
});

// Create comment (auth required)
commentsApp.post("/", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const quizSlug = c.req.param("slug");
  const body = await c.req.json().catch(() => null);
  const parsed = CreateCommentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ success: false, error: "Invalid input", details: parsed.error.format() }, 400);
  }

  const quiz = quizSlug ? await getQuizBySlug(c.env, quizSlug) : null;
  if (!quiz) {
    return c.json({ success: false, error: "Quiz not found" }, 404);
  }

  const { content, parent_id } = parsed.data;
  const thread = parent_id ? await threadOf(c.env, quiz.id, parent_id) : null;
  if (parent_id && !thread) return c.json({ success: false, error: "Este comentário não existe mais." }, 404);

  const limited = await writeLimit(c, "comment");
  if (limited) return limited;

  const data = await createQuizComment(c.env, quiz.id, userId, content, thread);
  return c.json({ success: true, data }, 201);
});

// Delete one's own comment, for good. An admin has no way to do it to somebody else's: hiding it, in routes/moderation.ts, can
// be undone.
commentsApp.delete("/:commentId", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const commentId = c.req.param("commentId");
  const ownerId = await getCommentOwner(c.env, commentId);

  if (!ownerId) {
    return c.json({ success: false, error: "Comment not found" }, 404);
  }

  if (ownerId !== userId) {
    return c.json({ success: false, error: "Forbidden" }, 403);
  }

  await deleteComment(c.env, commentId);
  return c.json({ success: true });
});

// Like a comment, and take the like back
commentsApp.post("/:commentId/like", authMiddleware, requireAuth, async (c) => {
  const limited = await writeLimit(c, "like");
  if (limited) return limited;
  if (!(await likeComment(c.env, c.req.param("commentId"), currentUserId(c)))) return c.json({ success: false, error: "Comment not found" }, 404);
  return c.json({ success: true });
});

commentsApp.delete("/:commentId/like", authMiddleware, requireAuth, async (c) => {
  const limited = await writeLimit(c, "like");
  if (limited) return limited;
  await unlikeComment(c.env, c.req.param("commentId"), currentUserId(c));
  return c.json({ success: true });
});

// Report a comment, with an account or without
commentsApp.post("/:commentId/report", authMiddleware, async (c) => {
  const commentId = c.req.param("commentId");
  return takeReport(c, "comment", commentId, async () => Boolean(await getCommentOwner(c.env, commentId)));
});

export { commentsApp };
