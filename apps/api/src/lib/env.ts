import type { Env } from "../index.js";

type Bindings = Env["Bindings"];

// Cloudflare's environment injection prepends a UTF-8 BOM (U+FEFF) to the
// values it hands the Worker. It is invisible everywhere you'd look — the
// dashboard, `wrangler secret list`, a console.log — but it is part of the
// string, so `"<U+FEFF>sk_live_…"` is not a key any SDK recognises.
//
// This is not hypothetical: it silently broke every Clerk session
// verification in production. clerk.authenticateRequest rejected every real
// token, the failure was swallowed, and the whole site rendered as logged
// out. The same BOM had already been caught on the frontend publishable key
// (see apps/web/astro.config.mjs). Read every secret through here.
export function secret<K extends keyof Bindings>(env: Bindings, key: K): string {
  const value = env[key];
  return typeof value === "string" ? value.replace(/^\uFEFF/, "").trim() : "";
}

/** Premium went off sale in December 2026: it charged R$ 19,90 a month for a profile badge, promised three
 *  things that do not exist, and could not be cancelled from the site. Turn `PREMIUM_SALES` on in
 *  wrangler.toml only when what the page promises is built and a subscriber can cancel alone. It opens the
 *  API only: /premium needs its price and button back, and section 6 of the terms its conditions. */
export function premiumOnSale(env: Bindings): boolean {
  return env.PREMIUM_SALES === "on";
}
