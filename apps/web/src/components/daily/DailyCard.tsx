import { useId, type CSSProperties } from "react";
import { daysBefore, type DailyChallenge } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import ShareResult from "@/components/quiz/play/ShareResult";
import { DAILY_PATH, DAILY_PLAY, longDay, shieldWords, streakWords, type DailyLook } from "@/lib/daily";
import { coverPicture, medalPicture } from "@/lib/picture";
import { hueOf, placeOf } from "@/lib/quiz-look";
import { drawShareImage } from "@/lib/share-result";
import { useDaily, type Daily } from "@/lib/use-daily";
import Countdown from "./Countdown";
import { dailyCard, dailyMessage } from "./daily-image";
import Leaf from "./Leaf";
import { Leaves, Lights } from "./Week";
import "@/styles/daily.css";

interface DailyCardProps {
  look: DailyLook;
  /** The page of the challenge, where it takes the whole screen. */
  page?: boolean;
  initial?: DailyChallenge;
}

/** The challenge of today and the days in a row: what to play, how long is left, and what comes after it is played. It is drawn in the
 *  browser on the home page, whose HTML stays as it was. */
export default function DailyCard({ look, page = false, initial }: DailyCardProps) {
  const daily = useDaily(initial);
  if (daily === undefined) return <DailyWaiting />;
  if (!daily) return null;
  return <Card daily={daily} look={look} page={page} />;
}

export const DailyWaiting = () => <div className="daily-room" role="status" aria-label="Carregando o desafio do dia"><span className="bone block h-full !rounded-[1.75rem]" /></div>;

function Card({ daily, look, page }: { daily: Daily; look: DailyLook; page: boolean }) {
  const { challenge, streak, done, ends } = daily;
  const { quiz, day, left_ms } = challenge;
  const id = useId();
  const cover = placeOf(quiz);
  const lit = streak.week.filter(({ state }) => state === "played" || state === "shield").length;
  const [Name, Title] = page ? (["h1", "h2"] as const) : (["h2", "h3"] as const);
  const words = streakWords(streak);

  return (
    <section
      className={`daily daily-${look} tinted ${look === "lights" ? "night" : ""} ${page ? "daily-page" : ""}`}
      data-done={done ? "" : undefined}
      aria-labelledby={id}
      style={{ "--hue": hueOf(quiz), "--lit": lit / 7 } as CSSProperties}
    >
      {look === "lights" ? (
        <>
          <div className="scene scene-drift" aria-hidden="true">{cover && <img src={coverPicture(cover, 1280)} alt="" decoding="async" />}<div className="scene-dust" /></div>
          <div className="daily-shade" />
          <Lights week={streak.week} />
        </>
      ) : <Leaf day={done ? daysBefore(day, -1) : day} cover={cover} tomorrow={Boolean(done)} />}

      <div className="daily-words">
        <p className="daily-name"><Name id={id}>Desafio do dia</Name><span>{longDay(day)}</span></p>
        <Title className="title">{quiz.title}</Title>
        {done ? (
          <p className="daily-result">
            {done.imageUrl ? <img src={medalPicture(done.imageUrl, 240)} alt="" width={64} height={64} /> : <i><Icon name="check" className="h-7 w-7" /></i>}
            <span>{done.title ? <>Hoje deu <strong>{done.title}</strong></> : <strong>Você já jogou o de hoje</strong>}</span>
          </p>
        ) : (
          <p className="facts daily-facts"><span>{quiz.questions} perguntas</span><span>{quiz.xp} XP, em dobro</span></p>
        )}
        <div className="daily-actions">
          {!done ? <a href={DAILY_PLAY} className="btn btn-play daily-go"><Icon name="play" className="h-6 w-6" />Jogar o desafio</a>
            : !page ? <a href={DAILY_PATH} className="btn btn-play daily-go"><Icon name="share" className="h-6 w-6" />Ver e compartilhar</a>
              : <>
                <ShareResult key={done.title} {...dailyMessage(day, streak.days, done.title)} makeImage={() => drawShareImage(dailyCard({ quiz, day, week: streak.week, days: streak.days, look, title: done.title, imageUrl: done.imageUrl }))} />
                <a href="/explore" className="btn btn-quiet daily-more">Jogar outro quiz</a>
              </>}
          <Countdown words={done ? "Próximo em" : "Acaba em"} ends={ends} left={left_ms} />
        </div>
      </div>

      <div className="daily-run">
        <p className="daily-count">{streak.days > 0 && <b className="title">{streak.days}</b>}<strong className="title">{words.title}</strong></p>
        {look === "leaf" && <Leaves week={streak.week} />}
        <p className="daily-text">{words.text}</p>
        {(streak.days > 0 || page) && <p className="daily-shield" data-used={streak.shield ? undefined : ""}><Icon name="shield" className="h-5 w-5" />{shieldWords(streak)}</p>}
      </div>
    </section>
  );
}
