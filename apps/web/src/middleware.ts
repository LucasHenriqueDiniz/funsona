import { defineMiddleware, sequence } from "astro:middleware";
import { clerkMiddleware } from "@clerk/astro/server";
import { setApiBinding, type ApiBinding } from "@/lib/api-transport";
import { PUBLIC_API_ORIGIN, readsThroughOwnServer } from "@/lib/public-env";
import { pageAt, pathIn, to } from "@/lib/say";
import { speakingIn } from "@/lib/speaking";

// Astro's Cloudflare adapter builds a custom _worker.js, which puts Pages in
// "Advanced Mode" — Cloudflare then ignores public/_headers entirely for any
// route the worker handles (i.e. everything _routes.json doesn't exclude, which
// is nearly every route here). So security headers have to be set here instead.
//
// Every host below is here because something the site actually loads was seen
// being blocked in the browser console. The Clerk entries follow Clerk's own
// CSP guide (clerk.com/docs/security/clerk-csp): the FAPI host, the bot
// protection proxy, and Cloudflare Turnstile — which needs BOTH script-src and
// frame-src, since it loads a script that then renders in an iframe. Allowing
// only one of the two is what made every sign-up fail with
// "Failed to load the CAPTCHA script" and a 400 from /v1/client/sign_ups.
//
// Directives are a list rather than one concatenated string so a missing space
// can't silently merge two directives into one.
const CSP = [
  "default-src 'self'",
  [
    "script-src 'self' 'unsafe-inline'",
    // Clerk: FAPI, bot protection proxy, Turnstile.
    "https://clerk.funsona.com https://*.clerk.com https://*.clerk.accounts.dev",
    "https://*.protect.clerk.com https://challenges.cloudflare.com",
    // Cloudflare Web Analytics injects this from the dashboard, not the repo.
    "https://static.cloudflareinsights.com",
    // AdSense loader, GA/GTM, and the ad-traffic-quality (sodar) hosts.
    "https://pagead2.googlesyndication.com https://tpc.googlesyndication.com",
    "https://googleads.g.doubleclick.net https://www.googletagmanager.com",
    "https://www.google-analytics.com https://ep1.adtrafficquality.google",
    "https://ep2.adtrafficquality.google https://fundingchoicesmessages.google.com",
  ].join(" "),
  // Clerk styles at runtime via CSS-in-JS, so 'unsafe-inline' is required here.
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  // blob: covers the local preview in components/ui/ImageUpload.tsx.
  "img-src 'self' data: blob: https:",
  [
    `connect-src 'self' ${PUBLIC_API_ORIGIN}`,
    "https://clerk.funsona.com https://*.clerk.com https://*.clerk.accounts.dev",
    // ":*" because Clerk's protection hosts answer on ports other than 443, and
    // a source without a port allows 443 only.
    "https://*.protect.clerk.com:* https://challenges.cloudflare.com",
    "https://cloudflareinsights.com https://static.cloudflareinsights.com",
    "https://www.google-analytics.com https://*.google-analytics.com",
    "https://analytics.google.com https://www.googletagmanager.com",
    "https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net",
    "https://*.adtrafficquality.google https://fundingchoicesmessages.google.com",
    // AdSense's client-side timing beacon.
    "https://csi.gstatic.com",
  ].join(" "),
  [
    "frame-src 'self'",
    "https://challenges.cloudflare.com https://*.protect.clerk.com",
    "https://clerk.funsona.com https://*.clerk.accounts.dev https://accounts.funsona.com",
    "https://googleads.g.doubleclick.net https://tpc.googlesyndication.com",
    "https://www.google.com https://*.adtrafficquality.google",
  ].join(" "),
  // Clerk spins up a Web Worker from a blob: URL for session refresh; without
  // this it silently falls back to script-src, which doesn't allow blob:.
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  // Clerk posts sign-in forms to its own FAPI/account portal.
  "form-action 'self' https://clerk.funsona.com https://accounts.funsona.com",
  // Modern equivalent of the X-Frame-Options header below; both are kept so
  // browsers that only understand one are still covered.
  "frame-ancestors 'self'",
].join("; ");

const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CSP,
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "X-XSS-Protection": "1; mode=block",
  "Referrer-Policy": "no-referrer-when-downgrade",
  // Off for the page and for every frame in it, ads included: nothing here uses them, and choosing a picture is an
  // <input type="file">. What ads and Clerk ask for (browsing-topics, publickey-credentials-*) keeps its default.
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

// Protected routes are gated by Clerk directly. They used to be gated by
// fetching /auth/me on the API with the browser's cookie replayed — a
// cross-origin round-trip on every render whose failure logged the user out.
// clerkMiddleware also populates locals.authToken, which lib/api-server.ts
// sends as a Bearer token.
const PROTECTED_PATHS = ["/profile/me", "/profile/customize", "/quiz/new", "/amigos/novo", "/settings", "/welcome"];
const OWN_QUIZ_PATH = /^\/(quiz\/[^/]+\/(edit|numbers)|amigos\/[^/]+\/edit)\/?$/;

// Cloudflare's environment injection prepends a UTF-8 BOM (U+FEFF) to the
// values it hands the Worker. Clerk then holds a secret key that isn't a key,
// fails to verify a perfectly good session, and every protected route bounces
// a signed-in user to /login. The same BOM was already caught on the frontend
// publishable key (astro.config.mjs) and on the API's secrets
// (apps/api/src/lib/env.ts) — it is not specific to one binding type, so the
// keys are sanitized here rather than trusted.
//
// The options are built per request because that is the only place the
// Worker's runtime env is reachable; constructing the middleware per request
// is cheap.
const clean = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.replace(/^﻿/, "").trim();
  return trimmed || undefined;
};

const auth = defineMiddleware((context, next) => {
  const runtimeEnv = (context.locals as { runtime?: { env?: Record<string, unknown> } }).runtime?.env ?? {};

  return clerkMiddleware(
    (authFn, ctx, nextFn) => {
      const { path } = pageAt(ctx.url.pathname);
      const isProtected = PROTECTED_PATHS.some((p) => path === p || path.startsWith(`${p}/`)) || OWN_QUIZ_PATH.test(path);
      if (isProtected && !authFn().userId) {
        // The login page is counted with its address, and the one of a quiz for friends is a secret.
        const back = path.startsWith("/amigos/") && path !== "/amigos/novo" ? "/profile/me" : path;
        return ctx.redirect(to(`/login?redirect=${encodeURIComponent(to(back))}`));
      }
      return nextFn();
    },
    {
      secretKey: clean(runtimeEnv.CLERK_SECRET_KEY),
      publishableKey:
        clean(runtimeEnv.PUBLIC_CLERK_PUBLISHABLE_KEY) ?? clean(import.meta.env.PUBLIC_CLERK_PUBLISHABLE_KEY),
    }
  )(context, next);
});

// www.funsona.com answered 200 with a canonical pointing at the apex, so both
// hosts were live copies of the site. The AdSense crawler visits site.com and
// www.site.com separately (AdSense Help 99376), and Search Console and AdSense
// both reported traffic on www. One host: send www to the apex, path intact.
const canonicalHost = defineMiddleware((context, next) => {
  if (context.url.hostname.startsWith("www.")) {
    const target = new URL(context.url);
    target.hostname = target.hostname.slice("www.".length);
    return context.redirect(target.toString(), 301);
  }
  return next();
});

// The site speaks the language of its address: /explore in Portuguese and /en/explore in English (lib/say.ts). A quiz has one language
// (quizzes.language) and is never translated, so it has one address too. /en/quiz/x and /es/quiz/x used to be copies of /quiz/x, which
// tripled every quiz for Google.
const language = defineMiddleware((context, next) => {
  const { pathname, search } = context.url;
  const { language, path } = pageAt(pathname);
  const alone = pathname.match(/^\/es(\/quiz\/.+)$/)?.[1] ?? (language !== "pt" && (pathIn(language, path) === path || /^\/desafio(\/|$)/.test(path)) ? path : null);
  if (alone) return context.redirect(alone + search, 301);
  return speakingIn(language, () => next());
});

// The page of /en/explore is the one of /explore. It comes after the login, which brings people back to the address that they asked for.
const page = defineMiddleware((context, next) => {
  const { language, path } = pageAt(context.url.pathname);
  if (language === "pt") return next();
  const url = new URL(context.url);
  url.pathname = path;
  return next(url);
});

// Server-side API calls go Worker to Worker through the API service binding,
// not across the zone's Bot Fight Mode: see lib/api-transport.ts. Only the
// built Worker uses it; `astro dev` keeps calling PUBLIC_API_URL, so running
// the site against a remote API does not need the API Worker running locally.
const apiBinding = defineMiddleware((context, next) => {
  if (import.meta.env.PROD) {
    const runtimeEnv = (context.locals as { runtime?: { env?: Record<string, unknown> } }).runtime?.env;
    setApiBinding(runtimeEnv?.API as ApiBinding | undefined);
  }
  return next();
});

// The address of a quiz for friends is a secret between who has it: components/friends. No cache keeps the page, no search engine takes
// it, and no page that somebody goes to from there is told where they came from.
const CLOSED_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

const securityHeaders = defineMiddleware(async (context, next) => {
  const response = await next();
  // A preview deploy is a whole copy of the site on another address. Cloudflare marks no page of it as noindex.
  if (readsThroughOwnServer(context.url.hostname)) response.headers.set("X-Robots-Tag", "noindex");
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(name, value);
  }
  if (context.url.pathname.startsWith("/amigos/")) for (const [name, value] of Object.entries(CLOSED_HEADERS)) response.headers.set(name, value);
  return response;
});

export const onRequest = sequence(apiBinding, canonicalHost, language, auth, page, securityHeaders);
