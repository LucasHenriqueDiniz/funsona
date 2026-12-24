import { useEffect, useState, type CSSProperties } from "react";
import { DEFAULT_OUTFIT, colourOf, pieceOf, type Cosmetic, type NextPiece, type PlayerLook } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { counted, NEW_PIECE, newPiece } from "@/lib/pieces";
import { Banner, Face, inMyColour, mineHue } from "./Player";

/** One item of the wardrobe on its tile. `image` is what the banner "cena" shows. */
export function Piece({ item: { slot, id }, look, image }: { item: Cosmetic; look: PlayerLook; image?: string | null }) {
  switch (slot) {
    case "banner":
      return <span className="piece-show"><Banner id={id} image={image} mine={mineHue(look)} /></span>;
    case "frame":
      return <span className="piece-show"><Face player={{ ...look, outfit: { ...DEFAULT_OUTFIT, colour: colourOf(look), frame: id } }} className="h-16 w-16" /></span>;
    case "name":
      return <span className="piece-show"><span className="worn-name cosmetic max-w-full truncate px-3 text-xl font-bold" data-name={id} style={inMyColour(look)}>{look.display_name.split(" ")[0]}</span></span>;
    case "comment":
      return <span className="piece-show"><span className="bubble cosmetic block !px-4 !py-2.5 text-base" data-comment={id} style={inMyColour(look)}><span>Que quiz bom!</span></span></span>;
  }
}

/** The result comes first: the prize waits for it to be on the screen. */
const WAIT_MS = 1400;

/** The pieces that this play opened, one at a time, over the bottom of the result. */
export function OpenedPieces({ fresh, look }: { fresh: string[]; look: PlayerLook }) {
  const items = fresh.map(pieceOf).filter((item) => item !== undefined);
  const [at, setAt] = useState(-1);
  const [equip, setEquip] = useState<"no" | "sending" | "yes" | "failed">("no");
  const item = items[at];

  useEffect(() => {
    const timer = setTimeout(() => setAt(0), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  async function wear({ slot, id }: Cosmetic) {
    setEquip("sending");
    const { error } = await apiFetch("/users/me/outfit", { method: "PUT", auth: "required", body: JSON.stringify({ [slot]: id }) });
    setEquip(error ? "failed" : "yes");
  }
  function show(next: number) {
    setEquip("no");
    setAt(next);
  }

  return (
    <div className="opened" data-open={item ? "" : undefined}>
      <p role="status" className="sr-only">{item && `${newPiece(item)}. Você já pode equipar.`}</p>
      {item && (
        <div key={item.id + item.slot} className="opened-card night lively">
          <div className="opened-piece"><Piece item={item} look={look} /><i className="opened-lock"><Icon name="lock" className="h-6 w-6" /></i></div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[var(--color-earned)]">{NEW_PIECE[item.slot]}{items.length > 1 && <span className="text-[var(--color-text-muted)]"> · {at + 1} de {items.length}</span>}</p>
            <p className="title opened-name">{item.name}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {equip === "yes"
                ? <a href="/profile/customize" className="btn btn-quiet h-11 px-4"><Icon name="check" className="h-5 w-5" />Equipado</a>
                : <button type="button" className="btn btn-play h-11 px-5" disabled={equip === "sending"} onClick={() => void wear(item)}>{equip === "sending" ? "Equipando…" : equip === "failed" ? "Tentar de novo" : "Equipar"}</button>}
              {at + 1 < items.length && <button type="button" className="act" onClick={() => show(at + 1)}>Ver a próxima<Icon name="next" className="h-4 w-4" /></button>}
            </div>
          </div>
          <button type="button" className="opened-close" aria-label="Fechar" onClick={() => setAt(items.length)}><Icon name="close" className="h-5 w-5" /></button>
        </div>
      )}
    </div>
  );
}

/** What the next quizzes open, under the result. */
export function NextPieceTile({ next, look }: { next: NextPiece; look: PlayerLook }) {
  const item = pieceOf(next.piece);
  if (!item) return null;
  const left = next.need - next.have;
  return (
    <a href="/profile/customize" className="next-piece wakes">
      <span className="next-piece-show"><Piece item={item} look={look} /></span>
      <span className="grid min-w-0 flex-1 gap-1.5">
        <span className="font-semibold text-[var(--color-text-secondary)]">{left === 1 ? "No próximo quiz você abre" : `Faltam ${left} quizzes para abrir`}</span>
        <span className="title text-[1.9rem] leading-none">{item.name}</span>
        <Progress have={next.have} need={next.need} of="quiz_count" />
      </span>
    </a>
  );
}

export function Progress({ have, need, of }: { have: number; need: number; of: Parameters<typeof counted>[1] }) {
  return (
    <span className="piece-goal">
      <span>{Math.min(have, need).toLocaleString("pt-BR")} de {of === "quiz_count" ? `${need} ${need === 1 ? "quiz" : "quizzes"}` : counted(need, of)}</span>
      <i style={{ "--part": Math.min(1, have / need) } as CSSProperties} />
    </span>
  );
}
