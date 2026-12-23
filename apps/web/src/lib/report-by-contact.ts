// A visitor reports a quiz by the contact form. The quiz travels after the "#", which no crawler follows, so /contact
// stays one address.
const KEY = "denunciar";

export const reportByContact = ({ slug, title }: { slug: string; title: string }) =>
  `/contact#${new URLSearchParams({ [KEY]: slug, quiz: title.slice(0, 120) })}`;

/** What the form opens with, or null when the visitor did not come to report. */
export function reportFromHash(hash: string): { subject: string; message: string } | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const slug = params.get(KEY);
  if (!slug || !/^[a-z0-9-]{1,200}$/.test(slug)) return null;
  const title = (params.get("quiz") ?? "").slice(0, 120);
  return { subject: `Denúncia de quiz: ${title || slug}`, message: `Quiz: https://funsona.com/quiz/${slug}\nO que há de errado: ` };
}
