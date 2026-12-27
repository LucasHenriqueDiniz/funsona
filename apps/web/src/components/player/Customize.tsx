import { useState, type CSSProperties } from "react";
import { canWear, COLOUR_IDS, COLOURS, colourOf, COSMETICS, pieceKey, type Cosmetic, type CosmeticSlot, type Counts, type Outfit, type PlayerLook, type Wearer } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { counted } from "@/lib/pieces";
import { Piece, Progress } from "./Pieces";
import { CommentSpecimen, ProfileSpecimen, RankSpecimen } from "./Specimen";
import { number, say, text, to, type Unsaid } from "@/lib/say";

const SLOTS: { slot: CosmeticSlot; label: Unsaid }[] = [
  { slot: "banner", label: text("Banner") },
  { slot: "frame", label: text("Moldura") },
  { slot: "name", label: text("Nome") },
  { slot: "comment", label: text("Comentário") },
];
const VIEWS = [
  { view: "profile", label: text("Perfil") },
  { view: "comment", label: text("Comentário") },
  { view: "ranking", label: text("Ranking") },
] as const;
type View = (typeof VIEWS)[number]["view"];
/** Where each piece shows best. */
const BEST: Record<CosmeticSlot, View> = { banner: "profile", frame: "profile", name: "comment", comment: "comment" };

interface CustomizeProps {
  player: PlayerLook & { xp: number };
  /** The picture the person sent, which the first banner shows. */
  image?: string | null;
  fallback: string;
  who: Wearer;
  outfit: Outfit;
  /** The pieces that opened on the way to this page. */
  fresh: string[];
  /** How far the person is in what opens the others. */
  counts: Counts;
  /** Whether anybody can buy Premium today. If not, its pieces are only to be tried on. */
  onSale: boolean;
}

/** How much of the way to a piece is done, from 0 to 1. */
const partOf = ({ unlock }: Cosmetic, counts: Counts) => (unlock.by === "goal" ? counts[unlock.of] / unlock.need : 1);

/** What is missing for an item that Premium does not open. */
function missing({ name, unlock }: Cosmetic, counts: Counts): string {
  if (unlock.by !== "goal") return "";
  const left = unlock.need - counts[unlock.of];
  return say("{0} abre com {1}.", say(name), counted(unlock.need, unlock.of)) + (left > 1 ? say(" Faltam {0}.", number(left)) : left === 1 ? say(" Falta 1.") : "");
}

export default function Customize({ player, image, fallback, who, outfit, fresh, counts, onSale }: CustomizeProps) {
  const [saved, setSaved] = useState(outfit);
  const [tried, setTried] = useState(outfit);
  const [slot, setSlot] = useState<CosmeticSlot>("banner");
  const [view, setView] = useState<View>("profile");
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(fresh.length ? { text: fresh.length === 1 ? say("Uma peça nova abriu.") : say("{0} peças novas abriram.", fresh.length) } : null);

  const look: PlayerLook = { ...player, outfit: tried };
  const wornItems = COSMETICS.filter((item) => tried[item.slot] === item.id);
  const locked = wornItems.filter((item) => !canWear(item, who));
  const needPremium = locked.filter((item) => item.unlock.by === "premium");
  const toEarn = locked.filter((item) => item.unlock.by !== "premium");
  const changed = tried.colour !== saved.colour || SLOTS.some(({ slot }) => tried[slot] !== saved[slot]);
  const colour = colourOf(look);

  const items = COSMETICS.filter((item) => item.slot === slot);
  const mine = items.filter((item) => item.unlock.by !== "premium" && canWear(item, who));
  const ahead = items.filter((item) => item.unlock.by === "goal" && !canWear(item, who)).sort((a, b) => partOf(b, counts) - partOf(a, counts));
  const group = { slot, tried, saved, who, fresh, counts, look, image: image || fallback, ownImage: Boolean(image), tryOn };

  function tryOn(item: Cosmetic) {
    setTried({ ...tried, [item.slot]: item.id });
    setNote(null);
  }
  function open(next: CosmeticSlot) {
    setSlot(next);
    setView(BEST[next]);
  }

  async function save() {
    setSending(true);
    // Only what changed. What the person had and may not wear today, such as a Premium piece, stays kept for later.
    const chosen = Object.fromEntries(Object.entries(tried).filter(([part, id]) => saved[part as keyof Outfit] !== id));
    const { error } = await apiFetch("/users/me/outfit", { method: "PUT", auth: "required", body: JSON.stringify(chosen) });
    setSending(false);
    if (error) return setNote({ bad: true, text: error });
    setSaved(tried);
    setNote({ text: say("Pronto. Já aparece no seu perfil, nos comentários e no ranking.") });
  }

  return (
    <div className="dress">
      <div className="dress-mirror">
        <div className="tabs dress-views" role="group" aria-label={say("Ver em")}>
          {VIEWS.map((item) => <button key={item.view} type="button" aria-current={view === item.view ? "true" : undefined} onClick={() => setView(item.view)}>{say(item.label)}</button>)}
        </div>
        <div className="dress-look" data-view={view}>
          <div data-shows="profile"><p className="dress-where">{say("No perfil")}</p><ProfileSpecimen player={look} image={image || fallback} /></div>
          <div data-shows="comment"><p className="dress-where">{say("Nos comentários")}</p><CommentSpecimen player={look}>{say("Refiz mudando duas respostas e virei outra pessoa. Faz sentido.")}</CommentSpecimen></div>
          <div data-shows="ranking"><p className="dress-where">{say("No ranking")}</p><RankSpecimen player={look} xp={player.xp} /></div>
        </div>
      </div>

      <div className="min-w-0">
        <fieldset className="dress-colours">
          <legend className="title text-[1.9rem]">{say("Sua cor")}</legend>
          <div>
            {COLOUR_IDS.map((id) => (
              <label key={id} title={say(COLOURS[id].name)} style={{ "--mine": COLOURS[id].hue } as CSSProperties}>
                <input type="radio" name="colour" checked={colour === id} onChange={() => { setTried({ ...tried, colour: id }); setNote(null); }} className="sr-only" />
                <i /><span className="sr-only">{say(COLOURS[id].name)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="tabs dress-slots" role="tablist" aria-label={say("O que mudar")}>
          {SLOTS.map((item) => (
            <button key={item.slot} id={`peca-${item.slot}`} type="button" role="tab" aria-selected={slot === item.slot} aria-controls="pecas" onClick={() => open(item.slot)}>{say(item.label)}</button>
          ))}
        </div>

        <div id="pecas" role="tabpanel" aria-labelledby={`peca-${slot}`}>
          <Group title={say("Suas")} items={mine} {...group} />
          <Group title={say("Para abrir")} note={say("Jogue, e elas abrem sozinhas.")} items={ahead} {...group} />
          <div className="dress-premium">
            <Group title="Premium" note={who.is_premium ? undefined : say("Experimente à vontade. Equipar é só para quem é Premium.")} items={items.filter(({ unlock }) => unlock.by === "premium")} {...group} />
          </div>
        </div>
      </div>

      <div className="dress-bar" data-open={changed || note ? "" : undefined}>
        <p role="status" className={note?.bad ? "text-[var(--bad-text)]" : ""}>
          {note?.text
            ?? (toEarn.length ? missing(toEarn[0], counts)
              : needPremium.length ? (needPremium.length === 1 ? say("{0} é do Premium.", say(needPremium[0].name)) : say("{0} dessas peças são do Premium.", needPremium.length)) + (onSale ? "" : say(" Você pode ver como fica, mas não equipar."))
              : changed ? say("Ficou bom? Falta equipar.") : "")}
        </p>
        <div className="flex gap-2">
          {changed && <button type="button" className="btn btn-quiet" onClick={() => { setTried(saved); setNote(null); }}>{say("Desfazer")}</button>}
          {changed && !toEarn.length && (needPremium.length
            ? onSale && <a href={to("/premium")} className="btn whitespace-nowrap bg-[#ffc24d] text-[#2a1a00] hover:bg-[#ffd27d]"><Icon name="star" className="h-5 w-5" />{say("Ver o Premium")}</a>
            : <button type="button" className="btn btn-play" disabled={sending} onClick={() => void save()}>{sending ? say("Equipando…") : say("Equipar")}</button>)}
        </div>
      </div>
    </div>
  );
}

interface GroupProps {
  title: string;
  note?: string;
  items: Cosmetic[];
  slot: CosmeticSlot;
  tried: Outfit;
  saved: Outfit;
  who: Wearer;
  fresh: string[];
  counts: Counts;
  look: PlayerLook;
  image?: string | null;
  /** Whether that is a picture that the person sent, and not the village. */
  ownImage: boolean;
  tryOn: (item: Cosmetic) => void;
}

function Group({ title, note, items, slot, tried, saved, who, fresh, counts, look, image, ownImage, tryOn }: GroupProps) {
  if (!items.length) return null;
  return (
    <section className="mt-7">
      <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="title text-[1.9rem]">{title}</h2>{note && <p className="text-[var(--color-text-muted)]">{note}</p>}</div>
      <ul className="pieces" data-slot={slot}>
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" className="piece wakes" data-shut={item.unlock.by === "goal" && !canWear(item, who) ? "" : undefined} data-fresh={fresh.includes(pieceKey(item)) ? "" : undefined} aria-pressed={tried[slot] === item.id} onClick={() => tryOn(item)}>
              <Piece item={item} look={look} image={image} />
              <span className="piece-name">{ownImage && item.slot === "banner" && item.id === "cena" ? say("Sua imagem") : say(item.name)}</span>
              <Key item={item} open={canWear(item, who)} inUse={saved[slot] === item.id} fresh={fresh.includes(pieceKey(item))} counts={counts} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Under the name: whether it is worn, what opens it and how far that is. */
function Key({ item: { unlock }, open, inUse, fresh, counts }: { item: Cosmetic; open: boolean; inUse: boolean; fresh: boolean; counts: Counts }) {
  if (inUse) return <span className="piece-key">{say("Em uso")}</span>;
  if (unlock.by === "premium") return <span className="piece-key" data-key="premium">{!open && <><Icon name="star" className="h-4 w-4" />Premium</>}</span>;
  if (open || unlock.by === "start") return <span className="piece-key" data-key={fresh ? "fresh" : undefined}>{fresh && say("Nova")}</span>;
  return <span className="piece-key"><Progress have={counts[unlock.of]} need={unlock.need} of={unlock.of} /><Icon name="lock" className="piece-lock" /></span>;
}
