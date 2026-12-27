const MAX_PAGE = 1_000_000;

/** `?page=` as a number D1 accepts. It refuses to bind NaN, and an offset past 64 bits is a "datatype mismatch":
 *  both used to answer 500. */
export function pageNumber(raw: string): number {
  return Math.min(MAX_PAGE, Math.max(1, parseInt(raw, 10) || 1));
}
