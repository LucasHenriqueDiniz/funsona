/** The calendar the streak and the rankings follow. The site exists only in Portuguese, so everyone gets
 *  Brasília's day instead of UTC's, which turns at 21h there. Days are "YYYY-MM-DD". */
const TIME_ZONE = "America/Sao_Paulo";

const dateParts = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const offsetParts = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "longOffset" });

function part(format: Intl.DateTimeFormat, type: Intl.DateTimeFormatPartTypes, date: Date) {
  return format.formatToParts(date).find((p) => p.type === type)!.value;
}

export function dayInBrazil(date: Date): string {
  return `${part(dateParts, "year", date)}-${part(dateParts, "month", date)}-${part(dateParts, "day", date)}`;
}

export function daysBefore(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - count);
  return date.toISOString().slice(0, 10);
}

/** The instant a Brazilian day begins. The offset is read, not written as -03:00, because summer time has
 *  come and gone in Brazil before. */
function startOfDay(day: string): string {
  const offset = part(offsetParts, "timeZoneName", new Date(`${day}T12:00:00Z`)).replace("GMT", "");
  return new Date(`${day}T00:00:00${offset}`).toISOString();
}

/** When the current week (from Monday) or month began. Null for a ranking with no start, the all-time one. */
export function rankingStart(window: string, now: Date): string | null {
  const today = dayInBrazil(now);
  if (window === "weekly") {
    const daysSinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    return startOfDay(daysBefore(today, daysSinceMonday));
  }
  if (window === "monthly") return startOfDay(`${today.slice(0, 8)}01`);
  return null;
}

/** When the current week or month gives way to the next one. Null for the all-time ranking. */
export function rankingEnd(window: string, now: Date): string | null {
  const today = dayInBrazil(now);
  if (window === "weekly") {
    const daysSinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    return startOfDay(daysBefore(today, daysSinceMonday - 7));
  }
  if (window === "monthly") {
    const [year, month] = today.split("-").map(Number);
    return startOfDay(new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10));
  }
  return null;
}
