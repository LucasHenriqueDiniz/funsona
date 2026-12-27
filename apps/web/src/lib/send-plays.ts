import type { PlayedDay, RankingClimb } from "@funsona/shared";
import { apiFetch, viewer } from "@/lib/auth-fetch";
import { keepDay, keptDays } from "@/lib/daily";
import { keepTicket } from "@/lib/guest-plays";
import { dropPlay, leaveToOwner, pendingPlays, setSending, type PendingPlay } from "@/lib/pending-plays";
import type { PlayedPieces } from "@/lib/pieces";
import { refreshDaily } from "@/lib/use-daily";
import { refreshRanking } from "@/lib/use-ranking";

/** What the API answers to a saved result. The XP is 0 for a visitor and for a quiz played before. */
export interface SavedPlay {
  xp_gained: number;
  climb?: RankingClimb | null;
  pieces?: PlayedPieces | null;
  /** The days in a row, and whether this was the challenge of the day. */
  day?: PlayedDay | null;
  /** For a visitor: what this play would be worth with an account, and the ticket that makes it count later. */
  guest?: { xp: number; claim: string; climb: RankingClimb } | null;
}

/** The tries of a round. After them the plays wait for the connection, for the person to come back to the page or for the button. */
const WAITS_MS = [0, 2000, 5000, 12000];
const TIMEOUT_MS = 8000;

const listeners = new Set<(id: string, saved: SavedPlay) => void>();
/** Tells when a play is saved, on the first try or on a later one. */
export function onSaved(listener: (id: string, saved: SavedPlay) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

let round: Promise<void> | null = null;
let hurry: (() => void) | undefined;
const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    hurry = () => {
      clearTimeout(timer);
      resolve();
    };
  });

/** Sends what is waiting, from the oldest. Ends when there is nothing more to send, or when the tries are over. */
export function sendPlays(): Promise<void> {
  if (round) hurry?.();
  else if (pendingPlays().length > 0) round = tries().finally(() => (round = null));
  return round ?? Promise.resolve();
}

async function tries() {
  setSending({ trying: true });
  for (const wait of WAITS_MS) {
    if (wait) await pause(wait);
    hurry = undefined;
    if (await sendAll()) return setSending({ trying: false, failed: false });
    setSending({ failed: true });
  }
  setSending({ trying: false });
}

/** False when one did not get through. */
async function sendAll(): Promise<boolean> {
  for (let [play] = pendingPlays(); play; [play] = pendingPlays()) {
    const { id, provable } = await viewer();
    const user = play.user === undefined ? id : play.user;
    if (user && user !== id) {
      leaveToOwner(play.id);
      refreshDaily();
      continue;
    }
    // Somebody signed in whose browser blocks Clerk plays like a visitor: the ticket makes the play theirs on a page where the login works.
    if (!(await send(play, user && provable ? "required" : "none"))) return false;
  }
  return true;
}

async function send({ id, quizId, result, start, ended, title, imageUrl }: PendingPlay, auth: "required" | "none"): Promise<boolean> {
  const late = new AbortController();
  const timer = setTimeout(() => late.abort(), TIMEOUT_MS);
  // `keepalive` lets it finish if the person leaves the page. If the answer does not come, another page sends it again.
  const { data, status, error } = await apiFetch<SavedPlay>(`/quizzes/${quizId}/results`, {
    method: "POST",
    keepalive: true,
    signal: late.signal,
    auth,
    body: JSON.stringify({ ...result, play_id: id, start, waited_ms: Math.max(0, Date.now() - ended), days: keptDays().token }),
  });
  clearTimeout(timer);

  if (!data) {
    // Only the API can refuse it for good: a page of the network in the middle does not speak for it.
    const refused = [400, 403, 404].includes(status) && !error?.startsWith("HTTP ");
    if (refused) forget(id);
    return refused;
  }
  if (data.guest) keepTicket(data.guest.claim);
  if (data.day) keepDay(data.day, { title, imageUrl });
  forget(id);
  if (data.xp_gained > 0) refreshRanking();
  listeners.forEach((listener) => listener(id, data));
  return true;
}
function forget(id: string) {
  dropPlay(id);
  refreshDaily();
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => void sendPlays());
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && void sendPlays());
}
