import { DEMO_ON } from "@/lib/demo";

const API_BASE_URL = (import.meta.env.PUBLIC_API_URL || "http://localhost:8787/api").replace(/\/$/, "");

/**
 * Whether a page on this host reads the API through its own server (pages/api, pages/media).
 *
 * The API answers browsers on funsona.com only, so on a preview deploy or a local copy pointed at production every
 * request from the page was blocked: no comments, no related quizzes. Those hosts go through their own server, which
 * passes reads along and refuses writes, so trying a preview never saves a play in the production database.
 */
export function readsThroughOwnServer(hostname: string): boolean {
  if (DEMO_ON) return true;
  const localApi = /\/\/(localhost|127\.0\.0\.1)[:/]/.test(API_BASE_URL);
  return !localApi && hostname !== "funsona.com" && !hostname.endsWith(".funsona.com");
}

export const PUBLIC_API_BASE_URL =
  typeof window !== "undefined" && readsThroughOwnServer(window.location.hostname) ? "/api" : API_BASE_URL;
export const PUBLIC_SITE_URL = (import.meta.env.PUBLIC_SITE_URL || "https://funsona.com").replace(/\/$/, "");

// The api Worker also serves R2-backed media at /media/*, alongside the
// /api/* routes — same origin, different path prefix.
export const PUBLIC_API_ORIGIN = PUBLIC_API_BASE_URL.replace(/\/api$/, "");
