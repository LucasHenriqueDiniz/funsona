// Back up the quizzes table and prove the backup restores, before the slice 04 write.
//
// Exports `quizzes` as SQL, loads it into a new sqlite file next to it, and compares the row counts with
// the database. Only that table: the undo needs nothing else, and the others hold people's data.
// Time Travel is the second resort, so for production it also prints the bookmark.
//
// Usage: node scripts/adsense-core/experiment/backup.mjs --target local|remote <new directory outside the repo>

import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ROOT, exportTable, query, wrangler } from "../rewrite/lib.mjs";
import { GROUPS, options, usage } from "./shared.mjs";

const { opts, rest } = options(["target"]);
if (!["local", "remote"].includes(opts.target) || rest.length !== 1) usage("backup.mjs --target local|remote <new directory outside the repo>");
const dir = resolve(rest[0]);
const inRepo = relative(ROOT, dir);
if (!inRepo.startsWith("..") && !isAbsolute(inRepo)) usage("the directory has to be outside the repo, which is public");
if (existsSync(dir)) usage(`${dir} already exists. A backup never overwrites another`);
mkdirSync(dir, { recursive: true });

const sqlFile = join(dir, "quizzes.sql");
const sqliteFile = join(dir, "quizzes.sqlite");
exportTable(opts.target, "quizzes", sqlFile);

const db = new DatabaseSync(sqliteFile, { enableForeignKeyConstraints: false }); // profiles is not in the export
db.exec(readFileSync(sqlFile, "utf8"));
const COUNTS = "SELECT status, ads_eligible, COUNT(*) AS n FROM quizzes GROUP BY status, ads_eligible ORDER BY status, ads_eligible";
const restored = JSON.stringify(db.prepare(COUNTS).all());
const curated = new Set(db.prepare("SELECT slug FROM quizzes WHERE status = 'PUBLISHED' AND ads_eligible = 1").all().map((r) => r.slug));
db.close();

const live = JSON.stringify(query(opts.target, COUNTS));
console.log(`database  ${live}`);
console.log(`restored  ${restored}`);
const missing = [...GROUPS.keys()].filter((slug) => !curated.has(slug));
if (live !== restored || missing.length) {
  console.error(missing.length ? `not curated and published in the backup: ${missing.join(", ")}` : "the counts differ");
  console.error("This backup is not good. Do not write.");
  process.exit(1);
}
if (opts.target === "remote") console.log(wrangler(["d1", "time-travel", "info", "funsona-db"]).trim());
console.log(`OK  ${curated.size} curated quizzes, all ${GROUPS.size} of the experiment among them: ${sqliteFile}`);
