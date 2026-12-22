import type { APIRoute } from "astro";
import { apiFetch } from "@/lib/api";
import { quizShareImage } from "@/lib/share-image";

// Quiz pages named this URL as their picture until December 2026, and Google has many of them in Search.
export const GET: APIRoute = async ({ params, redirect }) => {
  const { data: quiz, status } = await apiFetch(`/quizzes/${params.slug}`);
  // 301 only on a real answer: a cached 301 to the default would outlive an API that was down for a minute.
  return redirect(quizShareImage(quiz?.cover_url), status === 0 || status >= 500 ? 302 : 301);
};
