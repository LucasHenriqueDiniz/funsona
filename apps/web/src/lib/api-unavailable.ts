/**
 * What a page answers when the API it loads its subject from fails.
 *
 * These pages used to redirect any failure to /404, so an API the site could not
 * reach looked to Google exactly like a quiz that does not exist, and Google drops
 * a 404 from the index. On 2026-10-19 Googlebot's and the AdSense crawler's requests,
 * served from Cloudflare's Atlanta data centre, got that redirect for a quiz that
 * answered 200 from Brazil, and their API calls never reached the API Worker. Search
 * Console shows the quiz pages leaving the index from 2026-10-03.
 *
 * Only the API's own 404 means "not found". Anything else (no answer, a 5xx, a 403
 * from the edge) is an outage, and an outage is a 503 with Retry-After, which Google
 * retries instead of deindexing. It is logged, so the cause shows up in the tail.
 */

import { locale, say, to } from "@/lib/say";

interface ApiResult {
  error: unknown;
  status: number;
}

const RETRY_AFTER_SECONDS = 300;

const body = () => `<!doctype html>
<html lang="${locale()}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${say("Instabilidade no FunSona")}</title>
    <style>
      body { box-sizing: border-box; display: grid; align-content: center; min-height: 100vh; margin: 0; padding: 2rem 1.25rem; background: #0d0b1c; color: #f7f7ff; font: 500 1.2rem/1.45 "Sofia Sans", system-ui, sans-serif; }
      main { width: min(100%, 44rem); margin: auto; }
      h1 { margin: 0; font: 900 clamp(3.4rem, 15vw, 7rem)/0.9 "Sofia Sans Extra Condensed", "Arial Narrow", Impact, sans-serif; text-transform: uppercase; }
      a { display: inline-block; margin-right: 0.5rem; border-radius: 0.9rem; background: #b8a6ff; padding: 1rem 1.5rem; color: #1d1140; font-weight: 700; text-decoration: none; }
      a + a { background: #2b2550; color: #fff; }
    </style>
  </head>
  <body>
    <main>
      <h1>${say("Estamos com instabilidade")}</h1>
      <p>${say("Não conseguimos carregar esta página agora. Tente de novo em alguns minutos.")}</p>
      <p><a href="">${say("Tentar de novo")}</a><a href="${to("/")}">${say("Voltar para o início")}</a></p>
    </main>
  </body>
</html>
`;

export function isApiUnavailable(result: ApiResult): boolean {
  return Boolean(result.error) && result.status !== 404;
}

export function apiUnavailableResponse(page: string, result: ApiResult): Response {
  console.error(
    JSON.stringify({
      event: "api_unavailable",
      page,
      status: result.status,
      error: String(result.error),
    })
  );
  return new Response(body(), {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "retry-after": String(RETRY_AFTER_SECONDS),
      "cache-control": "no-store",
    },
  });
}
