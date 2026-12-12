// Undo the slice 04 write: put title, description, content, intro_content, cover_url and updated_at back
// from the backup, so the sitemap's lastmod returns too. Anything users wrote since stays.
//
// With no slug it restores the 33 treatment quizzes. Name a slug to restore only that one, a control quiz
// included. Running it twice is safe. Afterwards, `compare.mjs --expect original` proves the result.
//
// Usage: node scripts/adsense-core/experiment/undo.mjs --target local|remote --backup <quizzes.sqlite> [slug...]

import { executeFile, sqlString } from "../rewrite/lib.mjs";
import { COLUMNS, GROUPS, TREATMENT, options, readBackup, usage } from "./shared.mjs";

const { opts, rest } = options(["target", "backup"]);
if (!["local", "remote"].includes(opts.target) || !opts.backup) usage("undo.mjs --target local|remote --backup <quizzes.sqlite> [slug...]");
const slugs = rest.length ? rest : TREATMENT;
const backup = readBackup(opts.backup);
const unknown = slugs.filter((s) => !GROUPS.has(s) || !backup.has(s));
if (unknown.length) usage(`not in the experiment or not in the backup: ${unknown.join(", ")}. Nothing was written.`);

const literal = (value) => (value === null ? "NULL" : sqlString(value));
for (const slug of slugs) {
  const row = backup.get(slug);
  // One quiz per call, like apply.mjs: several in one file fail with SQLITE_TOOBIG.
  executeFile(opts.target, `UPDATE quizzes SET\n${COLUMNS.map((c) => `  ${c} = ${literal(row[c])}`).join(",\n")}\nWHERE slug = ${sqlString(slug)};`);
  console.log(`restored ${slug} on ${opts.target}`);
}
console.log(`---- ${slugs.length} quiz(zes) restored on ${opts.target}`);
