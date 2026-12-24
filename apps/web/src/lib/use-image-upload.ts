import { useRef, useState, type ChangeEvent } from "react";
import { apiFetchRaw } from "@/lib/auth-fetch";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_SIZE_MB = 5;

/** Sends one picture and answers its address. The error is in the words the person reads. */
export async function uploadImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error("Formato não suportado. Aceitos: JPEG, PNG, WebP, AVIF");
  if (file.size > MAX_SIZE_MB * 1024 * 1024) throw new Error(`Arquivo muito grande. Máximo: ${MAX_SIZE_MB}MB`);
  const body = new FormData();
  body.append("file", file);
  // apiFetchRaw so FormData keeps its own multipart boundary.
  const answer = await apiFetchRaw("/media/quiz-images/upload", { method: "POST", auth: "required", body });
  if (!answer) throw new Error("Sua sessão expirou. Entre novamente.");
  const json = await answer.json();
  if (!answer.ok || !json.success) throw new Error(json.error || "Falha no upload.");
  return json.data.publicUrl;
}

interface Options {
  current?: string | null;
  onUpload: (url: string) => void;
  onUploading?: (uploading: boolean) => void;
}

/** Sends a picture to the site. While it goes up, `preview` is already the file that was chosen. */
export function useImageUpload({ current, onUpload, onUploading }: Options) {
  const [uploading, setUploading] = useState(false);
  // The file on its way. What is saved comes from outside, which may change it too.
  const [local, setLocal] = useState<string | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function send(file: File) {
    setError("");
    const address = URL.createObjectURL(file);
    setLocal(address);
    setUploading(true);
    onUploading?.(true);
    try {
      onUpload(await uploadImage(file));
    } catch (failure) {
      setError((failure as Error).message || "Falha no upload. Tente novamente.");
    } finally {
      URL.revokeObjectURL(address);
      setLocal(null);
      setUploading(false);
      onUploading?.(false);
    }
  }

  return {
    input,
    uploading,
    error,
    preview: local ?? current ?? null,
    choose: () => input.current?.click(),
    send,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      // Emptied, so that the same file can be chosen again.
      event.target.value = "";
      if (file) void send(file);
    },
  };
}
