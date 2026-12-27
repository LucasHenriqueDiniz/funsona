import { Hono } from "hono";
import { DAILY, dayInBrazil, daysBefore, startOfDay, type DailyChallenge, type StoredQuizContent } from "@funsona/shared";
import type { Env } from "../index.js";
import { authMiddleware } from "../middleware/auth.js";
import { getQuizById, parseJson } from "../db/client.js";
import { dailyQuizId, hadDaily } from "../db/daily.js";
import { readStreak } from "../db/streak.js";
import { partsOf, quizXp } from "../domain/quiz-xp.js";

const dailyApp = new Hono<Env>();

// The challenge of today, and how far who is signed in is.
dailyApp.get("/", authMiddleware, async (c) => {
  const now = new Date();
  const day = dayInBrazil(now);
  const userId = c.get("userId");
  const id = await dailyQuizId(c.env, day);
  const quiz = id && (await getQuizById(c.env, id));
  if (!quiz) return c.json({ success: false, error: "Hoje não tem desafio" }, 404);
  const mine = userId ? await Promise.all([hadDaily(c.env, userId, day), readStreak(c.env, userId)]) : null;
  const questions = partsOf(quiz.type, parseJson<StoredQuizContent>(quiz.content, {}));
  const data: DailyChallenge = {
    day,
    left_ms: Date.parse(startOfDay(daysBefore(day, -1))) - now.getTime(),
    quiz: {
      id: quiz.id, slug: quiz.slug, title: quiz.title, type: quiz.type, cover_url: quiz.cover_url ?? null, settings: parseJson(quiz.settings, {}),
      questions, xp: quizXp(quiz.type, questions, String(questions)) * DAILY.times,
    },
    mine: mine && { done: mine[0], streak: mine[1] },
  };
  return c.json({ success: true, data });
});

export { dailyApp };
