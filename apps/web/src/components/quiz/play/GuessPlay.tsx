import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { GUESS, guessPoints } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { DAILY_PATH } from "@/lib/daily";
import { savePlay } from "@/lib/last-play";
import { placeOf } from "@/lib/quiz-look";
import { toTop } from "@/lib/scroll";
import type { PlayProps } from "../QuizPlay";
import QuizResultScreen from "../QuizResultScreen";
import ExitDialog, { isAsking } from "./ExitDialog";
import { Place } from "./Place";
import Hidden from "./Hidden";
import { questionsOf, type GameResult, type Question } from "./quiz-content";
import { useComeBack, useSavedPlay } from "./use-saved-play";
import "@/styles/games.css";
import { say } from "@/lib/say";

/** How long the open picture stays before the next one. The button skips it. */
const SHOW_ANSWER_MS = 2200;
const LETTERS = "ABCDEFGH";

interface Guess {
  picked: string;
  right: boolean;
  points: number;
  seconds: number;
}

/** The answers in an order that does not give away the first one, which is where the editor keeps the right one. It is
 *  the same order every time, so a reload does not help. */
function mixed(question: Question): Question {
  const weight = (id: string) => [...`${id}${question.id}`].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261) % 9973;
  return { ...question, options: [...question.options].sort((a, b) => weight(a.id) - weight(b.id)) };
}

export function guessResult(guesses: Guess[]): GameResult {
  const points = guesses.reduce((sum, guess) => sum + guess.points, 0);
  const right = guesses.filter((guess) => guess.right).length;
  const part = points / (guesses.length * GUESS.most || 1);
  const title = part >= 0.8 ? say("Olho de águia") : part >= 0.55 ? say("Bom de olho") : part >= 0.25 ? say("Quase enxergou") : say("Vista embaçada");
  return {
    type: "game",
    value: `${right}/${guesses.length}`,
    name: say("Quiz concluído"),
    title,
    score: { value: String(points), label: say("de {0} pontos", guesses.length * GUESS.most) },
    description: say("Você acertou {0} de {1} imagens. Quanto mais cedo a resposta, mais ela vale.", right, guesses.length),
  };
}

/** A picture that shows itself little by little, and four answers. The sooner, the more points. */
export default function GuessPlay({ quiz, currentUserId, onLeave, daily }: PlayProps) {
  const rehearsal = Boolean(onLeave);
  const pictures = useMemo(() => questionsOf(quiz).filter(({ imageUrl }) => imageUrl).map(mixed), [quiz]);
  const effect = quiz.content.reveal ?? "tiles";
  const [current, setCurrent] = useState(0);
  const [guesses, setGuesses] = useState<Record<string, Guess>>({});
  const [done, setDone] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [ready, setReady] = useState(false);
  const isLast = current === pictures.length - 1;
  const { saved, save, again, alreadySaved } = useSavedPlay(quiz.id, { at: current, nearEnd: isLast, rehearsal });
  useComeBack<Record<string, Guess>>(quiz.slug, rehearsal, (kept) => {
    alreadySaved();
    setGuesses(kept);
    setDone(true);
  });
  const titleRef = useRef<HTMLHeadingElement>(null);

  const picture = pictures[current];
  const guess = picture && guesses[picture.id];
  const shown = guess ? 1 : Math.min(1, seconds / GUESS.seconds);

  // The clock starts when the picture is there, and stops while the page is hidden or the way out is being asked.
  useEffect(() => {
    if (!ready || guess || done) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const stopped = document.hidden || isAsking();
      if (!stopped) setSeconds((before) => Math.min(GUESS.seconds, before + (now - last) / 1000));
      last = now;
    }, 100);
    return () => clearInterval(timer);
  }, [ready, guess, done, current]);

  function next() {
    setSeconds(0);
    setReady(false);
    setCurrent((index) => index + 1);
  }
  const [waits, setWaits] = useState(false);
  useEffect(() => {
    if (!guess || isLast || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setWaits(false);
    setWaits(true);
    const timer = setTimeout(next, SHOW_ANSWER_MS);
    return () => clearTimeout(timer);
  }, [guess, isLast]);

  useEffect(() => {
    if (current === 0 && !done) return;
    titleRef.current?.focus({ preventScroll: true });
    if (done && !window.location.hash) toTop(titleRef.current);
  }, [current, done]);

  useEffect(() => {
    const src = pictures[current + 1]?.imageUrl;
    if (src) new window.Image().src = src;
  }, [pictures, current]);

  function pick(id: string) {
    if (guess) return;
    const right = Boolean(picture.options.find((option) => option.id === id)?.right);
    setGuesses((before) => ({ ...before, [picture.id]: { picked: id, right, seconds, points: right ? guessPoints(seconds) : 0 } }));
  }
  useEffect(() => {
    if (done || !picture) return;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || isAsking()) return;
      const index = /^[a-h]$/i.test(event.key) ? event.key.toLowerCase().charCodeAt(0) - 97 : Number(event.key) - 1;
      if (picture.options[index]) pick(picture.options[index].id);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  if (!picture?.imageUrl) return null;
  const all = pictures.map(({ id }) => guesses[id]).filter(Boolean);

  if (done) {
    return (
      <QuizResultScreen
        quiz={quiz}
        result={guessResult(all)}
        saved={saved}
        titleRef={titleRef}
        currentUserId={currentUserId}
        onLeave={onLeave}
        daily={daily}
        onRestart={() => {
          again();
          setGuesses({});
          setSeconds(0);
          setReady(false);
          setCurrent(0);
          setDone(false);
        }}
      >
        <section aria-labelledby="imagens" className="lg:col-span-2">
          <h2 id="imagens" className="title text-[clamp(2.4rem,7vw,3.4rem)]">{say("As imagens")}</h2>
          <ol className="guess-list">
            {pictures.map((item) => {
              const mine = guesses[item.id];
              if (!mine) return null;
              const right = item.options.find((option) => option.right);
              return (
                <li key={item.id} data-right={mine.right ? "" : undefined}>
                  <img src={item.imageUrl} alt="" loading="lazy" />
                  <p className="title text-[1.7rem]">{right?.label}</p>
                  <p className="guess-how">
                    <Icon name={mine.right ? "check" : "close"} className="h-5 w-5 shrink-0" />
                    {mine.right ? say("{0} pontos, em {1} s", mine.points, Math.max(1, Math.round(mine.seconds))) : say("Você disse {0}", item.options.find(({ id }) => id === mine.picked)?.label)}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      </QuizResultScreen>
    );
  }

  function finish() {
    const result = guessResult(all);
    save({ result_type: "TRIVIA_SUM", result_value: result.value, answers: Object.fromEntries(pictures.map(({ id }) => [id, guesses[id].picked])) }, result);
    if (!rehearsal) savePlay(quiz.slug, { answers: {}, title: result.title, game: guesses });
    setDone(true);
  }

  const worth = guess ? guess.points : guessPoints(seconds);
  const right = picture.options.find((option) => option.right);
  return (
    <div className="guess stage night tinted">
      <Place cover={placeOf(quiz)} at={0.5} up={0.5} lit={shown} />
      <div className="stage-shade" />
      <div className="stage-top">
        <ExitDialog href={daily ? DAILY_PATH : `/quiz/${quiz.slug}`} answered={all.length} onLeave={onLeave} />
        <h1 className="stage-title max-sm:sr-only">{quiz.title}</h1>
      </div>

      <div className="guess-play">
        <div className="guess-picture">
          <Hidden key={picture.id} id={picture.id} src={picture.imageUrl} effect={effect} shown={shown} alt={guess ? right?.label ?? "" : say("Imagem escondida")} onLoad={() => setReady(true)} />
        </div>

        <div className="guess-side">
          <div className="guess-worth" data-spent={guess ? "" : undefined}>
            <p><span className="title">{worth}</span> {guess ? say("pontos") : say("pontos agora")}</p>
            <span className="guess-clock" aria-hidden="true"><i style={{ "--left": 1 - Math.min(1, seconds / GUESS.seconds) } as CSSProperties} /></span>
          </div>
          <div>
            <p className="font-bold text-[var(--tint-strong)]">{say("Imagem")} {current + 1} {say("de")} {pictures.length}</p>
            <h2 key={picture.id} ref={titleRef} tabIndex={-1} className="title guess-ask">{picture.title || say("O que é isto?")}</h2>
          </div>
          <div className="choices guess-choices">
            {picture.options.map((option, i) => (
              <button
                key={option.id}
                type="button"
                className="choice"
                aria-disabled={guess ? true : undefined}
                aria-pressed={guess?.picked === option.id}
                data-answer={guess ? (option.right ? "right" : option.id === guess.picked ? "wrong" : "other") : undefined}
                onClick={() => pick(option.id)}
              >
                <span className="choice-letter" aria-hidden="true">{guess && option.right ? <Icon name="check" className="h-6 w-6" /> : guess?.picked === option.id ? <Icon name="close" className="h-6 w-6" /> : LETTERS[i]}</span>
                <span className="choice-label">{option.label}</span>
              </button>
            ))}
          </div>
          <div className="guess-next">
            <p role="status">{guess ? (guess.right ? say("Acertou!") : say("Era {0}.", right?.label)) : shown >= 1 ? say("Sem pressa: agora vale {0}.", GUESS.least) : ""}</p>
            {guess && (isLast
              ? <button type="button" onClick={finish} className="btn btn-play h-14 px-8 text-xl">{say("Ver resultado")}</button>
              : <button type="button" onClick={next} className="btn btn-quiet duel-go h-14 px-8 text-xl" data-waits={waits ? "" : undefined} style={{ "--wait": `${SHOW_ANSWER_MS}ms` } as CSSProperties}>{say("Próxima")}<Icon name="next" /></button>)}
          </div>
        </div>
      </div>
    </div>
  );
}
