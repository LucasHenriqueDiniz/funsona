import { useState } from "react";
import Icon from "@/components/ui/Icon";
import { IMAGE_TYPES, useImageUpload } from "@/lib/use-image-upload";
import { say } from "@/lib/say";

interface PictureFieldProps {
  id?: string;
  /** What the picture is of. */
  label: string;
  url: string | null | undefined;
  onChange: (url: string | null) => void;
  onUploading: (uploading: boolean) => void;
  /** The words inside while it is empty. A small one has only the drawing. */
  children?: string;
  className?: string;
}

/** A place for a picture: press it or drop a file on it. */
export default function PictureField({ id, label, url, onChange, onUploading, children, className = "" }: PictureFieldProps) {
  const { input, uploading, error, preview, choose, send, onChange: onFile } = useImageUpload({ current: url, onUpload: onChange, onUploading });
  const [over, setOver] = useState(false);
  return (
    <div className={`picture-field ${className}`} data-over={over ? "" : undefined}>
      <button
        id={id}
        type="button"
        onClick={choose}
        disabled={uploading}
        aria-label={preview ? say("Trocar {0}", label) : say("Adicionar {0}", label)}
        title={preview ? say("Trocar imagem") : say("Adicionar imagem")}
        className="picture-place"
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          const file = event.dataTransfer.files[0];
          if (file) void send(file);
        }}
      >
        {preview ? <img src={preview} alt="" /> : <span><Icon name="image" className="h-6 w-6" />{children}</span>}
        {uploading && <span className="picture-busy"><span className="spin" aria-hidden="true" /><span className="sr-only">{say("Enviando...")}</span></span>}
      </button>
      {url && !uploading && <button type="button" onClick={() => onChange(null)} aria-label={say("Tirar {0}", label)} title={say("Tirar imagem")} className="picture-remove"><Icon name="close" className="h-4 w-4" /></button>}
      <input ref={input} type="file" accept={IMAGE_TYPES.join(",")} onChange={onFile} tabIndex={-1} aria-hidden="true" className="hidden" />
      {error && <p role="alert" className="picture-error">{error}</p>}
    </div>
  );
}
