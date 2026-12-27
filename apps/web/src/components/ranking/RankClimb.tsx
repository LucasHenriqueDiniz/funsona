import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { RANKING_NAMES, type RankingClimb } from "@funsona/shared";
import { nameOf, RankRow } from "@/components/player/Player";
import { CLIMB_ID } from "@/lib/guest-plays";
import { missingXp } from "./RankingGlance";
import Icon from "@/components/ui/Icon";
import { ordinal, say, text, to as page } from "@/lib/say";

const IN_THE_RANKING = { weekly: text("no ranking da semana"), monthly: text("no ranking do mês"), all_time: text("no ranking geral") };
const places = (n: number) => (n === 1 ? say("1 posição") : say("{0} posições", n));

/** The list is there for a moment before anybody moves. */
const LOOK_MS = 700;
/** From the first row passed to the last one, however many they are. */
const CLIMB_MS = 2600;
const MOST_PER_ROW_MS = 620;
/** The header of the site and some air under it: what a screen has besides the list. */
const TAKEN_PX = 90;
const FEWEST_ROWS = 4;

interface RankClimbProps {
  climb: RankingClimb;
  xpGained: number;
  /** Nobody is signed in: the place is the one this play would be worth, and this is how to take it. */
  invite?: ReactNode;
}

/** What a play did in the ranking. The person starts where they were, their XP counts up, and with it they pass one row
 *  after the other. */
export function RankClimb({ climb, xpGained, invite }: RankClimbProps) {
  const { from, to, window: span } = climb;
  const at = climb.around.findIndex((entry) => entry.mine);
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  // As many rows as the screen can show at once: the person climbs from the bottom of it, and has to be in sight.
  const [most, setMost] = useState(climb.around.length);
  const around = climb.around.slice(0, Math.max(most, at + 1));
  const passed = around.length - 1 - at;
  // How much of the way is behind, from 0 to 1. The page comes with the end of it, for who sees no motion.
  const [way, setWay] = useState(1);
  const [moving, setMoving] = useState(false);
  const frame = useRef(0);

  useLayoutEffect(() => {
    if (!root.current || !list.current) return;
    const [box, rows] = [root.current.getBoundingClientRect(), list.current.getBoundingClientRect()];
    // Beside the text, the list has the whole height; under it, what is left.
    const text = rows.left > box.left + 1 ? 0 : rows.top - box.top;
    const row = rows.height / list.current.children.length;
    setMost(Math.max(FEWEST_ROWS, Math.floor((window.innerHeight - TAKEN_PX - text) / row)));
  }, [climb]);

  const start = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const span = Math.max(900, Math.min(CLIMB_MS, passed * MOST_PER_ROW_MS));
    let first: number | undefined;
    setMoving(true);
    setWay(0);
    frame.current = requestAnimationFrame(function step(now) {
      first ??= now;
      const part = Math.min(1, Math.max(0, (now - first - LOOK_MS) / span));
      // It leaves slowly and arrives slowly.
      setWay(part < 0.5 ? 2 * part * part : 1 - (2 - 2 * part) ** 2 / 2);
      if (part < 1) frame.current = requestAnimationFrame(step);
      else setMoving(false);
    });
  }, [passed]);

  // It climbs when most of the list can be seen.
  useLayoutEffect(() => {
    const element = list.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setWay(0);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      start();
    }, { threshold: Math.min(0.75, (window.innerHeight * 0.5) / element.offsetHeight) });
    seen.observe(element);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [start]);

  // Back from the sign-up: the address asks for this place, and it only exists now.
  useEffect(() => {
    if (window.location.hash === `#${CLIMB_ID}`) root.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);

  if (at < 0) return null;
  const me = around[at];
  const above = around[at - 1];
  const behind = Math.floor(way * passed + 0.0001);
  const xp = Math.round(me.xp - xpGained * (1 - way));
  // Between the rows drawn there may be more places than rows. Who had no XP comes in under the last one.
  const last = from ?? to + climb.around.length - 1 - at;
  const rank = Math.round(last - (last - to) * way);
  const done = way === 1 && !moving;
  const heading = invite ? say("Você entraria em {0}", ordinal(to)) : from === null ? say("Você entrou em {0}", ordinal(to)) : from > to ? say("Você subiu {0}", places(from - to)) : say("Você segue em {0}", ordinal(to));

  return (
    <section ref={root} aria-labelledby={CLIMB_ID} className="climb scroll-mt-20" data-done={done ? "" : undefined}>
      <div className="relative">
        <p className="climb-xp" aria-hidden="true"><Icon name="star" className="h-6 w-6" />+{Math.round(xpGained * way)} XP</p>
        {!done && <p className="climb-place title" aria-hidden="true">{ordinal(rank)}</p>}
        <h2 id={CLIMB_ID} className="title mt-3 scroll-mt-28 text-[clamp(2.6rem,7vw,4.6rem)]">{heading}</h2>
        <p className="mt-2 text-lg leading-snug text-[var(--color-text-secondary)]">
          {invite ? <>{say("Este quiz valeu")} <strong className="text-[var(--color-text-primary)]">{xpGained} XP</strong> {say(IN_THE_RANKING[span])}{say(". Crie uma conta e salve seu resultado: ele conta de verdade e já abre sua primeira moldura.")}</> : <>
            {say(RANKING_NAMES[span])}{say(", com os")} {xpGained} {say("XP deste quiz.")}
            {above && <> {missingXp(above.xp, me.xp).verb} <strong className="text-[var(--color-text-primary)]">{missingXp(above.xp, me.xp).amount}</strong> {say("para passar")} {nameOf(above.player)}.</>}
          </>}
        </p>
        {invite ?? (
          <div className="-ml-3 mt-1 flex flex-wrap">
            <a href={page(`/leaderboard?window=${span}`)} className="act">{say("Ver o ranking completo")}<Icon name="next" className="h-4 w-4" /></a>
            {passed > 0 && <button type="button" onClick={start} className="act climb-again" disabled={!done}><Icon name="again" className="h-4 w-4" />{say("Ver de novo")}</button>}
          </div>
        )}
      </div>
      <ol ref={list} className="grid grid-cols-1 gap-1.5">
        {around.map((entry, i) => {
          if (i === at) {
            return (
              <li key="me" className="climb-me" style={{ "--down": passed - way * passed } as CSSProperties}>
                <RankRow rank={rank} xp={xp} player={invite ? { ...entry.player, display_name: say("Você") } : entry.player} mine still={Boolean(invite)} />
              </li>
            );
          }
          // The rows under the person, from the last one up, are the ones already passed.
          const waiting = i > at && around.length - i > behind;
          return (
            <li key={entry.player.handle || i} className="climb-other" data-waiting={waiting ? "" : undefined} data-passed={i > at && !waiting && way < 1 ? "" : undefined}>
              <RankRow rank={entry.rank - (waiting ? 1 : 0)} xp={entry.xp} player={entry.player} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** For who played with no account: the way to make this result count. It goes back to the result, which is waiting. */
export function SaveWithAccount({ slug }: { slug: string }) {
  return <a href={page(`/register?redirect=${encodeURIComponent(`/quiz/${slug}/play#${CLIMB_ID}`)}`)} className="btn btn-play mt-5 h-14 px-7 text-xl max-sm:w-full">{say("Criar conta e salvar")}</a>;
}

/** The same, when the ranking did not answer. */
export function ClimbInvite({ slug }: { slug: string }) {
  return (
    <section aria-label={say("Ranking")} className="rounded-[1.25rem] bg-[var(--box)] p-5 sm:p-7">
      <h2 className="title text-[clamp(2.1rem,5vw,3rem)]">{say("Crie uma conta e salve seu resultado")}</h2>
      <p className="mt-2 max-w-xl text-lg leading-snug text-[var(--color-text-secondary)]">{say("Com uma conta, este quiz vira XP e você entra no ranking da semana.")}</p>
      <SaveWithAccount slug={slug} />
    </section>
  );
}
