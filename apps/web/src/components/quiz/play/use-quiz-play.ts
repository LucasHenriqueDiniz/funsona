import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { readPlay, savePlay } from "@/lib/last-play";
import { medalPicture } from "@/lib/picture";
import { isAsking } from "./ExitDialog";
import { outcomePictures, questionsOf, resultOf, toKeep, type Answers, type Question, type QuizPayload, type QuizResult } from "./quiz-content";
import { comesBack, useSavedPlay } from "./use-saved-play";

/** How long the picked answer stays on screen before the next question. Long enough to see it, and to correct it. */
const SHOW_PICK_MS = 380;
const LEAVE_MS = 180;

/** Whether the end has a moment of its own before the result: only with somebody to show, and with motion allowed. */
const hasReveal = (quiz: QuizPayload, result: QuizResult) =>
  result.type === "outcome" && Boolean(result.imageUrl) && outcomePictures(quiz).length > 2 &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** One quiz being played: the questions, the answers, the result and what is saved. The screens only draw it. */
export function useQuizPlay(quiz: QuizPayload, rehearsal = false) {
  const questions = useMemo(() => questionsOf(quiz), [quiz]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [leaving, setLeaving] = useState<"next" | "back" | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  // Between the last answer and the result.
  const [revealing, setRevealing] = useState(false);
  // The answer just given, for what reacts to it. Going back to an answered question is not one.
  const [given, setGiven] = useState({ id: 0, option: 0, from: 0 });
  const [fresh, setFresh] = useState(false);
  // One answer per question: from the pick until the next question, the keys and the buttons wait. Without this, a key
  // pressed over and over started the wait again each time and the quiz never went on.
  const answered = useRef(false);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The question or the result on screen: where the page scrolls to, and what a screen reader reads.
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);
  // Back from the login: the page goes to the comments or to the ranking, not to the top of the result.
  const returning = useRef(false);

  const question: Question | undefined = questions[current];
  const isLast = current === questions.length - 1;
  const picked = question ? answers[question.id] : undefined;
  const { saved, save, again, alreadySaved } = useSavedPlay(quiz.id, { at: current, nearEnd: isLast, rehearsal });

  const go = useCallback((direction: "next" | "back", wait = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setLeaving(direction);
      timer.current = setTimeout(() => {
        setCurrent((index) => index + (direction === "next" ? 1 : -1));
        setLeaving(null);
        setFresh(false);
        answered.current = false;
      }, LEAVE_MS);
    }, wait);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Picking an answer goes on by itself, except at the last question, where the person asks for the result. */
  const pick = useCallback((optionId: string) => {
    if (!question || leaving || answered.current) return;
    answered.current = !isLast;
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
      if (isAsking()) return;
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

  // Somebody who left the result to log in or to sign up comes back to it. It was saved when it first showed.
  useEffect(() => {
    if (rehearsal || !comesBack()) return;
    const last = readPlay(quiz.slug);
    if (!last || !questions.every((item) => last.answers[item.id])) return;
    alreadySaved();
    returning.current = true;
    setAnswers(last.answers);
    setResult(resultOf(quiz, last.answers));
  }, [quiz, questions, rehearsal, alreadySaved]);

  useLayoutEffect(() => {
    const opening = !opened.current;
    opened.current = true;
    if (returning.current) {
      returning.current = false;
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
      return;
    }
    const card = cardRef.current;
    if (!card) return;
    const { top, height } = card.getBoundingClientRect();
    const header = parseFloat(getComputedStyle(card).scrollMarginTop);
    // The answers do not move from one question to the next, so the page does not either, while the question and all of them
    // can be seen. On a short screen it opens already there.
    const end = [...card.querySelectorAll("[data-option]")].at(-1) ?? card;
    const cut = top < header || end.getBoundingClientRect().bottom > window.innerHeight;
    if (cut && (!opening || (window.scrollY === 0 && height <= window.innerHeight - header))) card.scrollIntoView({ behavior: "instant" });
    if (!opening) titleRef.current?.focus({ preventScroll: true });
  }, [current, result, revealing]);

  // The button of the result may be under the edge of a short screen.
  useEffect(() => {
    if (isLast && picked && !result) cardRef.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [isLast, picked, result]);

  function finish() {
    if (!picked) return;
    const quizResult = resultOf(quiz, answers);
    const kept = toKeep(quiz, quizResult);
    const sent = save({ result_type: kept.type === "score" ? "TRIVIA_SUM" : "PERSONALITY_TALLY", result_value: kept.value }, kept);
    if (!sent) return;
    setResult(quizResult);
    setRevealing(hasReveal(quiz, quizResult));
    if (!rehearsal) savePlay(quiz.slug, { answers, title: kept.title, imageUrl: kept.type === "outcome" ? kept.imageUrl : undefined });
  }

  function restart() {
    again();
    if (!rehearsal) savePlay(quiz.slug, null);
    answered.current = false;
    setGiven({ id: 0, option: 0, from: 0 });
    setRevealing(false);
    setCurrent(0);
    setAnswers({});
    setResult(null);
  }

  const before = questions[current - 1];
  return {
    questions, question, current, answers, isLast, picked, leaving, result, saved, given, fresh, revealing,
    endReveal: () => setRevealing(false),
    /** What the person answered to the question before this one. */
    said: before?.options.find((option) => option.id === answers[before.id])?.label,
    answered: Object.keys(answers).length,
    pick, next, back, finish, restart, cardRef, titleRef,
  };
}
