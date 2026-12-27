/** A person's picture, or the first letter of their name. The size comes from the class. */
export default function Avatar({ name, url, className = "", eager = false }: { name?: string | null; url?: string | null; className?: string; eager?: boolean }) {
  return url ? (
    <img src={url} alt="" loading={eager ? "eager" : "lazy"} decoding="async" className={`avatar object-cover ${className}`} />
  ) : (
    <span aria-hidden="true" className={`avatar title ${className}`}><span>{(name || "?").charAt(0)}</span></span>
  );
}
