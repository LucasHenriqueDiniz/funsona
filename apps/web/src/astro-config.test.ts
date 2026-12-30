import { afterEach, expect, test, vi } from "vitest";

afterEach(() => void vi.unstubAllEnvs());

test("the build gets every public variable without the invisible character that Cloudflare puts in front of it", async () => {
  const typed = { PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_abc", PUBLIC_ADSENSE_SLOT_QUIZ_RESULT: "1234567890", PUBLIC_ONE_FROM_TOMORROW: "x" };
  for (const [key, value] of Object.entries(typed)) vi.stubEnv(key, `\uFEFF${value}`);
  await import("../astro.config.mjs");
  // Vite writes into the pages what it finds here after reading the config.
  expect(process.env).toMatchObject(typed);
}, 30_000);
