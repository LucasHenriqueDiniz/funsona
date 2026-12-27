import "@/styles/cosmetics.css";
import "@/styles/player.css";
import type { CSSProperties } from "react";
import { COLOURS, colourOf, DEFAULT_OUTFIT, type CosmeticSlot, type PlayerLook } from "@funsona/shared";
import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import { number, say, to } from "@/lib/say";

// A person, dressed. The look of each item is in styles/cosmetics.css, and who may wear what is answered by the API:
// what arrives here is only shown.

export const worn = (player: Pick<PlayerLook, "outfit">, slot: CosmeticSlot) => player.outfit?.[slot] || DEFAULT_OUTFIT[slot];
export const nameOf = (player: Pick<PlayerLook, "display_name" | "handle">) => player.display_name || player.handle || say("Anônimo");
export const profileHref = (player: Pick<PlayerLook, "handle">) => (player.handle ? to(`/profile/${player.handle}`) : undefined);

type Coloured = Pick<PlayerLook, "handle" | "outfit">;
/** The person's own colour, for the pieces that use it. */
export const mineHue = (player: Coloured): number => COLOURS[colourOf(player)].hue;
export const inMyColour = (player: Coloured) => ({ "--mine": mineHue(player) }) as CSSProperties;

/** The colour each banner gives to what is around it. "cena" takes it from its picture. */
const HUES: Record<string, number> = { noite: 285, poente: 350, mata: 165, mar: 230, gibi: 85, brasa: 35, aurora: 175, constelacao: 275, neon: 330, petalas: 355, lava: 40, holo: 300 };
export function bannerHue(player: Coloured): number | undefined {
  const banner = worn(player, "banner");
  return banner === "cor" ? mineHue(player) : HUES[banner];
}

/** The picture in its frame. The size comes from the class. */
export function Face({ player, className = "", eager }: { player: PlayerLook; className?: string; eager?: boolean }) {
  return (
    <span className={`frame cosmetic ${className}`} data-frame={worn(player, "frame")} style={inMyColour(player)}>
      <Avatar name={nameOf(player)} url={player.avatar_url} eager={eager} />
    </span>
  );
}

/** The name in its colour, and the small mark of who is Premium. */
export function PlayerName({ player, className = "" }: { player: PlayerLook; className?: string }) {
  return (
    <span className={`player-name ${className}`}>
      <span className="worn-name cosmetic" data-name={worn(player, "name")} style={inMyColour(player)}>{nameOf(player)}</span>
      {player.is_premium && <span className="premium-mark" title="Premium"><Icon name="star" className="h-full w-full" /><span className="sr-only">Premium</span></span>}
    </span>
  );
}

/** A banner drawn by the site. `image` is what the item "cena" shows: the person's own picture. `mine` is their hue, for
 *  the one that comes in it. */
export function Banner({ id, image, mine }: { id: string; image?: string | null; mine?: number }) {
  return (
    <span className="banner cosmetic" data-banner={id} aria-hidden="true" style={mine === undefined ? undefined : ({ "--mine": mine } as CSSProperties)}>
      {id === "cena" && image && <img src={image} alt="" loading="lazy" decoding="async" />}
    </span>
  );
}

interface RankRowProps {
  /** Null is the row shown for its looks, with a star in the place of the number. */
  rank: number | string | null;
  xp?: number;
  player: PlayerLook;
  /** The row of who is looking. */
  mine?: boolean;
  /** In the narrow column: the XP goes under the name. */
  tight?: boolean;
  still?: boolean;
  style?: CSSProperties;
}

/** A place in the ranking. Whoever chose a banner has it behind the row, dark enough to read over. */
export function RankRow({ rank, xp, player, mine, tight, still, style }: RankRowProps) {
  const banner = worn(player, "banner");
  const href = still ? undefined : profileHref(player);
  const Tag = href ? "a" : "div";
  const points = xp === undefined ? null : <><strong>{number(xp)}</strong> XP</>;
  return (
    <Tag href={href} className={`rank-row wakes ${banner === "cena" ? "" : "night"} ${mine ? "lively" : ""}`} data-tight={tight ? "" : undefined} data-mine={mine ? "" : undefined} data-place={typeof rank === "number" && rank <= 3 ? rank : undefined} style={style}>
      {banner !== "cena" && <Banner id={banner} mine={mineHue(player)} />}
      <span className="rank-place title">{rank ?? <Icon name="star" className="mx-auto h-6 w-6" />}</span>
      <Face player={player} className="rank-face" />
      <span className="rank-who">
        <PlayerName player={player} />
        <span className="rank-note">{tight ? points : <>{player.handle && `@${player.handle} · `}{say("Nível")} {player.level || 1}</>}</span>
      </span>
      {!tight && <span className="rank-xp">{points}</span>}
      {mine && <span className="rank-you">{say("Você")}</span>}
    </Tag>
  );
}
