import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { TIERS, type Tier } from "@funsona/shared";
import { DAILY_PATH } from "@/lib/daily";
import { savePlay } from "@/lib/last-play";
import { placeOf } from "@/lib/quiz-look";
import { toTop } from "@/lib/scroll";
import type { PlayProps } from "../QuizPlay";
import QuizResultScreen from "../QuizResultScreen";
import ExitDialog from "./ExitDialog";
import { Place } from "./Place";
import type { Item } from "./quiz-content";
import { boardCard, compared, EMPTY_BOARD, moved, TIER_HUES, tierOf, tierResult, type Board } from "./tier-list";
import { useComeBack, useSavedPlay } from "./use-saved-play";
import { useTally } from "./use-tally";
import "@/styles/games.css";
import { say } from "@/lib/say";

/** How far a finger or the mouse goes before a press becomes a drag. */
const DRAG_PX = 7;
/** With fewer than this in the rows there is no list to talk about. */
const ENOUGH = 3;

const tierHue = (tier: Tier) => ({ "--tier": TIER_HUES[tier] }) as CSSProperties;

function Face({ item }: { item: Item }) {
  return item.image_url
    ? <><img src={item.image_url} alt="" draggable={false} /><span className="tier-name">{item.text}</span></>
    : <span className="tier-word title" style={{ "--longest": Math.max(4, ...item.text.split(/\s+/).map((word) => word.length)) } as CSSProperties}>{item.text}</span>;
}

/** The rows with what is in them, to look at. */
export function TierBoard({ items, board, className = "" }: { items: Item[]; board: Board; className?: string }) {
  return (
    <div className={`tier-board ${className}`}>
      {TIERS.map((tier) => (
        <div key={tier} className="tier-row" style={tierHue(tier)}>
          <span className="tier-label title">{tier}</span>
          <ul className="tier-items">
            {board[tier].map((id) => items.find((item) => item.id === id)).filter((item) => item !== undefined).map((item) => <li key={item.id} className="tier-item"><Face item={item} /></li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Rows from S to D and things to put in them: by dragging, by a tap on a letter, or with the keyboard. */
export default function TierPlay({ quiz, currentUserId, onLeave, daily }: PlayProps) {
  const rehearsal = Boolean(onLeave);
  const items = quiz.content.items ?? [];
  const tally = useTally(quiz.slug, rehearsal);
  const [board, setBoard] = useState<Board>(EMPTY_BOARD);
  const [chosen, setChosen] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [said, setSaid] = useState("");
  const [over, setOver] = useState<Tier | "tray" | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);

  const waiting = items.filter(({ id }) => !tierOf(board, id));
  const placed = items.length - waiting.length;
  // What the letters act on: what was tapped, or the next one waiting.
  const held = items.find(({ id }) => id === chosen) ?? waiting[0];
  const { saved, save, again, alreadySaved } = useSavedPlay(quiz.id, { at: 0, nearEnd: waiting.length <= 1, rehearsal });
  useComeBack<Board>(quiz.slug, rehearsal, (kept) => {
    alreadySaved();
    setBoard(kept);
    setDone(true);
  });

  const titleRef = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: string; x: number; y: number; moving: boolean } | null>(null);
  // An item that changes row is drawn again somewhere else, and the focus has to go with it.
  const follow = useRef<string | null>(null);

  useEffect(() => {
    if (!follow.current) return;
    root.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(follow.current)}"]`)?.focus({ preventScroll: true });
    follow.current = null;
  }, [board]);
  useEffect(() => {
    if (!done) return;
    titleRef.current?.focus({ preventScroll: true });
    if (!window.location.hash) toTop(titleRef.current);
  }, [done]);

  function put(item: Item, tier: Tier | null, at?: number) {
    setBoard((before) => moved(before, item.id, tier, at));
    setChosen(null);
    setSaid(tier ? say("{0} em {1}", item.text, tier) : say("{0} fora da lista", item.text));
  }

  function onKeyDown(event: KeyboardEvent, item: Item) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const tier = TIERS.find((name) => name === event.key.toUpperCase());
    const row = tierOf(board, item.id);
    const at = row ? board[row].indexOf(item.id) : -1;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (tier) {
      follow.current = item.id;
      put(item, tier);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      follow.current = item.id;
      put(item, null);
    } else if (row && step && board[row][at + step]) {
      event.preventDefault();
      follow.current = item.id;
      put(item, row, at + step);
    }
  }

  /** The row under the pointer, and the place in it. */
  function target(x: number, y: number, id: string): { row: Tier | "tray"; at?: number } | null {
    const area = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-row]");
    if (!area) return null;
    const row = area.dataset.row as Tier | "tray";
    const others = [...area.querySelectorAll<HTMLElement>("[data-item]")].filter((element) => element.dataset.item !== id);
    const at = others.findIndex((element) => {
      const box = element.getBoundingClientRect();
      return y < box.bottom && x < box.left + box.width / 2;
    });
    return { row, at: at < 0 ? undefined : at };
  }

  const drag = (item: Item) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      press.current = { id: item.id, x: event.clientX, y: event.clientY, moving: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const now = press.current;
      if (!now) return;
      if (!now.moving) {
        if (Math.hypot(event.clientX - now.x, event.clientY - now.y) < DRAG_PX) return;
        now.moving = true;
        setDragged(item.id);
      }
      if (ghost.current) ghost.current.style.translate = `${event.clientX}px ${event.clientY}px`;
      setOver(target(event.clientX, event.clientY, item.id)?.row ?? null);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const now = press.current;
      press.current = null;
      setDragged(null);
      setOver(null);
      if (!now?.moving) return;
      const to = target(event.clientX, event.clientY, item.id);
      if (to) put(item, to.row === "tray" ? null : to.row, to.at);
    },
    // The browser took the finger to scroll.
    onPointerCancel: () => {
      press.current = null;
      setDragged(null);
      setOver(null);
    },
  });

  const chip = (item: Item) => (
    <button
      key={item.id}
      type="button"
      data-item={item.id}
      className="tier-item"
      aria-pressed={held?.id === item.id}
      aria-label={tierOf(board, item.id) ? say("{0}, em {1}", item.text, tierOf(board, item.id)) : item.text}
      data-dragged={dragged === item.id ? "" : undefined}
      onClick={() => setChosen(chosen === item.id ? null : item.id)}
      onKeyDown={(event) => onKeyDown(event, item)}
      {...drag(item)}
    >
      <Face item={item} />
    </button>
  );

  if (done) {
    const list = compared(items, board, tally);
    const byDistance = [...list].filter(({ crowd }) => crowd).sort((a, b) => b.apart - a.apart);
    return (
      <QuizResultScreen
        quiz={quiz}
        result={tierResult(list)}
        saved={saved}
        titleRef={titleRef}
        currentUserId={currentUserId}
        onLeave={onLeave}
        daily={daily}
        emblem={<TierBoard items={items} board={board} className="tier-emblem" />}
        card={boardCard(quiz, items, board)}
        onRestart={() => {
          again();
          setBoard(EMPTY_BOARD);
          setChosen(null);
          setDone(false);
        }}
      >
        {byDistance.length > 0 && (
          <section aria-labelledby="todos" className="lg:col-span-2">
            <h2 id="todos" className="title text-[clamp(2.4rem,7vw,3.4rem)]">{say("Você e todo mundo")}</h2>
            <ol className="tier-crowd">
              {byDistance.map(({ item, mine, crowd }) => (
                <li key={item.id}>
                  {item.image_url ? <img src={item.image_url} alt="" loading="lazy" /> : <span />}
                  <span className="title text-[1.6rem]">{item.text}</span>
                  <span className="tier-pair"><span className="sr-only">{say("Você:")} </span><b style={tierHue(mine)}>{mine}</b><small>{say("você")}</small></span>
                  <span className="tier-pair"><span className="sr-only">{say("Todo mundo:")} </span><b style={tierHue(crowd!)}>{crowd}</b><small>{say("todos")}</small></span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </QuizResultScreen>
    );
  }

  function finish() {
    const result = tierResult(compared(items, board, tally));
    const answers = Object.fromEntries(items.flatMap(({ id }) => { const tier = tierOf(board, id); return tier ? [[id, tier]] : []; }));
    save({ result_type: "PERSONALITY_TALLY", result_value: result.value.slice(0, 120), answers }, result);
    if (!rehearsal) savePlay(quiz.slug, { answers, title: result.title, game: board });
    setDone(true);
  }

  const lifted = items.find(({ id }) => id === dragged);
  return (
    <div ref={root} className="tier stage night tinted" data-dragging={dragged ? "" : undefined}>
      <Place cover={placeOf(quiz)} at={0.5} up={0.4} lit={placed / (items.length || 1)} />
      <div className="stage-shade tier-shade" />
      <div className="stage-top">
        <ExitDialog href={daily ? DAILY_PATH : `/quiz/${quiz.slug}`} answered={placed} onLeave={onLeave} />
      </div>

      <div className="tier-play">
        <h1 className="title tier-title">{quiz.title}</h1>
        <div className="tier-board">
          {TIERS.map((tier) => (
            <div key={tier} className="tier-row" data-row={tier} data-over={over === tier ? "" : undefined} style={tierHue(tier)}>
              <span className="tier-label title">{tier}</span>
              <div className="tier-items" role="group" aria-label={say("Fileira {0}", tier)}>
                {board[tier].map((id) => items.find((item) => item.id === id)).filter((item) => item !== undefined).map(chip)}
              </div>
            </div>
          ))}
        </div>

        <div className="tier-side" data-row="tray" data-over={over === "tray" ? "" : undefined}>
          {held ? (
            <div className="tier-held">
              <div key={held.id} className="tier-big" {...drag(held)}><Face item={held} /></div>
              <div className="min-w-0">
                <p className="font-bold text-[var(--tint-strong)]">{tierOf(board, held.id) ? say("Está em {0}", tierOf(board, held.id)) : say("{0} de {1}", placed + 1, items.length)}</p>
                <h2 className="title tier-ask">{held.text}</h2>
                <div className="tier-letters" role="group" aria-label={say("Onde fica {0}?", held.text)}>
                  {TIERS.map((tier) => <button key={tier} type="button" onClick={() => put(held, tier)} className="title" style={tierHue(tier)}>{tier}</button>)}
                </div>
              </div>
            </div>
          ) : (
            <p className="tier-all"><span className="title">{say("Tudo no lugar")}</span> {say("Toque em um item para trocar de fileira.")}</p>
          )}
          {waiting.length > 1 && <div className="tier-tray no-bar" role="group" aria-label={say("Faltam estes")}>{waiting.map(chip)}</div>}
          <p className="tier-tip">{say("Arraste para a fileira, ou toque na letra.")}</p>
          <div className="tier-end">
            {waiting.length > 0 && placed >= ENOUGH && <p>{say("Os que sobrarem ficam fora da lista.")}</p>}
            <button type="button" onClick={finish} disabled={placed < Math.min(ENOUGH, items.length)} className={`btn h-14 px-8 text-xl ${waiting.length ? "btn-quiet" : "btn-play"}`}>{say("Ver resultado")}</button>
          </div>
        </div>
      </div>
      <p role="status" className="sr-only">{said}</p>
      {lifted && <div ref={ghost} className="tier-ghost tier-item" aria-hidden="true"><Face item={lifted} /></div>}
    </div>
  );
}
