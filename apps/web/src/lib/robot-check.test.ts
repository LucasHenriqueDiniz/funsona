import { expect, test } from "vitest";
import { clerkErrorMessage } from "./clerk-client";
import { passRobotChecks } from "./robot-check";

/** A challenge as Clerk serves it: a module that draws in the box and gives the proof. */
const challenge = (body: string) => `data:text/javascript,${encodeURIComponent(`export default async (box, { token, uiHints }) => { ${body} }`)}`;
const SOLVED = challenge("box.drawn.push(token); return `proof of ${token} ${uiHints?.look}`;");

function fakeBox() {
  const box = { drawn: [] as string[], cleared: 0, replaceChildren: () => void box.cleared++ };
  return box as typeof box & HTMLElement;
}

/** A sign-up that waits for one check for each of `sdkUrls`. */
function signUp(...sdkUrls: string[]) {
  const proofs: string[] = [];
  const at = (step: number): Fake => ({
    status: step === sdkUrls.length ? "complete" : "missing_requirements",
    protectCheck: step === sdkUrls.length ? null : { sdkUrl: sdkUrls[step], token: `t${step}`, uiHints: { look: "dark" } },
    submitProtectCheck: async ({ proofToken }) => {
      proofs.push(proofToken);
      return at(step + 1);
    },
  });
  return { attempt: at(0), proofs };
}
interface Fake {
  status: string;
  protectCheck: { sdkUrl: string; token: string; uiHints?: Record<string, string> } | null;
  submitProtectCheck: (proof: { proofToken: string }) => Promise<Fake>;
}

test("shows each check in the box, sends its proof and gives back the finished sign-up", async () => {
  const box = fakeBox();
  const { attempt, proofs } = signUp(SOLVED, SOLVED);
  expect((await passRobotChecks(attempt, box)).status).toBe("complete");
  expect(box.drawn).toEqual(["t0", "t1"]);
  expect(proofs).toEqual(["proof of t0 dark", "proof of t1 dark"]);
  expect(box.cleared).toBe(2);
});

test("does nothing when Clerk asks for no check", async () => {
  const box = fakeBox();
  const { attempt } = signUp();
  expect(await passRobotChecks(attempt, box)).toBe(attempt);
  expect(box.cleared).toBe(0);
});

test.each([
  ["does not load", "data:text/javascript,not a module"],
  ["is not passed", challenge("throw new Error('refused')")],
])("says that the robot check failed when it %s", async (_, sdkUrl) => {
  const { attempt, proofs } = signUp(sdkUrl);
  const box = fakeBox();
  const failed = await passRobotChecks(attempt, box).catch((err: unknown) => clerkErrorMessage(err, "Tente de novo."));
  expect(failed).toContain("não é um robô");
  expect(proofs).toEqual([]);
  expect(box.cleared).toBe(1);
});
