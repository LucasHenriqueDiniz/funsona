// A <details class="fold"> that opens and closes by growing, with the browser's own keyboard and find-in-page. What it
// holds is one element with the class "fold-body". Without this script, or for people who asked for less motion, it opens
// at once.

const running = new WeakMap<HTMLElement, Animation>();

function toggle(details: HTMLDetailsElement, body: HTMLElement) {
  const closing = details.open && !details.hasAttribute("data-closing");
  // Changing one's mind halfway starts from the height on screen.
  const from = details.open ? body.getBoundingClientRect().height : 0;
  running.get(body)?.cancel();
  details.toggleAttribute("data-closing", closing);
  details.open = true;
  const to = closing ? 0 : body.scrollHeight;

  const motion = body.animate([{ height: `${from}px` }, { height: `${to}px` }], {
    duration: Math.min(440, 200 + Math.abs(to - from) * 0.4),
    easing: "cubic-bezier(0.25, 0.8, 0.25, 1)",
    fill: "both",
  });
  running.set(body, motion);
  motion.onfinish = () => {
    if (closing) details.open = false;
    details.removeAttribute("data-closing");
    motion.cancel();
    running.delete(body);
  };
}

document.addEventListener("click", (event) => {
  const summary = (event.target as Element).closest?.("summary");
  const details = summary?.parentElement;
  if (!(details instanceof HTMLDetailsElement) || !details.classList.contains("fold")) return;
  const body = details.querySelector<HTMLElement>(":scope > .fold-body");
  if (!body || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  event.preventDefault();
  toggle(details, body);
});
