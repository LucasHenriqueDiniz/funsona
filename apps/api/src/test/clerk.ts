/** What the fake Clerk of setup.ts knows. A signed-in request does not look here: its token is the user id. */
export const fakeClerk = {
  users: new Set<string>(),
  /** Every call about a user fails while this is true. */
  down: false,

  find(id: string) {
    if (this.down) throw Object.assign(new Error("Clerk is down"), { status: 500 });
    if (!this.users.has(id)) throw Object.assign(new Error(`Clerk has no user ${id}: create it with createUser()`), { status: 404 });
    return { id };
  },
};
