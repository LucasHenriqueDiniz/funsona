import { FRIENDS, type FriendPlay, type FriendsQuestion, type FriendsQuiz } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb, newId, nowIso, parseJson } from "./client.js";

// The quizzes that only open by their link, and what friends answered. No other file reads the rows with an audience, except to
// list them to their author and to moderate them.

type Bindings = Env["Bindings"];

/** Without the letters and numbers that look like others: the link may be read aloud. */
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const CODE_LENGTH = 12;

/** The address of a quiz: 59 random bits, and nothing of its title. */
function newCode(): string {
  let code = "";
  // 248 is the largest multiple of 31 in a byte. The rest is thrown away, or some letters would come out more often.
  while (code.length < CODE_LENGTH) for (const byte of crypto.getRandomValues(new Uint8Array(CODE_LENGTH))) if (byte < 248 && code.length < CODE_LENGTH) code += ALPHABET[byte % 31];
  return code;
}

type Stored = { questions: { id: string; text: string; options: { id: string; text: string; is_correct?: boolean }[] }[] };
/** The same form as a trivia, so that moderation and deletion need nothing special. */
const toContent = (questions: FriendsQuestion[]): Stored => ({
  questions: questions.map(({ id, text, options, right }) => ({ id, text, options: options.map((option) => ({ ...option, is_correct: option.id === right })) })),
});
const fromContent = (content: string): FriendsQuestion[] =>
  parseJson<Stored>(content, { questions: [] }).questions.map(({ id, text, options }) => ({
    id,
    text,
    options: options.map((option) => ({ id: option.id, text: option.text })),
    right: options.find((option) => option.is_correct)?.id ?? "",
  }));

export interface StoredFriendsQuiz {
  id: string;
  code: string;
  title: string;
  author_id: string;
  author: string;
  closed: boolean;
  questions: FriendsQuestion[];
}

export async function insertFriendsQuiz(env: Bindings, authorId: string, { title, questions }: FriendsQuiz): Promise<string> {
  const code = newCode();
  await getDb(env)
    .prepare(
      `INSERT INTO quizzes (id, slug, title, type, status, audience, content, settings, author_id, language, tags, ads_eligible, created_at, updated_at)
       VALUES (?1, ?2, ?3, 'TRIVIA', 'PUBLISHED', 'friends', ?4, '{}', ?5, 'pt', '[]', 0, ?6, ?6)`
    )
    .bind(newId(), code, title, JSON.stringify(toContent(questions)), authorId, nowIso())
    .run();
  return code;
}

/** Null when there is none. One that moderation took down opens for nobody, and `hidden` finds it for its author to delete. */
export async function getFriendsQuiz(env: Bindings, code: string, hidden = false): Promise<StoredFriendsQuiz | null> {
  const row = await getDb(env)
    .prepare(
      `SELECT q.id, q.slug AS code, q.title, q.author_id, p.display_name AS author, q.content, json_extract(q.settings, '$.closed') AS closed
       FROM quizzes q JOIN profiles p ON p.id = q.author_id
       WHERE q.slug = ? AND q.audience = 'friends'${hidden ? "" : " AND q.status = 'PUBLISHED'"}`
    )
    .bind(code)
    .first<Omit<StoredFriendsQuiz, "closed" | "questions"> & { closed: number | null; content: string }>();
  if (!row) return null;
  const { content, closed, ...quiz } = row;
  return { ...quiz, closed: Boolean(closed), questions: fromContent(content) };
}

/** `clear` takes the plays along: their answers would be to other questions. */
export async function updateFriendsQuiz(env: Bindings, id: string, { title, questions }: FriendsQuiz, clear: boolean) {
  const db = getDb(env);
  await db.batch([
    db.prepare("UPDATE quizzes SET title = ?, content = ?, updated_at = ? WHERE id = ?").bind(title, JSON.stringify(toContent(questions)), nowIso(), id),
    ...(clear ? [db.prepare("DELETE FROM friend_plays WHERE quiz_id = ?").bind(id)] : []),
  ]);
}

export async function closeFriendsQuiz(env: Bindings, id: string, closed: boolean) {
  await getDb(env).prepare("UPDATE quizzes SET settings = json_set(settings, '$.closed', json(?)), updated_at = ? WHERE id = ?").bind(closed ? "true" : "false", nowIso(), id).run();
}

/** Who knows the author best comes first, and between equals who played first. */
export async function friendPlays(env: Bindings, quizId: string): Promise<FriendPlay[]> {
  const { results } = await getDb(env)
    .prepare("SELECT id, name, score, answers, created_at FROM friend_plays WHERE quiz_id = ? ORDER BY score DESC, created_at LIMIT ?")
    .bind(quizId, FRIENDS.plays)
    .all<Omit<FriendPlay, "answers"> & { answers: string }>();
  return results.map((play) => ({ ...play, answers: parseJson<Record<string, string>>(play.answers, {}) }));
}

type SentPlay = Pick<FriendPlay, "id" | "answers">;

/** The play as it was kept. A browser has one in each quiz, and one that sends again gets the one it has: the answer to the first may
 *  have been lost on the way. Null when the quiz is full. One statement, so that two at the same time cannot both take the last place. */
export async function addFriendPlay(env: Bindings, quizId: string, play: { name: string; answers: Record<string, string>; score: number; browserKey: string }): Promise<SentPlay | null> {
  const db = getDb(env);
  const id = newId();
  const { meta } = await db
    .prepare(
      `INSERT INTO friend_plays (id, quiz_id, name, answers, score, browser_key, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT count(*) FROM friend_plays WHERE quiz_id = ?2) < ?8
       ON CONFLICT DO NOTHING`
    )
    .bind(id, quizId, play.name, JSON.stringify(play.answers), play.score, play.browserKey, nowIso(), FRIENDS.plays)
    .run();
  return meta.changes > 0 ? { id, answers: play.answers } : playOfBrowser(env, quizId, play.browserKey);
}

/** What this browser answered before. */
async function playOfBrowser(env: Bindings, quizId: string, browserKey: string): Promise<SentPlay | null> {
  const kept = await getDb(env).prepare("SELECT id, answers FROM friend_plays WHERE quiz_id = ? AND browser_key = ?").bind(quizId, browserKey).first<{ id: string; answers: string }>();
  return kept && { id: kept.id, answers: parseJson<Record<string, string>>(kept.answers, {}) };
}

/** Deletes a play for its author, or for the browser that sent it. */
export async function deleteFriendPlay(env: Bindings, quizId: string, id: string, browserKey: string | null): Promise<boolean> {
  const { meta } = await getDb(env)
    .prepare("DELETE FROM friend_plays WHERE quiz_id = ?1 AND id = ?2 AND (?3 IS NULL OR browser_key = ?3)")
    .bind(quizId, id, browserKey)
    .run();
  return meta.changes > 0;
}

export async function deleteFriendPlays(env: Bindings, quizId: string) {
  await getDb(env).prepare("DELETE FROM friend_plays WHERE quiz_id = ?").bind(quizId).run();
}
