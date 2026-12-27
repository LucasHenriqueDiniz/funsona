import { useCallback, useEffect, useState } from "react";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import AgentKeys from "./AgentKeys";
import ModerationQueue from "./ModerationQueue";

type Message = { id: string; email: string; message: string; created_at: string };
type Action = { id: string; agent: string | null; action: "hide" | "restore" | "dismiss"; target_type: "comment" | "quiz"; content: string | null; note: string | null; created_at: string; undone_at: string | null };

const TABS = [
  { id: "queue", label: "Denúncias" },
  { id: "messages", label: "Mensagens" },
  { id: "log", label: "Histórico" },
  { id: "agents", label: "Agentes" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const when = (value: string) => new Date(value).toLocaleString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const DID = { hide: "Ocultou", restore: "Devolveu", dismiss: "Descartou a denúncia de" };

/** A list from the API, with what to show while it comes and when it does not. */
function useList<T>(path: string) {
  const [data, setData] = useState<T[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const res = await apiFetch<T[]>(path, { auth: "required" });
    if (res.data) setData(res.data);
    else setError(res.error || "Erro ao carregar");
  }, [path]);
  useEffect(() => void load(), [load]);
  return { data, setData, error, load };
}

export default function ModerationPanel() {
  const [tab, setTab] = useState<Tab>("queue");
  return (
    <>
      <div className="tabs no-bar mb-10" role="tablist" aria-label="Moderação">
        {TABS.map(({ id, label }) => <button key={id} type="button" role="tab" id={`aba-${id}`} aria-selected={tab === id} aria-controls="painel" onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div id="painel" role="tabpanel" aria-labelledby={`aba-${tab}`}>
        {tab === "queue" && <ModerationQueue />}
        {tab === "messages" && <Messages />}
        {tab === "log" && <Log />}
        {tab === "agents" && <AgentKeys />}
      </div>
    </>
  );
}

function Messages() {
  const { data, setData, error } = useList<Message>("/moderation/messages");
  async function handled(id: string) {
    const res = await apiFetch(`/moderation/messages/${id}/handled`, { method: "POST", auth: "required" });
    if (!res.error) setData((before) => (before ?? []).filter((message) => message.id !== id));
  }
  if (error) return <FormError>{error}</FormError>;
  if (!data) return <span className="bone block h-36 rounded-[1.25rem]" role="status" aria-label="Carregando…" />;
  if (!data.length) return <p className="text-xl text-[var(--color-text-secondary)]">Nenhuma mensagem esperando resposta.</p>;
  return (
    <ul className="grid gap-4">
      {data.map((message) => (
        <li key={message.id} className="rounded-[1.25rem] bg-[var(--box)] p-5">
          <p className="whitespace-pre-wrap break-words text-lg leading-relaxed">{message.message}</p>
          <p className="mt-3 text-[var(--color-text-muted)]">{message.email} · {when(message.created_at)}</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <a className="btn btn-play" href={`mailto:${message.email}?subject=${encodeURIComponent("Sua mensagem ao FunSona")}`}><Icon name="mail" className="h-5 w-5" />Responder</a>
            <button type="button" className="btn btn-quiet" onClick={() => void handled(message.id)}>Marcar como resolvida</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Log() {
  const { data, error, load } = useList<Action>("/moderation/actions");
  const [failed, setFailed] = useState("");
  async function undo(id: string) {
    setFailed("");
    const res = await apiFetch(`/moderation/actions/${id}/undo`, { method: "POST", auth: "required" });
    if (res.error) setFailed("Não deu para desfazer. Se houve outra decisão depois desta, desfaça a mais nova primeiro.");
    else await load();
  }
  if (error) return <FormError>{error}</FormError>;
  if (!data) return <span className="bone block h-36 rounded-[1.25rem]" role="status" aria-label="Carregando…" />;
  if (!data.length) return <p className="text-xl text-[var(--color-text-secondary)]">Nada foi decidido ainda.</p>;
  return (
    <>
      <FormError>{failed}</FormError>
      <ul>
        {data.map((action) => (
          <li key={action.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-[var(--line)] py-4">
            <div className="min-w-0 flex-1 basis-80">
              <p className="text-lg leading-snug"><strong>{DID[action.action]}</strong> {action.target_type === "comment" ? "um comentário" : "um quiz"}{action.content && <>: <q className="[overflow-wrap:anywhere]">{action.content.slice(0, 140)}</q></>}</p>
              {action.note && <p className="mt-1 leading-snug text-[var(--color-text-secondary)]">{action.note}</p>}
              <p className="mt-1 text-[var(--color-text-muted)]">{action.agent ? `Agente ${action.agent}` : "Você"} · {when(action.created_at)}{action.undone_at && " · desfeito"}</p>
            </div>
            {!action.undone_at && <button type="button" className="btn btn-quiet" onClick={() => void undo(action.id)}><Icon name="again" className="h-5 w-5" />Desfazer</button>}
          </li>
        ))}
      </ul>
    </>
  );
}
