import { useCallback, useEffect, useState } from "react";
import { REPORT_REASONS, RIGHTS_REASON } from "@funsona/shared";
import { FormError } from "@/components/ui/Form";
import { apiFetch } from "@/lib/auth-fetch";

type Report = { id: string; reason: string | null; details: string | null; created_at: string; signed_in: boolean; owner: { link: string; who: string; email: string | null } | null };
type Item = {
  target_type: "comment" | "quiz";
  target_id: string;
  content: string | null;
  hidden: boolean;
  catalogue: boolean;
  /** `friends`: it only opens by its link, at another address. */
  quiz: { slug: string; title: string; friends?: boolean } | null;
  // Missing while the API is older than this page.
  down?: { by: "admin" | "agent" | null; agent: string | null; note: string | null; reasons: string[]; at: string | null } | null;
  reports: Report[];
};
type Action = "hide" | "dismiss" | "restore";

// Older reports hold what was typed instead of the id of a reason.
const reasonOf = (reason: string | null) => reason === RIGHTS_REASON ? "Pedido do dono dos direitos" : REPORT_REASONS.find(({ id }) => id === reason)?.label ?? reason ?? "Sem motivo";
const when = (value: string) => new Date(value).toLocaleDateString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Who took it down, when and why, as far as it was written down. */
function whyDown({ down }: Item): string {
  if (!down) return "";
  if (!down.by) return `Não foi por esta tela, e ninguém anotou o motivo.${down.at ? ` Última mudança no quiz: ${when(down.at)}.` : ""}`;
  const who = down.by === "admin" ? "um administrador" : `o agente ${down.agent ?? ""}`.trim();
  const why = down.reasons.length > 0 ? ` Motivo das denúncias: ${down.reasons.map((reason) => reasonOf(reason).toLowerCase()).join(", ")}.` : down.note ? "" : " Sem motivo anotado.";
  return `Quem tirou foi ${who}${down.at ? `, em ${when(down.at)}` : ""}.${why}${down.note ? ` Nota: “${down.note}”` : ""}`;
}

/** What waits for a decision. Each content is one card, with everything that was said about it. */
export default function ModerationQueue() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [acting, setActing] = useState<{ id: string; action: Action } | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [restoredId, setRestoredId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    const res = await apiFetch<Item[]>("/moderation/queue", { auth: "required" });
    if (res.data) setItems(res.data);
    else setError(res.error || "Erro ao carregar denúncias");
  }, []);
  useEffect(() => void load(), [load]);

  async function act(item: Item, action: Action) {
    setActing({ id: item.target_id, action });
    setFailedId(null);
    const { target_type, target_id, reports } = item;
    const res = await apiFetch("/moderation/actions", { method: "POST", auth: "required", body: JSON.stringify({ action, target_type, target_id, report_ids: reports.map(({ id }) => id) }) });
    setActing(null);
    if (res.error) return setFailedId(target_id);
    if (action === "restore") {
      // Its reports are still open: the card stays, now as something that is online.
      setRestoredId(target_id);
      return setItems((all) => all && all.map((one) => (one === item ? { ...one, hidden: false, down: null } : one)));
    }
    const left = (items ?? []).filter((one) => one !== item);
    setItems(left);
    // The API sends the first 100: there may be more.
    if (left.length === 0) await load();
  }

  if (error) {
    return (
      <div className="space-y-4">
        <FormError>{error}</FormError>
        <button type="button" onClick={() => void load()} className="btn btn-quiet">Tentar de novo</button>
      </div>
    );
  }
  if (!items) {
    return (
      <div className="space-y-9" role="status" aria-label="Carregando…">
        <span className="bone block h-36 rounded-[1.25rem]" />
        <span className="bone block h-36 rounded-[1.25rem]" />
      </div>
    );
  }
  if (items.length === 0) return <p className="text-xl text-[var(--color-text-secondary)]">Nenhuma denúncia pendente.</p>;

  return (
    <ul className="space-y-10">
      {items.map((item) => (
        <li key={item.target_id} className="speech px-5 pb-5 pt-8">
          <p className="speech-name">{item.target_type === "comment" ? "Comentário" : item.catalogue ? "Quiz do catálogo" : item.quiz?.friends ? "Quiz entre amigos" : "Quiz"}</p>
          <p className="whitespace-pre-wrap break-words text-xl font-medium leading-snug">{item.content ?? "(conteúdo não encontrado)"}</p>
          {item.quiz && !item.hidden && <a href={`/${item.quiz.friends ? "amigos" : "quiz"}/${item.quiz.slug}`} target="_blank" className="link mt-1 inline-flex min-h-11 items-center">{item.target_type === "comment" ? `Em “${item.quiz.title}”` : "Abrir o quiz"}</a>}
          {item.hidden && <p className="mt-2 break-words leading-snug"><strong className="text-[var(--color-earned)]">Já está fora do ar.</strong> {whyDown(item)}</p>}
          <p role="status" className="mt-2 leading-snug empty:mt-0">{restoredId === item.target_id && !item.hidden && `Voltou ao ar. ${item.reports.length === 1 ? "A denúncia continua aberta." : "As denúncias continuam abertas."}`}</p>
          <ul className="mt-3 grid gap-1.5 border-t border-[var(--line)] pt-3">
            {item.reports.map((report) => (
              <li key={report.id} className="leading-snug">
                <strong>{reasonOf(report.reason)}</strong>{report.details && `: ${report.details}`}{" "}
                <span className="text-[var(--color-text-muted)]">{when(report.created_at)}{report.signed_in || report.owner ? "" : ", sem conta"}</span>
                {report.owner && (
                  <span className="block break-words text-[var(--color-text-secondary)]">
                    Quem pediu: {report.owner.who}<br />
                    Link enviado: {report.owner.link}<br />
                    {report.owner.email && <a href={`mailto:${report.owner.email}?subject=${encodeURIComponent("Seu pedido ao FunSona")}`} className="link inline-flex min-h-11 items-center">{report.owner.email}</a>}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {!item.hidden && item.content !== null && (
              <button type="button" onClick={() => void act(item, "hide")} disabled={acting !== null} className="btn btn-bad">
                {acting?.id === item.target_id && acting.action === "hide" ? "Ocultando…" : "Ocultar"}
              </button>
            )}
            <button type="button" onClick={() => void act(item, "dismiss")} disabled={acting !== null} className="btn btn-quiet">
              {acting?.id === item.target_id && acting.action === "dismiss" ? "Descartando…" : item.reports.length === 1 ? "Descartar denúncia" : `Descartar as ${item.reports.length} denúncias`}
            </button>
            {item.hidden && (
              <button type="button" onClick={() => void act(item, "restore")} disabled={acting !== null} className="btn btn-quiet">
                {acting?.id === item.target_id && acting.action === "restore" ? "Voltando…" : "Voltar ao ar"}
              </button>
            )}
          </div>
          {failedId === item.target_id && <div className="mt-4"><FormError>Não deu certo. Recarregue a página e tente de novo.</FormError></div>}
        </li>
      ))}
    </ul>
  );
}
