import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { apiFetch, getSessionToken } from "@/lib/auth-fetch";
import { readPlay, savePlay } from "@/lib/last-play";
import { medalPicture } from "@/lib/picture";
import { refreshRanking } from "@/lib/use-ranking";
import type { RankingClimb } from "@funsona/shared";
import { COMMENTS_ID } from "../use-comments";
import { outcomePictures, questionsOf, resultOf, type Answers, type Question, type QuizPayload, type QuizResult } from "./quiz-content";

/** How long the picked answer stays on screen before the next question. Long enough to see it, and to correct it. */
const SHOW_PICK_MS = 380;
const LEAVE_MS = 180;

/** Whether the end has a moment of its own before the result: only with somebody to show, and with motion allowed. */
const hasReveal = (quiz: QuizPayload, result: QuizResult) =>
  result.type === "outcome" && Boolean(result.imageUrl) && outcomePictures(quiz).length > 2 &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What the API answers to a saved result. The XP is 0 for a visitor and for a quiz played before. */
export interface SavedPlay {
  xp_gained: number;
  climb?: RankingClimb | null;
}

/** One quiz being played: the questions, the answers, the result and what is saved. The screens only draw it. */
export function useQuizPlay(quiz: QuizPayload) {
  const questions = useMemo(() => questionsOf(quiz), [quiz]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [leaving, setLeaving] = useState<"next" | "back" | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [saved, setSaved] = useState<SavedPlay | null>(null);
  // Between the last answer and the result.
  const [revealing, setRevealing] = useState(false);
  // The answer just given, for what reacts to it. Going back to an answered question is not one.
  const [given, setGiven] = useState({ id: 0, option: 0, from: 0 });
  const [fresh, setFresh] = useState(false);

  // One play, from the first question to the result. "Jogar Novamente" starts another, so an answer from the API
  // that arrives late knows it is not about the result on screen.
  const play = useRef({ sent: false });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The question or the result on screen: where the page scrolls to, and what a screen reader reads.
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);
  // Back from the login: the page goes to the comments, not to the top of the result.
  const returning = useRef(false);

  const question: Question | undefined = questions[current];
  const isLast = current === questions.length - 1;
  const picked = question ? answers[question.id] : undefined;

  const go = useCallback((direction: "next" | "back", wait = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setLeaving(direction);
      timer.current = setTimeout(() => {
        setCurrent((index) => index + (direction === "next" ? 1 : -1));
        setLeaving(null);
        setFresh(false);
      }, LEAVE_MS);
    }, wait);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Picking an answer goes on by itself, except at the last question, where the person asks for the result. */
  const pick = useCallback((optionId: string) => {
    if (!question || leaving) return;
    setAnswers((before) => ({ ...before, [question.id]: optionId }));
    const option = question.options.findIndex((item) => item.id === optionId);
    setFresh(true);
    setGiven((before) => ({ id: before.id + 1, option, from: question.options.length > 1 ? option / (question.options.length - 1) : 0.5 }));
    if (!isLast) go("next", SHOW_PICK_MS);
  }, [question, leaving, isLast, go]);

  const next = () => {
    if (picked && !isLast && !leaving) go("next");
  };
  const back = () => {
    if (current > 0 && !leaving) go("back");
  };

  // The letters on the answers work as keys. Not while the person writes, or with a dialog open.
  useEffect(() => {
    if (result) return;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if ((event.target as HTMLElement).closest?.("input, textarea, [role=dialog]")) return;
      if (document.querySelector("dialog[open]")) return;
      const index = /^[a-h]$/i.test(event.key) ? event.key.toLowerCase().charCodeAt(0) - 97 : Number(event.key) - 1;
      const option = question?.options[index];
      if (option) pick(option.id);
      // The arrows walk through what was already answered.
      if (event.key === "ArrowLeft" && current > 0 && !leaving) go("back");
      if (event.key === "ArrowRight" && picked && !isLast && !leaving) go("next");
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [question, pick, result, current, leaving, picked, isLast, go]);

  // Warm the browser cache for the current and next question's images so
  // navigating between questions doesn't show a blank/stale image while the
  // new one downloads.
  useEffect(() => {
    const toPreload = [questions[current], questions[current + 1]]
      .filter((q): q is Question => Boolean(q))
      .flatMap((q) => [q.imageUrl, ...q.options.map((o) => o.imageUrl)])
      .filter((src): src is string => Boolean(src));
    toPreload.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [current, questions]);

  // The picture of the result comes while the person looks at the last answer.
  useEffect(() => {
    if (!isLast || !picked) return;
    const next = resultOf(quiz, answers);
    if (next.type === "outcome" && next.imageUrl) new window.Image().src = medalPicture(next.imageUrl, 640);
  }, [isLast, picked, quiz, answers]);

  // Somebody who left the result to log in comes back to it, in front of the comments. It was saved when it first showed.
  useEffect(() => {
    if (window.location.hash !== `#${COMMENTS_ID}`) return;
    const last = readPlay(quiz.slug);
    if (!last || !questions.every((item) => last.answers[item.id])) return;
    play.current.sent = true;
    returning.current = true;
    setAnswers(last.answers);
    setResult(resultOf(quiz, last.answers));
  }, [quiz, questions]);

  useLayoutEffect(() => {
    // The page opens where the browser puts it.
    if (!opened.current) {
      opened.current = true;
      return;
    }
    if (returning.current) {
      returning.current = false;
      document.getElementById(COMMENTS_ID)?.scrollIntoView({ behavior: "instant" });
      return;
    }
    const card = cardRef.current;
    if (!card) return;
    const { top, bottom } = card.getBoundingClientRect();
    const header = parseFloat(getComputedStyle(card).scrollMarginTop);
    if (top < header || bottom > window.innerHeight) card.scrollIntoView({ behavior: "instant" });
    titleRef.current?.focus({ preventScroll: true });
  }, [current, result, revealing]);

  // Who is playing, asked while they read the last question: Clerk can take seconds to answer, or never do it, and
  // the save has to start before the person leaves the result.
  const auth = useRef<"optional" | "none">("optional");
  useEffect(() => {
    if (!isLast) return;
    void getSessionToken().then((token) => {
      auth.current = token ? "optional" : "none";
    });
  }, [isLast]);

  function finish() {
    const thisPlay = play.current;
    if (thisPlay.sent || !picked) return;
    thisPlay.sent = true;

    const quizResult = resultOf(quiz, answers);
    setResult(quizResult);
    setRevealing(hasReveal(quiz, quizResult));
    savePlay(quiz.slug, { answers, title: quizResult.title, imageUrl: quizResult.type === "outcome" ? quizResult.imageUrl : undefined });

    // The result does not wait for this. `keepalive` lets it finish if the person leaves the page, and if it
    // fails there is no XP badge and nothing else changes.
    // Auth is optional here on purpose: anonymous plays are still recorded, they just don't earn XP for anyone.
    void apiFetch<SavedPlay>(`/quizzes/${quiz.id}/results`, {
      method: "POST",
      keepalive: true,
      auth: auth.current,
      body: JSON.stringify({
        result_type: quizResult.type === "score" ? "TRIVIA_SUM" : "PERSONALITY_TALLY",
        result_value: quizResult.value,
      }),
    }).then(({ data }) => {
      if (!data) return;
      if (play.current === thisPlay) setSaved(data);
      if (data.xp_gained > 0) refreshRanking();
    });
  }

  function restart() {
    play.current = { sent: false };
    savePlay(quiz.slug, null);
    setGiven({ id: 0, option: 0, from: 0 });
    setRevealing(false);
    setCurrent(0);
    setAnswers({});
    setResult(null);
    setSaved(null);
  }

  const before = questions[current - 1];
  return {
    questions, question, current, isLast, picked, leaving, result, saved, given, fresh, revealing,
    endReveal: () => setRevealing(false),
    /** What the person answered to the question before this one. */
    said: before?.options.find((option) => option.id === answers[before.id])?.label,
    answered: Object.keys(answers).length,
    pick, next, back, finish, restart, cardRef, titleRef,
  };
}
