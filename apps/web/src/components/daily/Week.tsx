import type { CSSProperties } from "react";
import type { StreakDay } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { dayNumber, weekdayIndex, weekdayOf } from "@/lib/daily";

// The days of the streak, drawn twice: as a string of lights and as the leaves of a calendar.

const LETTERS = "DSTQQSS";
/** Each day of the week has its own colour, so the same light has it all week. */
export const BULB_HUES = [25, 60, 95, 150, 215, 290, 345];

const SAYS: Record<StreakDay["state"], string> = { played: "jogado", shield: "o escudo segurou", now: "hoje, falta jogar", next: "ainda vem" };

export function Lights({ week, fresh = false }: { week: StreakDay[]; fresh?: boolean }) {
  return (
    <ol className="lights" aria-label="Os dias da sequência" data-fresh={fresh ? "" : undefined}>
      <svg className="lights-cord" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 200 100 0" vectorEffect="non-scaling-stroke" /></svg>
      {week.map(({ day, state }, i) => (
        <li key={day} className="light" data-state={state} data-today={state === "now" || (state === "played" && week[i + 1]?.state === "next") ? "" : undefined} style={{ "--x": (i + 0.5) / week.length, "--i": i, "--bulb": BULB_HUES[weekdayIndex(day)] } as CSSProperties}>
          <span className="light-swing" aria-hidden="true">
            <i className="light-glow" />
            <svg viewBox="0 0 40 58">
              <path className="light-glass" d="M15 11C7 17 3 24.5 3 32.5a17 17 0 0 0 34 0C37 24.5 33 17 25 11Z" />
              <path className="light-shine" d="M11 34a10 10 0 0 1 4.5-10" />
              <rect className="light-socket" x="12.5" y="0" width="15" height="12.5" rx="3.5" />
            </svg>
            {state === "shield" ? <Icon name="shield" className="light-mark" /> : <b className="light-mark">{LETTERS[weekdayIndex(day)]}</b>}
          </span>
          <span className="sr-only">{weekdayOf(day)}: {SAYS[state]}</span>
        </li>
      ))}
    </ol>
  );
}

export function Leaves({ week, fresh = false }: { week: StreakDay[]; fresh?: boolean }) {
  return (
    <ol className="leaves" aria-label="Os dias da sequência" data-fresh={fresh ? "" : undefined}>
      {week.map(({ day, state }, i) => (
        <li key={day} className="mini-leaf" data-state={state} data-today={state === "now" || (state === "played" && week[i + 1]?.state === "next") ? "" : undefined} style={{ "--i": i } as CSSProperties}>
          <span aria-hidden="true">{LETTERS[weekdayIndex(day)]}</span>
          <b className="title" aria-hidden="true">{dayNumber(day)}</b>
          {state === "played" && <Icon name="star" className="mini-leaf-stamp" />}
          {state === "shield" && <Icon name="shield" className="mini-leaf-stamp" />}
          <span className="sr-only">{weekdayOf(day)}: {SAYS[state]}</span>
        </li>
      ))}
    </ol>
  );
}
