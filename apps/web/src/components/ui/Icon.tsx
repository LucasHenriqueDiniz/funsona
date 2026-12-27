// One set of line icons for the whole site, drawn on a 24 px grid. Astro renders it as plain SVG, with no script.
const PATHS = {
  search: "M20 20l-4.2-4.2M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  menu: "M4 7h16M4 12h16M4 17h10",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  back: "M14.5 5.5L8 12l6.5 6.5",
  next: "M9.5 5.5L16 12l-6.5 6.5",
  down: "M5.5 9.5L12 16l6.5-6.5",
  check: "M5 12.5l4.5 4.5L19 7.5",
  heart: "M12 20s-7.8-4.6-7.8-10.3A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 7.8 2.7C19.8 15.4 12 20 12 20Z",
  comment: "M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.4-4.3A7.5 7.5 0 1 1 20 11.5Z",
  flag: "M5.5 21V4.5h11l-1.8 4 1.8 4h-11",
  share: "M12 15V4m0 0L8 8m4-4l4 4M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13",
  again: "M4.5 12a7.5 7.5 0 1 1 2.2 5.3M4.5 19v-4.5H9",
  trash: "M4.5 7h15M9.5 7V4.5h5V7m-8 0l.8 12.5h9.4L17.5 7M10 11v5m4-5v5",
  user: "M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM5 20a7 7 0 0 1 14 0",
  ranking: "M4 20h16M6.5 20v-6h3.5v6m0-6V5h4v15m0-9h3.5v9",
  leave: "M10 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H10m4-3l4-4-4-4m4 4H9.5",
  download: "M12 4v11m0 0l-4-4m4 4l4-4M5 19.5h14",
  link: "M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1m2 3a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1",
  pause: "M9 6v12M15 6v12",
  edit: "M4.5 19.5l.9-4.2L16 4.7a1.8 1.8 0 0 1 2.5 0l.8.8a1.8 1.8 0 0 1 0 2.5L8.7 18.6l-4.2.9ZM13.5 7.2l3.3 3.3",
  lock: "M6.5 11h11v8.5h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  image: "M4 5.5h16v13H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.5v.1",
  up: "M5.5 14.5L12 8l6.5 6.5",
  alert: "M12 8v5m0 3.2v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  brush: "M20 4c-5 1.5-9.5 5.5-11 9.5l2.5 2.5C15.5 14.5 18.5 9 20 4ZM8.5 13.8c-2.3.2-3.3 1.7-3.4 3.3-.1 1.1-.5 1.9-1.3 2.4 3.3.9 6.9.1 7.2-3.3",
  shield: "M12 3.8l7 2.6v5.2c0 4.3-2.9 7.4-7 8.9-4.1-1.5-7-4.6-7-8.9V6.4l7-2.6Z",
  clock: "M12 7.5V12l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  mail: "M4 6.5h16v11H4zM4.5 7l7.5 6 7.5-6",
  globe: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3.5 9.5h17M3.5 14.5h17M12 3c-4.7 4.8-4.7 13.2 0 18M12 3c4.7 4.8 4.7 13.2 0 18",
} as const;

const SOLID = {
  /** The seal of our own quizzes. The check runs the other way round, so it is a hole. */
  official: "M15.16 4.38A3.55 3.55 0 0 1 19.62 8.84A3.55 3.55 0 0 1 19.62 15.16A3.55 3.55 0 0 1 15.16 19.62A3.55 3.55 0 0 1 8.84 19.62A3.55 3.55 0 0 1 4.38 15.16A3.55 3.55 0 0 1 4.38 8.84A3.55 3.55 0 0 1 8.84 4.38A3.55 3.55 0 0 1 15.16 4.38ZM7.27 13.16L10.84 16.6L16.77 10.21L15.23 8.79L10.76 13.6L8.73 11.64Z",
  play: "M8.5 5.6c0-1 1.1-1.6 2-1.1l8.8 6.4c.8.5.8 1.7 0 2.2l-8.8 6.4c-.9.5-2-.1-2-1.1V5.6Z",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5Z",
  whatsapp:
    "M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5Zm4.7 11.9c-.2.6-1.2 1.1-1.7 1.2-.9.1-2-.1-4.3-1.4-2.2-1.4-3.4-3.7-3.5-4-.1-.2-.8-1.2-.7-2.3 0-1.1.6-1.6.9-1.9.4-.3 1-.3 1.2.2l.7 1.7c.1.3 0 .5-.2.7l-.5.6c-.2.2-.2.4 0 .7.6 1 1.6 1.9 2.8 2.4.3.1.5.1.7-.1l.7-.9c.2-.3.4-.3.7-.2l1.7.8c.5.3.7.4.6 1Z",
} as const;

export type IconName = keyof typeof PATHS | keyof typeof SOLID;

export default function Icon({ name, className = "h-5 w-5", filled = false }: { name: IconName; className?: string; filled?: boolean }) {
  if (name in SOLID) {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d={SOLID[name as keyof typeof SOLID]} />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name as keyof typeof PATHS]} />
    </svg>
  );
}
