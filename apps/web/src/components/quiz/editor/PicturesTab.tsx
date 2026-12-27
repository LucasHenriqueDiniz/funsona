import { FEWEST, GUESS, REVEALS, type Reveal } from "@funsona/shared";
import { Field } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { newPicture } from "@/lib/editable-quiz";
import PictureRights from "@/components/ui/PictureRights";
import PictureField from "./PictureField";
import RevealDemo from "./RevealDemo";
import { SAMPLES } from "./samples";
import { changed, changedById, fieldId, MoveButtons, Part, RemoveButton, swapped, without, AddButton, type TabProps } from "./parts";
import { say, text, type Unsaid } from "@/lib/say";

const EFFECTS: Record<Reveal, Unsaid> = { tiles: text("Quadrados"), pixels: text("Pixels"), zoom: text("De pertinho") };

/** The pictures of a guessing quiz, and how they show themselves. */
export default function PicturesTab({ draft, change, onUploading }: TabProps) {
  const { pictures, reveal, ask } = draft;
  const sample = pictures.find(({ image_url }) => image_url)?.image_url ?? SAMPLES.lisboa;
  const answers = pictures.map(({ answer }) => answer.trim()).filter(Boolean);

  return (
    <div className="mt-7">
      <h2 className="title text-[2.6rem]">{say("Imagens")}</h2>
      <p className="mt-1 max-w-2xl text-lg text-[var(--color-text-secondary)]">
        {say("Cada uma leva")} {GUESS.seconds} {say("segundos para aparecer inteira. Responder antes vale mais pontos.")}
      </p>
      <PictureRights />

      <div className="mt-7 grid gap-x-10 gap-y-7 lg:grid-cols-2">
        <Field label={say("A pergunta")} type="text" maxLength={120} value={ask} onChange={(e) => change({ ask: e.target.value })} placeholder={say("Ex.: Que cidade é essa?")} hint={say("Vale para todas as imagens. Sem ela, aparece “O que é isto?”.")} />
        <fieldset>
          <legend className="mb-1.5 font-bold">{say("Como a imagem aparece")}</legend>
          <div className="grid grid-cols-3 gap-2.5">
            {REVEALS.map((effect) => (
              <label key={effect} className="pick !p-2 text-center">
                <input type="radio" name="reveal" value={effect} checked={reveal === effect} onChange={() => change({ reveal: effect })} className="sr-only" />
                <span className="block aspect-[4/3] overflow-hidden rounded-lg"><RevealDemo effect={effect} src={sample} /></span>
                <span className="font-bold">{say(EFFECTS[effect])}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <ol className="mt-11 grid gap-x-6 gap-y-10 lg:grid-cols-2">
        {pictures.map((picture, i) => {
          const set = (part: Partial<typeof picture>) => change({ pictures: changed(pictures, i, part) });
          return (
            <Part key={picture.id} name={say("Imagem {0}", i + 1)}>
              <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <PictureField id={fieldId("content", "questions", i, "image_url")} className="picture-square" label={say("imagem {0}", i + 1)} url={picture.image_url} onUploading={onUploading} onChange={(image_url) => change((now) => ({ pictures: changedById(now.pictures, picture.id, { image_url }) }))}>{say("Imagem")}</PictureField>
                <div className="min-w-0">
                  <div className="flex items-start">
                    <input
                      id={fieldId("content", "questions", i, "answer")}
                      type="text"
                      required
                      maxLength={60}
                      aria-label={say("O que é a imagem {0}", i + 1)}
                      value={picture.answer}
                      onChange={(e) => set({ answer: e.target.value })}
                      className="input-title title !text-[clamp(1.6rem,5vw,2.2rem)]"
                      placeholder={say("O que é")}
                    />
                    {pictures.length > FEWEST.GUESS && <RemoveButton label={say("Remover imagem {0}", i + 1)} onClick={() => change({ pictures: without(pictures, i) })} />}
                  </div>
                  {picture.wrong ? (
                    <div className="mt-2 grid gap-2">
                      {picture.wrong.map((text, w) => (
                        <input
                          key={w}
                          id={w === 0 ? fieldId("content", "questions", i, "wrong") : undefined}
                          type="text"
                          maxLength={60}
                          aria-label={say("Resposta errada {0} da imagem {1}", w + 1, i + 1)}
                          value={text}
                          onChange={(e) => set({ wrong: picture.wrong!.map((one, n) => (n === w ? e.target.value : one)) })}
                          className="input !min-h-11 !py-2"
                          placeholder={say("Resposta errada {0}", w + 1)}
                        />
                      ))}
                      <button type="button" onClick={() => set({ wrong: null })} className="act -ml-3 justify-self-start"><Icon name="again" />{say("Usar as das outras imagens")}</button>
                    </div>
                  ) : (
                    <>
                      <p className="mt-1 leading-snug text-[var(--color-text-secondary)]">{answers.length < FEWEST.GUESS ? say("As respostas erradas vêm das outras imagens. Escreva o que é cada uma.") : say("As respostas erradas vêm das outras imagens.")}</p>
                      <button id={fieldId("content", "questions", i, "wrong")} type="button" onClick={() => set({ wrong: ["", "", ""] })} className="act -ml-3 mt-1"><Icon name="edit" />{say("Escrever eu mesmo")}</button>
                    </>
                  )}
                </div>
              </div>
              <div className="-mx-3 mt-1 flex justify-end">
                <MoveButtons what={say("a imagem {0}", i + 1)} at={i} count={pictures.length} onMove={(by) => change({ pictures: swapped(pictures, i, by) })} />
              </div>
            </Part>
          );
        })}
      </ol>

      <AddButton id={fieldId("content", "questions")} onClick={() => change({ pictures: [...pictures, newPicture()] })}>{say("Adicionar imagem")}</AddButton>
    </div>
  );
}
