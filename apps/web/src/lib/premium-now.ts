import type { APIContext } from "astro";
import { apiFetchServer } from "@/lib/api-server";

/** Whether this person may use what is Premium, and whether anybody can buy it today. */
export async function premiumNow(context: APIContext, user: { is_premium?: boolean } | null) {
  const { data } = await apiFetchServer<{ stripe_enabled: boolean }>(context, "/settings/public");
  return { has: Boolean(user?.is_premium), onSale: Boolean(data?.stripe_enabled) };
}
