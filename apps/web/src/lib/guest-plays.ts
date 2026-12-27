import type { PlayedDay, RankingClimb } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";
import { forgetDays, keptDays } from "@/lib/daily";
import type { PlayedPieces } from "@/lib/pieces";
import { refreshDaily } from "@/lib/use-daily";
import { refreshRanking } from "@/lib/use-ranking";

// The plays of somebody with no account, waiting for one. The API gives a ticket for each, and whoever signs in on this
// browser hands the tickets in: the results become theirs, with the XP they were worth.

/** The place of the result page where the ranking is. The way back from the sign-up ends there. */
export const CLIMB_ID = "subida";

const KEY = "funsona:guest-plays";
/** The API takes a ticket for this long. */
const DAYS = 7;
const MOST = 20;

interface Ticket {
  claim: string;
  at: number;
}

function read(): Ticket[] {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Ticket[];
    return kept.filter(({ at }) => Date.now() - at < DAYS * 864e5);
  } catch {
    return [];
  }
}
function write(tickets: Ticket[]) {
  try {
    if (tickets.length) localStorage.setItem(KEY, JSON.stringify(tickets.slice(-MOST)));
    else localStorage.removeItem(KEY);
  } catch {
    // A browser may refuse storage: the play is still in the numbers of the quiz, with no owner.
  }
}

export const keepTicket = (claim: string) => write([...read(), { claim, at: Date.now() }]);

export interface Claimed {
  xp_gained: number;
  climb?: RankingClimb | null;
  pieces?: PlayedPieces | null;
  day?: PlayedDay | null;
}

let claiming: Promise<Claimed | null> | null = null;
/** The header and the result ask, and not at the same moment: the second one gets the answer of the first. */
let claimed: Claimed | null = null;

/** Makes the plays and the streak of this browser belong to who is signed in. Null when there was nothing to claim. */
export function claimGuestPlays(): Promise<Claimed | null> {
  if (claiming) return claiming;
  const tickets = read();
  const days = keptDays().token;
  if (tickets.length === 0 && !days) return Promise.resolve(claimed);
  claiming = apiFetch<Claimed>("/quizzes/results/claim", { method: "POST", auth: "required", body: JSON.stringify({ claims: tickets.map(({ claim }) => claim), days }) })
    .then(({ data, status }) => {
      // Taken, or refused for good: either way the tickets are of no more use. With no answer they wait for another page.
      if (data || (status >= 400 && status < 500 && status !== 401 && status !== 429)) {
        // A play may have been saved in the meantime.
        write(read().filter(({ claim }) => !tickets.some((sent) => sent.claim === claim)));
        if (keptDays().token === days) forgetDays();
        refreshDaily();
      }
      if (data) claimed = data;
      if (data && data.xp_gained > 0) refreshRanking();
      return data;
    })
    .finally(() => {
      claiming = null;
    });
  return claiming;
}
