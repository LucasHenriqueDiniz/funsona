import type { CSSProperties } from "react";
import { medalPicture } from "@/lib/picture";
import { number, say } from "@/lib/say";

export interface QuizNumbersData {
  /** Started, and got to the result. */
  started: number;
  finished: number;
  outcomes: { title: string; count: number; imageUrl?: string | null }[];
  /** How many people saw each question. */
  questions: { text: string; reached: number }[];
}

const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const people = (n: number) => (n === 1 ? say("1 pessoa") : say("{0} pessoas", number(n)));

/** What happened with a quiz: how many played, what they got, and where they gave up. */
export default function QuizNumbers({ data: { started, finished, outcomes, questions }, level = 2, className = "" }: { data: QuizNumbersData; level?: 2 | 3; className?: string }) {
  const Heading = `h${level}` as "h2" | "h3";
  const ranked = [...outcomes].sort((a, b) => b.count - a.count);
  const most = ranked[0]?.count || 1;
  // How many saw a question and not the next one.
  const left = questions.map((question, i) => question.reached - (questions[i + 1]?.reached ?? finished));
  const worst = left.indexOf(Math.max(...left));
  return (
    <div className={`numbers ${className}`}>
      <dl className="numbers-top">
        <div><dt>{say("Começaram")}</dt><dd className="title">{number(started)}</dd></div>
        <div><dt>{say("Foram até o fim")}</dt><dd className="title">{percent(finished, started)}%</dd></div>
      </dl>

      {/* A poll and a tier list have no result to come out. */}
      {ranked.length > 0 && <section>
        <Heading className="title text-[1.9rem]">{say("O resultado que mais sai")}</Heading>
        <ol className="mt-3 grid gap-2.5">
          {ranked.map((outcome) => (
            <li key={outcome.title} className="numbers-row" title={people(outcome.count)}>
              {outcome.imageUrl ? <img src={medalPicture(outcome.imageUrl, 240)} alt="" loading="lazy" /> : <span className="numbers-dot" />}
              <span className="min-w-0">
                <span className="flex justify-between gap-3 font-bold"><span className="truncate">{outcome.title}</span><span className="tabular-nums">{percent(outcome.count, finished)}%</span></span>
                <span className="numbers-bar"><i style={{ "--share": outcome.count / most } as CSSProperties} /></span>
              </span>
            </li>
          ))}
        </ol>
      </section>}

      <section>
        <Heading className="title text-[1.9rem]">{say("Onde as pessoas param")}</Heading>
        <ol className="numbers-steps mt-4" style={{ "--n": questions.length } as CSSProperties}>
          {questions.map((question, i) => (
            <li key={question.text} data-worst={i === worst && left[i] > 0 ? "" : undefined} title={say("{0}: {1} chegaram aqui, {2} pararam", question.text, people(question.reached), people(left[i]))}>
              <span className="numbers-column"><span className="numbers-left">{left[i]}</span><i style={{ "--share": (left[i] / (left[worst] || 1)) * 0.78 } as CSSProperties} /></span>
              <span>{i + 1}</span>
              <span className="sr-only">{question.text}: {people(left[i])} {say("pararam aqui")}</span>
            </li>
          ))}
        </ol>
        {left[worst] > 0 && <p className="mt-3 leading-snug text-[var(--color-text-secondary)]">{say("A pergunta")} {worst + 1} {say("é a que mais perde gente:")} <q>{questions[worst].text}</q></p>}
      </section>
    </div>
  );
}
