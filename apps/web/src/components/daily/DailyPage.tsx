import type { DailyChallenge } from "@funsona/shared";
import ShareResult from "@/components/quiz/play/ShareResult";
import { drawShareImage } from "@/lib/share-result";
import { dailyCard, dailyMessage } from "./daily-image";
import DailyCard from "./DailyCard";
import { say, to } from "@/lib/say";

/** The first screen of /desafio: the card, and what to do with the result once it is played. */
export default function DailyPage({ initial }: { initial: DailyChallenge }) {
  return (
    <DailyCard initial={initial} share={({ challenge: { quiz, day }, streak, done }) => (
      <>
        <ShareResult key={done.title} {...dailyMessage(day, streak.days, done.title)} makeImage={() => drawShareImage(dailyCard({ quiz, day, days: streak.days, title: done.title, imageUrl: done.imageUrl }))} />
        <a href={to("/explore")} className="btn btn-quiet">{say("Jogar outro quiz")}</a>
      </>
    )} />
  );
}
