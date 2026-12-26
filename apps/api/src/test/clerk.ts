/** What the fake Clerk of setup.ts knows. A signed-in request does not look here: its token is the user id. */
export const fakeClerk = {
  users: new Map<string, ReturnType<typeof clerkUser>>(),
  /** Every call about a user fails while this is true. */
  down: false,

  /** Creates the user, or changes their email. `handle` is the address chosen at sign-up. */
  add(id: string, email?: string, handle?: string, name?: { firstName: string | null; lastName: string | null }) {
    this.users.set(id, { ...clerkUser(id, email, handle), ...name });
  },

  find(id: string) {
    if (this.down) throw Object.assign(new Error("Clerk is down"), { status: 500 });
    const user = this.users.get(id);
    if (!user) throw Object.assign(new Error(`Clerk has no user ${id}: create it with createUser()`), { status: 404 });
    return user;
  },
};

function clerkUser(id: string, email = "ana@example.com", handle?: string) {
  const primaryEmailAddress = { emailAddress: email, verification: { status: "verified" } };
  return {
    id,
    username: null,
    unsafeMetadata: handle === undefined ? {} : { handle },
    firstName: "Ana" as string | null,
    lastName: "Souza" as string | null,
    imageUrl: "https://img.clerk.com/ana",
    primaryEmailAddress,
    emailAddresses: [primaryEmailAddress],
  };
}
