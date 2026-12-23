import { useId, useRef, useState, type ComponentProps } from "react";
import { apiFetch } from "@/lib/auth-fetch";

type FormSubmitEvent = Parameters<NonNullable<ComponentProps<"form">["onSubmit"]>>[0];

export default function DeleteAccount({ handle, mayPay }: { handle: string; mayPay: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const inputId = useId();
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const confirmed = typed.trim().replace(/^@/, "").toLowerCase() === handle.toLowerCase();

  async function handleDelete(e: FormSubmitEvent) {
    e.preventDefault();
    if (!confirmed || deleting) return;
    setDeleting(true);
    setError("");
    const res = await apiFetch("/users/me", { method: "DELETE", auth: "required" });
    // 404: it is already gone, by a request whose answer never arrived.
    if (!res.error || res.status === 404) {
      // The user no longer exists at Clerk, so this may fail. Leaving the page does not depend on it, which is why
      // the callback takes the place of Clerk's own redirect.
      await window.Clerk?.signOut(() => {}).catch(() => null);
      window.location.replace("/");
      return;
    }
    // 403 and 502 come with the reason, written for this screen.
    if (res.unauthenticated) setError("Sua sessão terminou. Se a conta ainda existir, entre de novo para excluir.");
    // The answer was lost, not necessarily the request.
    else if (res.status === 0) setError("A resposta não chegou. Recarregue a página para ver se a conta já foi excluída.");
    else setError(res.status === 403 || res.status === 502 ? res.error : "Não deu para excluir agora. Tente de novo.");
    setDeleting(false);
  }

  return (
    <section>
      <h2 className="text-lg font-black tracking-tight text-[var(--color-text-primary)]">Excluir minha conta</h2>
      <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
        Apaga seu perfil, seus quizzes, seus comentários e suas imagens. Não tem volta.
      </p>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="mt-4 inline-flex h-11 items-center justify-center rounded-xl border border-red-500/40 px-5 text-sm font-black text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
      >
        Excluir minha conta
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        onCancel={(e) => deleting && e.preventDefault()}
        onClose={() => {
          setError("");
          setTyped("");
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-6 text-left text-[var(--color-text-primary)] shadow-2xl backdrop:bg-black/70"
      >
        <form onSubmit={handleDelete}>
          <h2 id={headingId} className="text-xl font-black tracking-tight">Excluir sua conta?</h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            Seu login, perfil, XP, quizzes, comentários, curtidas e imagens são apagados na hora.{" "}
            <strong className="text-[var(--color-text-primary)]">Não dá para desfazer.</strong>
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            <li>As jogadas e os comentários de outras pessoas nos seus quizzes somem junto.</li>
            <li>Suas jogadas nos quizzes dos outros continuam na contagem, sem o seu nome.</li>
            {mayPay && <li>Se você tem uma assinatura Premium, ela é cancelada agora, sem reembolso do tempo que falta.</li>}
          </ul>
          <label htmlFor={inputId} className="mt-5 block text-sm font-bold">
            Para confirmar, digite <span className="break-all">@{handle}</span>
          </label>
          <input
            id={inputId}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={deleting}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="mt-2 h-12 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-base font-semibold text-[var(--color-text-primary)] outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-500/15"
          />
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
              type="submit"
              disabled={!confirmed || deleting}
              className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {deleting ? "Excluindo…" : "Excluir conta"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
