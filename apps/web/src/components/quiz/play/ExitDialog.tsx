import { useRef } from "react";
import Icon from "@/components/ui/Icon";
import { say } from "@/lib/say";

/** Whether a question is open over the game: the keys and the clock wait. The rehearsal of the editor is a dialog too. */
export const isAsking = () => document.querySelector("dialog[open]:not(.rehearsal)") !== null;

/** The way out of a play. It asks first, because the answers are lost. With nothing answered yet it just leaves. The author
 *  trying a quiz has nothing to lose, and goes back to the editor. */
export default function ExitDialog({ href, answered, onLeave }: { href: string; answered: number; onLeave?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (onLeave) {
    return <button type="button" onClick={onLeave} className="act text-white"><Icon name="back" />{say("Voltar a editar")}</button>;
  }

  return (
    <>
      <a
        href={href}
        onClick={(event) => {
          if (answered === 0) return;
          event.preventDefault();
          dialog.current?.showModal();
        }}
        className="act text-white"
      >
        <Icon name="close" className="h-6 w-6" />
        {say("Sair do quiz")}
      </a>

      <dialog ref={dialog} aria-labelledby="sair" className="sheet" onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}>
        <div className="p-6 sm:p-8">
          <h2 id="sair" className="title text-[2.6rem]">{say("Cancelar progresso do quiz?")}</h2>
          <p className="mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">
            {say("Se você sair agora, as respostas desta tentativa serão perdidas e o resultado não será salvo.")}
          </p>
          <div className="mt-7 grid gap-2 sm:grid-cols-2">
            <button type="button" autoFocus onClick={() => dialog.current?.close()} className="btn btn-play">{say("Continuar jogando")}</button>
            <a href={href} className="btn btn-quiet">{say("Cancelar progresso")}</a>
          </div>
        </div>
      </dialog>
    </>
  );
}
