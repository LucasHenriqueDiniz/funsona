import { useId, useRef, useState } from "react";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";

interface DeleteQuizButtonProps {
  title: string;
  /** One of the two: a quiz of the site, or the code of one for friends. */
  quizId?: string;
  friends?: string;
  label?: string;
  /** Where to go after it. Without it, this same page is read again. */
  next?: string;
}

export default function DeleteQuizButton({ quizId, friends, title, label = "Apagar", next }: DeleteQuizButtonProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setDeleting(true);
    setError("");
    const res = await apiFetch(friends ? `/friends/${friends}` : `/quizzes/${quizId}`, { method: "DELETE", auth: "required" });
    // 404: it is already gone, deleted in another tab or by a request whose answer never arrived.
    if (!res.error || res.status === 404) {
      // The page counts and lists the quiz in more than one place, all from the server.
      if (next) window.location.href = next;
      else window.location.reload();
      return;
    }
    setError(res.unauthenticated ? "Sua sessão terminou. Entre de novo para apagar." : "Não deu para apagar agora. Tente de novo.");
    setDeleting(false);
  }

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} aria-label={`Apagar o quiz ${title}`} className="act">
        <Icon name="trash" />
        {label}
      </button>

      <dialog ref={dialog} aria-labelledby={headingId} onCancel={(e) => deleting && e.preventDefault()} onClose={() => setError("")} className="sheet">
        <div className="p-6 sm:p-8">
          <h2 id={headingId} className="title text-[2.6rem]">Apagar este quiz?</h2>
          <p className="mb-5 mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">
            <strong className="break-words text-[var(--color-text-primary)]">{title}</strong> sai do ar na hora, junto com{" "}
            {friends ? "os apelidos e as respostas de todos os amigos" : "as imagens, as jogadas, as curtidas e os comentários dele"}. Não dá para desfazer.
          </p>
          <FormError>{error}</FormError>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => dialog.current?.close()} disabled={deleting} className="btn btn-quiet">Cancelar</button>
            <button type="button" onClick={handleDelete} disabled={deleting} className="btn btn-bad">{deleting ? "Apagando…" : "Apagar quiz"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
