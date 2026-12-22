import { readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { unstable_splitSqlQuery } from "wrangler";

const migrationsDir = new URL("./src/db/migrations/", import.meta.url);

export default defineConfig({
  test: {
    setupFiles: ["./src/test/setup.ts"],
    // Read here because src/ is typed for Workers and has no node:fs. src/test/api.ts applies them.
    provide: {
      migrations: readdirSync(migrationsDir)
        .filter((file) => file.endsWith(".sql"))
        .sort()
        .flatMap((file) => unstable_splitSqlQuery(readFileSync(new URL(file, migrationsDir), "utf8"))),
    },
    silent: "passed-only",
    // Every query is a round trip to workerd, and the limit tests send dozens of requests.
    testTimeout: 30_000,
  },
});
