import type { APIRoute } from "astro";
import { apiTransport } from "@/lib/api-transport";
import { DEMO_ON } from "@/lib/demo";
import { PUBLIC_API_ORIGIN, readsThroughOwnServer } from "@/lib/public-env";

/** Reads for preview deploys and local copies: see readsThroughOwnServer. On funsona.com these addresses are a 404. */
export const readThroughOwnServer: APIRoute = async ({ request, url }) => {
  if (!readsThroughOwnServer(url.hostname)) return new Response(null, { status: 404 });
  if (DEMO_ON) {
    if (!import.meta.env.PROD && !PUBLIC_API_ORIGIN.startsWith("http://localhost:")) return new Response(null, { status: 503 });
    // Everything goes to the API of the demonstration, with who is asking and from where, which is what the limits count.
    const headers = new Headers();
    for (const name of ["Authorization", "Content-Type", "Content-Length", "CF-Connecting-IP"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer();
    // The host is the page's, so that the address of a picture that is sent comes back as one of this site.
    const origin = import.meta.env.PROD ? url.origin : PUBLIC_API_ORIGIN;
    const answer = await apiTransport(`${origin}${url.pathname}${url.search}`, { method: request.method, headers, body, redirect: "manual" });
    // A new one, because the middleware adds headers and the ones of an answer from outside cannot be changed.
    return new Response(answer.body, answer);
  }
  if (request.method !== "GET") {
    return Response.json({ success: false, error: "Esta é uma prévia: nada é salvo aqui." }, { status: 403 });
  }
  const answer = await apiTransport(`${PUBLIC_API_ORIGIN}${url.pathname}${url.search}`);
  return new Response(answer.body, {
    status: answer.status,
    headers: { "content-type": answer.headers.get("content-type") ?? "application/json" },
  });
};
