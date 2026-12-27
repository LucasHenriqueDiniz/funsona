import { useEffect, useRef, useState } from "react";
import { DAILY, daysBefore, startOfDay, streakOn, type PlayedDay } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import type { QuizPayload } from "@/components/quiz/play/quiz-content";
import { shieldWords, STREAK_ID, streakWords } from "@/lib/daily";
import { placeOf } from "@/lib/quiz-look";
import Countdown from "./Countdown";
import Leaf from "./Leaf";
import Week from "./Week";
import "@/styles/daily.css";
import { say } from "@/lib/say";

/** How long yesterday's number stays before today's comes. */
const LOOK_MS = 650;

/** Under the result of the challenge: today joins the streak in front of the person, and then what comes tomorrow. */
export default function DailyEnd({ played, quiz, xp }: { played: PlayedDay; quiz: QuizPayload; xp: number }) {
  const { today, streak, grew, daily, token } = played;
  const after = streakOn(streak, today);
  const root = useRef<HTMLElement>(null);
  const [counted, setCounted] = useState(!grew);
  const [ends, setEnds] = useState(0);

  useEffect(() => setEnds(Date.parse(startOfDay(daysBefore(today, -1)))), [today]);
  useEffect(() => {
    if (counted || !root.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setCounted(true);
    let timer: ReturnType<typeof setTimeout>;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      timer = setTimeout(() => setCounted(true), LOOK_MS);
    }, { threshold: 0.45 });
    seen.observe(root.current);
    return () => {
      seen.disconnect();
      clearTimeout(timer);
    };
  }, [counted]);

  const week = counted ? after.week : after.week.map((one) => (one.day === today ? { ...one, state: "now" as const } : one));
  const days = counted ? after.days : after.days - 1;
  const fresh = grew && counted;

  return (
    <section ref={root} id={STREAK_ID} aria-labelledby="titulo-da-sequencia" className="daily daily-end tinted night">
      <Leaf day={counted ? daysBefore(today, -1) : today} cover={placeOf(quiz)} tomorrow={counted} tearing={fresh ? today : undefined}>
        <Countdown words={say("Próximo desafio em")} ends={ends} left={0} />
      </Leaf>

      <div className="daily-run">
        <h2 id="titulo-da-sequencia" className="daily-count">
          <span className="sr-only">{after.days}</span>
          <span className="daily-roll title" aria-hidden="true"><b key={days} data-fresh={fresh ? "" : undefined}>{days}</b></span>
          <strong className="title">{streakWords(after).title}</strong>
        </h2>
        <Week week={week} fresh={fresh} />
        <p className="daily-text">
          {streakWords(after).text}
          {token && say(" Sua sequência está guardada neste aparelho, e vai junto se você criar uma conta.")}
        </p>
      </div>

      <ul className="daily-gains">
        {daily?.doubled && xp > 0 && <li data-gold=""><Icon name="star" className="h-6 w-6" /><span><strong>{xp} XP</strong> {say("Pagou")} {DAILY.times === 2 ? say("em dobro") : say("{0} vezes", DAILY.times)} {say("por ser o desafio.")}</span></li>}
        <li><Icon name="shield" className="h-6 w-6" /><span>{shieldWords(after)}</span></li>
      </ul>
    </section>
  );
}
