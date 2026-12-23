import type { APIRoute } from "astro";
import { apiTransport } from "@/lib/api-transport";
import { PUBLIC_API_ORIGIN, readsThroughOwnServer } from "@/lib/public-env";

/** Reads for preview deploys and local copies: see readsThroughOwnServer. On funsona.com these addresses are a 404. */
export const readThroughOwnServer: APIRoute = async ({ request, url }) => {
  if (!readsThroughOwnServer(url.hostname)) return new Response(null, { status: 404 });
  if (request.method !== "GET") {
    return Response.json({ success: false, error: "Esta é uma prévia: nada é salvo aqui." }, { status: 403 });
  }
  const answer = await apiTransport(`${PUBLIC_API_ORIGIN}${url.pathname}${url.search}`);
  return new Response(answer.body, {
    status: answer.status,
    headers: { "content-type": answer.headers.get("content-type") ?? "application/json" },
  });
};
