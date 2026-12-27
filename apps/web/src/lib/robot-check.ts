/** A sign-up or a sign-in of Clerk. `protectCheck` is a robot check it waits for before going on. */
interface Attempt<T> {
  protectCheck: { sdkUrl: string; token: string; uiHints?: Record<string, string> } | null;
  submitProtectCheck: (proof: { proofToken: string }) => Promise<T>;
}

type Challenge = (box: HTMLElement, check: { token: string; uiHints?: Record<string, string> }) => Promise<string>;

/**
 * Shows, inside `box`, each robot check that Clerk Protect puts in the middle of a sign-up or a sign-in, and gives
 * back the attempt with none left. Clerk only does it by itself for its own forms and hooks. The shape of the
 * challenge is the one of executeProtectCheck() in @clerk/shared; the CSP says which hosts it can come from.
 */
export async function passRobotChecks<T extends Attempt<T>>(attempt: T, box: HTMLElement): Promise<T> {
  while (attempt.protectCheck) {
    const { sdkUrl, token, uiHints } = attempt.protectCheck;
    try {
      const { default: challenge } = (await import(/* @vite-ignore */ sdkUrl)) as { default: Challenge };
      attempt = await attempt.submitProtectCheck({ proofToken: await challenge(box, { token, uiHints }) });
    } catch (cause) {
      // In the shape of an error of Clerk, for clerkErrorMessage(). A check that expired only comes back on a new attempt.
      throw Object.assign(new Error("Robot check failed", { cause }), { errors: [{ code: "protect_check_failed" }] });
    } finally {
      box.replaceChildren();
    }
  }
  return attempt;
}
