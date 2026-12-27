import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import { refreshDaily } from "@/lib/use-daily";
import { say } from "@/lib/say";

const two = (n: number) => String(n).padStart(2, "0");
const clock = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
};

/** How long until midnight in Brasília, second by second. At the end the page asks for the challenge of the new day. */
export default function Countdown({ words, ends, left }: { words: string; ends: number; left: number }) {
  const [now, setNow] = useState(left);
  useEffect(() => {
    if (!ends) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const ms = ends - Date.now();
      setNow(ms);
      // Not everybody in the same second.
      timer = ms > 0 ? setTimeout(tick, ms % 1000 || 1000) : setTimeout(refreshDaily, 1000 + Math.random() * 4000);
    };
    tick();
    return () => clearTimeout(timer);
  }, [ends]);
  const hours = Math.floor(now / 36e5);
  return (
    <p className="countdown">
      <Icon name="clock" className="h-5 w-5" />
      <span aria-hidden="true">{words} <b>{clock(now)}</b></span>
      <span className="sr-only">{words} {hours > 1 ? say("cerca de {0} horas", hours) : hours === 1 ? say("cerca de 1 hora") : say("menos de uma hora")}</span>
    </p>
  );
}
