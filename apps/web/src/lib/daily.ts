import type { PlayedDay, StreakState, StreakView } from "@funsona/shared";
import { locale, say } from "@/lib/say";

// The challenge of the day on this device: the streak of who has no account, and what today's result was.

export const DAILY_PATH = "/desafio";
export const DAILY_PLAY = "/desafio/jogar";
/** The place of the result page where the streak is. */
export const STREAK_ID = "sequencia";

export interface DoneToday {
  day: string;
  /** Who the person turned out to be. Missing when they played on another device. */
  title?: string;
  imageUrl?: string;
  /** The API does not have it yet: lib/pending-plays.ts. */
  unsaved?: boolean;
}
interface Kept {
  token?: string;
  streak?: StreakState;
  done?: DoneToday;
}

const KEY = "funsona:days";

export function keptDays(): Kept {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Kept) ?? {};
  } catch {
    return {};
  }
}
function keep(kept: Kept) {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // A browser may refuse storage: the play is saved, and the streak of a visitor starts over on the next page.
  }
}

/** After a play. Without an account the API answers with the signed streak, and with one it keeps it itself. */
export function keepDay({ streak, daily, token }: PlayedDay, result: Pick<DoneToday, "title" | "imageUrl">) {
  const { done, ...before } = keptDays();
  // The challenge of yesterday can be saved after the one of today.
  keep({ ...(token ? { token, streak } : before), done: daily && daily.day >= (done?.day ?? "") ? { ...result, day: daily.day } : done });
}
/** The streak went into an account. */
export const forgetDays = () => keep({ done: keptDays().done });

// ── Words ──

const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const FORMATS = { long: { day: "numeric", month: "long" }, weekday: { weekday: "long" }, month: { month: "long" } } as const;
/** One of each for each language: it is slow to make one. */
const made: Record<string, Intl.DateTimeFormat> = {};
const written = (day: string, as: keyof typeof FORMATS) => (made[as + locale()] ??= new Intl.DateTimeFormat(locale(), { ...FORMATS[as], timeZone: "UTC" })).format(noon(day));

/** "25 de dezembro" */
export const longDay = (day: string) => written(day, "long");
/** "sexta-feira" */
export const weekdayOf = (day: string) => written(day, "weekday");
export const monthOf = (day: string) => written(day, "month");
/** From 0, on Sunday. */
export const weekdayIndex = (day: string) => noon(day).getUTCDay();
export const dayNumber = (day: string) => Number(day.slice(8));

export const inDays = (count: number) => (count === 1 ? say("1 dia") : say("{0} dias", count));

/** What to say about the streak. Nothing here speaks of a day that was missed as a fault. */
export function streakWords({ days, best, today, held }: StreakView): { title: string; text: string } {
  if (days === 0) {
    return best > 0
      ? { title: say("Uma sequência nova"), text: say("Ela começa neste quiz. Seu recorde é de {0}.", inDays(best)) }
      : { title: say("Sua sequência começa hoje"), text: say("Um quiz por dia, e ela cresce.") };
  }
  const title = days === 1 ? say("dia de sequência") : say("dias seguidos");
  if (today) return { title, text: say("Amanhã tem outro, e você chega a {0}.", days + 1) };
  return { title, text: held ? say("O escudo segurou o dia de ontem. Jogue hoje e chegue a {0}.", days + 1) : say("Jogue hoje e chegue a {0}.", days + 1) };
}

export const shieldWords = ({ shield, held }: StreakView) =>
  shield ? say("Escudo pronto: ele segura um dia sem jogar.") : held ? say("O escudo desta semana está em uso. Outro chega na segunda.") : say("O escudo desta semana já ajudou. Outro chega na segunda.");
