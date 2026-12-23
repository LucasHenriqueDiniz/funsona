import type { Env } from "../index.js";
import { getDb } from "../db/client.js";

type QuizWithImages = { id: string; author_id: string | null; cover_url: string | null; content: string | null };

const R2_KEYS_PER_DELETE = 1000;

/** Paths in the QUIZ_IMAGES bucket of the pictures a quiz shows, as its URLs spell them. Only its own: the
 *  author can point a picture at any URL, someone else's upload included. The editorial/<slug>/ pictures never
 *  count, because authors choose slugs. */
export function ownImagePaths(quiz: QuizWithImages): string[] {
  const owned = [`${quiz.id}/`, ...(quiz.author_id ? [`${quiz.author_id}/`] : [])];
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

/** Takes a quiz's pictures out of the public bucket: all of them, or the ones an edit left out. One that another
 *  quiz of the same author shows stays. */
export async function deleteQuizImages(env: Env["Bindings"], quiz: QuizWithImages, edited?: QuizWithImages) {
  const kept = edited ? ownImagePaths(edited) : [];
  const paths = ownImagePaths(quiz).filter((path) => !kept.includes(path));
  if (paths.length === 0) return;

  // One statement for all of them: D1 limits how many a request can run.
  const { results: unused } = await getDb(env)
    .prepare(
      `SELECT p.value AS path FROM json_each(?1) p WHERE NOT EXISTS (
         SELECT 1 FROM quizzes q WHERE q.author_id = ?2 AND q.id <> ?3
           AND (instr(COALESCE(q.cover_url, ''), p.value) > 0 OR instr(COALESCE(q.content, ''), p.value) > 0))`
    )
    .bind(JSON.stringify(paths), quiz.author_id, quiz.id)
    .all<{ path: string }>();

  await deletePaths(env, unused.map(({ path }) => path));
}

/** Takes the pictures of all of an author's quizzes out of the public bucket, for when the quizzes go too. */
export async function deleteAuthorImages(env: Env["Bindings"], authorId: string) {
  const { results: quizzes } = await getDb(env)
    .prepare("SELECT id, author_id, cover_url, content FROM quizzes WHERE author_id = ?")
    .bind(authorId)
    .all<QuizWithImages>();
  await deletePaths(env, quizzes.flatMap(ownImagePaths));
}

async function deletePaths(env: Env["Bindings"], paths: string[]) {
  const keys = paths.map(bucketKey);
  for (let i = 0; i < keys.length; i += R2_KEYS_PER_DELETE) {
    await env.QUIZ_IMAGES.delete(keys.slice(i, i + R2_KEYS_PER_DELETE));
  }
}
