import { TIERS, type QuizTally, type QuizType, type StoredQuizContent } from "@funsona/shared";
import type { Env } from "../index.js";
import { partsOf } from "../domain/quiz-xp.js";
import { getDb } from "./client.js";

// What happened with a quiz, counted and with nobody's name.

type Bindings = Env["Bindings"];
type Kind = "reached" | "result" | "pick";
type Counted = { id: string; type: QuizType; content: StoredQuizContent };

const add = (db: D1Database, quizId: string, kind: Kind, keys: string[], by = 1) =>
  db
    .prepare(
      `INSERT INTO quiz_counts (quiz_id, kind, key, n) SELECT ?1, ?2, value, MAX(0, ?4) FROM json_each(?3) WHERE true
       ON CONFLICT(quiz_id, kind, key) DO UPDATE SET n = MAX(0, n + ?4)`
    )
    .bind(quizId, kind, JSON.stringify(keys), by);

/** The choices that exist in this quiz, as '<question>:<option>' or '<item>:<tier>'. The rest of what was sent is dropped. */
function picksOf({ type, content }: Counted, answers: Record<string, string>): string[] {
  const real =
    type === "TIER"
      ? (content.items ?? []).flatMap(({ id }) => TIERS.map((tier) => `${id}:${tier}`))
      : (content.questions ?? []).flatMap(({ id, options }) => (options ?? []).map((option) => `${id}:${option.id}`));
  const known = new Set(real);
  return Object.entries(answers).map(([part, choice]) => `${part}:${choice}`).filter((key) => known.has(key));
}

/** The results a quiz can give, by the value a play sends. */
function resultsOf({ type, content }: Counted): { key: string; title: string; imageUrl?: string | null }[] {
  if (type === "PERSONALITY") {
    return (content.outcomes ?? []).map((outcome) => ({ key: outcome.key ?? outcome.title ?? "", title: outcome.title ?? "", imageUrl: outcome.image_url ?? outcome.imageUrl }));
  }
  if (type === "TRIVIA" || type === "GUESS") {
    const total = partsOf(type, content);
    return Array.from({ length: total + 1 }, (_, right) => ({ key: `${right}/${total}`, title: `${right} de ${total}` }));
  }
  return [];
}

/** A play that got to the end. `leftAt` is the question where it had been counted as stopped, if it was. */
export async function countFinished(env: Bindings, quiz: Counted, play: { result: string | null; answers?: Record<string, string>; leftAt?: number | null }) {
  const db = getDb(env);
  const picks = picksOf(quiz, play.answers ?? {});
  const known = resultsOf(quiz).some(({ key }) => key === play.result);
  await db.batch([
    ...(play.leftAt == null ? [] : [add(db, quiz.id, "reached", [String(play.leftAt)], -1)]),
    add(db, quiz.id, "reached", [String(partsOf(quiz.type, quiz.content))]),
    ...(known ? [add(db, quiz.id, "result", [play.result!])] : []),
    ...(picks.length ? [add(db, quiz.id, "pick", picks)] : []),
  ]);
}

/** Somebody left at a question. If they had left before, and came back, it counts once, at the last one. */
export async function countLeft(env: Bindings, quizId: string, at: number, before: number | null) {
  const db = getDb(env);
  await db.batch([...(before === null ? [] : [add(db, quizId, "reached", [String(before)], -1)]), add(db, quizId, "reached", [String(at)])]);
}

async function counts(env: Bindings, quizId: string, kind: Kind): Promise<Map<string, number>> {
  const { results } = await getDb(env).prepare("SELECT key, n FROM quiz_counts WHERE quiz_id = ? AND kind = ? AND n > 0").bind(quizId, kind).all<{ key: string; n: number }>();
  return new Map(results.map(({ key, n }) => [key, n]));
}

/** What everybody chose. */
export async function tallyOf(env: Bindings, quizId: string): Promise<QuizTally> {
  const tally: QuizTally = {};
  for (const [key, n] of await counts(env, quizId, "pick")) {
    const cut = key.lastIndexOf(":");
    (tally[key.slice(0, cut)] ??= {})[key.slice(cut + 1)] = n;
  }
  return tally;
}

/** What the author sees: how many started and finished, what they got and how many saw each question. */
export async function numbersOf(env: Bindings, quiz: Counted) {
  const [reached, results] = await Promise.all([counts(env, quiz.id, "reached"), counts(env, quiz.id, "result")]);
  const parts = partsOf(quiz.type, quiz.content);
  // Who stopped at a question saw it and all the ones before.
  const from = (part: number) => [...reached].reduce((sum, [key, n]) => (Number(key) >= part ? sum + n : sum), 0);
  const questions = quiz.type === "TIER" ? [] : (quiz.content.questions ?? []);
  return {
    started: from(0),
    finished: from(parts),
    outcomes: resultsOf(quiz).map(({ key, title, imageUrl }) => ({ title, imageUrl, count: results.get(key) ?? 0 })).filter(({ count }) => count > 0),
    questions: questions.map((question, i) => ({
      text: question.title || question.text || (question.options ?? []).map(({ text }) => text).join(" ou ") || `Pergunta ${i + 1}`,
      reached: from(i),
    })),
  };
}
