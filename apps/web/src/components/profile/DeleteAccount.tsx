import { useId, useRef, useState } from "react";
import { Field, FormError, type FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { say, to } from "@/lib/say";

export default function DeleteAccount({ handle, mayPay }: { handle: string; mayPay: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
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
      window.location.replace(to("/"));
      return;
    }
    // 403 and 502 come with the reason, written for this screen.
    if (res.unauthenticated) setError(say("Sua sessão terminou. Se a conta ainda existir, entre de novo para excluir."));
    // The answer was lost, not necessarily the request.
    else if (res.status === 0) setError(say("A resposta não chegou. Recarregue a página para ver se a conta já foi excluída."));
    else setError(res.status === 403 || res.status === 502 ? res.error : say("Não deu para excluir agora. Tente de novo."));
    setDeleting(false);
  }

  return (
    <section>
      <h2 className="title text-[2.4rem]">{say("Excluir minha conta")}</h2>
      <p className="mb-5 mt-2 max-w-xl text-lg leading-snug text-[var(--color-text-secondary)]">
        {say("Apaga seu perfil, seus quizzes, seus comentários e suas imagens. Não tem volta.")}
      </p>
      <button type="button" onClick={() => dialog.current?.showModal()} className="btn btn-quiet"><Icon name="trash" />{say("Excluir minha conta")}</button>

      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        onCancel={(e) => deleting && e.preventDefault()}
        onClose={() => {
          setError("");
          setTyped("");
        }}
        className="sheet"
      >
        <form onSubmit={handleDelete} className="p-6 sm:p-8">
          <h2 id={headingId} className="title text-[2.6rem]">{say("Excluir sua conta?")}</h2>
          <p className="mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">
            {say("Seu login, perfil, XP, quizzes, comentários, curtidas e imagens são apagados na hora.")}{" "}
            <strong className="text-[var(--color-text-primary)]">{say("Não dá para desfazer.")}</strong>
          </p>
          <ul className="mb-5 mt-3 list-disc space-y-1.5 pl-5 leading-snug text-[var(--color-text-secondary)]">
            <li>{say("As jogadas e os comentários de outras pessoas nos seus quizzes somem junto.")}</li>
            <li>{say("Suas jogadas nos quizzes dos outros continuam na contagem, sem o seu nome.")}</li>
            {mayPay && <li>{say("Se você tem uma assinatura Premium, ela é cancelada agora, sem reembolso do tempo que falta.")}</li>}
          </ul>
          <Field
            label={say("Para confirmar, digite @{0}", handle)}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={deleting}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <div className="mt-4"><FormError>{error}</FormError></div>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => dialog.current?.close()} disabled={deleting} className="btn btn-quiet">{say("Cancelar")}</button>
            <button type="submit" disabled={!confirmed || deleting} className="btn btn-bad">{deleting ? say("Excluindo…") : say("Excluir conta")}</button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
