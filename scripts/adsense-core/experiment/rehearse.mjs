// Rehearse the slice 04 write and its undo on a throwaway local D1. No Cloudflare login, no network, and
// nothing outside a temporary directory is written.
//
// The database is built from the real migrations and from d1-before-2026-12-02.json. That export has no
// cover_url and no updated_at, so those two are made up here. apply.mjs, backup.mjs, compare.mjs and
// undo.mjs run as they would on production, with --target local.
//
// The drafts are written as they are in the repo, saying `reviewed: false`, through the mode that exists for
// them (apply.mjs --unreviewed-experiment). The rehearsal also checks what that mode must refuse. Copies that
// say `reviewed: true` exist only in the temporary directory, to test those refusals and a write cut short.
//
// Usage: node scripts/adsense-core/experiment/rehearse.mjs      (about 2 minutes)

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { ROOT, wrangler } from "../rewrite/lib.mjs";
import { GROUPS, TREATMENT } from "./shared.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const TMP = mkdtempSync(join(tmpdir(), "funsona-rehearsal-"));
const CONFIG = join(TMP, "wrangler.toml");
const STATE = join(TMP, ".wrangler/state");
const DRAFTS = join(HERE, "treatment");
const COPIES = join(TMP, "copies");
const BACKUP = join(TMP, "backup/quizzes.sqlite");
const env = { ...process.env, FUNSONA_D1_LOCAL_DIR: STATE, FUNSONA_WRANGLER_CONFIG: CONFIG, WRANGLER_SEND_METRICS: "false", NODE_NO_WARNINGS: "1" };

let failed = 0;
function check(name, ok, detail = "") {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `\n${detail}`}`);
}
function run(script, ...args) {
  const p = spawnSync(process.execPath, [join(HERE, script), "--target", "local", ...args], { env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { code: p.status, out: `${p.stdout}${p.stderr}` };
}
const apply = (...args) => run("../rewrite/apply.mjs", ...args);
const compare = (expect) => run("compare.mjs", "--backup", BACKUP, "--expect", expect);
const files = (dir) => readdirSync(dir).map((f) => join(dir, f));

// The throwaway database
const toml = readFileSync(join(ROOT, "apps/api/wrangler.toml"), "utf8");
const migrations = join(ROOT, "apps/api/src/db/migrations").replaceAll("\\", "/");
writeFileSync(CONFIG, toml.replace(/^migrations_dir = .*$/m, `migrations_dir = "${migrations}"`));
process.env.WRANGLER_SEND_METRICS = "false";
process.env.CI = "true"; // no "apply these migrations?" prompt
wrangler(["d1", "migrations", "apply", "funsona-db", "--local", "--persist-to", STATE, "--config", CONFIG]);
const d1Dir = join(STATE, "v3/d1/miniflare-D1DatabaseObject");
const d1File = join(d1Dir, readdirSync(d1Dir).find((f) => /^[0-9a-f]{64}\.sqlite$/.test(f)));
function direct(fn) {
  const db = new DatabaseSync(d1File, { enableForeignKeyConstraints: false });
  try {
    return fn(db);
  } finally {
    db.close();
  }
}
const exported = JSON.parse(readFileSync(join(HERE, "d1-before-2026-12-02.json"), "utf8")).filter((r) => GROUPS.has(r.slug));
const thirdParty = TREATMENT[0]; // apply.mjs clears a third-party cover, so the undo has to bring one back
direct((db) => {
  const insert = db.prepare(`INSERT INTO quizzes (id, slug, title, description, content, intro_content, status, ads_eligible, author_id, type, cover_url, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PERSONALITY', ?, '2026-10-22T12:00:00.000Z')`);
  const text = (v) => (v === null || typeof v === "string" ? v : JSON.stringify(v));
  exported.forEach((r, i) => {
    const cover = r.slug === thirdParty ? "https://images.example.com/cover.jpg" : `https://api.funsona.com/media/quiz-images/rehearsal/${r.slug}.webp`;
    insert.run(`rehearsal-${i}`, r.slug, r.title, r.description, text(r.content), text(r.intro_content), r.status, r.ads_eligible, r.author_id, cover);
  });
});
check(`the database has the ${GROUPS.size} quizzes of the experiment`, exported.length === GROUPS.size && GROUPS.size === 66, `${exported.length}`);

// Before the write
let r = run("backup.mjs", dirname(BACKUP));
check("the backup restores, with the same counts", r.code === 0, r.out);
r = run("backup.mjs", join(ROOT, "backups/rehearsal"));
check("a backup inside the repo is refused", r.code === 2, r.out);
const MODE = "--unreviewed-experiment";
const drafts = files(DRAFTS).map((f) => JSON.parse(readFileSync(f, "utf8")));
for (const d of drafts) check(`${d.slug} says reviewed: false`, d.reviewed === false);
const control = [...GROUPS].find(([, g]) => g === "control")[0];
mkdirSync(COPIES);
const copy = (name, draft) => {
  writeFileSync(join(COPIES, name), JSON.stringify(draft));
  return join(COPIES, name);
};
const claimed = drafts.slice(0, 5).map((d) => copy(`${d.slug}.json`, { ...d, reviewed: true }));
const onControl = copy("control.json", { ...drafts[0], slug: control });

r = apply(...files(DRAFTS));
check("without the mode, the 33 unreviewed drafts are refused", r.code === 1 && r.out.includes("33 of 33 draft(s) refused"), r.out.slice(-600));
r = apply(MODE, claimed[0], ...files(DRAFTS).slice(1));
check("the mode refuses a draft that claims a review", r.code === 1 && r.out.includes("1 of 33 draft(s) refused"), r.out.slice(-600));
r = apply(MODE, ...files(DRAFTS).slice(0, 32));
check("the mode refuses 32 of the 33", r.code === 1 && r.out.includes("missing: "), r.out.slice(-600));
r = apply(MODE, ...files(DRAFTS), onControl);
check("the mode refuses a control quiz", r.code === 1 && r.out.includes(`not in the treatment group, or repeated: ${control}`), r.out.slice(-600));
r = apply(MODE, ...files(DRAFTS), files(DRAFTS)[0]);
check("the mode refuses a repeated quiz", r.code === 1 && r.out.includes("or repeated: "), r.out.slice(-600));
r = compare("original");
check("and nothing was written: 0 changed / 0 control changed", r.code === 0, r.out);

// The write
r = apply(...claimed);
check("a write that stops after 5 quizzes is caught", r.code === 0 && compare("written").out.includes("5 of 33 treatment quizzes changed"), r.out);
r = apply(MODE, ...files(DRAFTS));
check("the write runs, with the drafts as they are in the repo", r.code === 0, r.out.slice(-600));
r = compare("written");
check("33 changed / 0 control changed, with the drafts' text and the same outcome images", r.code === 0 && r.out.includes("33 changed / 0 control changed"), r.out);
r = run("../rewrite/report.mjs", "--baseline", BACKUP, ...TREATMENT);
check("report.mjs: 33 of 33 meet the bar", r.code === 0 && r.out.includes("33 of 33 quizzes meet the bar"), r.out.slice(-600));
check("the third-party cover was cleared", direct((db) => db.prepare("SELECT cover_url FROM quizzes WHERE slug = ?").get(thirdParty).cover_url) === null);

// The checks have to be able to fail
direct((db) => db.prepare("UPDATE quizzes SET description = description || '.' WHERE slug = ?").run(control));
r = compare("written");
check("a touched control quiz is caught", r.code === 1 && r.out.includes(`CONTROL changed: ${control}`), r.out);
r = run("undo.mjs", "--backup", BACKUP, control);
check("and undone by name, leaving the 33 in place", r.code === 0 && compare("written").code === 0, r.out);

// The undo
r = run("undo.mjs", "--backup", BACKUP);
check("the undo runs", r.code === 0, r.out.slice(-600));
r = compare("original");
check("all 66 rows equal the backup again, updated_at and cover_url included", r.code === 0 && r.out.includes("0 changed / 0 control changed"), r.out);
r = compare("written");
check("and the write check goes red once undone", r.code === 1, r.out);

if (failed) console.log(`---- ${failed} check(s) failed. The database is kept in ${TMP}`);
else {
  rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  console.log("---- rehearsal OK: refuse, back up, write, catch a touched control quiz, undo");
}
process.exit(failed ? 1 : 0);
