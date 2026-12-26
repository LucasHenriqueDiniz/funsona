import { Hono, type Context } from "hono";
import { FRIENDS, FriendPlaySchema, FriendsQuizSchema, type FriendsPage, type FriendsQuestion } from "@funsona/shared";
import { z } from "zod";
import type { Env } from "../index.js";
import { deleteQuiz } from "../db/client.js";
import { addFriendPlay, closeFriendsQuiz, deleteFriendPlay, deleteFriendPlays, friendPlays, getFriendsQuiz, insertFriendsQuiz, updateFriendsQuiz, type StoredFriendsQuiz } from "../db/friends.js";
import { closeReportsOfDeleted } from "../db/moderation.js";
import { friendsOn } from "../lib/env.js";
import { freeNickname, nicknameRefusal } from "../lib/nickname.js";
import { takeReport } from "../lib/report.js";
import { sign } from "../lib/sign.js";
import { visitorKey, writeLimit } from "../lib/write-limit.js";
import { authMiddleware, currentUserId, requireAuth } from "../middleware/auth.js";

// The quizzes that a person makes about themselves for friends to guess: packages/shared/src/friends.ts. Who has the link sees the
// questions and the board. The right answers, and who answered what, are only for the author.

const friendsApp = new Hono<Env>();

const refuse = (c: Context<Env>, error: string, status: 400 | 404 | 409, code?: string) => c.json({ success: false, error, code }, status);
const missing = (c: Context<Env>) => refuse(c, "Quiz not found", 404);

// Turned off, nothing opens and nothing is written, and a person still deletes what is theirs.
friendsApp.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  if (!friendsOn(c.env) && c.req.method !== "DELETE") return refuse(c, "Off", 404, "off");
  await next();
});

/** The quiz of the address when it is of who asks. Null for anybody else, as if it was not there. */
async function ownQuiz(c: Context<Env>): Promise<StoredFriendsQuiz | null> {
  const quiz = await getFriendsQuiz(c.env, c.req.param("code")!, c.req.method === "DELETE");
  return quiz?.author_id === currentUserId(c) ? quiz : null;
}

const browserKey = (c: Context<Env>, browser: string) => sign(c.env, `friend-play:${browser}`);

async function page(c: Context<Env>, quiz: StoredFriendsQuiz): Promise<FriendsPage> {
  const mine = quiz.author_id === c.get("userId");
  const plays = await friendPlays(c.env, quiz.id);
  const { id, code, title, author, closed, questions } = quiz;
  return {
    id, code, title, author, closed, mine,
    questions: mine ? questions : questions.map(({ id, text, options }) => ({ id, text, options })),
    plays: mine ? plays : plays.map(({ id, name, score }) => ({ id, name, score })),
  };
}

friendsApp.post("/", authMiddleware, requireAuth, async (c) => {
  const parsed = FriendsQuizSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return refuse(c, "Invalid input", 400);
  const limited = await writeLimit(c, "quiz");
  if (limited) return limited;
  return c.json({ success: true, data: { code: await insertFriendsQuiz(c.env, currentUserId(c), parsed.data) } }, 201);
});

friendsApp.get("/:code", authMiddleware, async (c) => {
  const quiz = await getFriendsQuiz(c.env, c.req.param("code"));
  return quiz ? c.json({ success: true, data: await page(c, quiz) }) : missing(c);
});

const written = (questions: FriendsQuestion[]) => JSON.stringify(questions.map(({ id, text, options, right }) => [id, text, right, ...options.map((option) => [option.id, option.text])]));
const EditSchema = z.union([z.object({ closed: z.boolean() }).strict(), FriendsQuizSchema.and(z.object({ clear: z.boolean().optional() }))]);

friendsApp.patch("/:code", authMiddleware, requireAuth, async (c) => {
  const parsed = EditSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return refuse(c, "Invalid input", 400);
  const quiz = await ownQuiz(c);
  if (!quiz) return missing(c);
  const limited = await writeLimit(c, "edit");
  if (limited) return limited;
  if ("closed" in parsed.data) {
    await closeFriendsQuiz(c.env, quiz.id, parsed.data.closed);
    return c.json({ success: true, data: { code: quiz.code } });
  }
  const { clear = false, ...edited } = parsed.data;
  const same = written(edited.questions) === written(quiz.questions);
  // The plays answered other questions. They go, and the author says so first.
  if (!same && !clear && (await friendPlays(c.env, quiz.id)).length > 0) return refuse(c, "There are plays", 409, "plays");
  await updateFriendsQuiz(c.env, quiz.id, edited, !same);
  return c.json({ success: true, data: { code: quiz.code } });
});

friendsApp.delete("/:code", authMiddleware, requireAuth, async (c) => {
  const quiz = await ownQuiz(c);
  if (!quiz) return missing(c);
  await deleteQuiz(c.env, quiz.id);
  await closeReportsOfDeleted(c.env, "quiz", quiz.id);
  return c.json({ success: true });
});

friendsApp.post("/:code/report", authMiddleware, async (c) => {
  const quiz = await getFriendsQuiz(c.env, c.req.param("code"));
  return quiz ? takeReport(c, "quiz", quiz.id, async () => true) : missing(c);
});

// ─── The plays ──────────────────────────────────────────────────────────────

/** Says whether a nickname can be used before the questions, and not after them. */
friendsApp.post("/:code/nickname", async (c) => {
  const parsed = FriendPlaySchema.pick({ name: true }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return refuse(c, "Escreva um apelido.", 400, "name");
  const quiz = await getFriendsQuiz(c.env, c.req.param("code"));
  if (!quiz) return missing(c);
  const problem = nicknameRefusal(parsed.data.name);
  if (problem) return refuse(c, problem, 400, "name");
  return c.json({ success: true, data: { name: freeNickname(parsed.data.name, (await friendPlays(c.env, quiz.id)).map(({ name }) => name)) } });
});

friendsApp.post("/:code/plays", async (c) => {
  const parsed = FriendPlaySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return refuse(c, "Invalid input", 400);
  const { name, answers, browser } = parsed.data;
  const quiz = await getFriendsQuiz(c.env, c.req.param("code"));
  if (!quiz) return missing(c);
  if (quiz.closed) return refuse(c, "Este quiz não recebe mais respostas.", 409, "closed");
  const problem = nicknameRefusal(name);
  if (problem) return refuse(c, problem, 400, "name");
  const given = quiz.questions.map(({ id, options }) => [id, options.find((option) => option.id === answers[id])?.id] as const);
  // The author changed the quiz while this page was open.
  if (given.some(([, option]) => !option)) return refuse(c, "O quiz mudou. Recarregue a página.", 409, "changed");
  const limited = (await writeLimit(c, "friend", await visitorKey(c))) ?? (await writeLimit(c, "friendQuiz", `${quiz.id}:${await visitorKey(c)}`));
  if (limited) return limited;

  const wrongIn = (said: Record<string, string>) => quiz.questions.filter(({ id, right }) => said[id] !== right).map(({ id }) => id);
  const kept = await addFriendPlay(c.env, quiz.id, {
    name: freeNickname(name, (await friendPlays(c.env, quiz.id)).map((play) => play.name)),
    answers: Object.fromEntries(given) as Record<string, string>,
    score: quiz.questions.length - wrongIn(answers).length,
    browserKey: await browserKey(c, browser),
  });
  if (!kept) return refuse(c, `Este quiz já tem ${FRIENDS.plays} respostas, o máximo.`, 409, "full");
  return c.json({ success: true, data: { ...kept, wrong: wrongIn(kept.answers), plays: (await friendPlays(c.env, quiz.id)).map(({ id, name, score }) => ({ id, name, score })) } }, 201);
});

const BrowserSchema = FriendPlaySchema.pick({ browser: true });

/** A friend deletes their own, from the browser that sent it. The author deletes any. */
friendsApp.delete("/:code/plays/:id", authMiddleware, async (c) => {
  // Also in a quiz that moderation took down.
  const quiz = await getFriendsQuiz(c.env, c.req.param("code"), true);
  if (!quiz) return missing(c);
  const byAuthor = quiz.author_id === c.get("userId");
  const parsed = BrowserSchema.safeParse(await c.req.json().catch(() => null));
  if (!byAuthor && !parsed.success) return missing(c);
  const deleted = await deleteFriendPlay(c.env, quiz.id, c.req.param("id"), byAuthor ? null : await browserKey(c, parsed.data!.browser));
  return deleted ? c.json({ success: true }) : missing(c);
});

friendsApp.delete("/:code/plays", authMiddleware, requireAuth, async (c) => {
  const quiz = await ownQuiz(c);
  if (!quiz) return missing(c);
  await deleteFriendPlays(c.env, quiz.id);
  return c.json({ success: true });
});

export { friendsApp };
