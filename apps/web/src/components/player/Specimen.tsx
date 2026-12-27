import type { CSSProperties } from "react";
import type { PlayerLook } from "@funsona/shared";
import { Banner, bannerHue, Face, inMyColour, mineHue, nameOf, PlayerName, RankRow, worn } from "./Player";
import { say } from "@/lib/say";

// The three places where an outfit shows, small, for who is choosing one: the profile, a comment and the ranking.

export function ProfileSpecimen({ player, image }: { player: PlayerLook; image?: string | null }) {
  const hue = bannerHue(player);
  return (
    <div className="specimen-profile night tinted lively" style={hue === undefined ? undefined : ({ "--hue": hue } as CSSProperties)}>
      <Banner id={worn(player, "banner")} image={image} mine={mineHue(player)} />
      <div className="specimen-person">
        <Face player={player} className="specimen-face" eager />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-[0.95rem] font-bold">
            <span className="rounded-md bg-[var(--tint)] px-2 py-0.5 text-[var(--tint-ink)]">{say("Nível")} {player.level || 1}</span>
            {player.is_premium && <span className="rounded-md bg-[#ffc24d] px-2 py-0.5 text-[#2a1a00]">Premium</span>}
          </p>
          <p className="title worn-name cosmetic mt-1.5 truncate pb-1 text-[2.6rem]" data-name={worn(player, "name")} style={inMyColour(player)}>{nameOf(player)}</p>
        </div>
      </div>
    </div>
  );
}

export function CommentSpecimen({ player, children }: { player: PlayerLook; children: string }) {
  return (
    <div className="remark lively">
      <Face player={player} className="remark-face" />
      <div className="min-w-0">
        <p className="remark-head"><PlayerName player={player} /><span>{say("agora")}</span></p>
        <div className="bubble cosmetic" data-comment={worn(player, "comment")} style={inMyColour(player)}><p>{children}</p></div>
      </div>
    </div>
  );
}

const neighbour = (display_name: string, level: number): PlayerLook => ({ handle: "", display_name, level });

export function RankSpecimen({ player, xp = 540, style }: { player: PlayerLook; xp?: number; style?: CSSProperties }) {
  return (
    <div className="grid gap-1.5" style={style}>
      <div className="opacity-60"><RankRow rank={11} xp={xp + 22} player={neighbour(say("Quem está na frente"), 5)} tight still /></div>
      <RankRow rank={12} xp={xp} player={player} tight still mine />
      <div className="opacity-60"><RankRow rank={13} xp={Math.max(0, xp - 35)} player={neighbour(say("Quem vem atrás"), 4)} tight still /></div>
    </div>
  );
}
