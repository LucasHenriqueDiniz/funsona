import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { QuizTally } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { savePlay } from "@/lib/last-play";
import { placeOf } from "@/lib/quiz-look";
import { toTop } from "@/lib/scroll";
import { Place, type PlayProps } from "../QuizPlay";
import QuizResultScreen from "../QuizResultScreen";
import ExitDialog, { isAsking } from "./ExitDialog";
import { questionsOf, type Answers, type GameResult, type Question } from "./quiz-content";
import { useComeBack, useSavedPlay } from "./use-saved-play";
import { shareOf, useTally } from "./use-tally";
import "@/styles/games.css";

/** How long the votes stay on screen before the next duel. The button skips it. */
const SHOW_VOTES_MS = 2600;

const people = (n: number) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "pessoa" : "pessoas"}`;

/** How much of the screen a side gets: its votes, and never so little that its name does not fit. */
const roomOf = (share: number) => Math.min(76, Math.max(24, share));

interface Vote {
  duel: Question;
  mine: string;
  /** How much of everybody went with each side. Null while nobody else has voted. */
  shares: Record<string, number> | null;
}

/** What the votes say about the person: how often they went with the crowd, and the choice fewest people made. */
export function duelResult(votes: Vote[]): GameResult {
  const counted = votes.filter((vote) => vote.shares);
  const withMost = counted.filter(({ mine, shares }) => shares![mine] >= 50).length;
  const value = `${withMost}/${counted.length}`;
  if (counted.length === 0) {
    return { type: "game", value, name: "Seus votos", title: "Primeiros votos", description: "Você é uma das primeiras pessoas a votar aqui. Volte outro dia para ver o que a maioria escolheu." };
  }
  const part = withMost / counted.length;
  const title = part === 1 ? "Igual a todo mundo" : part >= 0.6 ? "Com a maioria" : part > 0.35 ? "Um pé em cada lado" : "Do contra";
  const rarest = counted.reduce((least, vote) => (vote.shares![vote.mine] < least.shares![least.mine] ? vote : least));
  const label = rarest.duel.options.find(({ id }) => id === rarest.mine)?.label;
  return {
    type: "game",
    value,
    name: "Seus votos",
    title,
    score: { value, label: "com a maioria" },
    description: `Em ${withMost} de ${counted.length} duelos, você escolheu o mesmo que a maioria. ${rarest.shares![rarest.mine] < 50 ? `Sua escolha mais rara foi ${label}: só ${rarest.shares![rarest.mine]}% foram com você.` : ""}`,
  };
}

/** `counted` says that the tally already has these answers. */
function votesOf(duels: Question[], answers: Answers, tally: QuizTally | null, counted = false): Vote[] {
  return duels.map((duel) => ({ duel, mine: answers[duel.id], shares: shareOf(tally, duel.id, duel.options.map(({ id }) => id), counted ? undefined : answers[duel.id])?.shares ?? null }));
}

/** Two things and one choice. The line between them moves to where everybody's votes are. */
export default function DuelPlay({ quiz, currentUserId, onLeave }: PlayProps) {
  const rehearsal = Boolean(onLeave);
  const duels = useMemo(() => questionsOf(quiz).filter(({ options }) => options.length >= 2), [quiz]);
  const tally = useTally(quiz.slug, rehearsal);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [done, setDone] = useState(false);
  // Back from the login: the votes were saved before this page asked for the tally.
  const [counted, setCounted] = useState(false);
  const isLast = current === duels.length - 1;
  const { saved, save, again, alreadySaved } = useSavedPlay(quiz.id, { at: current, nearEnd: isLast, rehearsal });
  useComeBack<Answers>(quiz.slug, rehearsal, (kept) => {
    alreadySaved();
    setAnswers(kept);
    setCounted(true);
    setDone(true);
  });
  const titleRef = useRef<HTMLHeadingElement>(null);

  const duel = duels[current];
  const sides = duel?.options.slice(0, 2) ?? [];
  const mine = duel && answers[duel.id];
  const votes = mine ? shareOf(tally, duel.id, sides.map(({ id }) => id), mine) : null;

  const pick = (id: string) => {
    if (!mine) setAnswers((before) => ({ ...before, [duel.id]: id }));
  };
  const next = useCallback(() => setCurrent((index) => index + 1), []);

  // With motion allowed, the next duel comes by itself. The last one waits: the result is asked for.
  const [waits, setWaits] = useState(false);
  useEffect(() => {
    if (!mine || isLast || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setWaits(false);
    setWaits(true);
    const timer = setTimeout(next, SHOW_VOTES_MS);
    return () => clearTimeout(timer);
  }, [mine, isLast, next]);

  useEffect(() => {
    if (current === 0 && !done) return;
    titleRef.current?.focus({ preventScroll: true });
    if (done && !window.location.hash) toTop(titleRef.current);
  }, [current, done]);

  useEffect(() => {
    if (done || !duel) return;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || isAsking()) return;
      const side = { ArrowLeft: 0, ArrowUp: 0, a: 0, "1": 0, ArrowRight: 1, ArrowDown: 1, b: 1, "2": 1 }[event.key];
      if (side !== undefined && sides[side]) {
        event.preventDefault();
        pick(sides[side].id);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // The pictures of the next duel come while this one is on screen.
  useEffect(() => {
    for (const { imageUrl } of duels[current + 1]?.options ?? []) if (imageUrl) new window.Image().src = imageUrl;
  }, [duels, current]);

  if (!duel) return null;

  if (done) {
    const all = votesOf(duels, answers, tally, counted);
    const result = duelResult(all);
    return (
      <QuizResultScreen
        quiz={quiz}
        result={result}
        saved={saved}
        titleRef={titleRef}
        currentUserId={currentUserId}
        onLeave={onLeave}
        onRestart={() => {
          again();
          setAnswers({});
          setCounted(false);
          setCurrent(0);
          setDone(false);
        }}
      >
        <section aria-labelledby="votos" className="lg:col-span-2">
          <h2 id="votos" className="title text-[clamp(2.4rem,7vw,3.4rem)]">O que todo mundo escolheu</h2>
          <ol className="mt-5 grid gap-3 lg:grid-cols-2">
            {all.map((vote) => <DuelBar key={vote.duel.id} {...vote} />)}
          </ol>
        </section>
      </QuizResultScreen>
    );
  }

  function finish() {
    const all = votesOf(duels, answers, tally);
    const result = duelResult(all);
    save({ result_type: "PERSONALITY_TALLY", result_value: result.value, answers });
    if (!rehearsal) savePlay(quiz.slug, { answers, title: result.title, game: answers });
    setDone(true);
  }

  return (
    <div className="duel stage night tinted" data-voted={mine ? "" : undefined}>
      <Place cover={placeOf(quiz)} at={0.5} up={0.5} lit={0.7} />
      <div className="stage-top duel-top">
        <ExitDialog href={`/quiz/${quiz.slug}`} answered={Object.keys(answers).length} onLeave={onLeave} />
        <h1 className="stage-title max-sm:sr-only">{quiz.title}</h1>
      </div>

      <h2 ref={titleRef} tabIndex={-1} className={duel.title ? "duel-ask title" : "sr-only"}>{duel.title || `${sides[0].label} ou ${sides[1].label}?`}</h2>

      <div key={duel.id} className="duel-sides" style={{ "--split": votes ? roomOf(votes.shares[sides[0].id]) : 50 } as CSSProperties}>
        {sides.map((side, i) => (
          <button
            key={side.id}
            type="button"
            className="duel-side"
            data-plain={side.imageUrl ? undefined : ""}
            aria-pressed={mine === side.id}
            aria-disabled={mine ? true : undefined}
            onClick={() => pick(side.id)}
            style={{ "--share": votes ? roomOf(votes.shares[side.id]) : 50, "--turn": i } as CSSProperties}
          >
            {side.imageUrl && <img src={side.imageUrl} alt="" />}
            <span className="duel-words">
              {mine && votes && <span className="duel-share title"><Count to={votes.shares[side.id]} />%</span>}
              <span className="duel-name title">{side.label}</span>
              {mine === side.id && <span className="duel-mine"><Icon name="check" className="h-5 w-5" />Seu voto</span>}
            </span>
          </button>
        ))}
        <span className="duel-or title" aria-hidden="true">ou</span>
      </div>

      <div className="duel-bar">
        <div className="question-steps" role="progressbar" aria-label="Progresso do quiz" aria-valuemin={1} aria-valuemax={duels.length} aria-valuenow={current + 1}>
          {duels.map((item, i) => <span key={item.id} data-done={i < current || (i === current && mine) ? "" : undefined} />)}
        </div>
        <div className="duel-next">
          <p role="status">{!mine ? <span className="duel-hint">Escolha um lado</span> : votes ? `${people(votes.votes)} já votaram` : "Você é a primeira pessoa a votar aqui"}</p>
          {mine && (isLast
            ? <button type="button" onClick={finish} className="btn btn-play h-14 px-8 text-xl">Ver resultado</button>
            : <button type="button" onClick={next} className="btn btn-quiet duel-go h-14 px-8 text-xl" data-waits={waits ? "" : undefined} style={{ "--wait": `${SHOW_VOTES_MS}ms` } as CSSProperties}>Próximo<Icon name="next" /></button>)}
        </div>
      </div>
    </div>
  );
}

/** A number that climbs to its place. */
function Count({ to }: { to: number }) {
  const [n, setN] = useState(() => (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? to : 0));
  useEffect(() => {
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, (now - start) / 700);
      setN(Math.round(to * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{n}</>;
}

/** One duel after the end: both sides, and how the votes split. */
function DuelBar({ duel, mine, shares }: Vote) {
  return (
    <li className="duel-row">
      {duel.title && <p className="duel-row-ask">{duel.title}</p>}
      <div className="duel-row-sides">
        {duel.options.slice(0, 2).map((side) => (
          <div key={side.id} data-mine={side.id === mine ? "" : undefined}>
            {side.imageUrl && <img src={side.imageUrl} alt="" loading="lazy" />}
            <p><span className="title">{side.label}</span>{shares && <b>{shares[side.id]}%</b>}{side.id === mine && <span className="duel-row-mine"><Icon name="check" className="h-4 w-4" />Você</span>}</p>
          </div>
        ))}
      </div>
      {shares && <div className="duel-row-bar" aria-hidden="true">{duel.options.slice(0, 2).map(({ id }) => <i key={id} data-mine={id === mine ? "" : undefined} style={{ flexGrow: shares[id] || 1 }} />)}</div>}
    </li>
  );
}
