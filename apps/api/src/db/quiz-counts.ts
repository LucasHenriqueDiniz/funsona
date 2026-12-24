import { TIERS, type QuizTally, type QuizType, type StoredQuizContent } from "@funsona/shared";
import type { Env } from "../index.js";
import { partsOf } from "../domain/quiz-xp.js";
import { getDb } from "./client.js";

// What happened with a quiz, counted and with nobody's name.

type Bindings = Env["Bindings"];
type Kind = "reached" | "result" | "pick";
type Counted = { id: string; type: QuizType; content: StoredQuizContent };

/** The 'reached' of a play that got to the result. Not the number of questions: the author may change it later. */
const END = "end";

const add = (db: D1Database, quizId: string, kind: Kind, keys: string[]) =>
  db
    .prepare(
      `INSERT INTO quiz_counts (quiz_id, kind, key, n) SELECT ?1, ?2, value, 1 FROM json_each(?3) WHERE true
       ON CONFLICT(quiz_id, kind, key) DO UPDATE SET n = n + 1`
    )
    .bind(quizId, kind, JSON.stringify(keys));

/** The person who had stopped at this question went on. */
const wentOn = (db: D1Database, quizId: string, from: number | null | undefined) =>
  from == null ? [] : [db.prepare("UPDATE quiz_counts SET n = n - 1 WHERE quiz_id = ? AND kind = 'reached' AND key = ? AND n > 0").bind(quizId, String(from))];

/** The choices that exist in this quiz, as '<question>:<option>' or '<item>:<tier>'. The rest of what was sent is dropped. */
function picksOf({ type, content }: Counted, answers: Record<string, string>): string[] {
  const real =
    type === "TIER"
      ? (content.items ?? []).flatMap(({ id }) => TIERS.map((tier) => `${id}:${tier}`))
      : (content.questions ?? []).flatMap(({ id, options }) => (options ?? []).map((option) => `${id}:${option.id}`));
  const known = new Set(real);
  return Object.entries(answers).map(([part, choice]) => `${part}:${choice}`).filter((key) => known.has(key));
}

const hasScore = (type: QuizType) => type === "TRIVIA" || type === "GUESS";

/** Whether the quiz gives this result, as it is now. */
function gives({ type, content }: Counted, result: string): boolean {
  if (type === "PERSONALITY") return (content.outcomes ?? []).some((outcome) => keyOf(outcome) === result);
  const [right, total] = result.split("/");
  return hasScore(type) && result === `${Number(right)}/${Number(total)}` && Number(total) === partsOf(type, content) && Number(right) <= Number(total);
}
const keyOf = ({ key, title }: { key?: string | null; title?: string | null }) => key ?? title ?? "";

/** The results that came out, with how many times. A score out of another number of questions is from before the author
 *  changed the quiz. */
function outcomesOf({ type, content }: Counted, results: Map<string, number>): { title: string; imageUrl?: string | null; count: number }[] {
  if (type === "PERSONALITY") {
    return (content.outcomes ?? [])
      .map((outcome) => ({ title: outcome.title ?? "", imageUrl: outcome.image_url ?? outcome.imageUrl, count: results.get(keyOf(outcome)) ?? 0 }))
      .filter(({ count }) => count > 0);
  }
  if (!hasScore(type)) return [];
  return [...results]
    .map(([key, count]) => ({ parts: key.split("/").map(Number), count }))
    .sort((a, b) => a.parts[1] - b.parts[1] || a.parts[0] - b.parts[0])
    .map(({ parts: [right, total], count }) => ({ title: `${right} de ${total}`, count }));
}

/** A play that got to the end. `leftAt` is the question where it had been counted as stopped, if it was. */
export async function countFinished(env: Bindings, quiz: Counted, play: { result: string | null; answers?: Record<string, string>; leftAt?: number | null }) {
  const db = getDb(env);
  const picks = picksOf(quiz, play.answers ?? {});
  await db.batch([
    ...wentOn(db, quiz.id, play.leftAt),
    add(db, quiz.id, "reached", [END]),
    ...(play.result && gives(quiz, play.result) ? [add(db, quiz.id, "result", [play.result])] : []),
    ...(picks.length ? [add(db, quiz.id, "pick", picks)] : []),
  ]);
}

/** Somebody left at a question. If they had left before, and came back, it counts once, at the last one. */
export async function countLeft(env: Bindings, quizId: string, at: number, before: number | null) {
  const db = getDb(env);
  await db.batch([...wentOn(db, quizId, before), add(db, quizId, "reached", [String(at)])]);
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
  const finished = reached.get(END) ?? 0;
  // Who stopped at a question saw it and all the ones before.
  const from = (part: number) => [...reached].reduce((sum, [key, n]) => (Number(key) >= part ? sum + n : sum), finished);
  const questions = quiz.type === "TIER" ? [] : (quiz.content.questions ?? []);
  return {
    started: from(0),
    finished,
    outcomes: outcomesOf(quiz, results),
    questions: questions.map((question, i) => ({
      text: question.title || question.text || (question.options ?? []).map(({ text }) => text).join(" ou ") || `Pergunta ${i + 1}`,
      reached: from(i),
    })),
  };
}
