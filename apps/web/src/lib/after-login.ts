import { to } from "@/lib/say";

const PROFILE = "/profile/me";

/**
 * Where to go after login: the page `?redirect=` names, or the profile. Only a page of this site counts, so a
 * link to /login cannot hand a person who just signed in to someone else's site. The answer is a whole URL on
 * purpose: "/.//other.site" is a page of this site, but its path alone, "//other.site", is not.
 */
export function afterLoginUrl({ origin, search }: { origin: string; search: string }): string {
  const target = new URLSearchParams(search).get("redirect");
  if (target?.startsWith("/")) {
    try {
      const url = new URL(target, origin);
      if (url.origin === origin) return url.href;
    } catch {
      // Not an address at all: the profile, as below. (URL.canParse would need Safari 17.)
    }
  }
  return origin + to(PROFILE);
}

/** Carries `?redirect=` from one auth page to the next. */
export function keepRedirect(path: string, search: string): string {
  const target = new URLSearchParams(search).get("redirect");
  return to(target ? `${path}?redirect=${encodeURIComponent(target)}` : path);
}
