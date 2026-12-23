import { useState, useEffect, useCallback } from "react";
import { FormError } from "@/components/ui/Form";
import { apiFetch } from "@/lib/auth-fetch";
import { getAchievementText } from "@/lib/achievements";
import { getLocaleFromPath, type Locale } from "@/lib/i18n";

interface Achievement {
  id: string;
  slug: string;
  icon: string;
  criteria_type: string;
  criteria_value: number;
  xp_reward: number;
  earned: boolean;
  earned_at: string | null;
}

interface AchievementBadgesProps {
  userId: string;
  isOwnProfile?: boolean;
}

export default function AchievementBadges({ userId, isOwnProfile = false }: AchievementBadgesProps) {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const locale: Locale = typeof window === "undefined" ? "pt" : getLocaleFromPath(window.location.pathname);

  const fetchAchievements = useCallback(async () => {
    setLoading(true);
    setError("");
    const endpoint = isOwnProfile ? "/users/me/achievements" : `/users/${userId}/achievements`;
    const res = await apiFetch<Achievement[]>(endpoint, { auth: isOwnProfile ? "required" : "none" });
    if (res.data) {
      setAchievements(res.data);
    } else {
      setError(res.error || "Erro ao carregar conquistas");
    }
    setLoading(false);
  }, [userId, isOwnProfile]);

  useEffect(() => {
    fetchAchievements();
  }, [fetchAchievements]);

  const earnedCount = achievements.filter((a) => a.earned).length;
  const totalCount = achievements.length;

  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Carregando…">
        {Array.from({ length: 6 }, (_, i) => <span key={i} className="bone block h-[6.5rem] rounded-[1.25rem]" />)}
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <FormError>{error}</FormError>
        <button type="button" onClick={fetchAchievements} className="btn btn-quiet">Tentar de novo</button>
      </div>
    );
  }

  if (achievements.length === 0) return <p className="text-lg text-[var(--color-text-secondary)]">Nenhuma conquista disponível.</p>;

  const dates = locale === "en" ? "en-US" : locale === "es" ? "es-ES" : "pt-BR";
  return (
    <>
      <p className="mb-5 flex flex-wrap items-baseline gap-x-3 text-lg text-[var(--color-text-secondary)]">
        <span className="title text-[2.6rem] text-[var(--color-text-primary)]">{earnedCount} de {totalCount}</span> desbloqueadas
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {achievements.map((a) => {
          const text = getAchievementText(a.slug, locale);
          return (
            <li key={a.id} className="feat" data-earned={a.earned ? "" : undefined}>
              <span className="feat-medal" aria-hidden="true">{a.icon}</span>
              <div className="min-w-0">
                <h3 className="title text-[1.9rem]">{text.name}</h3>
                <p className="mt-1 leading-snug text-[var(--color-text-secondary)]">{text.description}</p>
                <p className="facts mt-1 text-[0.95rem] font-semibold text-[var(--color-text-muted)]">
                  {a.xp_reward > 0 && <span>+{a.xp_reward} XP</span>}
                  {a.earned && a.earned_at ? <span>{new Date(a.earned_at).toLocaleDateString(dates)}</span> : !a.earned && <span>Bloqueada</span>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
