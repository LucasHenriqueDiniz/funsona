import Icon from "@/components/ui/Icon";
import type { Answers, Question } from "./quiz-content";
import { say } from "@/lib/say";

/** The right answer of every question, and what the person said where it was another one. */
export default function RightAnswers({ questions, answers }: { questions: Question[]; answers: Answers }) {
  return (
    <section aria-labelledby="gabarito" className="lg:col-span-2">
      <h2 id="gabarito" className="title text-[clamp(2.4rem,7vw,3.4rem)]">{say("Gabarito")}</h2>
      <ol className="mt-5 grid gap-2 lg:grid-cols-2">
        {questions.map(({ id, title, options }) => {
          const right = options.find((option) => option.right);
          const said = options.find((option) => option.id === answers[id]);
          const hit = said === right;
          return (
            <li key={id} className="rounded-2xl bg-[var(--box)] px-4 py-3.5">
              <p className="text-[var(--color-text-secondary)]">{title}</p>
              <p className="mt-1 flex gap-1.5 text-lg font-bold leading-snug">
                {hit && <><Icon name="check" className="h-6 w-6 shrink-0" /><span className="sr-only">{say("Você acertou:")}</span></>}{right?.label}
              </p>
              {!hit && <p className="mt-1 flex gap-1.5 font-semibold text-[var(--bad-strong)]"><Icon name="close" className="h-6 w-6 shrink-0" />{say("Você disse")} {said?.label}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
