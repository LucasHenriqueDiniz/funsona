import { useRef, useState, type CSSProperties } from "react";
import Avatar from "@/components/ui/Avatar";
import { Field, FormError, FormNote, TextField, type FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import PictureRights from "@/components/ui/PictureRights";
import { apiFetch, apiFetchRaw } from "@/lib/auth-fetch";
import { coverHue, coverPicture } from "@/lib/picture";
import { SCENES } from "@/lib/scenes";
import { PICTURE_TYPES, shrinkPicture } from "@/lib/shrink-picture";
import { say, to } from "@/lib/say";

type ErrorWithMessage = { message?: string };

type Props = {
  initialDisplayName: string;
  initialBio: string;
  initialAvatarUrl: string;
  initialBannerUrl: string;
};

/** The longest side that each one is shown with, on a sharp screen. */
const LONGEST = { avatar: 512, banner: 1600 };

async function uploadProfileMedia(folder: "avatar" | "banner", file: File) {
  const form = new FormData();
  form.append("kind", folder);
  form.append("file", await shrinkPicture(file, LONGEST[folder]));

  // apiFetchRaw, not apiFetch: FormData has to set its own multipart boundary,
  // so no Content-Type of ours may be attached.
  const res = await apiFetchRaw("/users/me/media", { method: "POST", auth: "required", body: form });
  if (!res) throw new Error(say("Sua sessão expirou. Entre novamente."));

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || say("Falha no upload de imagem."));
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
      setMessage(say("Avatar atualizado com sucesso."));
    } catch (err: unknown) {
      const error = err as ErrorWithMessage;
      setError(error.message || say("Falha ao enviar avatar."));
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
      setMessage(say("Banner atualizado com sucesso."));
    } catch (err: unknown) {
      const error = err as ErrorWithMessage;
      setError(error.message || say("Falha ao enviar banner."));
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
        throw new Error(res.unauthenticated ? say("Sua sessão expirou. Entre novamente.") : res.error);
      }

      setMessage(say("Perfil atualizado com sucesso."));
      setTimeout(() => {
        window.location.href = to("/profile/me");
      }, 450);
    } catch (err: unknown) {
      const error = err as ErrorWithMessage;
      setError(error.message || say("Falha ao atualizar perfil."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSave} className="space-y-6">
      <div className="tinted relative isolate overflow-hidden rounded-[1.25rem]" style={{ "--hue": coverHue(bannerUrl || SCENES.village) } as CSSProperties}>
        <img src={bannerUrl || coverPicture(SCENES.village, 1280)} alt={say("Preview do banner")} className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--ground)] to-transparent" />
        <div className="flex min-h-[15rem] items-end gap-4 p-4 sm:gap-6 sm:p-6">
          <Avatar name={displayName.trim()} url={avatarUrl} className="h-24 w-24 border-4 border-[var(--tint)] text-[3.6rem] sm:h-32 sm:w-32 sm:text-[5rem]" eager />
          <div className="min-w-0 pb-1">
            <p className="font-semibold text-[var(--color-text-secondary)]">{say("Preview do perfil")}</p>
            <p className="title text-[clamp(2.2rem,8vw,4rem)] [overflow-wrap:anywhere]">{displayName || say("Seu nome")}</p>
          </div>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={uploadingAvatar || saving} onClick={() => avatarInputRef.current?.click()} className="btn btn-quiet">
            <Icon name="user" />{uploadingAvatar ? say("Enviando...") : say("Trocar avatar")}
          </button>
          <button type="button" disabled={uploadingBanner || saving} onClick={() => bannerInputRef.current?.click()} className="btn btn-quiet">
            <Icon name="image" />{uploadingBanner ? say("Enviando...") : say("Trocar banner")}
          </button>
        </div>
        <p className="field-hint">{say("JPEG, PNG, WebP ou AVIF, até 25 MB")}</p>
        <PictureRights className="!mt-0" />
        <input ref={avatarInputRef} type="file" accept={PICTURE_TYPES.join(",")} aria-label={say("Avatar")} className="hidden" onChange={(e) => onPickAvatar(e.target.files?.[0])} />
        <input ref={bannerInputRef} type="file" accept={PICTURE_TYPES.join(",")} aria-label={say("Banner")} className="hidden" onChange={(e) => onPickBanner(e.target.files?.[0])} />
      </div>

      <Field label={say("Nome público")} value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={100} required />
      <TextField label={say("Bio")} aside={`${bio.length}/500`} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} rows={4} placeholder={say("Fale um pouco sobre você")} />

      <FormError>{error}</FormError>
      {message && <FormNote role="status"><Icon name="check" className="h-6 w-6 shrink-0" /><span>{message}</span></FormNote>}

      <button type="submit" disabled={isBusy} className="btn btn-play max-sm:w-full">
        {saving ? say("Salvando...") : uploadingAvatar || uploadingBanner ? say("Aguarde upload...") : say("Salvar alterações")}
      </button>
    </form>
  );
}
