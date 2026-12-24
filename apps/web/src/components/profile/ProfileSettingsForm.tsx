import { useRef, useState, type CSSProperties } from "react";
import Avatar from "@/components/ui/Avatar";
import { Field, FormError, FormNote, TextField, type FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch, apiFetchRaw } from "@/lib/auth-fetch";
import { coverHue, coverPicture } from "@/lib/picture";
import { SCENES } from "@/lib/scenes";

type ErrorWithMessage = { message?: string };

type Props = {
  initialDisplayName: string;
  initialBio: string;
  initialAvatarUrl: string;
  initialBannerUrl: string;
};

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_MB = 5;

function getExt(file: File) {
  const byName = file.name.split(".").pop()?.toLowerCase();
  if (byName) return byName;
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/avif") return "avif";
  return "jpg";
}

async function uploadProfileMedia(folder: "avatar" | "banner", file: File) {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error("Formato não suportado. Use JPEG, PNG, WebP ou AVIF.");
  }

  if (file.size > MAX_MB * 1024 * 1024) {
    throw new Error(`Arquivo muito grande. Máximo ${MAX_MB}MB.`);
  }

  const ext = getExt(file);
  const renamed = new File([file], `${folder}.${ext}`, { type: file.type });
  const form = new FormData();
  form.append("kind", folder);
  form.append("file", renamed);

  // apiFetchRaw, not apiFetch: FormData has to set its own multipart boundary,
  // so no Content-Type of ours may be attached.
  const res = await apiFetchRaw("/users/me/media", { method: "POST", auth: "required", body: form });
  if (!res) throw new Error("Sua sessão expirou. Entre novamente.");

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Falha no upload de imagem.");
  }

  return data.data?.publicUrl as string;
}

export default function ProfileSettingsForm({
  initialDisplayName,
  initialBio,
  initialAvatarUrl,
  initialBannerUrl,
}: Props) {
  const [displayName, setDisplayName] = useState(initialDisplayName || "");
  const [bio, setBio] = useState(initialBio || "");
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl || "");
  const [bannerUrl, setBannerUrl] = useState(initialBannerUrl || "");
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const isBusy = saving || uploadingAvatar || uploadingBanner;

  async function onPickAvatar(file?: File | null) {
    if (!file) return;
    setError(null);
    setMessage(null);
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadProfileMedia("avatar", file);
      setAvatarUrl(publicUrl);
      setMessage("Avatar atualizado com sucesso.");
    } catch (err: unknown) {
      const error = err as ErrorWithMessage;
      setError(error.message || "Falha ao enviar avatar.");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function onPickBanner(file?: File | null) {
    if (!file) return;
    setError(null);
    setMessage(null);
    setUploadingBanner(true);
    try {
      const publicUrl = await uploadProfileMedia("banner", file);
      setBannerUrl(publicUrl);
      setMessage("Banner atualizado com sucesso.");
    } catch (err: unknown) {
      const error = err as ErrorWithMessage;
      setError(error.message || "Falha ao enviar banner.");
    } finally {
      setUploadingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = "";
    }
  }

  async function onSave(e: FormSubmitEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);

    try {
      const res = await apiFetch("/users/me", {
        method: "PATCH",
        auth: "required",
        body: JSON.stringify({
          display_name: displayName.trim(),
          bio: bio.trim() || null,
          avatar_url: avatarUrl || null,
          banner_url: bannerUrl || null,
        }),
      });

      if (res.error) {
        throw new Error(res.unauthenticated ? "Sua sessão expirou. Entre novamente." : res.error);
      }

      setMessage("Perfil atualizado com sucesso.");
      setTimeout(() => {
        window.location.href = "/profile/me";
      }, 450);
    } catch (err: unknown) {
      const error = err as ErrorWithMessage;
      setError(error.message || "Falha ao atualizar perfil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSave} className="space-y-6">
      <div className="tinted relative isolate overflow-hidden rounded-[1.25rem]" style={{ "--hue": coverHue(bannerUrl || SCENES.village) } as CSSProperties}>
        <img src={bannerUrl || coverPicture(SCENES.village, 1280)} alt="Preview do banner" className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--ground)] to-transparent" />
        <div className="flex min-h-[15rem] items-end gap-4 p-4 sm:gap-6 sm:p-6">
          <Avatar name={displayName.trim()} url={avatarUrl} className="h-24 w-24 border-4 border-[var(--tint)] text-[3.6rem] sm:h-32 sm:w-32 sm:text-[5rem]" eager />
          <div className="min-w-0 pb-1">
            <p className="font-semibold text-[var(--color-text-secondary)]">Preview do perfil</p>
            <p className="title text-[clamp(2.2rem,8vw,4rem)] [overflow-wrap:anywhere]">{displayName || "Seu nome"}</p>
          </div>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={uploadingAvatar || saving} onClick={() => avatarInputRef.current?.click()} className="btn btn-quiet">
            <Icon name="user" />{uploadingAvatar ? "Enviando..." : "Trocar avatar"}
          </button>
          <button type="button" disabled={uploadingBanner || saving} onClick={() => bannerInputRef.current?.click()} className="btn btn-quiet">
            <Icon name="image" />{uploadingBanner ? "Enviando..." : "Trocar banner"}
          </button>
        </div>
        <p className="field-hint">JPEG/PNG/WebP/AVIF, até 5MB</p>
        <input ref={avatarInputRef} type="file" accept={ACCEPTED_TYPES.join(",")} aria-label="Avatar" className="hidden" onChange={(e) => onPickAvatar(e.target.files?.[0])} />
        <input ref={bannerInputRef} type="file" accept={ACCEPTED_TYPES.join(",")} aria-label="Banner" className="hidden" onChange={(e) => onPickBanner(e.target.files?.[0])} />
      </div>

      <Field label="Nome público" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={100} required />
      <TextField label="Bio" aside={`${bio.length}/500`} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} rows={4} placeholder="Fale um pouco sobre você" />

      <FormError>{error}</FormError>
      {message && <FormNote role="status"><Icon name="check" className="h-6 w-6 shrink-0" /><span>{message}</span></FormNote>}

      <button type="submit" disabled={isBusy} className="btn btn-play max-sm:w-full">
        {saving ? "Salvando..." : uploadingAvatar || uploadingBanner ? "Aguarde upload..." : "Salvar alterações"}
      </button>
    </form>
  );
}
