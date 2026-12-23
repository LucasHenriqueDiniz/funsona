import type { CSSProperties, ReactNode } from "react";
import { medalPicture } from "@/lib/picture";

/** The same wheel as Wheel.astro, for the screens that turn it. */
export default function Wheel({ medals, hue, won, turn = 0, className = "", style, children }: {
  medals: string[];
  hue: number;
  /** The medal the wheel stopped at. */
  won?: string;
  /** Degrees. Every medal turns back as much, so the pictures stay upright. */
  turn?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div className={`wheel wheel-steps ${className}`} style={{ "--n": Math.max(medals.length, 4), "--turn": `${turn}deg`, "--hue": hue, ...style } as CSSProperties} aria-hidden="true">
      <svg className="wheel-track" viewBox="0 0 200 200" strokeWidth={0.6}>
        <circle className="wheel-plate" cx="100" cy="100" r="99" />
        <circle cx="100" cy="100" r="96" strokeDasharray="0.35 3.42" strokeWidth={2.6} />
      </svg>
      <div className="wheel-ring">
        {medals.map((url, i) => (
          <span key={url} className="wheel-medal" style={{ "--i": i } as CSSProperties}>
            <img className="medal" data-won={url === won ? "" : undefined} src={medalPicture(url, 240)} alt="" width={240} height={240} fetchPriority="low" decoding="async" />
          </span>
        ))}
      </div>
      {children && <div className="wheel-hub">{children}</div>}
    </div>
  );
}
