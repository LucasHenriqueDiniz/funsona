// Quizzes written for FunSona, from quizzes/<slug>.json to D1. The owner asked for them on 2026-12-26: jokes to send to
// friends, with new themes and four themes of the core done again with another idea, at a new address. The ones about brands, with
// the brands' own pictures and `others_work`, came on 2026-12-27.
//
// A quiz goes in published and closed (ads_eligible = 0): the link opens and plays, and it is out of the lists, the sitemap and
// Google, with no ads. `open` is for the ones the owner played and approved, by name. It never touches a quiz that is not in
// quizzes/. Since 2026-12-28 that folder also has the 66 of the core, at the address they had: the 34 about brands since the day
// before, and then the other 32 (docs/pitches/recovery-after-10-03.md, D10 and D12).
//
//   node scripts/originals/publish.mjs check
//   node scripts/originals/publish.mjs insert --target local|remote <slug> [...]   refuses a slug that exists
//   node scripts/originals/publish.mjs update --target local|remote <slug> [...]   the texts and the cover, by slug
//   node scripts/originals/publish.mjs open   --target local|remote <slug> [...]   in the lists and open to Google. For a version in
//                                                                                  English, the Portuguese page now says that it exists
//
// Undo of insert: DELETE FROM quizzes WHERE slug IN (...) AND author_id = the seed account AND ads_eligible = 0.
// Undo of open: UPDATE quizzes SET ads_eligible = 0 WHERE slug = '...'.

import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { executeFile, query, ROOT, sqlString } from "../adsense-core/rewrite/lib.mjs";
import { problemsOf, toRow, undrawn } from "./quiz.mjs";

const DIR = join(ROOT, "scripts/originals/quizzes");
const [command, ...rest] = process.argv.slice(2);
const target = rest.includes("--target") ? rest[rest.indexOf("--target") + 1] : undefined;
const named = rest.filter((arg, i) => arg !== "--target" && rest[i - 1] !== "--target");

const stop = (message) => {
  console.error(`${message}\nNothing was written.`);
  process.exit(1);
};

const all = readdirSync(DIR).filter((file) => file.endsWith(".json")).map((file) => ({ file, quiz: JSON.parse(readFileSync(join(DIR, file), "utf8")) }));
// The two quizzes of a pair say where the other is.
const pairs = all.map(({ quiz }) => quiz).filter(({ version_of }) => version_of);
for (const version of pairs) {
  const original = all.find(({ quiz }) => quiz.slug === version.version_of)?.quiz ?? stop(`${version.slug} is a version of ${version.version_of}, which is not in quizzes/`);
  original.versions = version.versions = { [original.language ?? "pt"]: original.slug, [version.language]: version.slug };
}
const wrong = all.flatMap(({ file, quiz }) => [...(file === `${quiz.slug}.json` ? [] : ["the file is not named after the slug"]), ...problemsOf(quiz)].map((problem) => `${file}: ${problem}`));
if (wrong.length) stop(wrong.join("\n"));
if (command === "check") {
  console.log(`${all.length} quizzes, nothing wrong`);
  process.exit(0);
}

if (!["insert", "update", "open"].includes(command) || !["local", "remote"].includes(target) || named.length === 0) {
  stop("usage: publish.mjs check | insert|update|open --target local|remote <slug> [...]");
}
const quizzes = named.map((slug) => all.find(({ quiz }) => quiz.slug === slug)?.quiz ?? stop(`no quizzes/${slug}.json`));
const bare = quizzes.flatMap((quiz) => undrawn(quiz).map((id) => `${quiz.slug}.${id}`));
if (bare.length) stop(`with no picture yet, run stickers/draw.mjs and pictures.mjs: ${bare.join(" ")}`);
const list = named.map(sqlString).join(",");
const { SEED_AUTHOR_ID } = await import("../../packages/shared/dist/index.js");
const seed = sqlString(SEED_AUTHOR_ID);
const NOW = "STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')";

const there = query(target, `SELECT slug, author_id, status FROM quizzes WHERE slug IN (${list})`);
if (command === "insert" && there.length) stop(`already on ${target}: ${there.map(({ slug }) => slug).join(", ")}`);
if (command !== "insert") {
  const ours = there.filter(({ author_id, status }) => author_id === SEED_AUTHOR_ID && status === "PUBLISHED").map(({ slug }) => slug);
  const missing = named.filter((slug) => !ours.includes(slug));
  if (missing.length) stop(`not published on ${target}: ${missing.join(", ")}`);
}

const value = (v) => (v === null ? "NULL" : typeof v === "number" ? String(v) : sqlString(v));
const statement = {
  // The site shows the newest first, so each quiz is a thousandth of a second newer than the one named before it.
  insert: (quiz, i) => {
    const row = { id: randomUUID(), ...toRow(quiz), status: "PUBLISHED", author_id: SEED_AUTHOR_ID, ads_eligible: 0 };
    const created = NOW.replace("'now'", `'now', '+${(i / 1000).toFixed(3)} seconds'`);
    return `INSERT INTO quizzes (${Object.keys(row).join(", ")}, created_at, updated_at) VALUES (${Object.values(row).map(value).join(", ")}, ${created}, ${created});`;
  },
  update: (quiz) => {
    const { slug, ...row } = toRow(quiz);
    const sets = Object.entries(row).map(([column, v]) => `${column} = ${value(v)}`);
    return `UPDATE quizzes SET ${sets.join(", ")}, updated_at = ${NOW} WHERE slug = ${sqlString(slug)} AND author_id = ${seed} AND status = 'PUBLISHED';`;
  },
  open: ({ slug, version_of, versions }) => [
    `UPDATE quizzes SET ads_eligible = 1, updated_at = ${NOW} WHERE slug = ${sqlString(slug)} AND author_id = ${seed} AND status = 'PUBLISHED';`,
    ...(version_of ? [`UPDATE quizzes SET settings = json_set(settings, '$.versions', json(${sqlString(JSON.stringify(versions))})), updated_at = ${NOW} WHERE slug = ${sqlString(version_of)} AND author_id = ${seed};`] : []),
  ].join("\n"),
}[command];

// D1 refuses a file with several large quizzes (SQLITE_TOOBIG), so a call takes as many as fit in the 100 KB of one statement.
const LIMIT = 90_000;
const calls = [];
for (const [i, quiz] of quizzes.entries()) {
  const sql = statement(quiz, i);
  const last = calls.at(-1);
  if (last && Buffer.byteLength(last.sql) + Buffer.byteLength(sql) < LIMIT) {
    last.sql += `\n${sql}`;
    last.slugs.push(quiz.slug);
  } else calls.push({ sql, slugs: [quiz.slug] });
}
for (const { sql, slugs } of calls) {
  executeFile(target, sql);
  console.log(`${command} on ${target}: ${slugs.join(" ")}`);
}
