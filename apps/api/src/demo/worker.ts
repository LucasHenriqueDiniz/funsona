import { Hono, type Context } from "hono";
import { dayInBrazil } from "@funsona/shared";
import { app, type Env } from "../index.js";
import { getDb } from "../db/client.js";
import { visitorKey } from "../lib/write-limit.js";
import { filesOf, noCache } from "./files.js";
import { payments } from "./payments.js";
import { newAccount, seed } from "./seed.js";

// The demonstration's API: the real one, over made-up people and a database of its own. Anybody with the link can write
// here, so each visitor has a limit, everybody together has another, and every night it all goes back to the start.

const HOUR = 3600e3;
const VISITOR_WRITES = 200;
const VISITOR_RESETS = 20;
const WRITES_A_DAY = 5000;
const FILES = 200;
/** A row of D1 holds up to 2 MB. */
const FILE_BYTES = 1.5 * 1024 * 1024;

/** The day the data is from, as this isolate last saw it. */
let seededOn = "";

async function room(c: Context<Env>, key: string, max: number, ms: number): Promise<boolean> {
  const now = Date.now();
  const counted = await getDb(c.env)
    .prepare(
      `INSERT INTO write_limits (key, count, expires_at) VALUES (?1, 1, ?2)
       ON CONFLICT(key) DO UPDATE SET count = CASE WHEN expires_at <= ?3 THEN 1 ELSE count + 1 END, expires_at = CASE WHEN expires_at <= ?3 THEN ?2 ELSE expires_at END
       WHERE count < ?4 OR expires_at <= ?3 RETURNING count`
    )
    .bind(key, now + ms, now, max)
    .first();
  return Boolean(counted);
}

const demo = new Hono<Env>();

demo.use(async (c, next) => {
  const today = dayInBrazil(new Date());
  if (seededOn !== today) {
    const kept = await getDb(c.env).prepare("SELECT value FROM demo_state WHERE key = 'seeded_on'").first<{ value: string }>();
    if (kept?.value !== today) await seed(c.env, new Date());
    seededOn = today;
  }
  if (c.req.method === "GET" || c.req.method === "HEAD") return next();

  const visitor = await visitorKey(c);
  const roomFor = async () => (await room(c, `demo:${visitor}`, VISITOR_WRITES, HOUR)) && room(c, "demo:everybody", WRITES_A_DAY, 24 * HOUR);
  if (!(await roomFor())) return c.json({ success: false, error: "A demonstração tem um limite de ações por hora. Tente de novo mais tarde." }, 429);
  if (Number(c.req.header("Content-Length") ?? 0) > FILE_BYTES) return c.json({ success: false, error: "Na demonstração, a imagem pode ter até 1,5 MB." }, 413);
  if (c.req.path.endsWith("/upload") || c.req.path.endsWith("/media")) {
    const { n } = (await getDb(c.env).prepare("SELECT count(*) AS n FROM demo_files").first<{ n: number }>())!;
    if (n >= FILES) return c.json({ success: false, error: "A demonstração já guardou imagens demais por hoje." }, 429);
  }
  await next();
});

demo.post("/api/demo/reset", async (c) => {
  if (!(await room(c, `demo-reset:${await visitorKey(c)}`, VISITOR_RESETS, HOUR))) return c.json({ success: false, error: "Você já voltou ao início muitas vezes. Tente de novo mais tarde." }, 429);
  await seed(c.env, new Date());
  return c.json({ success: true });
});
/** "Fingir que criei a conta": the person who arrives has never played with an account. */
demo.post("/api/demo/new-account", async (c) => {
  await newAccount(c.env, new Date());
  return c.json({ success: true });
});

demo.route("/api/stripe", payments);

// The pictures of the catalogue are public, and the pages ask for them here too. They go through, and not to their real
// address: the picture to share is drawn from them, and a browser refuses to read one that came from another site.
demo.get("/media/*", async (c, next) => {
  await next();
  if (c.res.status !== 404) return;
  const picture = await fetch(`https://api.funsona.com${c.req.path}`, { cf: { cacheEverything: true } });
  if (!picture.ok || !picture.headers.get("Content-Type")?.startsWith("image/")) return;
  c.res = new Response(picture.body, { headers: { "Content-Type": picture.headers.get("Content-Type")!, "Cache-Control": "public, max-age=86400", "Access-Control-Allow-Origin": "*" } });
});

demo.route("/", app);

export default {
  fetch: (request, env, ctx) => demo.fetch(request, { ...env, ...(request.headers.get("Authorization")?.endsWith("demo:fechada") && { PREMIUM_SALES: "off" }), FUNSONA_CACHE: noCache, QUIZ_IMAGES: filesOf(env.DB, "quiz"), PROFILE_MEDIA: filesOf(env.DB, "profile") }, ctx),
} satisfies ExportedHandler<Env["Bindings"]>;
