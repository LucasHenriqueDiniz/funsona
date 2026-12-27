import Icon from "@/components/ui/Icon";
import { DAILY_PATH, dayNumber, inDays } from "@/lib/daily";
import { useDaily } from "@/lib/use-daily";
import "@/styles/daily.css";

/** The way to the challenge from the first screen of the home page. It lies over the picture and moves nothing when it comes. */
export default function DailyPill() {
  const daily = useDaily();
  if (!daily) return null;
  const { challenge, streak, done } = daily;
  return (
    <a href={DAILY_PATH} className="daily-pill">
      <b className="title" aria-hidden="true">{done ? <Icon name="check" className="h-6 w-6" /> : dayNumber(challenge.day)}</b>
      <span>
        <strong>Desafio do dia</strong>
        <span>{done?.unsaved ? "Falta salvar o seu dia" : done ? `Feito. ${inDays(streak.days)} de sequência` : streak.days > 0 ? `${inDays(streak.days)} de sequência` : "XP em dobro até a meia-noite"}</span>
      </span>
      <Icon name="next" className="h-5 w-5" />
    </a>
  );
}
