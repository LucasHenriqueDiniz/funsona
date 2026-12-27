import { useId } from "react";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import PictureRights from "@/components/ui/PictureRights";
import { IMAGE_TYPES, useImageUpload } from "@/lib/use-image-upload";
import { say } from "@/lib/say";

interface ImageUploadProps {
  onUpload: (url: string) => void;
  onUploading?: (uploading: boolean) => void;
  /** Another copy of this field, which the page took away, is still sending a file. */
  disabled?: boolean;
  currentUrl?: string;
  label?: string;
}

export default function ImageUpload({ onUpload, onUploading, disabled = false, currentUrl, label = say("Imagem") }: ImageUploadProps) {
  const { input, uploading, error, preview, choose, onChange } = useImageUpload({ current: currentUrl, onUpload, onUploading });
  const labelId = useId();
  const busy = uploading || disabled;
  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1.5 font-bold">{label}</p>
      <div className="relative isolate grid aspect-video w-full max-w-[34rem] place-items-end overflow-hidden rounded-[0.9rem] border-2 border-[var(--line)] bg-[var(--ground)] p-3">
        {preview ? <img src={preview} alt={say("Preview")} className="absolute inset-0 -z-10 h-full w-full object-cover" /> : <Icon name="image" className="absolute inset-0 -z-10 m-auto h-14 w-14 text-[var(--line)]" />}
        <button type="button" onClick={choose} disabled={busy} className="btn btn-quiet disabled:!opacity-100">
          {busy ? <><span className="spin" aria-hidden="true" />{say("Enviando...")}</> : preview ? say("Trocar imagem") : <><Icon name="plus" />{say("Adicionar imagem")}</>}
        </button>
        <input ref={input} type="file" accept={IMAGE_TYPES.join(",")} onChange={onChange} aria-label={label} className="hidden" />
      </div>
      <PictureRights />
      {error && <div className="mt-3"><FormError>{error}</FormError></div>}
    </div>
  );
}
