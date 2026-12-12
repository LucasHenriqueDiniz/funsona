// Compare D1 with a backup: which quizzes of the experiment changed, and whether that is what should have.
//
//   --expect written    the 33 treatment quizzes carry the drafts, and no control quiz changed
//   --expect original   nothing differs from the backup: before the write, or after the undo
//
// Usage: node scripts/adsense-core/experiment/compare.mjs --target local|remote --backup <quizzes.sqlite> --expect written|original [--drafts <dir>]

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { query, sqlString, toContent } from "../rewrite/lib.mjs";
import { COLUMNS, GROUPS, TREATMENT, options, readBackup, usage } from "./shared.mjs";

const { opts } = options(["target", "backup", "expect", "drafts"]);
if (!["local", "remote"].includes(opts.target) || !opts.backup || !["written", "original"].includes(opts.expect)) {
  usage("compare.mjs --target local|remote --backup <quizzes.sqlite> --expect written|original [--drafts <dir>]");
}
const drafts = opts.drafts ?? join(dirname(fileURLToPath(import.meta.url)), "treatment");
const backup = readBackup(opts.backup);
const slugs = [...GROUPS.keys()];
const rows = new Map(
  query(opts.target, `SELECT slug, status, ads_eligible, ${COLUMNS.join(", ")} FROM quizzes WHERE slug IN (${slugs.map(sqlString).join(",")})`).map((r) => [r.slug, r]),
);

const problems = [];
const changed = { treatment: [], control: [] };
for (const slug of slugs) {
  const [now, before] = [rows.get(slug), backup.get(slug)];
  if (!now || !before) {
    problems.push(`${slug}: missing in the ${now ? "backup" : "database"}`);
    continue;
  }
  if (now.status !== before.status || now.ads_eligible !== before.ads_eligible) problems.push(`${slug}: status or ads_eligible changed`);
  const columns = COLUMNS.filter((c) => now[c] !== before[c]);
  if (columns.length) changed[GROUPS.get(slug)].push(`${slug} (${columns.join(", ")})`);
}

if (opts.expect === "written") {
  if (changed.treatment.length !== TREATMENT.length) problems.push(`${changed.treatment.length} of ${TREATMENT.length} treatment quizzes changed`);
  for (const slug of TREATMENT.filter((s) => rows.has(s) && backup.has(s))) {
    const draft = JSON.parse(readFileSync(join(drafts, `${slug}.json`), "utf8"));
    const row = rows.get(slug);
    if (row.updated_at === backup.get(slug).updated_at) problems.push(`${slug}: updated_at did not move, so lastmod will not either`);
    const images = new Map(JSON.parse(backup.get(slug).content).outcomes.map((o) => [o.key, o.image_url]));
    const content = toContent(draft);
    content.outcomes = content.outcomes.map((o) => (images.get(o.key) ? { ...o, image_url: images.get(o.key) } : o));
    const same =
      row.title === draft.title.trim() &&
      row.description === draft.description.trim() &&
      row.content === JSON.stringify(content) &&
      row.intro_content === JSON.stringify(draft.intro_content);
    if (!same) problems.push(`${slug}: the text or the outcome images are not the draft's`);
  }
} else {
  for (const line of changed.treatment) problems.push(`treatment differs from the backup: ${line}`);
}
for (const line of changed.control) problems.push(`CONTROL changed: ${line}`);

console.log(`${changed.treatment.length} changed / ${changed.control.length} control changed`);
for (const p of problems) console.error(`  - ${p}`);
console.log(problems.length ? `FAIL  not "${opts.expect}"` : `OK  ${opts.expect}`);
process.exit(problems.length ? 1 : 0);
