import { useRef } from "react";
import { Field, TextField } from "@/components/ui/Form";
import ImageUpload from "@/components/ui/ImageUpload";
import { SCENES } from "@/lib/scenes";
import { LISTS_OTHERS_WORK, type BetterType } from "@funsona/shared";
import { TYPE_ASKS } from "@/lib/quiz-look";
import type { QuizPayload } from "../play/quiz-content";
import Poster from "../Poster";
import { fieldId, type TabProps } from "./parts";
import { LANGUAGE_NAMES, LANGUAGES, say, text, type Unsaid } from "@/lib/say";

const SUGGESTIONS: Record<BetterType, { ask: Unsaid; why: Unsaid; yes: Unsaid }> = {
  DUEL: { ask: text("É uma enquete?"), why: text("Na enquete não existe resposta certa, e quem vota vê a porcentagem de cada opção."), yes: text("Usar a enquete") },
  FRIENDS: { ask: text("É um quiz sobre você?"), why: text("No modo dos amigos, cada um joga com um apelido, e você vê quem acertou o quê. As perguntas que você já escreveu vão junto."), yes: text("Usar o modo dos amigos") },
};

interface BasicTabProps extends TabProps {
  uploading: boolean;
  /** What the poster shows of the quiz as it is now. */
  content: QuizPayload["content"];
  /** Null when the questions cannot be edited here, and the type goes with them. */
  onChangeType: (() => void) | null;
  /** What the title makes the quiz look like, when it is something else. Null when it does not, or when the author said no. */
  suggestion: { type: BetterType; accept: () => void; ignore: () => void } | null;
  /** The quiz is on the site already. One from before the question about somebody else's work has no answer to it. */
  published: boolean;
}

export default function BasicTab({ draft, change, onUploading, uploading, content, onChangeType, suggestion, published }: BasicTabProps) {
  const { title, description, context, coverUrl, tags, type, othersWork, language } = draft;
  // The suggestion goes away with the button that was pressed, and the keyboard goes on from the type.
  const typeButton = useRef<HTMLButtonElement>(null);
  function leave(answer: () => void) {
    answer();
    typeButton.current?.focus({ preventScroll: true });
  }
  return (
    <div className="mt-7 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="space-y-6">
        <h2 className="title text-[2.6rem]">{say("Informações do Quiz")}</h2>

        <Field id={fieldId("title")} label={say("Título *")} type="text" required maxLength={200} value={title} onChange={(e) => change({ title: e.target.value })} placeholder={say("Ex: Quem você seria em Game of Thrones?")} />

        <div>
          <p className="mb-1.5 font-bold">{say("O que você quer descobrir")}</p>
          <div className="flex min-h-14 items-center justify-between gap-3 rounded-[0.9rem] bg-[var(--box)] py-1 pl-4 pr-1">
            <span className="title text-[1.9rem]">{say(TYPE_ASKS[type].name)}</span>
            {onChangeType && <button ref={typeButton} type="button" onClick={onChangeType} className="act shrink-0">{say("Trocar")}</button>}
          </div>
          <div role="status">
            {suggestion && (
              <div className="note mt-3 !grid !gap-3 !p-4">
                <div>
                  <p className="title text-[1.7rem]">{say(SUGGESTIONS[suggestion.type].ask)}</p>
                  <p>{say(SUGGESTIONS[suggestion.type].why)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => leave(suggestion.accept)} className="btn btn-play">{say(SUGGESTIONS[suggestion.type].yes)}</button>
                  <button type="button" onClick={() => leave(suggestion.ignore)} className="btn btn-quiet !bg-[var(--box)]">{say("Continuar assim")}</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <fieldset>
          <legend className="mb-1.5 font-bold">{say("Em que língua ele está")}</legend>
          <div className="grid max-w-sm grid-cols-2 gap-2.5">
            {LANGUAGES.map((one) => (
              <label key={one} className="pick text-center">
                <input type="radio" name="language" checked={language === one} onChange={() => change({ language: one })} aria-describedby="language-hint" className="sr-only" />
                <span lang={one} className="font-bold text-[var(--color-text-primary)]">{LANGUAGE_NAMES[one]}</span>
              </label>
            ))}
          </div>
          <p id="language-hint" className="field-hint">{say("Ele aparece nas listas para quem usa o site nesta língua. O quiz não é traduzido.")}</p>
        </fieldset>

        <TextField label={say("Descrição")} maxLength={1000} rows={3} value={description} onChange={(e) => change({ description: e.target.value })} placeholder={say("Descreva seu quiz em poucas palavras...")} />

        <TextField
          label={say("Contexto do quiz")}
          aside={say("(recomendado)")}
          hint={say("{0} palavras. Quizzes com mais contexto original tendem a ser descobertos com mais facilidade.", context.trim() ? context.trim().split(/\s+/).length : 0)}
          maxLength={2000}
          rows={5}
          value={context}
          onChange={(e) => change({ context: e.target.value })}
          placeholder={say("Conte o que inspirou este quiz, o que ele revela, ou por que vale a pena jogar. Esse texto aparece na página do quiz e ajuda as pessoas a entenderem do que se trata antes de jogar.")}
        />

        <ImageUpload label={say("Imagem de capa")} onUpload={(url) => change({ coverUrl: url })} onUploading={onUploading} disabled={uploading} currentUrl={coverUrl} />

        <Field label={say("Tags")} type="text" value={tags} onChange={(e) => change({ tags: e.target.value })} placeholder={say("tv, series, got (separadas por vírgula)")} />

        <fieldset>
          <legend className="mb-1.5 font-bold">{say("É sobre uma obra ou marca que não é sua? *")}</legend>
          <div className="grid max-w-sm grid-cols-2 gap-2.5">
            {[true, false].map((answer) => (
              <label key={String(answer)} className="pick text-center">
                <input id={answer ? fieldId("others_work") : undefined} type="radio" name="others-work" checked={othersWork === answer} onChange={() => change({ othersWork: answer })} aria-describedby="others-work-hint" className="sr-only" />
                <span className="font-bold text-[var(--color-text-primary)]">{answer ? say("Sim") : say("Não")}</span>
              </label>
            ))}
          </div>
          <p id="others-work-hint" className="field-hint">{say("Um jogo, um filme, uma série, uma banda, um time ou uma empresa, por exemplo.")}</p>
          <div role="status">
            {othersWork && <p className="note mt-3">{say("A página deste quiz nunca terá anúncio")}{LISTS_OTHERS_WORK ? "." : say(" e, por enquanto, fica fora do Google e do Explorar.")}</p>}
            {published && othersWork === null && <p className="note mt-3">{say("Enquanto você não responder, a página fica sem anúncio")}{LISTS_OTHERS_WORK ? "." : say(" e fora do Google e do Explorar.")}</p>}
          </div>
        </fieldset>

        <p className="text-[var(--color-text-muted)]">
          {say("Se seu quiz mencionar marcas, produtos ou pessoas reais, lembre-se: o FunSona não tem afiliação com essas marcas. Evite alegar endosso ou parceria oficial.")}
        </p>
      </div>

      {/* The poster people will see in the lists, as it is being written. */}
      <div className="hidden lg:block" aria-hidden="true" inert>
        <div className="sticky top-40">
          <Poster quiz={{ id: "", slug: "", title: title.trim() || say("Seu quiz"), description, cover_url: coverUrl || SCENES.table, type, content }} />
        </div>
      </div>
    </div>
  );
}
