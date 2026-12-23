import type { APIContext } from "astro";
import { apiTransport } from "@/lib/api-transport";
import { demoAnswer, demoPerson, demoUser, EXAMPLE_QUIZ } from "@/lib/demo";
import { PUBLIC_API_BASE_URL, PUBLIC_API_ORIGIN } from "@/lib/public-env";

// Server-side twin of lib/auth-fetch.ts, for .astro pages rendering on the
// Worker. clerkMiddleware() puts a short-lived session token on
// locals.authToken; we forward that as a Bearer header rather than replaying
// the browser's raw Cookie header, which is what the pages used to do.

export type ServerResult<T> = {
  data: T | null;
  error: string | null;
  meta: unknown;
  status: number;
};

export async function apiFetchServer<T = unknown>(
  context: APIContext,
  path: string,
  init?: RequestInit
): Promise<ServerResult<T>> {
  const cookies = context.request.headers.get("cookie") ?? "";
  const person = demoPerson(cookies);
  if (person) {
    const made = demoAnswer(path, person, cookies);
    if (made) return { data: made as T, error: null, meta: null, status: 200 };
    if (path === "/users/me/activity") {
      const { data } = await apiFetchServer<Record<string, unknown>[]>(context, "/quizzes?limit=8&sort=plays");
      const quizzes = (data ?? []).map((quiz) => ({ ...quiz, status: "PUBLISHED" }));
      return { data: { created_quizzes: [EXAMPLE_QUIZ, { ...quizzes[0], problems: ["A pergunta 3 precisa de uma resposta certa.", "Escreva o texto do resultado 2."] }], played_quizzes: quizzes.slice(1) } as T, error: null, meta: null, status: 200 };
    }
  }
  const base = path.startsWith("/media") ? PUBLIC_API_ORIGIN : PUBLIC_API_BASE_URL;
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");

  const token = context.locals.authToken;
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await apiTransport(`${base}${path}`, { ...init, headers });
  } catch {
    return { data: null, error: "Network error", meta: null, status: 0 };
  }

  const body = (await res.json().catch(() => null)) as
    | { data?: T; error?: string; meta?: unknown }
    | null;

  return {
    data: res.ok ? (body?.data ?? null) : null,
    error: res.ok ? (body?.error ?? null) : (body?.error ?? `HTTP ${res.status}`),
    meta: body?.meta ?? null,
    status: res.status,
  };
}

/**
 * The signed-in user's local profile, or null. Memoized on `locals` so several
 * components on one page don't each pay for the round-trip.
 */
export async function getProfile(context: APIContext): Promise<UserProfile | null> {
  if (context.locals.user) return context.locals.user;
  const cookies = context.request.headers.get("cookie") ?? "";
  const person = demoPerson(cookies);
  if (person) return (context.locals.user = demoUser(person, cookies) ?? undefined) ?? null;
  if (!context.locals.authToken) return null;

  const { data } = await apiFetchServer<UserProfile>(context, "/auth/me");
  if (data) context.locals.user = data;
  return data;
}
