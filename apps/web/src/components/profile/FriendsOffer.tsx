import type { ProfileQuiz } from "./ProfileSections";

/** Offers to ask the friends what an older quiz of the author asks everybody. That one stays as it is: whoever has its link goes on
 *  playing it. */
export default function FriendsOffer({ quiz, onDismiss }: { quiz: ProfileQuiz; onDismiss: () => void }) {
  return (
    <div role="group" aria-label={`Sugestão para o quiz ${quiz.title}`} className="note mt-2 !block !p-3">
      <p className="font-bold">Parece um quiz sobre você</p>
      <p className="text-[var(--color-text-secondary)]">No modo dos amigos, cada um joga com um apelido, e você vê quem acertou o quê. As perguntas vão junto para um quiz novo, com outro link. Este continua aqui.</p>
      <div className="mt-2.5 grid gap-1.5">
        <a href={`/amigos/novo?from=${quiz.slug}`} data-astro-reload className="btn btn-play !px-3 text-center !no-underline">Fazer com os amigos</a>
        <button type="button" onClick={onDismiss} className="act justify-center">Deixar como está</button>
      </div>
    </div>
  );
}
