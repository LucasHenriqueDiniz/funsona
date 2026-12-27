import type { QuizTally } from "@funsona/shared";
import type { Answers, PollResult, Question } from "./quiz-content";
import { number, say } from "@/lib/say";

export const voters = (n: number) => (n === 1 ? say("1 pessoa") : say("{0} pessoas", number(n)));

/** The name of a question that has no text of its own: "Praia ou Serra?". */
export const askOf = ({ title, options }: Question) => title || `${options.map(({ label }) => label).join(` ${say("ou")} `)}?`;

/** Whole percentages. The same votes always give the same number, so with three options or more they may add up to 99 or 101. Nobody
 *  who has a vote shows 0%, and nobody shows 100% while there is another vote. */
export function percentages(votes: number[]): number[] {
  const total = votes.reduce((sum, n) => sum + n, 0);
  const share = (n: number) => (n === 0 ? 0 : n === total ? 100 : Math.min(99, Math.max(1, Math.round((n / total) * 100))));
  if (votes.length === 2 && total > 0) return [share(votes[0]), 100 - share(votes[0])];
  return votes.map(share);
}

/** A question of a poll and its votes. */
export interface Voted {
  question: Question;
  /** What the person on this browser chose. */
  mine?: string;
  /** Null while the votes have not arrived. */
  count: { total: number; votes: Record<string, number>; shares: Record<string, number> } | null;
}

/** `counted` says that the votes already have this person's. */
export function votedOn(question: Question, tally: QuizTally | null, mine?: string, counted = false): Voted {
  if (!tally) return { question, mine, count: null };
  const ids = question.options.map(({ id }) => id);
  const votes = ids.map((id) => (tally[question.id]?.[id] ?? 0) + (id === mine && !counted ? 1 : 0));
  const shares = percentages(votes);
  return {
    question,
    mine,
    count: {
      total: votes.reduce((sum, n) => sum + n, 0),
      votes: Object.fromEntries(ids.map((id, i) => [id, votes[i]])),
      shares: Object.fromEntries(ids.map((id, i) => [id, shares[i]])),
    },
  };
}

/** The questions of a poll with their votes. `before` are the answers that the votes already have. */
export const votedOnAll = (questions: Question[], tally: QuizTally | null, answers: Answers = {}, before: Answers = {}): Voted[] =>
  questions.map((question) => votedOn(question, tally, answers[question.id], question.id in before));

/** The options, the most voted first. */
export const ranked = ({ question, count }: Voted) => (count ? [...question.options].sort((a, b) => count.votes[b.id] - count.votes[a.id]) : question.options);

/** How many people voted: those of the question with the most votes, since one added later has fewer. */
export const votersOf = (all: Voted[]) => Math.max(0, ...all.map(({ count }) => count?.total ?? 0));

export function pollResult(title: string, all: Voted[]): PollResult {
  const people = votersOf(all);
  // With one vote in all, it is the person's own, and there is nobody to compare with.
  const compared = all.filter(({ mine, count }) => mine && count && count.total > 1);
  const withMost = compared.filter(({ mine, count }) => count!.votes[mine!] === Math.max(...Object.values(count!.votes))).length;
  const result = { type: "poll" as const, value: `${withMost}/${compared.length}`, title, description: "", name: people > 0 ? (people === 1 ? say("1 pessoa votou") : say("{0} pessoas votaram", number(people))) : say("Seu voto") };

  if (all.every(({ count }) => !count)) return { ...result, lead: "" };
  if (compared.length === 0) return { ...result, lead: say("Você é a primeira pessoa a votar aqui.") };
  if (all.length > 1) return { ...result, lead: say("Você foi com a maioria em {0} de {1}.", withMost, compared.length) };
  const [{ question, mine, count }] = compared;
  const share = count!.shares[mine!];
  return { ...result, lead: say("Você escolheu {0}, como {1}.", question.options.find(({ id }) => id === mine)!.label, count!.votes[mine!] === count!.total ? say("todo mundo até agora") : say("{0}% das pessoas", share)) };
}
