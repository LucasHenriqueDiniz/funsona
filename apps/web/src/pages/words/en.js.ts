import type { APIRoute } from "astro";
import { SCRIPT } from "@/lib/speaking";

/** The words that the islands of a page in English say: see lib/say.ts. */
export const GET: APIRoute = () => new Response(SCRIPT, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable" } });
