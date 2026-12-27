import { useRef, useState } from "react";
import { MOST_ITEMS } from "@funsona/shared";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { isEmptyItem, newItem, type TierItem } from "@/lib/editable-quiz";
import { IMAGE_TYPES, uploadImage } from "@/lib/use-image-upload";
import PictureRights from "@/components/ui/PictureRights";
import PictureField from "./PictureField";
import { changed, changedById, fieldId, without, type TabProps } from "./parts";
import { say } from "@/lib/say";

/** "sal-e_vinagre (2).png" becomes "Sal e vinagre". */
function nameOf(file: File) {
  const words = file.name.replace(/\.\w+$/, "").replace(/\(\d+\)/g, "").replace(/[-_]+/g, " ").trim();
  return (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 80);
}

/** What goes into the rows of a tier list. */
export default function ItemsTab({ draft, change, onUploading }: TabProps) {
  const { items } = draft;
  const [listing, setListing] = useState(false);
  const [list, setList] = useState("");
  const [sending, setSending] = useState<{ done: number; of: number } | null>(null);
  const [error, setError] = useState("");
  const files = useRef<HTMLInputElement>(null);

  /** The empty places go first. */
  const add = (more: TierItem[]) => change((now) => ({ items: [...now.items.filter((item) => !isEmptyItem(item)), ...more].slice(0, MOST_ITEMS) }));

  async function sendAll(chosen: File[]) {
    setError("");
    onUploading(true);
    const sent: TierItem[] = [];
    try {
      for (const [i, file] of chosen.entries()) {
        setSending({ done: i, of: chosen.length });
        sent.push({ ...newItem(), text: nameOf(file), image_url: await uploadImage(file) });
      }
    } catch (failure) {
      setError(say("{0} {1} de {2} foram enviadas.", (failure as Error).message, sent.length, chosen.length));
    } finally {
      if (sent.length) add(sent);
      setSending(null);
      onUploading(false);
    }
  }

  return (
    <div className="mt-7">
      <h2 className="title text-[2.6rem]">{say("Itens")}</h2>
      <p className="mt-1 max-w-2xl text-lg text-[var(--color-text-secondary)]">
        {say("O que a pessoa vai arrumar de S (o melhor) a D (o pior). Entre 8 e 20 itens fica bom. A imagem é opcional.")}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => files.current?.click()} disabled={sending !== null} className="btn btn-quiet">
          {sending ? <><span className="spin" aria-hidden="true" />{say("Enviando")} {sending.done + 1} {say("de")} {sending.of}...</> : <><Icon name="image" />{say("Enviar várias imagens")}</>}
        </button>
        <button type="button" onClick={() => setListing(!listing)} aria-expanded={listing} className="btn btn-quiet"><Icon name="edit" />{say("Colar uma lista")}</button>
        <input
          ref={files}
          type="file"
          multiple
          accept={IMAGE_TYPES.join(",")}
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(event) => {
            const chosen = [...(event.target.files ?? [])];
            event.target.value = "";
            if (chosen.length) void sendAll(chosen);
          }}
        />
      </div>
      <PictureRights />
      {listing && (
        <div className="mt-3 max-w-xl">
          <textarea aria-label={say("Um item por linha")} rows={6} value={list} onChange={(e) => setList(e.target.value)} className="input" placeholder={say("Um item por linha\nSal e vinagre\nChurrasco")} />
          <button
            type="button"
            className="btn btn-play mt-2"
            disabled={!list.trim()}
            onClick={() => {
              add(list.split("\n").map((line) => line.trim().slice(0, 80)).filter(Boolean).map((text) => ({ ...newItem(), text })));
              setList("");
              setListing(false);
            }}
          >
            {say("Adicionar os itens")}
          </button>
        </div>
      )}
      {error && <div className="mt-3"><FormError>{error}</FormError></div>}

      <ol className="item-grid">
        {items.map((item, i) => (
          <li key={item.id}>
            <PictureField className="picture-square" label={say("imagem do item {0}", i + 1)} url={item.image_url} onUploading={onUploading} onChange={(image_url) => change((now) => ({ items: changedById(now.items, item.id, { image_url }) }))}>{say("Imagem")}</PictureField>
            <div className="item-name">
              <input
                id={fieldId("content", "items", i, "text")}
                type="text"
                required
                maxLength={80}
                aria-label={say("Nome do item {0}", i + 1)}
                value={item.text}
                onChange={(e) => change({ items: changed(items, i, { text: e.target.value }) })}
                placeholder={say("Item {0}", i + 1)}
              />
              {items.length > 1 && <button type="button" onClick={() => change({ items: without(items, i) })} aria-label={say("Remover item {0}", i + 1)} title={say("Remover")} className="act !px-2.5"><Icon name="trash" /></button>}
            </div>
          </li>
        ))}
        {items.length < MOST_ITEMS && (
          <li>
            <button id={fieldId("content", "items")} type="button" onClick={() => change({ items: [...items, newItem()] })} className="item-add"><Icon name="plus" className="h-7 w-7" />{say("Adicionar item")}</button>
          </li>
        )}
      </ol>
    </div>
  );
}
