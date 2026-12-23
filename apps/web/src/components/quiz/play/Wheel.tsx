import type { CSSProperties, ReactNode } from "react";
import { picture } from "@/lib/picture";

/** The same wheel as Wheel.astro, for the screens that turn it. */
export default function Wheel({ medals, turn = 0, className = "", style, children }: {
  medals: string[];
  /** Degrees. Every medal turns back as much, so the pictures stay upright. */
  turn?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div className={`wheel wheel-steps ${className}`} style={{ "--n": Math.max(medals.length, 4), "--turn": `${turn}deg`, ...style } as CSSProperties} aria-hidden="true">
      <svg className="wheel-track" viewBox="0 0 200 200" strokeWidth={0.6}>
        <circle cx="100" cy="100" r="75" />
        <circle cx="100" cy="100" r="97" strokeDasharray="0.6 5.49" strokeWidth={2.4} strokeLinecap="round" />
      </svg>
      <div className="wheel-ring">
        {medals.map((url, i) => (
          <span key={url} className="wheel-medal" style={{ "--i": i } as CSSProperties}>
            <img className="medal" src={picture(url, 240)} alt="" width={240} height={240} decoding="async" />
          </span>
        ))}
      </div>
      {children && <div className="wheel-hub">{children}</div>}
    </div>
  );
}
