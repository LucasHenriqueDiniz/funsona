/* global fetch, console */
// Prints the SQL that fills demo_catalogue: the quizzes that the public API lists, all of them written by the site.
//   node src/demo/catalogue.mjs > catalogue.sql
const API = "https://api.funsona.com/api/quizzes";
const SITE_ACCOUNT = "00000000-0000-0000-0000-000000000000";
const KEEP = ["id", "slug", "title", "description", "cover_url", "type", "content", "intro_content", "language", "tags", "likes_count", "attempts_count", "completions_count", "created_at", "updated_at"];

const quizzes = [];
for (let page = 1; ; page++) {
  const { data, meta } = await (await fetch(`${API}?limit=50&page=${page}`)).json();
  quizzes.push(...data);
  if (!data.length || quizzes.length >= meta.total) break;
}
const others = quizzes.filter(({ author_id }) => author_id !== SITE_ACCOUNT);
if (others.length) throw new Error(`${others.length} quizzes are of a person, not of the site: they do not go to the demonstration.`);

console.log("DELETE FROM demo_catalogue;");
for (const quiz of quizzes) {
  const row = JSON.stringify(Object.fromEntries(KEEP.map((key) => [key, quiz[key] ?? null])));
  console.log(`INSERT INTO demo_catalogue (id, row) VALUES ('${quiz.id}', '${row.replaceAll("'", "''")}');`);
}
console.error(`${quizzes.length} quizzes`);
