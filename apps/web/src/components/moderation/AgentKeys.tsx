import { useEffect, useState } from "react";
import { Field, FormError, type FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";

type Key = { id: string; name: string; created_at: string; last_used_at: string | null };
const day = (value: string) => new Date(value).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" });

/** The keys an agent moderates with. One is shown when it is created, and never again. */
export default function AgentKeys() {
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const res = await apiFetch<Key[]>("/moderation/keys", { auth: "required" });
    if (res.data) setKeys(res.data);
    else setError(res.error || "Erro ao carregar as chaves");
  }
  useEffect(() => void load(), []);

  async function create(event: FormSubmitEvent) {
    event.preventDefault();
    setError("");
    const res = await apiFetch<{ key: string }>("/moderation/keys", { method: "POST", auth: "required", body: JSON.stringify({ name: name.trim() }) });
    if (!res.data) return setError(res.error || "Não deu para criar a chave.");
    setFresh(res.data.key);
    setCopied(false);
    setName("");
    await load();
  }
  async function revoke(id: string) {
    const res = await apiFetch(`/moderation/keys/${id}`, { method: "DELETE", auth: "required" });
    if (res.error) return setError("Não deu para revogar a chave. Tente de novo.");
    setAsking(null);
    await load();
  }

  return (
    <div className="grid gap-9">
      <p className="max-w-2xl text-lg leading-relaxed text-[var(--color-text-secondary)]">
        Um agente com uma chave lê a fila, descarta denúncias, oculta e devolve conteúdo. Ele não apaga nada, não vê e-mail e não mexe em conta nem em quiz do catálogo. Tudo o que ele faz fica no Histórico, e você desfaz com um clique.
      </p>

      {fresh && (
        <div className="rounded-[1.25rem] border-2 border-[var(--color-earned)] p-5" role="status">
          <p className="text-lg font-bold">Copie agora: a chave não aparece de novo.</p>
          <p className="mt-3 select-all break-all rounded-xl bg-[var(--box)] p-3 font-mono text-base">{fresh}</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="button" className="btn btn-play" onClick={() => void navigator.clipboard.writeText(fresh).then(() => setCopied(true))}><Icon name={copied ? "check" : "link"} className="h-5 w-5" />{copied ? "Copiada" : "Copiar"}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setFresh(null)}>Já guardei</button>
          </div>
        </div>
      )}

      <form onSubmit={create} className="flex max-w-xl flex-wrap items-end gap-2.5">
        <div className="flex-1 basis-64"><Field label="Nome da chave" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder="Ex.: Agente de moderação" required /></div>
        <button type="submit" className="btn btn-play" disabled={!name.trim()}>Criar chave</button>
      </form>
      <FormError>{error}</FormError>

      {keys && keys.length > 0 && (
        <ul>
          {keys.map((key) => (
            <li key={key.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--line)] py-4">
              <div className="min-w-0 flex-1 basis-64">
                <p className="truncate text-lg font-bold">{key.name}</p>
                <p className="text-[var(--color-text-muted)]">Criada em {day(key.created_at)} · {key.last_used_at ? `usada em ${day(key.last_used_at)}` : "nunca usada"}</p>
              </div>
              {asking === key.id ? (
                <div className="flex gap-2">
                  <button type="button" className="btn btn-bad" onClick={() => void revoke(key.id)}>Revogar agora</button>
                  <button type="button" className="btn btn-quiet" onClick={() => setAsking(null)}>Manter</button>
                </div>
              ) : <button type="button" className="btn btn-quiet" onClick={() => setAsking(key.id)}>Revogar</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
