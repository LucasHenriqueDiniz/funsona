import type { Context } from "hono";
import type { Env } from "../index.js";
import { getDb } from "../db/client.js";
import { secret } from "./env.js";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** `message` is what the visitor reads, followed by how long to wait. */
const LIMITS = {
  play: { max: 20, seconds: MINUTE, message: "Muitas jogadas seguidas." },
  comment: { max: 5, seconds: MINUTE, message: "Muitos comentários seguidos." },
  report: { max: 10, seconds: MINUTE, message: "Muitas denúncias seguidas." },
  like: { max: 30, seconds: MINUTE, message: "Muitas curtidas seguidas." },
  image: { max: 20, seconds: HOUR, message: "Você enviou 20 imagens na última hora." },
  quiz: { max: 10, seconds: DAY, message: "Você criou 10 quizzes nas últimas 24 horas." },
  agent: { max: 120, seconds: HOUR, message: "Limite de ações por hora." },
  // Without an account these are the only thing between a robot and the database, so they are closed when they cannot count.
  visitorReport: { max: 10, seconds: DAY, message: "Você já enviou 10 denúncias hoje.", closed: true },
  contact: { max: 3, seconds: DAY, message: "Você já enviou 3 mensagens hoje.", closed: true },
} as const satisfies Record<string, { max: number; seconds: number; message: string; closed?: boolean }>;

/** Counts one write against its limit. Returns the 429 to send when there is no room left, or null to go on.
 *  A window opens with someone's first write and lasts `seconds`.
 *
 *  Call it after the checks that can still refuse the request, so a mistake does not spend a daily limit.
 *
 *  The counts are in D1, not in a Workers rate limit binding: that one only has windows of 10 and 60 seconds,
 *  and each Cloudflare location counts on its own. */
export async function writeLimit(c: Context<Env>, name: keyof typeof LIMITS, who = c.get("userId")): Promise<Response | null> {
  const { max, seconds, message, closed } = { closed: false, ...LIMITS[name] };
  const now = Date.now();

  let expiresAt: number;
  try {
    const db = getDb(c.env);
    const key = `${name}:${who ?? (await visitorKey(c))}`;
    // A batch is one transaction. At the limit the upsert changes nothing, so it returns no row.
    const [, counted, current] = await db.batch<{ expires_at: number }>([
      db.prepare("DELETE FROM write_limits WHERE expires_at <= ?").bind(now),
      db
        .prepare(
          `INSERT INTO write_limits (key, count, expires_at) VALUES (?, 1, ?)
           ON CONFLICT(key) DO UPDATE SET count = count + 1 WHERE count < ?
           RETURNING expires_at`
        )
        .bind(key, now + seconds * 1000, max),
      db.prepare("SELECT expires_at FROM write_limits WHERE key = ?").bind(key),
    ]);
    if (counted.results.length > 0) return null;
    expiresAt = current.results[0].expires_at;
  } catch (err) {
    // The limit protects the write, it is not part of it: without the table, people still play.
    console.error("[WRITE LIMIT]", name, err instanceof Error ? err.message : err);
    return closed ? c.json({ success: false, error: "Não deu para enviar agora. Tente de novo mais tarde." }, 503) : null;
  }

  const wait = Math.max(1, Math.ceil((expiresAt - now) / 1000));
  c.header("Retry-After", String(wait));
  return c.json({ success: false, error: `${message} Tente de novo em ${waitText(wait)}.` }, 429);
}

/** Who a visitor without an account is: a keyed hash of the address, so the address itself is never stored. */
export async function visitorKey(c: Context<Env>): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret(c.env, "CLERK_SECRET_KEY")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const hash = await crypto.subtle.sign("HMAC", key, encoder.encode(connection(c.req.header("CF-Connecting-IP") ?? "")));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** One connection gets one IPv4 address, or a whole IPv6 /64: the first four of its eight groups. */
function connection(address: string): string {
  if (!address.includes(":")) return address;
  const [start, end] = address.split("::").map((side) => side.split(":").filter(Boolean));
  const zeros = end ? Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0") : [];
  return [...start, ...zeros, ...(end ?? [])].slice(0, 4).join(":");
}

function waitText(seconds: number): string {
  const [count, unit] =
    seconds < MINUTE
      ? [seconds, "segundo"]
      : seconds < HOUR
        ? [Math.ceil(seconds / MINUTE), "minuto"]
        : [Math.ceil(seconds / HOUR), "hora"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}
