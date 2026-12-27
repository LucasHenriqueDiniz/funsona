import type { ProfileQuiz } from "./ProfileSections";
import { say, to } from "@/lib/say";

/** Offers to ask the friends what an older quiz of the author asks everybody. That one stays as it is: whoever has its link goes on
 *  playing it. */
export default function FriendsOffer({ quiz, onDismiss }: { quiz: ProfileQuiz; onDismiss: () => void }) {
  return (
    <div role="group" aria-label={say("Sugestão para o quiz {0}", quiz.title)} className="note mt-2 !block !p-3">
      <p className="font-bold">{say("Parece um quiz sobre você")}</p>
      <p className="text-[var(--color-text-secondary)]">{say("No modo dos amigos, cada um joga com um apelido, e você vê quem acertou o quê. As perguntas vão junto para um quiz novo, com outro link. Este continua aqui.")}</p>
      <div className="mt-2.5 grid gap-1.5">
        <a href={to(`/amigos/novo?from=${quiz.slug}`)} data-astro-reload className="btn btn-play !px-3 text-center !no-underline">{say("Fazer com os amigos")}</a>
        <button type="button" onClick={onDismiss} className="act justify-center">{say("Deixar como está")}</button>
      </div>
    </div>
  );
}
