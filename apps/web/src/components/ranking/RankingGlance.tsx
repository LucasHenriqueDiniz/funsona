import { useRef } from "react";
import { money, PLANS, RANKING_NAMES, type RankingGlance as Glance } from "@funsona/shared";
import { Face, nameOf, RankRow } from "@/components/player/Player";
import Icon from "@/components/ui/Icon";
import { useRanking } from "@/lib/use-ranking";
import { number, ordinal, say, text, to } from "@/lib/say";

// The ranking, always in sight: a column on a computer, a strip that opens it on a phone. It is drawn in the browser
// and only there: the names of people stay out of the HTML of the pages that Google indexes.

const IN_THE_WINDOW = { weekly: text("nesta semana"), monthly: text("neste mês"), all_time: text("no geral") };

/** "fecha em 4 dias", for the week and for the month. */
export function closesIn(endsAt: string | null, now = Date.now()): string | null {
  if (!endsAt) return null;
  const days = Math.ceil((new Date(endsAt).getTime() - now) / 864e5);
  return days <= 1 ? say("fecha hoje") : say("fecha em {0} dias", days);
}

/** "Faltam 12 XP": what it takes to have more than somebody. */
export function missingXp(theirs: number, mine: number) {
  const missing = theirs - mine + 1;
  return { verb: missing === 1 ? say("Falta") : say("Faltam"), amount: `${number(missing)} XP` };
}

function Body({ glance }: { glance: Glance }) {
  const { window, top, me } = glance;
  const closes = closesIn(glance.ends_at);
  const below = me?.rank && me.rank > top.length ? me : null;
  // With one place between the last row and the person, "···" would hide exactly the one to pass, so the row is shown.
  const above = below?.next && below.next.rank > top.length ? below.next : null;
  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <h2 id="ranking-de-relance" className="title !whitespace-nowrap text-[1.85rem]">{say(RANKING_NAMES[window])}</h2>
        {closes && <p className="shrink-0 text-[0.92rem] text-[var(--color-text-muted)]">{closes}</p>}
      </div>
      {window !== "weekly" && <p className="mt-2 leading-snug text-[var(--color-text-secondary)]">{say("A semana começou do zero e ainda não tem ninguém. Um quiz já te põe em 1º.")}</p>}

      <ol className="mt-3 grid grid-cols-1 gap-1.5">
        {top.map((entry) => <li key={entry.player.handle}><RankRow {...entry} tight mine={entry.rank === me?.rank} /></li>)}
        {above && above.rank > top.length + 1 && <li className="rank-gap" aria-hidden="true"><i /><i /><i /></li>}
        {above && <li><RankRow {...above} tight /></li>}
        {below && <li><RankRow rank={below.rank!} xp={below.xp} player={below.player} tight mine /></li>}
      </ol>

      {me ? <NextStep glance={glance} /> : (
        <div className="mt-3">
          <p className="leading-snug text-[var(--color-text-secondary)]">{say("Com uma conta, cada quiz novo vale XP e te põe aqui.")}</p>
          <a href={to("/register")} className="btn btn-play mt-3 w-full">{say("Criar conta e entrar no ranking")}</a>
        </div>
      )}
      <a href={to(`/leaderboard?window=${window}`)} className="act mt-1 w-full justify-center">{say("Ver o ranking completo")}<Icon name="next" className="h-4 w-4" /></a>
      {glance.offer && (
        <a href={to("/premium")} className="rank-offer">
          <Icon name="star" className="h-6 w-6" />
          <span><strong>{say("Apareça aqui com a sua cara.")}</strong> <span className="text-[var(--color-text-secondary)]">{say("Premium por")} {money(PLANS.month.cents)} {say("por mês.")}</span></span>
        </a>
      )}
    </>
  );
}

function NextStep({ glance: { me, window } }: { glance: Glance }) {
  if (!me) return null;
  if (!me.rank) return <p className="mt-3 leading-snug text-[var(--color-text-secondary)]">{say("Você ainda não pontuou")} {say(IN_THE_WINDOW[window])}{say(". Um quiz novo já te põe aqui.")}</p>;
  if (!me.next) return <p className="mt-3 font-semibold leading-snug">{say("Você está na frente. Agora é segurar.")}</p>;
  const { verb, amount } = missingXp(me.next.xp, me.xp);
  return (
    <div className="mt-3">
      <p className="leading-snug">{verb} <strong className="tabular-nums">{amount}</strong> {say("para passar")} {nameOf(me.next.player)}</p>
      <div className="rank-chase" aria-hidden="true"><i style={{ width: `${Math.round((me.xp / (me.next.xp + 1)) * 100)}%` }} /></div>
    </div>
  );
}

const Waiting = () => (
  <div role="status" aria-label={say("Carregando o ranking")}>
    <span className="bone block h-8 w-3/4" />
    <div className="mt-4 grid gap-1.5">{[1, 2, 3, 4, 5].map((n) => <span key={n} className="bone block h-[3.6rem]" />)}</div>
  </div>
);

/** The column. It keeps its width even with nothing to show, or the quizzes beside it would jump. */
export function RankingRail() {
  const glance = useRanking();
  if (glance === undefined) return <Waiting />;
  if (!glance?.top.length) return null;
  return <section aria-labelledby="ranking-de-relance"><Body glance={glance} /></section>;
}

/** The strip of a phone. */
export function RankingStrip() {
  const glance = useRanking();
  const sheet = useRef<HTMLDialogElement>(null);
  if (glance === undefined) return <span className="bone block h-[4.25rem] !rounded-2xl" />;
  if (!glance?.top.length) return null;
  const { me, top, window } = glance;
  return (
    <>
      <button type="button" className="rank-strip" aria-haspopup="dialog" onClick={() => sheet.current?.showModal()}>
        {me?.rank ? (
          <>
            <span className="title rank-strip-place">{ordinal(me.rank)}</span>
            <span className="min-w-0 flex-1 text-left leading-tight">
              <strong className="block">{say("Você")} {say(IN_THE_WINDOW[window])}</strong>
              <span className="block truncate text-[var(--color-text-secondary)]">{me.next ? say("{0} para passar {1}", missingXp(me.next.xp, me.xp).amount, nameOf(me.next.player)) : say("Na frente de todo mundo")}</span>
            </span>
          </>
        ) : (
          <>
            <span className="flex -space-x-2.5">{top.slice(0, 3).map(({ player }) => <Face key={player.handle} player={{ ...player, outfit: null }} className="h-10 w-10 rounded-full ring-2 ring-[var(--box)]" />)}</span>
            <span className="min-w-0 flex-1 text-left leading-tight">
              <strong className="block">{say(RANKING_NAMES[window])}</strong>
              <span className="block truncate text-[var(--color-text-secondary)]">{nameOf(top[0].player)} {say("na frente,")} {number(top[0].xp)} XP</span>
            </span>
          </>
        )}
        <Icon name="up" className="h-5 w-5 shrink-0 text-[var(--color-text-muted)]" />
      </button>
      <dialog ref={sheet} className="sheet" aria-labelledby="ranking-de-relance" onClick={(event) => event.target === sheet.current && sheet.current?.close()}>
        <div className="p-5 pb-6">
          <button type="button" className="act -mr-2 -mt-2 mb-1 ml-auto flex !px-2.5" aria-label={say("Fechar")} onClick={() => sheet.current?.close()}><Icon name="close" className="h-6 w-6" /></button>
          <Body glance={glance} />
        </div>
      </dialog>
    </>
  );
}
