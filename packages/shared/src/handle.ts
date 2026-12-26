/** The address of a profile, /profile/<handle>, from what the person typed at sign-up or from their email. */
export const handleFrom = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);

/** Under /profile these are pages of the site, and nobody would reach the profile. */
export const isPageHandle = (handle: string) => handle === "me" || handle === "customize";
