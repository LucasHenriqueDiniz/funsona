import { useId, type CSSProperties, type ReactNode } from "react";
import { daysBefore, type DailyChallenge } from "@funsona/shared";
import Unsaved from "@/components/quiz/Unsaved";
import Icon from "@/components/ui/Icon";
import { DAILY_PATH, DAILY_PLAY, longDay, shieldWords, streakWords, type DailyLook, type DoneToday } from "@/lib/daily";
import { coverPicture, medalPicture } from "@/lib/picture";
import { hueOf, placeOf } from "@/lib/quiz-look";
import { useDaily, type Daily } from "@/lib/use-daily";
import Countdown from "./Countdown";
import Leaf from "./Leaf";
import { Leaves, Lights } from "./Week";
import "@/styles/daily.css";

interface DailyCardProps {
  look: DailyLook;
  /** What to do with the result, on the page of the challenge, where the card takes the whole screen. The home page has none, and does
   *  not carry the code that draws the picture. */
  share?: (daily: Daily & { done: DoneToday }) => ReactNode;
  initial?: DailyChallenge;
}

/** The challenge of today and the days in a row: what to play, how long is left, and what comes after it is played. It is drawn in the
 *  browser on the home page, whose HTML stays as it was. */
export default function DailyCard({ look, share, initial }: DailyCardProps) {
  const daily = useDaily(initial);
  if (daily === undefined) return <Waiting look={look} />;
  if (!daily) return null;
  return <Card daily={daily} look={look} share={share} />;
}

const Waiting = ({ look }: { look: DailyLook }) => <div className={`daily-room daily-room-${look}`} role="status" aria-label="Carregando o desafio do dia"><span className="bone block h-full !rounded-[1.75rem]" /></div>;

/** The place of the card is the same for a title of 30 letters and for one of 76. */
const sizeOf = (title: string) => (title.length > 58 ? "long" : title.length > 38 ? "medium" : "short");

function Card({ daily, look, share }: { daily: Daily } & Pick<DailyCardProps, "look" | "share">) {
  const { challenge, streak, done, ends } = daily;
  const { quiz, day, left_ms } = challenge;
  const page = Boolean(share);
  const id = useId();
  const cover = placeOf(quiz);
  const lights = look === "lights";
  const lit = streak.week.filter(({ state }) => state === "played" || state === "shield").length;
  const [Name, Title] = page ? (["h1", "h2"] as const) : (["h2", "h3"] as const);
  const words = streakWords(streak);
  const left = <Countdown words={done ? "Próximo desafio em" : "Acaba em"} ends={ends} left={left_ms} />;
  const said = done && (done.title ?? "Você já jogou o de hoje");

  return (
    <section
      className={`daily daily-${look} tinted night ${page ? "daily-page" : ""}`}
      data-done={done ? "" : undefined}
      aria-labelledby={id}
      style={{ "--hue": hueOf(quiz), "--lit": lit / 7 } as CSSProperties}
    >
      {lights && (
        <>
          <div className="scene scene-drift" aria-hidden="true">{cover && <img src={coverPicture(cover, 1280)} alt="" decoding="async" />}<div className="scene-dust" /></div>
          <div className="daily-shade" />
          <Lights week={streak.week} />
        </>
      )}

      <div className="daily-words">
        <div className="daily-name"><Name id={id}>Desafio do dia</Name>{lights || done ? <span>{longDay(day)}</span> : left}</div>
        {!lights && <Leaf day={done ? daysBefore(day, -1) : day} cover={cover} tomorrow={Boolean(done)}>{left}</Leaf>}
        {said ? (
          <div className="daily-result">
            {done.imageUrl ? <img src={medalPicture(done.imageUrl, 240)} alt="" width={96} height={96} /> : <i><Icon name="check" className="h-9 w-9" /></i>}
            <div>
              {done.title && <span>Hoje deu</span>}
              <Title className="title" data-size={sizeOf(said)}>{said}</Title>
              <span>{quiz.title}</span>
            </div>
          </div>
        ) : (
          <>
            <Title className="title daily-title" data-size={sizeOf(quiz.title)}>{quiz.title}</Title>
            <p className="facts daily-facts"><span>{quiz.questions} perguntas</span><span>{quiz.xp} XP, em dobro</span></p>
          </>
        )}
        <div className="daily-actions">
          {!done ? <a href={DAILY_PLAY} className="btn btn-play daily-go"><Icon name="play" className="h-6 w-6" />Jogar o desafio</a>
            : share ? share({ ...daily, done })
              : <a href={DAILY_PATH} className="btn btn-play daily-go"><Icon name="share" className="h-6 w-6" />Ver e compartilhar</a>}
          {lights && left}
        </div>
      </div>

      <div className="daily-run">
        <p className="daily-count">{streak.days > 0 && <b className="title">{streak.days}</b>}<strong className="title">{words.title}</strong></p>
        {!lights && <Leaves week={streak.week} />}
        {done?.unsaved ? <Unsaved quizId={quiz.id} what="day" fromTheStart /> : (
          <>
            <p className="daily-text">{words.text}</p>
            <p className="daily-shield"><Icon name="shield" className="h-5 w-5" />{shieldWords(streak)}</p>
          </>
        )}
      </div>
    </section>
  );
}
