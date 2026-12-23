import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { RankingClimb } from "@funsona/shared";
import { nameOf, RankRow } from "@/components/player/Player";
import { missingXp } from "./RankingGlance";
import Icon from "@/components/ui/Icon";

const WINDOWS = { weekly: "da semana", monthly: "do mês", all_time: "geral" };
const places = (n: number) => (n === 1 ? "1 posição" : `${n} posições`);

/** What a play did in the ranking: the person's row climbs over the ones it passed. */
export function RankClimb({ climb, xpGained }: { climb: RankingClimb; xpGained: number }) {
  const list = useRef<HTMLOListElement>(null);
  const [climbed, setClimbed] = useState(false);
  // It climbs when somebody can see it.
  useEffect(() => {
    if (!list.current) return;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setClimbed(true);
      seen.disconnect();
    }, { threshold: 0.6 });
    seen.observe(list.current);
    return () => seen.disconnect();
  }, []);

  const { from, to, around, window } = climb;
  const mine = around.findIndex((entry) => entry.mine);
  if (mine < 0) return null;
  const above = around[mine - 1];
  const passed = around.length - 1 - mine;
  const heading = from === null ? `Você entrou em ${to}º` : from > to ? `Você subiu ${places(from - to)}` : `Você segue em ${to}º`;

  return (
    <section aria-labelledby="subida" className="climb" data-climbed={climbed || !passed ? "" : undefined} style={{ "--passed": passed } as CSSProperties}>
      <div>
        <h2 id="subida" className="title scroll-mt-28 text-[clamp(2.6rem,7vw,4.2rem)]">{heading}</h2>
        <p className="mt-2 text-lg leading-snug text-[var(--color-text-secondary)]">
          Ranking {WINDOWS[window]}, com os {xpGained} XP deste quiz.
          {above && <> {missingXp(above.xp, around[mine].xp).verb} <strong className="text-[var(--color-text-primary)]">{missingXp(above.xp, around[mine].xp).amount}</strong> para passar {nameOf(above.player)}.</>}
        </p>
        <a href={`/leaderboard?window=${window}`} className="act -ml-3 mt-1">Ver o ranking completo<Icon name="next" className="h-4 w-4" /></a>
      </div>
      <ol ref={list} className="grid grid-cols-1 gap-1.5">
        {around.map((entry, i) => (
          <li key={entry.player.handle} className={i === mine ? "climb-me" : i > mine ? "climb-passed" : ""}>
            <RankRow rank={entry.rank} xp={entry.xp} player={entry.player} mine={i === mine} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Without an account the XP goes to nobody. Said once, under the result. */
export function ClimbInvite({ slug }: { slug: string }) {
  return (
    <section aria-label="Ranking" className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 rounded-[1.25rem] bg-[var(--box)] p-5 sm:p-7">
      <div className="max-w-xl">
        <h2 className="title text-[clamp(2.1rem,5vw,3rem)]">Seu XP ficou sem dono</h2>
        <p className="mt-2 text-lg leading-snug text-[var(--color-text-secondary)]">Com uma conta, cada quiz novo vale XP, e você entra no ranking da semana já no primeiro.</p>
      </div>
      <a href={`/register?redirect=${encodeURIComponent(`/quiz/${slug}`)}`} className="btn btn-play max-sm:w-full">Criar conta</a>
    </section>
  );
}
