/// <reference types="astro/client" />
// Declares locals.auth(), locals.authToken and locals.currentUser, which
// clerkMiddleware() populates in src/middleware.ts.
/// <reference types="@clerk/astro/env" />
// And this one declares window.Clerk, which lib/clerk-client.ts reads directly.
// It lives in the package root types, not in /env — referencing only /env leaves
// window.Clerk untyped under tsc, even though astro check resolves it via the
// .astro components that import the package.
/// <reference types="@clerk/astro" />

interface ImportMetaEnv {
  readonly PUBLIC_API_URL: string;
  readonly PUBLIC_SITE_URL: string;
  readonly PUBLIC_CLERK_PUBLISHABLE_KEY: string;
  readonly PUBLIC_GOOGLE_ANALYTICS_ID: string;
  readonly PUBLIC_GOOGLE_ADSENSE_CLIENT: string;
  /** Numeric AdSense ad unit IDs, from the AdSense dashboard. A placement with
   *  no ID configured renders nothing rather than an empty ad box. */
  readonly PUBLIC_ADSENSE_SLOT_QUIZ_LANDING: string;
  readonly PUBLIC_ADSENSE_SLOT_QUIZ_PLAY: string;
  readonly PUBLIC_ADSENSE_SLOT_QUIZ_RESULT: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface UserProfile {
  id: string;
  handle: string;
  display_name: string;
  email?: string | null;
  avatar_url?: string;
  avatar_path?: string;
  avatar_source?: "external" | "storage";
  banner_url?: string;
  banner_path?: string;
  banner_source?: "external" | "storage";
  bio?: string;
  xp: number;
  level: number;
  is_premium: boolean;
  /** Set from the first time they open the checkout. */
  stripe_customer_id?: string | null;
  is_admin: boolean;
  /** What they wear: packages/shared/src/cosmetics.ts. */
  outfit?: Partial<import("@funsona/shared").Outfit> | null;
}

declare namespace App {
  interface Locals {
    /** The local profile for the signed-in Clerk user; filled lazily by lib/api-server.ts. */
    user?: UserProfile;
  }
}
