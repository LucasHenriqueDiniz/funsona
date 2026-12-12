// Shared by backup.mjs, compare.mjs and undo.mjs. See docs/plans/recovery-after-10-03/slice-04-*.md.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite"; // Node 22.13+. No sqlite3 CLI needed, which Windows does not have.
import { ROOT } from "../rewrite/lib.mjs";

/** What apply.mjs writes, so what the undo has to put back. updated_at is the sitemap's lastmod. */
export const COLUMNS = ["title", "description", "content", "intro_content", "cover_url", "updated_at"];

const split = JSON.parse(readFileSync(join(ROOT, "docs/plans/recovery-after-10-03/experiment-split.json"), "utf8"));
export const GROUPS = new Map(split.quizzes.map((q) => [q.slug, q.group]));
export const TREATMENT = [...GROUPS].filter(([, g]) => g === "treatment").map(([slug]) => slug);

/** The rows of a backup made by backup.mjs, by slug. */
export function readBackup(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  const rows = db.prepare(`SELECT slug, status, ads_eligible, ${COLUMNS.join(", ")} FROM quizzes`).all();
  db.close();
  return new Map(rows.map((r) => [r.slug, r]));
}

export function options(names) {
  const args = process.argv.slice(2);
  const opts = Object.fromEntries(names.map((n) => [n, args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined]));
  const rest = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
  return { opts, rest };
}

export function usage(text) {
  console.error(`usage: ${text}`);
  process.exit(2);
}
