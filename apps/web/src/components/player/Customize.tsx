import { useState } from "react";
import { canWear, COSMETICS, DEFAULT_OUTFIT, xpOfLevel, type Cosmetic, type CosmeticSlot, type Outfit, type PlayerLook, type Wearer } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { getAchievementText } from "@/lib/achievements";
import { apiFetch } from "@/lib/auth-fetch";
import { Banner, Face } from "./Player";
import { CommentSpecimen, ProfileSpecimen, RankSpecimen } from "./Specimen";

const SLOTS: { slot: CosmeticSlot; label: string }[] = [
  { slot: "banner", label: "Banner" },
  { slot: "frame", label: "Moldura" },
  { slot: "name", label: "Nome" },
  { slot: "comment", label: "Comentário" },
];
const VIEWS = [
  { view: "profile", label: "Perfil" },
  { view: "comment", label: "Comentário" },
  { view: "ranking", label: "Ranking" },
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
}

/** How an item opens, in a few words. */
function opensBy({ unlock }: Cosmetic): string {
  switch (unlock.by) {
    case "start": return "Seu";
    case "level": return `Nível ${unlock.level}`;
    case "achievement": return getAchievementText(unlock.slug, "pt").name;
    case "premium": return "Premium";
  }
}

/** What is missing for an item that Premium does not open. */
function missing({ name, unlock }: Cosmetic, xp: number): string {
  if (unlock.by === "level") return `${name} abre no nível ${unlock.level}. Faltam ${(xpOfLevel(unlock.level) - xp).toLocaleString("pt-BR")} XP.`;
  if (unlock.by === "achievement") return `${name} abre com a conquista ${getAchievementText(unlock.slug, "pt").name}.`;
  return "";
}

export default function Customize({ player, image, fallback, who, outfit }: CustomizeProps) {
  const [saved, setSaved] = useState(outfit);
  const [tried, setTried] = useState(outfit);
  const [slot, setSlot] = useState<CosmeticSlot>("banner");
  const [view, setView] = useState<View>("profile");
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null);

  const look: PlayerLook = { ...player, outfit: tried };
  const wornItems = COSMETICS.filter((item) => tried[item.slot] === item.id);
  const locked = wornItems.filter((item) => !canWear(item, who));
  const needPremium = locked.filter((item) => item.unlock.by === "premium");
  const toEarn = locked.filter((item) => item.unlock.by !== "premium");
  const changed = SLOTS.some(({ slot }) => tried[slot] !== saved[slot]);

  const items = COSMETICS.filter((item) => item.slot === slot);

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
    const { error } = await apiFetch("/users/me/outfit", { method: "PUT", auth: "required", body: JSON.stringify(tried) });
    setSending(false);
    if (error) return setNote({ bad: true, text: error });
    setSaved(tried);
    setNote({ text: "Pronto. Já aparece no seu perfil, nos comentários e no ranking." });
  }

  return (
    <div className="dress">
      <div className="dress-mirror">
        <div className="tabs dress-views" role="group" aria-label="Ver em">
          {VIEWS.map((item) => <button key={item.view} type="button" aria-current={view === item.view ? "true" : undefined} onClick={() => setView(item.view)}>{item.label}</button>)}
        </div>
        <div className="dress-look" data-view={view}>
          <div data-shows="profile"><p className="dress-where">No perfil</p><ProfileSpecimen player={look} image={image || fallback} /></div>
          <div data-shows="comment"><p className="dress-where">Nos comentários</p><CommentSpecimen player={look}>Refiz mudando duas respostas e virei outra pessoa. Faz sentido.</CommentSpecimen></div>
          <div data-shows="ranking"><p className="dress-where">No ranking</p><RankSpecimen player={look} xp={player.xp} /></div>
        </div>
      </div>

      <div className="min-w-0">
        <div className="tabs dress-slots" role="tablist" aria-label="O que mudar">
          {SLOTS.map((item) => (
            <button key={item.slot} id={`peca-${item.slot}`} type="button" role="tab" aria-selected={slot === item.slot} aria-controls="pecas" onClick={() => open(item.slot)}>{item.label}</button>
          ))}
        </div>

        <div id="pecas" role="tabpanel" aria-labelledby={`peca-${slot}`}>
          <Group title="Suas" items={items.filter((item) => canWear(item, who))} {...{ slot, tried, saved, who, look, image: image || fallback, tryOn }} />
          <Group title="Para conquistar" items={items.filter((item) => !canWear(item, who) && item.unlock.by !== "premium")} {...{ slot, tried, saved, who, look, image, tryOn }} />
          <Group title="Do Premium" note="Dá para experimentar todas." items={items.filter((item) => !canWear(item, who) && item.unlock.by === "premium")} {...{ slot, tried, saved, who, look, image, tryOn }} />
        </div>
      </div>

      <div className="dress-bar" data-open={changed || note ? "" : undefined}>
        <p role="status" className={note?.bad ? "text-[var(--bad-text)]" : ""}>
          {note?.text
            ?? (toEarn.length ? missing(toEarn[0], player.xp)
              : needPremium.length ? (needPremium.length === 1 ? `${needPremium[0].name} é do Premium.` : `${needPremium.length} dessas peças são do Premium.`)
              : changed ? "Ficou bom? Falta equipar." : "")}
        </p>
        <div className="flex gap-2">
          {changed && <button type="button" className="btn btn-quiet" onClick={() => { setTried(saved); setNote(null); }}>Desfazer</button>}
          {changed && !toEarn.length && (needPremium.length
            ? <a href="/premium" className="btn whitespace-nowrap bg-[#ffc24d] text-[#2a1a00] hover:bg-[#ffd27d]"><Icon name="star" className="h-5 w-5" />Ver o Premium</a>
            : <button type="button" className="btn btn-play" disabled={sending} onClick={() => void save()}>{sending ? "Equipando…" : "Equipar"}</button>)}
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
  look: PlayerLook;
  image?: string | null;
  tryOn: (item: Cosmetic) => void;
}

function Group({ title, note, items, slot, tried, saved, who, look, image, tryOn }: GroupProps) {
  if (!items.length) return null;
  return (
    <section className="mt-7">
      <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="title text-[1.9rem]">{title}</h2>{note && <p className="text-[var(--color-text-muted)]">{note}</p>}</div>
      <ul className="pieces" data-slot={slot}>
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" className="piece wakes" aria-pressed={tried[slot] === item.id} onClick={() => tryOn(item)}>
              <Piece item={item} look={look} image={image} />
              <span className="piece-name">{item.name}</span>
              <span className="piece-key" data-key={item.unlock.by}>
                {saved[slot] === item.id ? "Em uso" : canWear(item, who) ? "" : <><Icon name={item.unlock.by === "premium" ? "star" : "lock"} className="h-4 w-4" />{opensBy(item)}</>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The item itself, on its tile. */
function Piece({ item: { slot, id }, look, image }: { item: Cosmetic; look: PlayerLook; image?: string | null }) {
  switch (slot) {
    case "banner":
      return <span className="piece-show"><Banner id={id} image={image} /></span>;
    case "frame":
      return <span className="piece-show"><Face player={{ ...look, outfit: { ...DEFAULT_OUTFIT, frame: id } }} className="h-16 w-16" /></span>;
    case "name":
      return <span className="piece-show"><span className="worn-name cosmetic max-w-full truncate px-3 text-xl font-bold" data-name={id}>{look.display_name.split(" ")[0]}</span></span>;
    case "comment":
      return <span className="piece-show"><span className="bubble cosmetic block !px-4 !py-2.5 text-base" data-comment={id}><span>Que quiz bom!</span></span></span>;
  }
}
