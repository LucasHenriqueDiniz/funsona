import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { QuizTally } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { savePlay } from "@/lib/last-play";
import { placeOf } from "@/lib/quiz-look";
import { toTop } from "@/lib/scroll";
import { keepVotes, votesIn } from "@/lib/votes";
import type { PlayProps } from "../QuizPlay";
import QuizResultScreen from "../QuizResultScreen";
import ExitDialog, { isAsking } from "./ExitDialog";
import { bareStage, Place } from "./Place";
import { askOf, pollResult, votedOn, votedOnAll, voters, type Voted } from "./poll";
import { pollCard } from "./poll-card";
import PollTotals from "./PollTotals";
import { questionsOf, type Answers, type Question } from "./quiz-content";
import { useComeBack, useSavedPlay } from "./use-saved-play";
import { useTally } from "./use-tally";
import "@/styles/games.css";
import { say } from "@/lib/say";

/** How long the votes stay on screen before the next question, and how much more for each option over two. The button skips it. */
const SHOW_VOTES_MS = 2600;
const SHOW_OPTION_MS = 350;
/** Longer than this, the name of a side does not fit the narrow half of the screen. */
const SIDE_LETTERS = 32;
/** The most options that show as large pictures: more go in a list, with small ones. */
const LARGE_PICTURES = 4;

/** Nobody votes while the author tries the poll. */
const NO_VOTES: QuizTally = {};

/** How much of the screen a side gets: its votes, and never so little that its name does not fit. */
const roomOf = (share: number) => Math.min(76, Math.max(24, share));

const isSplit = ({ options }: Question) => options.length === 2 && options.every(({ label }) => label.length <= SIDE_LETTERS);

/** A poll: each vote shows at once what everybody chose. Two options split the screen, and more are a list. */
export default function PollPlay({ quiz, currentUserId, onLeave }: PlayProps) {
  const rehearsal = Boolean(onLeave);
  const questions = useMemo(() => questionsOf(quiz).filter(({ options }) => options.length >= 2), [quiz]);
  const loaded = useTally(quiz.slug, rehearsal);
  const tally = rehearsal ? NO_VOTES : loaded;
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  // What was voted before this page asked for the tally, which has it already.
  const [before, setBefore] = useState<Answers>({});
  const [done, setDone] = useState(false);
  const following = questions.findIndex(({ id }, i) => i > current && !answers[id]);
  const isLast = following === -1;
  const { saved, save, again, alreadySaved, nothingToSave } = useSavedPlay(quiz.id, { at: current, nearEnd: isLast, rehearsal });

  // A person votes once. Whoever comes back sees the totals, or votes on what the author added since then.
  useEffect(() => {
    if (rehearsal) return;
    const kept = votesIn(quiz.id);
    const known = Object.fromEntries(questions.filter(({ id, options }) => options.some((option) => option.id === kept[id])).map(({ id }) => [id, kept[id]]));
    const first = questions.findIndex(({ id }) => !known[id]);
    if (Object.keys(known).length === 0) return;
    setAnswers(known);
    setBefore(known);
    if (first === -1) {
      nothingToSave();
      setDone(true);
    } else setCurrent(first);
  }, [quiz.id, questions, rehearsal, nothingToSave]);
  useComeBack<Answers>(quiz.slug, rehearsal, (kept) => {
    alreadySaved();
    setAnswers(kept);
    setBefore(kept);
    setDone(true);
  });

  const titleRef = useRef<HTMLHeadingElement>(null);
  const question = questions[current];
  const mine = question && answers[question.id];

  function pick(id: string, byKeyboard: boolean) {
    if (mine) return;
    setHurries(!byKeyboard);
    const all = { ...answers, [question.id]: id };
    setAnswers(all);
    if (!isLast) return;
    // Saved with the last vote, and not with the button: many people see the percentages and leave.
    const result = pollResult(quiz.title, votedOnAll(questions, tally, all, before));
    save({ result_type: "PERSONALITY_TALLY", result_value: result.value, answers: Object.fromEntries(Object.entries(all).filter(([asked]) => !(asked in before))) }, result);
    if (rehearsal) return;
    keepVotes(quiz.id, all);
    savePlay(quiz.slug, { answers: all, title: "", game: all });
  }
  const next = useCallback(() => setCurrent(following), [following]);

  // After a tap, and with motion allowed, the next question comes by itself. Who votes by the keyboard may be listening to the
  // votes, and the last question waits: the totals are asked for.
  const [hurries, setHurries] = useState(false);
  const [waits, setWaits] = useState(false);
  const wait = SHOW_VOTES_MS + SHOW_OPTION_MS * Math.max(0, (question?.options.length ?? 2) - 2);
  useEffect(() => {
    if (!mine || !hurries || isLast || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setWaits(false);
    setWaits(true);
    const timer = setTimeout(next, wait);
    return () => clearTimeout(timer);
  }, [mine, hurries, isLast, next, wait]);

  const shown = useRef(0);
  useEffect(() => {
    if (current === shown.current && !done) return;
    shown.current = current;
    titleRef.current?.focus({ preventScroll: true });
    if (!window.location.hash) toTop(titleRef.current);
  }, [current, done]);

  useEffect(() => {
    if (done || !question) return;
    const { options } = question;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || isAsking()) return;
      const arrow = options.length === 2 ? { ArrowLeft: 0, ArrowUp: 0, ArrowRight: 1, ArrowDown: 1 }[event.key] : undefined;
      const chosen = options[arrow ?? "123456".indexOf(event.key)];
      if (!chosen) return;
      event.preventDefault();
      pick(chosen.id, true);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // The pictures of the next question come while this one is on screen.
  useEffect(() => {
    for (const { imageUrl } of questions[following]?.options ?? []) if (imageUrl) new window.Image().src = imageUrl;
  }, [questions, following]);

  if (!question) return null;

  if (done) {
    const all = votedOnAll(questions, tally, answers, before);
    return (
      <QuizResultScreen
        quiz={quiz}
        result={pollResult(quiz.title, all)}
        saved={saved}
        titleRef={titleRef}
        currentUserId={currentUserId}
        onLeave={onLeave}
        card={pollCard(quiz, all)}
        onRestart={() => {
          again();
          setAnswers({});
          setCurrent(0);
          setDone(false);
        }}
      >
        <PollTotals all={all} className="lg:col-span-2" />
      </QuizResultScreen>
    );
  }

  const voted = votedOn(question, tally, mine, question.id in before);
  const place = { question, voted, mine, onPick: pick };
  const foot = (
    <div className="duel-next">
      <p role="status">
        {!mine ? <span className="duel-hint">{say("Escolha")} {isSplit(question) ? say("um lado") : say("uma opção")}</span>
          : !voted.count ? say("Voto anotado")
            : voted.count.total > 1 ? say("{0} já votaram", voters(voted.count.total)) : say("Você é a primeira pessoa a votar aqui")}
      </p>
      {!mine && <p className="stage-keys" aria-hidden="true">{question.options.map(({ id }, i) => <kbd key={id}>{i + 1}</kbd>)} {say("votam pelo teclado")}</p>}
      {mine && (isLast
        ? <button type="button" onClick={() => setDone(true)} className="btn btn-play h-14 px-8 text-xl">{say("Ver o total")}</button>
        : <button type="button" onClick={next} className="btn btn-quiet duel-go h-14 px-8 text-xl" data-waits={waits ? "" : undefined} style={{ "--wait": `${wait}ms` } as CSSProperties}>{say("Próxima")}<Icon name="next" /></button>)}
    </div>
  );
  const steps = questions.length > 1 && (
    <div className="question-steps" role="progressbar" aria-label={say("Progresso da enquete")} aria-valuemin={1} aria-valuemax={questions.length} aria-valuenow={current + 1}>
      {questions.map(({ id }) => <span key={id} data-done={answers[id] ? "" : undefined} />)}
    </div>
  );
  const top = (
    <>
      {/* After the last vote there is nothing left to lose. */}
      <ExitDialog href={`/quiz/${quiz.slug}`} answered={mine && isLast ? 0 : Object.keys(answers).length} onLeave={onLeave} />
      <h1 className="stage-title max-sm:sr-only">{quiz.title}</h1>
    </>
  );

  if (isSplit(question)) {
    return (
      <div className="duel stage night tinted" data-voted={mine ? "" : undefined}>
        <Place cover={placeOf(quiz)} at={0.5} up={0.5} lit={0.7} />
        <div className="stage-top duel-top">{top}</div>
        <h2 ref={titleRef} tabIndex={-1} className={question.title ? "duel-ask title" : "sr-only"}>{askOf(question)}</h2>
        <Sides key={question.id} {...place} />
        <div className="duel-bar">{steps}{foot}</div>
      </div>
    );
  }

  return (
    <div className="stage night tinted" {...bareStage(placeOf(quiz), questions.map(askOf))}>
      <Place cover={placeOf(quiz)} at={0.5} up={0.5} lit={0.7} />
      <div className="stage-shade" />
      <div className="stage-top">{top}</div>
      <div className="stage-talk ballot">
        <div className="speech question">
          <p className="speech-name">{questions.length > 1 ? say("Pergunta {0} de {1}", current + 1, questions.length) : say("Enquete")}</p>
          <h2 ref={titleRef} tabIndex={-1} className="question-text">{askOf(question)}</h2>
          {steps}
        </div>
        <Ballot key={question.id} {...place} />
        <div className="ballot-foot">{foot}</div>
      </div>
    </div>
  );
}

interface AskedProps {
  question: Question;
  voted: Voted;
  mine: string | undefined;
  onPick: (id: string, byKeyboard: boolean) => void;
}

/** Two options and the whole screen. The line between them moves to where everybody's votes are. */
function Sides({ question: { options }, voted: { count }, mine, onPick }: AskedProps) {
  const shares = mine && count ? count.shares : null;
  return (
    <div className="duel-sides" style={{ "--split": shares ? roomOf(shares[options[0].id]) : 50 } as CSSProperties}>
      {options.map((side, i) => (
        <button
          key={side.id}
          type="button"
          className="duel-side"
          data-plain={side.imageUrl ? undefined : ""}
          aria-pressed={mine === side.id}
          aria-disabled={mine ? true : undefined}
          onClick={({ detail }) => onPick(side.id, detail === 0)}
          style={{ "--share": shares ? roomOf(shares[side.id]) : 50, "--turn": i } as CSSProperties}
        >
          {side.imageUrl && <img src={side.imageUrl} alt="" />}
          <span className="duel-words">
            {shares && <span className="duel-share title"><Count to={shares[side.id]} />%</span>}
            <span className="duel-name title">{side.label}</span>
            {mine === side.id && <span className="duel-mine"><Icon name="check" className="h-5 w-5" />{say("Seu voto")}</span>}
          </span>
        </button>
      ))}
      <span className="duel-or title" aria-hidden="true">{say("ou")}</span>
    </div>
  );
}

/** Three options or more. The votes fill each one from inside, and what shows after the vote has its place from the start. */
function Ballot({ question: { options }, voted: { count }, mine, onPick }: AskedProps) {
  const shares = mine && count ? count.shares : null;
  const large = options.length <= LARGE_PICTURES && options.every(({ imageUrl }) => imageUrl);
  return (
    <div className={`choices ${large ? "choices-pictures" : ""}`}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={`choice vote ${large ? "choice-picture" : ""}`}
          aria-pressed={mine === option.id}
          aria-disabled={mine ? true : undefined}
          data-shown={shares ? "" : undefined}
          onClick={({ detail }) => onPick(option.id, detail === 0)}
          style={{ "--share": shares?.[option.id] ?? 0 } as CSSProperties}
        >
          {option.imageUrl && <img src={option.imageUrl} alt="" />}
          <span className="vote-words">
            <span className="choice-label">{option.label}</span>
            <span className="vote-mine"><Icon name="check" className="h-6 w-6" /><span className="sr-only">{say("Seu voto")}</span></span>
            <span className="vote-share title">{shares ? <Count to={shares[option.id]} /> : 0}%</span>
          </span>
          <i className="vote-bar" />
        </button>
      ))}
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
