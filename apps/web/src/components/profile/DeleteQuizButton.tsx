import { useId, useRef, useState } from "react";
import { apiFetch } from "@/lib/auth-fetch";

export default function DeleteQuizButton({ quizId, title }: { quizId: string; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setDeleting(true);
    setError("");
    const res = await apiFetch(`/quizzes/${quizId}`, { method: "DELETE", auth: "required" });
    // 404: it is already gone, deleted in another tab or by a request whose answer never arrived.
    if (!res.error || res.status === 404) {
      // The page counts and lists the quiz in more than one place, all from the server.
      window.location.reload();
      return;
    }
    setError(res.unauthenticated ? "Sua sessão terminou. Entre de novo para apagar." : "Não deu para apagar agora. Tente de novo.");
    setDeleting(false);
  }

  return (
    <div className="border-t border-[var(--color-border)] px-5 py-3 text-right">
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`Apagar o quiz ${title}`}
        className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
      >
        Apagar
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        onCancel={(e) => deleting && e.preventDefault()}
        onClose={() => setError("")}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-6 text-left text-[var(--color-text-primary)] shadow-2xl backdrop:bg-black/70"
      >
        <h2 id={headingId} className="text-xl font-black tracking-tight">Apagar este quiz?</h2>
        <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          <strong className="break-words text-[var(--color-text-primary)]">{title}</strong> sai do ar na hora, junto com as imagens, as
          jogadas, as curtidas e os comentários dele. Não dá para desfazer.
        </p>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600 dark:text-red-400">{error}</p>}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            disabled={deleting}
            className="rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-bold transition hover:bg-[var(--color-surface-muted)] disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? "Apagando…" : "Apagar quiz"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
