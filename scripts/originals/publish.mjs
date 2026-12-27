// Quizzes written for FunSona, from quizzes/<slug>.json to D1. The owner asked for them on 2026-12-26: jokes to send to
// friends, with new themes and four themes of the core done again with another idea, at a new address. The ones about brands, with
// the brands' own pictures and `others_work`, came on 2026-12-27.
//
// A quiz goes in published and closed (ads_eligible = 0): the link opens and plays, and it is out of the lists, the sitemap and
// Google, with no ads. `open` is for the ones the owner played and approved, by name. It never touches a quiz that is not in
// quizzes/. Since 2026-12-27 that folder also has the 34 of the 66 of the core that are about brands, at the address they had
// (docs/pitches/recovery-after-10-03.md, D10): the other 32 are not here.
//
//   node scripts/originals/publish.mjs check
//   node scripts/originals/publish.mjs insert --target local|remote <slug> [...]   refuses a slug that exists
//   node scripts/originals/publish.mjs update --target local|remote <slug> [...]   the texts and the cover, by slug
//   node scripts/originals/publish.mjs open   --target local|remote <slug> [...]   in the lists and open to Google
//
// Undo of insert: DELETE FROM quizzes WHERE slug IN (...) AND author_id = the seed account AND ads_eligible = 0.
// Undo of open: UPDATE quizzes SET ads_eligible = 0 WHERE slug = '...'.

import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { executeFile, query, ROOT, sqlString } from "../adsense-core/rewrite/lib.mjs";
import { problemsOf, toRow } from "./quiz.mjs";

const DIR = join(ROOT, "scripts/originals/quizzes");
const [command, ...rest] = process.argv.slice(2);
const target = rest.includes("--target") ? rest[rest.indexOf("--target") + 1] : undefined;
const named = rest.filter((arg, i) => arg !== "--target" && rest[i - 1] !== "--target");

const stop = (message) => {
  console.error(`${message}\nNothing was written.`);
  process.exit(1);
};

const all = readdirSync(DIR).filter((file) => file.endsWith(".json")).map((file) => ({ file, quiz: JSON.parse(readFileSync(join(DIR, file), "utf8")) }));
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
  insert: (quiz) => {
    const row = { id: randomUUID(), ...toRow(quiz), status: "PUBLISHED", author_id: SEED_AUTHOR_ID, language: "pt", ads_eligible: 0 };
    return `INSERT INTO quizzes (${Object.keys(row).join(", ")}, created_at, updated_at) VALUES (${Object.values(row).map(value).join(", ")}, ${NOW}, ${NOW});`;
  },
  update: (quiz) => {
    const { slug, ...row } = toRow(quiz);
    const sets = Object.entries(row).map(([column, v]) => `${column} = ${value(v)}`);
    return `UPDATE quizzes SET ${sets.join(", ")}, updated_at = ${NOW} WHERE slug = ${sqlString(slug)} AND author_id = ${seed} AND status = 'PUBLISHED';`;
  },
  open: ({ slug }) => `UPDATE quizzes SET ads_eligible = 1, updated_at = ${NOW} WHERE slug = ${sqlString(slug)} AND author_id = ${seed} AND status = 'PUBLISHED';`,
}[command];

// One quiz per call: D1 refuses a file with several large ones (SQLITE_TOOBIG).
for (const quiz of quizzes) {
  executeFile(target, statement(quiz));
  console.log(`${command} ${quiz.slug} on ${target}`);
}
