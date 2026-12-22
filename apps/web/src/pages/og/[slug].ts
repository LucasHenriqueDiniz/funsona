import type { APIRoute } from "astro";
import { DEFAULT_SHARE_IMAGE } from "@/lib/share-image";

// Quiz pages named this URL as their picture until December 2026, and Google still has many of them. It never
// redirects to the cover: the author picks that URL, on any host.
export const GET: APIRoute = ({ redirect }) => redirect(DEFAULT_SHARE_IMAGE, 301);
