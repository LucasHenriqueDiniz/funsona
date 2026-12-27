import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DEFAULT_OUTFIT, colourOf, pieceKey, pieceOf, type Cosmetic, type NextPiece, type PlayerLook } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { counted, NEW_PIECE } from "@/lib/pieces";
import { Banner, Face, inMyColour, mineHue } from "./Player";
import { number, say, to } from "@/lib/say";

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
      return <span className="piece-show"><span className="bubble cosmetic block !px-4 !py-2.5 text-base" data-comment={id} style={inMyColour(look)}><span>{say("Que quiz bom!")}</span></span></span>;
  }
}

/** The place of the result page where the pieces open. */
export const PIECES_ID = "premio";
/** A piece opens once. Another result on the same page must not say it again. */
const told = new Set<string>();

/** The pieces that this play opened. */
export function useOpened(fresh: string[] | undefined): Cosmetic[] {
  const [items, setItems] = useState<Cosmetic[]>([]);
  useEffect(() => {
    const news = (fresh ?? []).filter((key) => !told.has(key));
    news.forEach((key) => told.add(key));
    setItems(news.map(pieceOf).filter((item) => item !== undefined));
  }, [fresh]);
  return items;
}

/** The pieces that this play opened, one at a time, on the page of the result. Each one opens when the person gets to it. */
export function OpenedPieces({ items, look }: { items: Cosmetic[]; look: PlayerLook }) {
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const item = items[at];

  useEffect(() => {
    if (!root.current) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      setSeen(true);
    }, { threshold: 0.6 });
    watch.observe(root.current);
    return () => watch.disconnect();
  }, []);

  return (
    <section ref={root} id={PIECES_ID} className="opened" data-seen={seen ? "" : undefined} aria-label={say("O que você abriu")}>
      <OpenedCard key={pieceKey(item)} item={item} look={look} place={items.length > 1 ? say("{0} de {1}", at + 1, items.length) : undefined} focused={at > 0} onNext={at + 1 < items.length ? () => setAt(at + 1) : undefined} />
    </section>
  );
}

interface OpenedCardProps {
  item: Cosmetic;
  look: PlayerLook;
  /** "1 de 3", when this play opened more than one. */
  place?: string;
  /** Whether it came by the button of the one before, which had the focus. */
  focused: boolean;
  onNext?: () => void;
}

function OpenedCard({ item, look, place, focused, onNext }: OpenedCardProps) {
  const [equip, setEquip] = useState<"no" | "sending" | "yes" | "failed">("no");

  async function wear() {
    if (equip === "sending" || equip === "yes") return;
    setEquip("sending");
    const { error } = await apiFetch("/users/me/outfit", { method: "PUT", auth: "required", body: JSON.stringify({ [item.slot]: item.id }) });
    setEquip(error ? "failed" : "yes");
  }

  return (
    <div className="opened-card night lively">
      <div className="opened-piece"><Piece item={item} look={look} /><i className="opened-lock"><Icon name="lock" className="h-6 w-6" /></i></div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[var(--color-earned)]">{say(NEW_PIECE[item.slot])}{place && <span className="text-[var(--color-text-muted)]"> · {place}</span>}</p>
        <p className="title opened-name">{say(item.name)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {/* The same button all the way, so that whoever pressed it with the keyboard stays on it. */}
          <button type="button" autoFocus={focused} aria-disabled={equip === "sending" || equip === "yes" || undefined} className={`btn h-11 ${equip === "yes" ? "btn-quiet px-4" : "btn-play px-5"}`} onClick={() => void wear()}>
            {equip === "yes" ? <><Icon name="check" className="h-5 w-5" />{say("Equipado")}</> : equip === "sending" ? say("Equipando…") : equip === "failed" ? say("Tentar de novo") : say("Equipar")}
          </button>
          {onNext && <button type="button" className="act" onClick={onNext}>{say("Ver a próxima")}<Icon name="next" className="h-4 w-4" /></button>}
        </div>
        {equip === "failed" && <p role="alert" className="sr-only">{say("Não deu para equipar.")}</p>}
      </div>
    </div>
  );
}

/** What the next quizzes open, under the result. */
export function NextPieceTile({ next, look }: { next: NextPiece; look: PlayerLook }) {
  const item = pieceOf(next.piece);
  if (!item) return null;
  const left = next.need - next.have;
  return (
    <a href={to("/profile/customize")} className="next-piece wakes">
      <span className="next-piece-show"><Piece item={item} look={look} /></span>
      <span className="grid min-w-0 flex-1 gap-1.5">
        <span className="font-semibold text-[var(--color-text-secondary)]">{left === 1 ? say("No próximo quiz você abre") : say("Faltam {0} quizzes para abrir", left)}</span>
        <span className="title text-[1.9rem] leading-none">{say(item.name)}</span>
        <Progress have={next.have} need={next.need} of="quiz_count" />
      </span>
    </a>
  );
}

export function Progress({ have, need, of }: { have: number; need: number; of: Parameters<typeof counted>[1] }) {
  return (
    <span className="piece-goal">
      <span>{say("{0} de {1}", number(Math.min(have, need)), of === "quiz_count" ? `${need} ${need === 1 ? "quiz" : "quizzes"}` : counted(need, of))}</span>
      <i style={{ "--part": Math.min(1, have / need) } as CSSProperties} />
    </span>
  );
}
