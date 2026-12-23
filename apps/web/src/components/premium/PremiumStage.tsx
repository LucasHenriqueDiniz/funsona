import { useState } from "react";
import { cosmetic, money, PLANS, type Outfit, type PlayerLook } from "@funsona/shared";
import { Banner, Face, PlayerName, RankRow, worn } from "@/components/player/Player";
import Icon from "@/components/ui/Icon";

// The page opens inside one of the banners, and whoever is looking wears the whole set.
const SETS: Outfit[] = [
  { banner: "aurora", frame: "prisma", name: "arcoiris", comment: "vidro" },
  { banner: "neon", frame: "orbita", name: "arcoiris", comment: "letreiro" },
  { banner: "lava", frame: "coroa", name: "fogo", comment: "letreiro" },
  { banner: "petalas", frame: "pulso", name: "ouro", comment: "vidro" },
  { banner: "constelacao", frame: "orbita", name: "ouro", comment: "vidro" },
  { banner: "holo", frame: "pixel", name: "arcoiris", comment: "quadrinho" },
];

interface PremiumStageProps {
  player: PlayerLook & { xp: number };
  subscriber: boolean;
}

export default function PremiumStage({ player, subscriber }: PremiumStageProps) {
  const [set, setSet] = useState(SETS[0]);
  const look: PlayerLook = { ...player, is_premium: true, outfit: set };
  return (
    <section className="premium-stage night lively">
      <Banner key={set.banner} id={set.banner} />
      <div className="premium-shade" />
      <div className="premium-words">
        <h1 className="title text-[clamp(4.2rem,min(17vw,24svh),11rem)]">FunSona Premium</h1>
        <p className="mt-5 max-w-xl text-xl font-medium leading-snug lg:text-2xl">
          Seu perfil, seus comentários e seu lugar no ranking com a sua cara. E mais controle sobre os quizzes que você cria.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
          {subscriber ? (
            <>
              <a href="/profile/customize" className="btn premium-buy max-sm:w-full"><Icon name="brush" className="h-5 w-5" />Escolher o que usar</a>
              <p className="font-semibold">Você já é Premium.</p>
            </>
          ) : (
            <>
              <a href="#preco" className="btn premium-buy max-sm:w-full">Assinar por {money(PLANS.month.cents)} por mês</a>
              <a href="/profile/customize" className="act !text-white max-sm:w-full max-sm:justify-center">Experimentar no meu perfil<Icon name="next" className="h-4 w-4" /></a>
            </>
          )}
        </div>
      </div>

      <div className="premium-look" aria-label="Como fica">
        <div className="remark">
          <Face player={look} className="premium-face" />
          <div className="min-w-0 self-end">
            <p className="remark-head"><PlayerName player={look} className="!text-2xl" /></p>
            <div className="bubble cosmetic" data-comment={worn(look, "comment")}><p>É assim que você aparece nos comentários.</p></div>
          </div>
        </div>
        <RankRow rank={12} xp={player.xp} player={look} still />
      </div>

      <div className="premium-sets" role="group" aria-label="Trocar o conjunto">
        {SETS.map((one) => (
          <button key={one.banner} type="button" aria-pressed={one === set} onClick={() => setSet(one)}>
            <Banner id={one.banner} />
            <span>{cosmetic("banner", one.banner)?.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
