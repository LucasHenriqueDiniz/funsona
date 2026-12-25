import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DAILY, daysBefore, startOfDay, streakOn, type PlayedDay } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import type { QuizPayload } from "@/components/quiz/play/quiz-content";
import { shieldWords, STREAK_ID, streakWords, type DailyLook } from "@/lib/daily";
import { coverPicture } from "@/lib/picture";
import { placeOf } from "@/lib/quiz-look";
import Countdown from "./Countdown";
import Leaf from "./Leaf";
import { Leaves, Lights } from "./Week";
import "@/styles/daily.css";

/** How long yesterday's number stays before today's comes. */
const LOOK_MS = 650;

/** Under the result of the challenge: today joins the streak in front of the person, and then what comes tomorrow. */
export default function DailyEnd({ played, quiz, look, xp }: { played: PlayedDay; quiz: QuizPayload; look: DailyLook; xp: number }) {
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
  const cover = placeOf(quiz);
  const left = <Countdown words="Próximo desafio em" ends={ends} left={0} />;
  const lit = week.filter(({ state }) => state === "played" || state === "shield").length;

  return (
    <section ref={root} id={STREAK_ID} aria-labelledby="titulo-da-sequencia" className={`daily daily-${look} daily-end tinted ${look === "lights" ? "night" : ""}`} style={{ "--lit": lit / 7 } as CSSProperties}>
      {look === "lights" ? (
        <>
          <div className="scene" aria-hidden="true">{cover && <img src={coverPicture(cover, 1280)} alt="" loading="lazy" decoding="async" />}</div>
          <div className="daily-shade" />
          <Lights week={week} fresh={fresh} />
        </>
      ) : <Leaf day={counted ? daysBefore(today, -1) : today} cover={cover} tomorrow={counted} tearing={fresh ? today : undefined}>{left}</Leaf>}

      <div className="daily-run">
        <h2 id="titulo-da-sequencia" className="daily-count">
          <span className="sr-only">{after.days}</span>
          <span className="daily-roll title" aria-hidden="true"><b key={days} data-fresh={fresh ? "" : undefined}>{days}</b></span>
          <strong className="title">{streakWords(after).title}</strong>
        </h2>
        {look === "leaf" && <Leaves week={week} fresh={fresh} />}
        <p className="daily-text">
          {streakWords(after).text}
          {token && " Sua sequência está guardada neste aparelho, e vai junto se você criar uma conta."}
        </p>
      </div>

      <ul className="daily-gains">
        {daily?.doubled && xp > 0 && <li data-gold=""><Icon name="star" className="h-6 w-6" /><span><strong>{xp} XP</strong> Pagou {DAILY.times === 2 ? "em dobro" : `${DAILY.times} vezes`} por ser o desafio.</span></li>}
        <li><Icon name="shield" className="h-6 w-6" /><span>{shieldWords(after)}</span></li>
        {look === "lights" && <li>{left}</li>}
      </ul>
    </section>
  );
}
