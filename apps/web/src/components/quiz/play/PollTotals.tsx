import type { CSSProperties } from "react";
import Icon from "@/components/ui/Icon";
import { askOf, ranked, type Voted } from "./poll";
import "@/styles/games.css";
import { number, say } from "@/lib/say";

/** Every question of a poll with its options, the most voted first. */
export default function PollTotals({ all, className = "" }: { all: Voted[]; className?: string }) {
  return (
    <ol className={`totals ${className}`} data-many={all.length > 1 ? "" : undefined}>
      {all.map((voted) => {
        const { question, mine, count } = voted;
        return (
          <li key={question.id} className="total">
            <h2 className="title">{askOf(question)}</h2>
            <ol>
              {ranked(voted).map((option) => (
                <li key={option.id} data-mine={option.id === mine ? "" : undefined}>
                  {option.imageUrl && <img src={option.imageUrl} alt="" loading="lazy" />}
                  <span className="total-name">{option.label}{option.id === mine && <em><Icon name="check" className="h-4 w-4" />{say("Você")}</em>}</span>
                  <span className="total-share">{count && <>{count.shares[option.id]}% <small>{number(count.votes[option.id])} {count.votes[option.id] === 1 ? say("voto") : say("votos")}</small></>}</span>
                  <span className="total-bar" aria-hidden="true"><i style={{ "--share": count?.shares[option.id] ?? 0 } as CSSProperties} /></span>
                </li>
              ))}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}
