import { vi } from "vitest";
import { fakeClerk } from "./clerk.js";

// Clerk is the one thing the tests fake: a Bearer token is the Clerk user id itself. Everything after that,
// from the profile lookup to the ownership checks, is the real code.
vi.mock("@clerk/backend", () => ({
  createClerkClient: () => ({
    authenticateRequest: async (request: Request) => {
      const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
      return token
        ? { isSignedIn: true, toAuth: () => ({ userId: token }) }
        : { isSignedIn: false, reason: "session-token-and-uat-missing" };
    },
    users: {
      getUser: async (id: string) => fakeClerk.find(id),
      deleteUser: async (id: string) => {
        const user = fakeClerk.find(id);
        fakeClerk.users.delete(id);
        return user;
      },
    },
  }),
}));
