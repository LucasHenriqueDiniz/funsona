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
 *  things that did not exist, and could not be cancelled from the site. `PREMIUM_SALES` in wrangler.toml puts it back on
 *  sale, and only the owner turns it on. */
export function premiumOnSale(env: Bindings): boolean {
  return env.PREMIUM_SALES === "on";
}

/** "Quanto meus amigos me conhecem". `FRIENDS_MODE` in wrangler.toml turns it all off: the links stop opening, the site stops
 *  offering it, and nothing is deleted. */
export const friendsOn = (env: Bindings) => env.FRIENDS_MODE === "on";

/** Whether the site shows the price and the button: it is on sale and there is a way to pay. */
export const canBuyPremium = (env: Bindings) => premiumOnSale(env) && Boolean(secret(env, "STRIPE_SECRET_KEY"));
