import type { Env } from "../index.js";
import { getDb } from "../db/client.js";

type QuizWithImages = { id: string; slug: string; author_id: string | null; cover_url: string | null; content: string | null };

/** Paths in the QUIZ_IMAGES bucket of the pictures a quiz shows, as its URLs spell them. Only its own: the
 *  author can point a picture at any URL, someone else's upload included. */
export function ownImagePaths(quiz: QuizWithImages): string[] {
  const owned = [`${quiz.id}/`, `editorial/${quiz.slug}/`, ...(quiz.author_id ? [`${quiz.author_id}/`] : [])];
  const text = `${quiz.cover_url ?? ""} ${quiz.content ?? ""}`;
  const paths = [...text.matchAll(/\/media\/quiz-images\/([^"\\\s?#]+)/g)].map((match) => match[1]);
  return [...new Set(paths)].filter((path) => owned.some((prefix) => path.startsWith(prefix)));
}

function bucketKey(path: string) {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** Takes a quiz's pictures out of the public bucket. One that another quiz of the same author shows stays. */
export async function deleteQuizImages(env: Env["Bindings"], quiz: QuizWithImages) {
  const paths = ownImagePaths(quiz);
  if (paths.length === 0) return;

  const db = getDb(env);
  const elsewhere = db.prepare(
    `SELECT 1 FROM quizzes WHERE author_id = ?1 AND id <> ?2
       AND (instr(COALESCE(cover_url, ''), ?3) > 0 OR instr(COALESCE(content, ''), ?3) > 0) LIMIT 1`
  );
  const found = await db.batch(paths.map((path) => elsewhere.bind(quiz.author_id, quiz.id, path)));
  const unused = paths.filter((_, i) => found[i].results.length === 0);

  if (unused.length > 0) await env.QUIZ_IMAGES.delete(unused.map(bucketKey));
}
