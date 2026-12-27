import type { StreakDay } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { dayNumber, weekdayOf } from "@/lib/daily";
import { say, text, type Unsaid } from "@/lib/say";

const SAYS: Record<StreakDay["state"], Unsaid> = { played: text("jogado"), shield: text("o escudo segurou"), now: text("hoje"), next: text("ainda vem") };

/** The days of the streak, as the leaves of the calendar. */
export default function Week({ week, fresh = false }: { week: StreakDay[]; fresh?: boolean }) {
  return (
    <ol className="leaves" aria-label={say("Os dias da sequência")} data-fresh={fresh ? "" : undefined}>
      {week.map(({ day, state }, i) => (
        <li key={day} className="mini-leaf" data-state={state} data-today={state === "now" || (state === "played" && week[i + 1]?.state === "next") ? "" : undefined}>
          <span aria-hidden="true">{weekdayOf(day)[0].toUpperCase()}</span>
          {state === "played" || state === "shield" ? <Icon name={state === "played" ? "star" : "shield"} className="mini-leaf-stamp" /> : <b className="title" aria-hidden="true">{dayNumber(day)}</b>}
          <span className="sr-only">{weekdayOf(day)}: {say(SAYS[state])}</span>
        </li>
      ))}
    </ol>
  );
}
