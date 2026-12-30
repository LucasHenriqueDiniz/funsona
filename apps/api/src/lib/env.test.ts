import { expect, test } from "vitest";
import type { Env } from "../index.js";
import { secret } from "./env.js";

test("a secret comes without the invisible character that Cloudflare puts in front of it", () => {
  const env = { CLERK_SECRET_KEY: "\uFEFFsk_live_abc", STRIPE_SECRET_KEY: "sk_live_def\n" } as Env["Bindings"];
  expect(secret(env, "CLERK_SECRET_KEY")).toBe("sk_live_abc");
  expect(secret(env, "STRIPE_SECRET_KEY")).toBe("sk_live_def");
  expect(secret(env, "CLERK_WEBHOOK_SECRET")).toBe("");
});
