import { useRef } from "react";
import Icon from "@/components/ui/Icon";

/** The way out of a play. It asks first, because the answers are lost. With nothing answered yet it just leaves. */
export default function ExitDialog({ href, answered }: { href: string; answered: number }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <a
        href={href}
        onClick={(event) => {
          if (answered === 0) return;
          event.preventDefault();
          dialog.current?.showModal();
        }}
        className="act -ml-3 text-white"
      >
        <Icon name="close" className="h-6 w-6" />
        Sair do quiz
      </a>

      <dialog ref={dialog} aria-labelledby="sair" className="sheet" onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}>
        <div className="p-6 sm:p-8">
          <h2 id="sair" className="title text-[2.6rem]">Cancelar progresso do quiz?</h2>
          <p className="mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">
            Se você sair agora, as respostas desta tentativa serão perdidas e o resultado não será salvo.
          </p>
          <div className="mt-7 grid gap-2 sm:grid-cols-2">
            <button type="button" autoFocus onClick={() => dialog.current?.close()} className="btn btn-play">Continuar jogando</button>
            <a href={href} className="btn btn-quiet">Cancelar progresso</a>
          </div>
        </div>
      </dialog>
    </>
  );
}
