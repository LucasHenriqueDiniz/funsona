// Stands in for @clerk/backend in the demonstration (see [alias] in wrangler.toml): to sign in is to say which made-up
// person you are. No key of the real Clerk is here, and the real API is never built with this file.

export const createClerkClient = () => ({
  authenticateRequest(request: Request) {
    const userId = /^Bearer demo:(\w+)$/.exec(request.headers.get("Authorization") ?? "")?.[1].replace("fechada", "entrou");
    return Promise.resolve(userId ? { isSignedIn: true, toAuth: () => ({ userId }) } : { isSignedIn: false, reason: "no-person-chosen" });
  },
  users: {
    // Only the people of seed.ts have an account.
    getUser: () => Promise.reject(Object.assign(new Error("No such person"), { status: 404 })),
    deleteUser: () => Promise.resolve(),
  },
});
