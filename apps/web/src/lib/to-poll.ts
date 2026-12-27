import { pollFrom, publishProblems, UpdateQuizSchema, type QuizType, type StoredQuizContent } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";
import { say, text } from "@/lib/say";

// Turns a quiz of the person into a poll, with the same questions, link and pictures. In a file of its own because the profile only
// needs it after the button is pressed.

type Stored = { id: string; type: QuizType; status: string; content: StoredQuizContent };

const FAILED = text("Não deu para mudar agora. Tente de novo.");

async function put(id: string, body: { type: QuizType; content: StoredQuizContent }): Promise<string | null> {
  const { data, error, unauthenticated } = await apiFetch(`/quizzes/${id}`, { method: "PATCH", auth: "required", body: JSON.stringify(body) });
  return data ? null : unauthenticated ? say("Sua sessão terminou. Entre de novo para mudar.") : error || say(FAILED);
}

/** `undo` is null when the quiz could not be published the way it was: then there was nothing to lose, only answers that nobody had
 *  marked as right. */
export async function toPoll(slug: string): Promise<{ error: string } | { error: null; undo: (() => Promise<string | null>) | null }> {
  const { data: quiz } = await apiFetch<Stored>(`/quizzes/${slug}`, { auth: "none" });
  const content = quiz && pollFrom(quiz.content);
  if (!content) return { error: say(FAILED) };
  const error = await put(quiz.id, { type: "DUEL", content });
  if (error) return { error };
  const { id, type } = quiz;
  const before = { type, content: quiz.content };
  const goesBack = publishProblems(quiz).length === 0 && UpdateQuizSchema.safeParse(before).success;
  return { error: null, undo: goesBack ? () => put(id, before) : null };
}
