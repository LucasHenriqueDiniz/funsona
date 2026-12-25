import type { DailyChallenge } from "@funsona/shared";
import ShareResult from "@/components/quiz/play/ShareResult";
import type { DailyLook } from "@/lib/daily";
import { drawShareImage } from "@/lib/share-result";
import { dailyCard, dailyMessage } from "./daily-image";
import DailyCard from "./DailyCard";

/** The first screen of /desafio: the card, and what to do with the result once it is played. */
export default function DailyPage({ look, initial }: { look: DailyLook; initial: DailyChallenge }) {
  return (
    <DailyCard look={look} initial={initial} share={({ challenge: { quiz, day }, streak, done }) => (
      <>
        <ShareResult key={done.title} {...dailyMessage(day, streak.days, done.title)} makeImage={() => drawShareImage(dailyCard({ quiz, day, week: streak.week, days: streak.days, look, title: done.title, imageUrl: done.imageUrl }))} />
        <a href="/explore" className="btn btn-quiet">Jogar outro quiz</a>
      </>
    )} />
  );
}
