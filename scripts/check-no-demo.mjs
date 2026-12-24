// Fails when the demonstration is in what goes to production. In it anybody can be a made-up person without a password:
// it lives in the branch visual/b-logado, with an API and a database of its own, and is never merged.
//   pnpm --filter @funsona/web build && node scripts/check-no-demo.mjs
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FILES = ["apps/api/src/demo", "apps/web/src/lib/demo.ts", "apps/web/src/pages/demo", "apps/web/src/pages/demo.astro"];
/** The session of a made-up person ('demo:<name>'), the page that chooses one and the API behind it. */
const SIGNS = /["'`]demo:|Bearer demo:|no-person-chosen|\/demo\?pessoa=|\/api\/demo\/|DEMO_API|funsona-api-demo/;

const api = mkdtempSync(join(tmpdir(), "funsona-api-"));
const found = FILES.filter((path) => existsSync(path));
try {
  // The same bundle that `wrangler deploy` sends, without sending it.
  execFileSync("pnpm", ["--filter", "@funsona/api", "exec", "wrangler", "deploy", "--dry-run", "--outdir", api], { stdio: ["ignore", "ignore", "inherit"] });
  for (const [name, folder] of [["API", api], ["site", "apps/web/dist"]]) {
    const built = existsSync(folder) ? readdirSync(folder, { recursive: true, withFileTypes: true }).filter((file) => file.isFile() && /\.(m?js|html)$/.test(file.name)) : [];
    if (!built.length) throw new Error(`The ${name} is not built: ${folder} has no code.`);
    for (const file of built) {
      const sign = readFileSync(join(file.parentPath, file.name), "utf8").match(SIGNS);
      if (sign) found.push(`${name}: ${file.name} has ${sign[0]}`);
    }
    console.log(`${name}: ${built.length} files read`);
  }
} finally {
  rmSync(api, { recursive: true });
}
if (found.length) {
  console.error(`The demonstration is in the production build:\n  ${found.join("\n  ")}`);
  process.exit(1);
}
