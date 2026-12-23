/** To the start of the screen that something is on: the page, or the rehearsal that the editor opens over it. */
export const toTop = (from: Element | null) => (from?.closest(".rehearsal") ?? window).scrollTo({ top: 0, behavior: "instant" });
