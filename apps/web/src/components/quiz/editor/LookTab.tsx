import type { CSSProperties } from "react";
import Icon from "@/components/ui/Icon";
import { coverHue, coverPicture } from "@/lib/picture";
import { hueOf, placeOf, sceneOf } from "@/lib/quiz-look";
import { SCENES } from "@/lib/scenes";
import type { TabProps } from "./parts";

const SCENE_NAMES: Record<keyof typeof SCENES, string> = {
  islands: "Ilhas",
  room: "Quarto",
  ship: "Navio",
  tower: "Torre",
  village: "Vila",
  street: "Rua",
  library: "Biblioteca",
  castle: "Castelo",
  stadium: "Estádio",
  table: "Mesa",
};

const COLOURS: [string, number][] = [
  ["Vermelho", 20], ["Laranja", 55], ["Dourado", 85], ["Verde", 145], ["Água", 190], ["Azul", 245], ["Roxo", 290], ["Rosa", 345],
];

/** Where the quiz happens and in which colour. Anybody tries it; publishing with it is Premium. */
export default function LookTab({ draft, change, premium }: TabProps & { premium: boolean }) {
  const { theme, coverUrl } = draft;
  const look = { cover_url: coverUrl || SCENES.table, settings: { theme } };
  const hue = hueOf(look);
  const place = placeOf(look);
  const scene = theme?.scene ?? null;
  const set = (part: Partial<NonNullable<typeof theme>>) => {
    const next = { scene: theme?.scene ?? null, hue: theme?.hue ?? null, ...part };
    change({ theme: next.scene === null && next.hue === null ? null : next });
  };

  return (
    <div className="mt-7 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-8">
        <div>
          <h2 className="title text-[2.6rem]">Visual</h2>
          <p className="mt-1 text-lg text-[var(--color-text-secondary)]">
            {premium ? "O lugar e a cor de quem está jogando o seu quiz." : "Experimente à vontade. Para publicar com outro cenário ou outra cor, só com o Premium."}
          </p>
        </div>

        <fieldset>
          <legend className="mb-2 font-bold">Cenário</legend>
          <div className="look-scenes">
            <label className="look-scene">
              <input type="radio" name="scene" checked={scene === null} onChange={() => set({ scene: null })} className="sr-only" />
              {coverUrl ? <img src={coverPicture(coverUrl, 640)} alt="" loading="lazy" /> : <span className="look-none"><Icon name="image" className="h-7 w-7" /></span>}
              <span>A capa do quiz</span>
            </label>
            {(Object.keys(SCENES) as (keyof typeof SCENES)[]).map((name) => (
              <label key={name} className="look-scene">
                <input type="radio" name="scene" checked={scene === name} onChange={() => set({ scene: name })} className="sr-only" />
                <img src={coverPicture(SCENES[name], 640)} alt="" loading="lazy" />
                <span>{SCENE_NAMES[name]}{!premium && <Icon name="star" className="h-4 w-4 text-[#ffc24d]" />}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-bold">Cor</legend>
          <div className="look-colours">
            <label className="look-colour" style={{ "--c": coverHue(sceneOf(scene) ?? look.cover_url) } as CSSProperties}>
              <input type="radio" name="colour" checked={(theme?.hue ?? null) === null} onChange={() => set({ hue: null })} className="sr-only" />
              <i /><span>Do cenário</span>
            </label>
            {COLOURS.map(([name, value]) => (
              <label key={value} className="look-colour" style={{ "--c": value } as CSSProperties}>
                <input type="radio" name="colour" checked={theme?.hue === value} onChange={() => set({ hue: value })} className="sr-only" />
                <i /><span>{name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {!premium && theme && (
          <div className="note flex-wrap items-center justify-between">
            <p>Este visual é do Premium. Sem ele, o quiz sai com a capa e a cor dela.</p>
            <span className="flex flex-wrap gap-2">
              <button type="button" onClick={() => change({ theme: null })} className="act">Voltar ao padrão</button>
              <a href="/premium" target="_blank" rel="noopener" className="btn bg-[#ffc24d] text-[#2a1a00] hover:bg-[#ffd27d]"><Icon name="star" className="h-5 w-5" />Ver o Premium</a>
            </span>
          </div>
        )}
      </div>

      {/* The play screen, small. */}
      <div aria-hidden="true" inert>
        <div className="look-view night tinted" style={{ "--hue": hue } as CSSProperties}>
          {place && <img key={place} src={coverPicture(place, 1280)} alt="" />}
          <div className="speech px-4 pb-4 pt-6">
            <p className="speech-name">Pergunta 1 de 10</p>
            <p className="title text-[1.9rem]">{draft.questions[0]?.text.trim() || "Assim fica a sua pergunta"}</p>
          </div>
          {["Primeira resposta", "Segunda resposta"].map((text, i) => (
            <p key={text} className="choice !min-h-12 !text-base" aria-pressed={i === 1}><span className="choice-letter">{"AB"[i]}</span>{text}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
