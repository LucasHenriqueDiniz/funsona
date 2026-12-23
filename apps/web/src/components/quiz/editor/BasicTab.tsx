import { Field, TextField } from "@/components/ui/Form";
import ImageUpload from "@/components/ui/ImageUpload";
import { SCENES } from "@/lib/scenes";
import { TYPE_NAMES } from "@/lib/quiz-look";
import type { QuizPayload } from "../play/quiz-content";
import Poster from "../Poster";
import { fieldId, type TabProps } from "./parts";

interface BasicTabProps extends TabProps {
  uploading: boolean;
  /** What the poster shows of the quiz as it is now. */
  content: QuizPayload["content"];
  /** Null when the questions cannot be edited here, and the type goes with them. */
  onChangeType: (() => void) | null;
}

export default function BasicTab({ draft, change, onUploading, uploading, content, onChangeType }: BasicTabProps) {
  const { title, description, context, coverUrl, tags, type } = draft;
  return (
    <div className="mt-7 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="space-y-6">
        <h2 className="title text-[2.6rem]">Informações do Quiz</h2>

        <Field id={fieldId("title")} label="Título *" type="text" required maxLength={200} value={title} onChange={(e) => change({ title: e.target.value })} placeholder="Ex: Quem você seria em Game of Thrones?" />

        <div>
          <p className="mb-1.5 font-bold">Tipo de Quiz</p>
          <div className="flex min-h-14 items-center justify-between gap-3 rounded-[0.9rem] bg-[var(--box)] py-1 pl-4 pr-1">
            <span className="title text-[1.9rem]">{TYPE_NAMES[type]}</span>
            {onChangeType && <button type="button" onClick={onChangeType} className="act">Trocar tipo</button>}
          </div>
        </div>

        <TextField label="Descrição" maxLength={1000} rows={3} value={description} onChange={(e) => change({ description: e.target.value })} placeholder="Descreva seu quiz em poucas palavras..." />

        <TextField
          label="Contexto do quiz"
          aside="(recomendado)"
          hint={`${context.trim() ? context.trim().split(/\s+/).length : 0} palavras. Quizzes com mais contexto original tendem a ser descobertos com mais facilidade.`}
          maxLength={2000}
          rows={5}
          value={context}
          onChange={(e) => change({ context: e.target.value })}
          placeholder="Conte o que inspirou este quiz, o que ele revela, ou por que vale a pena jogar. Esse texto aparece na página do quiz e ajuda as pessoas a entenderem do que se trata antes de jogar."
        />

        <ImageUpload label="Imagem de capa" onUpload={(url) => change({ coverUrl: url })} onUploading={onUploading} disabled={uploading} currentUrl={coverUrl} />

        <Field label="Tags" type="text" value={tags} onChange={(e) => change({ tags: e.target.value })} placeholder="tv, series, got (separadas por vírgula)" />

        <p className="text-[var(--color-text-muted)]">
          Se seu quiz mencionar marcas, produtos ou pessoas reais, lembre-se: o FunSona não tem afiliação com essas marcas. Evite alegar endosso ou parceria oficial.
        </p>
      </div>

      {/* The poster people will see in the lists, as it is being written. */}
      <div className="hidden lg:block" aria-hidden="true" inert>
        <div className="sticky top-40">
          <Poster quiz={{ id: "", slug: "", title: title.trim() || "Seu quiz", description, cover_url: coverUrl || SCENES.table, type, content }} />
        </div>
      </div>
    </div>
  );
}
