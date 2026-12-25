import type { StreakDay } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { dayNumber, weekdayIndex, weekdayOf } from "@/lib/daily";

const LETTERS = "DSTQQSS";

const SAYS: Record<StreakDay["state"], string> = { played: "jogado", shield: "o escudo segurou", now: "hoje", next: "ainda vem" };

/** The days of the streak, as the leaves of the calendar. */
export default function Week({ week, fresh = false }: { week: StreakDay[]; fresh?: boolean }) {
  return (
    <ol className="leaves" aria-label="Os dias da sequência" data-fresh={fresh ? "" : undefined}>
      {week.map(({ day, state }, i) => (
        <li key={day} className="mini-leaf" data-state={state} data-today={state === "now" || (state === "played" && week[i + 1]?.state === "next") ? "" : undefined}>
          <span aria-hidden="true">{LETTERS[weekdayIndex(day)]}</span>
          {state === "played" || state === "shield" ? <Icon name={state === "played" ? "star" : "shield"} className="mini-leaf-stamp" /> : <b className="title" aria-hidden="true">{dayNumber(day)}</b>}
          <span className="sr-only">{weekdayOf(day)}: {SAYS[state]}</span>
        </li>
      ))}
    </ol>
  );
}
