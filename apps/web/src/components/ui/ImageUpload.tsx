import { useId, useRef, useState } from "react";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetchRaw } from "@/lib/auth-fetch";

interface ImageUploadProps {
  onUpload: (url: string) => void;
  onUploading?: (uploading: boolean) => void;
  /** Another copy of this field, which the page took away, is still sending a file. */
  disabled?: boolean;
  currentUrl?: string;
  label?: string;
}

type ErrorWithMessage = { message?: string };

export default function ImageUpload({ onUpload, onUploading, disabled = false, currentUrl, label = "Imagem" }: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(currentUrl);
  const [error, setError] = useState("");
  const labelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
  const MAX_SIZE_MB = 5;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Formato não suportado. Aceitos: JPEG, PNG, WebP, AVIF");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`Arquivo muito grande. Máximo: ${MAX_SIZE_MB}MB`);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => setPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    setUploading(true);
    onUploading?.(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      // apiFetchRaw so FormData keeps its own multipart boundary.
      const res = await apiFetchRaw("/media/quiz-images/upload", {
        method: "POST",
        auth: "required",
        body: formData,
      });
      if (!res) throw new Error("Sua sessão expirou. Entre novamente.");
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Falha no upload.");
      onUpload(json.data.publicUrl);
      setPreview(json.data.publicUrl);
    } catch (err: unknown) {
      const error = err as ErrorWithMessage;
      // The file did not go up: show what is saved, and let the same file be picked again. The refusal can come
      // before the file finishes loading for the preview.
      reader.abort();
      setPreview(currentUrl);
      if (inputRef.current) inputRef.current.value = "";
      setError(error.message || "Falha no upload. Tente novamente.");
    } finally {
      setUploading(false);
      onUploading?.(false);
    }
  }

  const busy = uploading || disabled;
  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1.5 font-bold">{label}</p>
      <div className="relative isolate grid aspect-video w-full max-w-[34rem] place-items-end overflow-hidden rounded-[0.9rem] border-2 border-[var(--line)] bg-[var(--ground)] p-3">
        {preview ? <img src={preview} alt="Preview" className="absolute inset-0 -z-10 h-full w-full object-cover" /> : <Icon name="image" className="absolute inset-0 -z-10 m-auto h-14 w-14 text-[var(--line)]" />}
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="btn btn-quiet disabled:!opacity-100">
          {busy ? <><span className="spin" aria-hidden="true" />Enviando...</> : preview ? "Trocar imagem" : <><Icon name="plus" />Adicionar imagem</>}
        </button>
        <input ref={inputRef} type="file" accept={ALLOWED_TYPES.join(",")} onChange={handleFileChange} aria-label={label} className="hidden" />
      </div>
      {error && <div className="mt-3"><FormError>{error}</FormError></div>}
    </div>
  );
}
