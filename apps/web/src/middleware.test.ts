import type { APIContext } from "astro";
import { beforeEach, expect, test, vi } from "vitest";
import { onRequest } from "./middleware";

type Keys = { secretKey?: string; publishableKey?: string };

const clerk = vi.hoisted(() => ({ keys: {} as Keys }));
// Clerk is the one thing faked: it keeps the keys it was given, and nobody is signed in.
vi.mock("@clerk/astro/server", () => ({
  clerkMiddleware: (_: unknown, keys: Keys) => (_context: unknown, next: () => Promise<Response>) => {
    clerk.keys = keys;
    return next();
  },
}));

beforeEach(() => void (clerk.keys = {}));

/** The home page, with `env` as what Cloudflare hands the site. */
async function open(env: Record<string, string> = {}) {
  const url = new URL("https://funsona.com/");
  const context = { url, request: new Request(url), locals: { runtime: { env } } } as unknown as APIContext;
  return (await onRequest(context, async () => new Response("home"))) as Response;
}

test("Clerk gets its keys without the invisible character that Cloudflare puts in front of them", async () => {
  await open({ CLERK_SECRET_KEY: "\uFEFFsk_live_abc", PUBLIC_CLERK_PUBLISHABLE_KEY: "\uFEFFpk_live_def" });
  expect(clerk.keys).toEqual({ secretKey: "sk_live_abc", publishableKey: "pk_live_def" });
});

test("the page lets the robot check of Clerk load, draw and answer", async () => {
  const policy = (await open()).headers.get("Content-Security-Policy")!;
  const allowed = Object.fromEntries(policy.split("; ").map((directive) => [directive.split(" ")[0], directive.split(" ").slice(1)]));
  // The script draws a frame, and both talk to their host. Without one of the three no sign-up ends.
  for (const directive of ["script-src", "frame-src", "connect-src"]) expect([directive, allowed[directive]]).toEqual([directive, expect.arrayContaining(["https://challenges.cloudflare.com"])]);
  for (const directive of ["script-src", "frame-src"]) expect([directive, allowed[directive]]).toEqual([directive, expect.arrayContaining(["https://*.protect.clerk.com"])]);
  // Any port: a source without one is 443 only, and these hosts answer on others.
  expect(allowed["connect-src"]).toContain("https://*.protect.clerk.com:*");
});
