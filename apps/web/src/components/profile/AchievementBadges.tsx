import { useState, useEffect, useCallback } from "react";
import { FormError } from "@/components/ui/Form";
import { apiFetch } from "@/lib/auth-fetch";
import { getAchievementText } from "@/lib/achievements";
import { locale, number, say } from "@/lib/say";

interface Achievement {
  id: string;
  slug: string;
  icon: string;
  criteria_type: string;
  criteria_value: number;
  xp_reward: number;
  earned: boolean;
  earned_at: string | null;
  /** How far the person is. Only their own list has it. */
  current?: number;
}

/** Two rows on a phone, one on a computer. */
const SHOWN = 8;

interface AchievementBadgesProps {
  userId: string;
  isOwnProfile?: boolean;
}

export default function AchievementBadges({ userId, isOwnProfile = false }: AchievementBadgesProps) {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [all, setAll] = useState(false);

  const fetchAchievements = useCallback(async () => {
    setLoading(true);
    setError("");
    const endpoint = isOwnProfile ? "/users/me/achievements" : `/users/${userId}/achievements`;
    const res = await apiFetch<Achievement[]>(endpoint, { auth: isOwnProfile ? "required" : "none" });
    if (res.data) {
      setAchievements(res.data);
    } else {
      setError(res.error || say("Erro ao carregar conquistas"));
    }
    setLoading(false);
  }, [userId, isOwnProfile]);

  useEffect(() => {
    fetchAchievements();
  }, [fetchAchievements]);

  const earnedCount = achievements.filter((a) => a.earned).length;
  // The ones earned come first, and then the ones still to earn.
  const ordered = [...achievements].sort((a, b) => Number(b.earned) - Number(a.earned));

  return (
    <section aria-labelledby="conquistas">
      <div className="part-head">
        <h2 id="conquistas" className="title">{say("Conquistas")}</h2>
        {achievements.length > 0 && <p className="text-lg font-semibold tabular-nums text-[var(--color-text-secondary)]">{earnedCount} {say("de")} {achievements.length}</p>}
        {achievements.length > SHOWN && <button type="button" className="act" aria-expanded={all} onClick={() => setAll(!all)}>{all ? say("Ver menos") : say("Ver todas")}</button>}
      </div>
      {loading ? (
        <div className="medals" role="status" aria-label={say("Carregando…")}>
          {Array.from({ length: SHOWN }, (_, i) => <span key={i} className="medal"><span className="bone block aspect-square w-full rounded-full" /><span className="medal-name">&nbsp;</span></span>)}
        </div>
      ) : error ? (
        <div className="space-y-4">
          <FormError>{error}</FormError>
          <button type="button" onClick={fetchAchievements} className="btn btn-quiet">{say("Tentar de novo")}</button>
        </div>
      ) : achievements.length === 0 ? (
        <p className="text-lg text-[var(--color-text-secondary)]">{say("Nenhuma conquista disponível.")}</p>
      ) : all ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ordered.map((a) => <Whole key={a.id} achievement={a} />)}
        </ul>
      ) : (
        <ul className="medals">
          {ordered.slice(0, SHOWN).map((a) => (
            <li key={a.id} className="medal feat-state" data-earned={a.earned ? "" : undefined}>
              <span className="feat-medal" aria-hidden="true">{a.icon}</span>
              <span className="medal-name">{getAchievementText(a.slug).name}{!a.earned && <span className="sr-only">{say(", bloqueada")}</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Whole({ achievement: a }: { achievement: Achievement }) {
  const text = getAchievementText(a.slug);
  const missing = !a.earned && a.current !== undefined && a.current < a.criteria_value;
  return (
    <li className="feat feat-state" data-earned={a.earned ? "" : undefined}>
      <span className="feat-medal" aria-hidden="true">{a.icon}</span>
      <div className="min-w-0">
        <h3 className="title text-[1.9rem]">{text.name}</h3>
        <p className="mt-1 leading-snug text-[var(--color-text-secondary)]">{text.description}</p>
        <p className="facts mt-1 text-[0.95rem] font-semibold text-[var(--color-text-muted)]">
          {a.xp_reward > 0 && <span>+{a.xp_reward} XP</span>}
          {a.earned ? a.earned_at && <span>{new Date(a.earned_at).toLocaleDateString(locale())}</span> : <span>{missing ? say("{0} de {1}", number(a.current!), number(a.criteria_value)) : say("Bloqueada")}</span>}
        </p>
      </div>
    </li>
  );
}
