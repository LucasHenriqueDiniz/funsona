import { useId, useRef, useState } from "react";
import { handleFrom, HANDLE } from "@funsona/shared";
import { Field, FormError, FormNote, type FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { HANDLE_INPUT, saveHandle } from "@/lib/handle";

const Address = ({ handle }: { handle: string }) => <b className="text-[var(--color-text-primary)] [overflow-wrap:anywhere]">funsona.com/profile/{handle}</b>;

/** Changes the address of the profile. The old one closes at once and leads nowhere, so that is said before. */
export default function ChangeHandle({ current, showsEmail }: { current: string; showsEmail: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [typed, setTyped] = useState(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const wanted = handleFrom(typed);

  function ask(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    dialog.current?.showModal();
  }

  async function change() {
    setSaving(true);
    const problem = await saveHandle(typed);
    if (!problem) {
      window.location.assign("/profile/me");
      return;
    }
    setError(problem);
    setSaving(false);
    dialog.current?.close();
  }

  return (
    <>
      <form onSubmit={ask} className="space-y-5">
        <p className="text-lg leading-snug text-[var(--color-text-secondary)]">Hoje é <Address handle={current} />.</p>
        {showsEmail && <FormNote><Icon name="alert" className="h-6 w-6 shrink-0" /><span>Seu endereço mostra o começo do seu email para quem abre seu perfil. Se quiser, troque aqui.</span></FormNote>}
        <Field label="Nome de usuário" hint={HANDLE.rules} value={typed} onChange={(e) => setTyped(e.target.value)} {...HANDLE_INPUT} />
        <FormError>{error}</FormError>
        <button type="submit" disabled={saving || wanted === current} className="btn btn-quiet max-sm:w-full"><Icon name="link" />Trocar endereço</button>
      </form>

      <dialog ref={dialog} aria-labelledby={headingId} onCancel={(e) => saving && e.preventDefault()} className="sheet">
        <div className="p-6 sm:p-8">
          <h2 id={headingId} className="title text-[2.6rem]">Trocar seu endereço?</h2>
          <p className="mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">Seu perfil vai para <Address handle={wanted} />.</p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-snug text-[var(--color-text-secondary)]">
            <li><Address handle={current} /> para de abrir na hora. Quem entrar por ele vê “página não encontrada”, e não o endereço novo.</li>
            <li>Os links do seu perfil que você já compartilhou param de funcionar.</li>
            <li>Seus quizzes, XP e comentários continuam iguais.</li>
          </ul>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => dialog.current?.close()} disabled={saving} className="btn btn-quiet">Cancelar</button>
            <button type="button" onClick={change} disabled={saving} className="btn btn-play">{saving ? "Trocando…" : "Trocar endereço"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
