import type { APIContext } from "astro";
import { apiFetchServer } from "@/lib/api-server";

/** What is open on the site today. Without an answer, everything that can be closed is. */
export async function siteSettings(context: APIContext) {
  const { data } = await apiFetchServer<{ stripe_enabled?: boolean; friends_enabled?: boolean }>(context, "/settings/public");
  return { sale: Boolean(data?.stripe_enabled), friends: Boolean(data?.friends_enabled) };
}
