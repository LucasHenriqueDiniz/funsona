import type { APIContext } from "astro";
import { siteSettings } from "@/lib/site-settings";

/** Whether this person may use what is Premium, and whether anybody can buy it today. */
export async function premiumNow(context: APIContext, user: { is_premium?: boolean } | null) {
  const { sale } = await siteSettings(context);
  return { has: Boolean(user?.is_premium), onSale: sale };
}
