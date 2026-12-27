import { useState, useEffect, useRef } from "react";
import { getClerk } from "@/lib/clerk-client";
import { useProfile } from "@/lib/use-profile";
import { claimGuestPlays } from "@/lib/guest-plays";
import { sendPlays } from "@/lib/send-plays";
import { useRanking } from "@/lib/use-ranking";
import Icon from "@/components/ui/Icon";
import { ordinal, say, to } from "@/lib/say";

// Signed-in state comes from Clerk (useProfile -> useAuth), so the right nav
// renders on the first paint with no request. The profile fetch only fills in
// the name/avatar/XP; when it fails the user still sees themselves as signed
// in and can still sign out, instead of being shown a "Criar conta"
// ("Create account") button.
/** The person's place, always in sight. Nothing shows before the first XP of the week. */
function MyPlace() {
  const glance = useRanking();
  const me = glance?.me;
  if (!me?.rank) return null;
  return (
    <a href={to(`/leaderboard?window=${glance?.window}`)} className="flex h-11 items-center gap-1.5 rounded-xl px-2 text-base font-bold tabular-nums text-[var(--color-text-primary)] transition-colors hover:text-[var(--tint)] sm:px-3" aria-label={say("Ranking: você está em {0} lugar", ordinal(me.rank))} title={say("Seu lugar no ranking")}>
      <Icon name="ranking" className="h-5 w-5 text-[var(--color-earned)] max-sm:hidden" />
      {ordinal(me.rank)}
    </a>
  );
}

export default function AuthNav() {
  const { isLoaded, isSignedIn, profile, profileError } = useProfile();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [signOut, setSignOut] = useState<"idle" | "leaving" | "failed">("idle");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setDropdownOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // What was played on this browser before there was an account.
  useEffect(() => {
    void sendPlays().then(() => {
      if (profile) void claimGuestPlays();
    });
  }, [profile]);

  // The menu can open before Clerk's script arrives, and Clerk's own SignOutButton does nothing until then.
  async function handleSignOut() {
    setSignOut("leaving");
    try {
      const clerk = await getClerk();
      await clerk.signOut({ redirectUrl: to("/") });
    } catch {
      setSignOut("failed");
    }
  }

  if (!isLoaded || (isSignedIn && !profile && !profileError)) {
    return <div className="bone h-10 w-10 !rounded-full" />;
  }

  if (isSignedIn) {
    // Falls back to a placeholder identity rather than the signed-out UI: the
    // session is real even when the profile lookup isn't answering.
    const user = profile ?? {
      handle: "",
      display_name: profileError === "not_found" ? say("Concluindo cadastro") : say("Perfil indisponível"),
      avatar_url: undefined as string | undefined,
      xp: 0,
      level: 1,
    };
    return (
      <>
      <MyPlace />
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          aria-haspopup="true"
          aria-expanded={dropdownOpen}
          aria-label={say("Menu da conta: {0}", user.display_name)}
          className="flex h-11 items-center gap-2 rounded-full text-base font-semibold sm:pr-2 text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
        >
          {user.avatar_url ? (
            <img src={user.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--tint)] text-base font-bold text-[var(--tint-ink)]">
              {user.display_name.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="hidden max-w-28 truncate md:inline">{user.display_name}</span>
          <Icon name="down" className={`h-4 w-4 transition-transform max-sm:hidden ${dropdownOpen ? "rotate-180" : ""}`} />
        </button>

        {dropdownOpen && (
          <div className="absolute right-0 z-50 mt-2 w-72 rounded-[1.25rem] bg-[var(--box-hover)] p-2 shadow-[0_18px_50px_rgb(3_4_16/0.6)]">
            <div className="px-3 pb-3 pt-2">
              <p className="truncate text-base font-bold text-[var(--color-text-primary)]">{user.display_name}</p>
              {user.handle ? (
                <p className="truncate text-sm text-[var(--color-text-secondary)]">@{user.handle}</p>
              ) : (
                <p className="text-sm text-[var(--color-earned)]">
                  {profileError === "not_found"
                    ? say("Estamos finalizando sua conta — recarregue em instantes.")
                    : say("Não foi possível carregar seu perfil agora.")}
                </p>
              )}
              <p className="mt-2 text-sm font-bold text-[var(--color-earned)]">{say("Nv.")} {user.level || 1} · {user.xp || 0} XP</p>
            </div>
            {[
              { href: "/profile/me", icon: "user" as const, label: say("Meu Perfil") },
              { href: "/profile/customize", icon: "brush" as const, label: say("Personalizar") },
              { href: "/quiz/new", icon: "plus" as const, label: say("Criar Quiz") },
              { href: "/leaderboard", icon: "ranking" as const, label: say("Ranking") },
            ].map((item) => (
              <a key={item.href} href={to(item.href)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-base font-semibold text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--line)] hover:text-[var(--color-text-primary)]">
                <Icon name={item.icon} />
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signOut === "leaving"}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-base font-semibold text-[var(--color-like)] transition-colors hover:bg-[var(--line)]"
            >
              <Icon name="leave" />
              {signOut === "idle" && say("Sair")}
              {signOut === "leaving" && say("Saindo…")}
              {signOut === "failed" && say("Não deu para sair. Tentar de novo")}
            </button>
          </div>
        )}
      </div>
      </>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <a href={to("/login")} className="hidden h-11 items-center rounded-xl px-3 text-base font-semibold text-[var(--color-text-primary)] transition-colors hover:text-[var(--tint)] sm:flex">
        {say("Entrar")}
      </a>
      <a href={to("/register")} className="flex h-11 items-center rounded-xl bg-[var(--color-text-primary)] px-4 text-base font-bold text-[var(--page)] transition-colors hover:bg-[var(--tint-strong)]">
        {say("Criar conta")}
      </a>
    </div>
  );
}
