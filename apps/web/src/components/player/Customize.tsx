import { useState, type CSSProperties } from "react";
import { canWear, COLOUR_IDS, COLOURS, colourOf, COSMETICS, DEFAULT_OUTFIT, type Cosmetic, type CosmeticSlot, type Outfit, type PlayerLook, type Wearer } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { getAchievementText } from "@/lib/achievements";
import { apiFetch } from "@/lib/auth-fetch";
import { Banner, Face, inMyColour, mineHue } from "./Player";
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
  /** By the slug of the achievement. */
  goals: Goals;
  /** Whether anybody can buy Premium today. If not, its pieces show only to who has it. */
  onSale: boolean;
}

/** How far somebody is from an achievement. */
export interface Goal {
  have: number;
  need: number;
  /** What the API counts for it, such as "xp". */
  of: string;
}
export type Goals = Record<string, Goal>;

const UNITS: Record<string, [string, string]> = {
  quiz_count: ["quiz jogado", "quizzes jogados"],
  xp: ["XP", "XP"],
  streak: ["dia seguido", "dias seguidos"],
  quiz_created: ["quiz criado", "quizzes criados"],
  likes_received: ["curtida recebida", "curtidas recebidas"],
};
const counted = (n: number, of: string) => `${n.toLocaleString("pt-BR")} ${UNITS[of]?.[n === 1 ? 0 : 1] ?? ""}`;

/** What is missing for an item that Premium does not open. */
function missing({ name, unlock }: Cosmetic, goals: Goals): string {
  if (unlock.by !== "achievement") return "";
  const goal = goals[unlock.slug];
  const left = goal ? goal.need - goal.have : 0;
  return `${name} abre com a conquista ${getAchievementText(unlock.slug, "pt").name}${left > 0 ? `. ${left === 1 ? "Falta" : "Faltam"} ${counted(left, goal.of)}` : ""}.`;
}

export default function Customize({ player, image, fallback, who, outfit, goals, onSale }: CustomizeProps) {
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
  const changed = tried.colour !== saved.colour || SLOTS.some(({ slot }) => tried[slot] !== saved[slot]);
  const colour = colourOf(look);

  const items = COSMETICS.filter((item) => item.slot === slot);
  const group = { slot, tried, saved, who, goals, look, image: image || fallback, ownImage: Boolean(image), tryOn };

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
        <fieldset className="dress-colours">
          <legend className="title text-[1.9rem]">Sua cor</legend>
          <div>
            {COLOUR_IDS.map((id) => (
              <label key={id} title={COLOURS[id].name} style={{ "--mine": COLOURS[id].hue } as CSSProperties}>
                <input type="radio" name="colour" checked={colour === id} onChange={() => { setTried({ ...tried, colour: id }); setNote(null); }} className="sr-only" />
                <i /><span className="sr-only">{COLOURS[id].name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="tabs dress-slots" role="tablist" aria-label="O que mudar">
          {SLOTS.map((item) => (
            <button key={item.slot} id={`peca-${item.slot}`} type="button" role="tab" aria-selected={slot === item.slot} aria-controls="pecas" onClick={() => open(item.slot)}>{item.label}</button>
          ))}
        </div>

        <div id="pecas" role="tabpanel" aria-labelledby={`peca-${slot}`}>
          <Group title="De todo mundo" items={items.filter(({ unlock }) => unlock.by === "start")} {...group} />
          <Group title="Por conquista" note="Abrem sozinhas quando você chega lá." items={items.filter(({ unlock }) => unlock.by === "achievement")} {...group} />
          {(who.is_premium || onSale) && <Group title="Premium" note={who.is_premium ? undefined : "Dá para experimentar todas."} items={items.filter(({ unlock }) => unlock.by === "premium")} {...group} />}
        </div>
      </div>

      <div className="dress-bar" data-open={changed || note ? "" : undefined}>
        <p role="status" className={note?.bad ? "text-[var(--bad-text)]" : ""}>
          {note?.text
            ?? (toEarn.length ? missing(toEarn[0], goals)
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
  goals: Goals;
  look: PlayerLook;
  image?: string | null;
  /** Whether that is a picture that the person sent, and not the village. */
  ownImage: boolean;
  tryOn: (item: Cosmetic) => void;
}

function Group({ title, note, items, slot, tried, saved, who, goals, look, image, ownImage, tryOn }: GroupProps) {
  if (!items.length) return null;
  return (
    <section className="mt-7">
      <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="title text-[1.9rem]">{title}</h2>{note && <p className="text-[var(--color-text-muted)]">{note}</p>}</div>
      <ul className="pieces" data-slot={slot}>
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" className="piece wakes" aria-pressed={tried[slot] === item.id} onClick={() => tryOn(item)}>
              <Piece item={item} look={look} image={image} />
              <span className="piece-name">{ownImage && item.slot === "banner" && item.id === "cena" ? "Sua imagem" : item.name}</span>
              <Key item={item} open={canWear(item, who)} inUse={saved[slot] === item.id} goals={goals} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Under the name: whether it is worn, what opens it and how far that is. */
function Key({ item: { unlock }, open, inUse, goals }: { item: Cosmetic; open: boolean; inUse: boolean; goals: Goals }) {
  if (inUse) return <span className="piece-key">Em uso</span>;
  if (unlock.by === "start") return <span className="piece-key" />;
  if (unlock.by === "premium") return <span className="piece-key" data-key="premium">{!open && <><Icon name="star" className="h-4 w-4" />Premium</>}</span>;
  const { name } = getAchievementText(unlock.slug, "pt");
  const goal = goals[unlock.slug];
  if (open) return <span className="piece-key"><Icon name="check" className="h-4 w-4" />{name}</span>;
  return (
    <span className="piece-key">
      <Icon name="lock" className="h-4 w-4" />{name}
      {goal && (
        <span className="piece-goal">
          <span>{goal.have.toLocaleString("pt-BR")} de {counted(goal.need, goal.of)}</span>
          <i style={{ "--part": goal.have / goal.need } as CSSProperties} />
        </span>
      )}
    </span>
  );
}

/** The item itself, on its tile. */
function Piece({ item: { slot, id }, look, image }: { item: Cosmetic; look: PlayerLook; image?: string | null }) {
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
