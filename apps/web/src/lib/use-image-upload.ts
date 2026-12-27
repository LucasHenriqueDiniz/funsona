import { useRef, useState, type ChangeEvent } from "react";
import { apiFetchRaw } from "@/lib/auth-fetch";
import { PICTURE_TYPES, shrinkPicture } from "@/lib/shrink-picture";
import { say } from "@/lib/say";

export const IMAGE_TYPES = PICTURE_TYPES;
/** A cover fills the screen of a computer. */
const LONGEST = 1600;

/** Sends one picture and answers its address. The error is in the words the person reads. */
export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", await shrinkPicture(file, LONGEST));
  // apiFetchRaw so FormData keeps its own multipart boundary.
  const answer = await apiFetchRaw("/media/quiz-images/upload", { method: "POST", auth: "required", body });
  if (!answer) throw new Error(say("Sua sessão expirou. Entre novamente."));
  const json = await answer.json();
  if (!answer.ok || !json.success) throw new Error(json.error || say("Falha no upload."));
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
      setError((failure as Error).message || say("Falha no upload. Tente novamente."));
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
