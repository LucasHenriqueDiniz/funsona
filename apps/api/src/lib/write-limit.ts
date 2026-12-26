import type { Context } from "hono";
import type { Env } from "../index.js";
import { getDb } from "../db/client.js";
import { sign } from "./sign.js";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** `message` is what the visitor reads, followed by how long to wait. */
const LIMITS = {
  play: { max: 20, seconds: MINUTE, message: "Muitas jogadas seguidas." },
  // By quiz. A family, a class or the customers of a mobile operator share one connection.
  vote: { max: 60, seconds: DAY, message: "Muitos votos seguidos." },
  // By connection, over every quiz for friends. A class answers together. Each browser answers a quiz once: db/friends.ts.
  friend: { max: 40, seconds: HOUR, message: "Muitas respostas seguidas." },
  // The same connection in one quiz, or a single person with many browsers could fill the board.
  friendQuiz: { max: 60, seconds: DAY, message: "Muitas respostas a este quiz hoje." },
  comment: { max: 5, seconds: MINUTE, message: "Muitos comentários seguidos." },
  report: { max: 10, seconds: MINUTE, message: "Muitas denúncias seguidas." },
  left: { max: 40, seconds: MINUTE, message: "Muitas jogadas seguidas." },
  claim: { max: 10, seconds: HOUR, message: "Muitas tentativas seguidas." },
  // The profile, a quiz or a quiz for friends that already exists.
  edit: { max: 60, seconds: HOUR, message: "Você salvou muitas mudanças na última hora." },
  handle: { max: 5, seconds: DAY, message: "Você já trocou de nome de usuário 5 vezes hoje." },
  outfit: { max: 60, seconds: HOUR, message: "Muitas trocas seguidas." },
  like: { max: 30, seconds: MINUTE, message: "Muitas curtidas seguidas." },
  image: { max: 20, seconds: HOUR, message: "Você enviou 20 imagens na última hora." },
  quiz: { max: 10, seconds: DAY, message: "Você criou 10 quizzes nas últimas 24 horas." },
  agent: { max: 120, seconds: HOUR, message: "Limite de ações por hora." },
  // Without an account these are the only thing between a robot and the database, so they are closed when they cannot count.
  visitorReport: { max: 10, seconds: DAY, message: "Você já enviou 10 denúncias hoje.", closed: true },
  rights: { max: 10, seconds: DAY, message: "Você já enviou 10 pedidos hoje.", closed: true },
  contact: { max: 3, seconds: DAY, message: "Você já enviou 3 mensagens hoje.", closed: true },
} as const satisfies Record<string, { max: number; seconds: number; message: string; closed?: boolean }>;

/** Counts one write against its limit. Returns the 429 to send when there is no room left, or null to go on.
 *  A window opens with someone's first write and lasts `seconds`.
 *
 *  Call it after the checks that can still refuse the request, so a mistake does not spend a daily limit.
 *
 *  The counts are in D1, not in a Workers rate limit binding: that one only has windows of 10 and 60 seconds,
 *  and each Cloudflare location counts on its own. It is good against a flood: middleware/flood.ts. */
export async function writeLimit(c: Context<Env>, name: keyof typeof LIMITS, who = c.get("userId")): Promise<Response | null> {
  const { max, seconds, message, closed } = { closed: false, ...LIMITS[name] };
  const wait = await countWrite(c, name, `${name}:${who ?? (await visitorKey(c))}`, max, seconds);
  if (wait === null) return null;
  if (wait === "uncounted") return closed ? c.json({ success: false, error: "Não deu para enviar agora. Tente de novo mais tarde." }, 503) : null;
  c.header("Retry-After", String(wait));
  return c.json({ success: false, error: `${message} Tente de novo em ${waitText(wait)}.` }, 429);
}

/** The same count for one thing, such as a quiz, where going over the limit is not an error to tell. */
export async function withinLimit(c: Context<Env>, name: keyof typeof LIMITS, thing: string): Promise<boolean> {
  const { max, seconds } = LIMITS[name];
  return typeof (await countWrite(c, name, `${name}:${thing}:${await visitorKey(c)}`, max, seconds)) !== "number";
}

/** Null when there was room, or the seconds to wait. The limit protects the write, it is not part of it: without the table,
 *  people still play. */
async function countWrite(c: Context<Env>, name: string, key: string, max: number, seconds: number): Promise<number | null | "uncounted"> {
  const now = Date.now();
  try {
    const db = getDb(c.env);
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
    return Math.max(1, Math.ceil((current.results[0].expires_at - now) / 1000));
  } catch (err) {
    console.error("[WRITE LIMIT]", name, err instanceof Error ? err.message : err);
    return "uncounted";
  }
}

/** Who a visitor without an account is: a keyed hash of the address, so the address itself is never stored. */
export const visitorKey = (c: Context<Env>): Promise<string> => sign(c.env, connection(c.req.header("CF-Connecting-IP") ?? ""));

/** One connection gets one IPv4 address, or a whole IPv6 /64: the first four of its eight groups. */
export function connection(address: string): string {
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
