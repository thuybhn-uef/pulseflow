/** Tiny glyphs shared by the island designs, lock screens and widgets. */
import { useId } from "react";

/** A water glass filled to `pct` with a gently moving surface. */
export function MiniGlass({ pct, w = 18, h = 24, color = "#5EEAD4" }: { pct: number; w?: number; h?: number; color?: string }) {
  const id = useId();
  const fillY = 3 + (h - 5) * (1 - Math.min(100, Math.max(0, pct)) / 100);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <defs>
        <clipPath id={id}>
          <path d={`M1.5 1.5 H${w - 1.5} L${w - 3.5} ${h - 1.5} H3.5 Z`} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <g className="animate-wave" style={{ transformBox: "fill-box" }}>
          <path d={`M0 ${fillY} q${w / 4} -2.5 ${w / 2} 0 t${w / 2} 0 t${w / 2} 0 t${w / 2} 0 V${h} H0Z`} fill={color} />
        </g>
      </g>
      <path d={`M1.5 1.5 H${w - 1.5} L${w - 3.5} ${h - 1.5} H3.5 Z`} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

/** Droplet filled bottom-up to `pct`. */
export function FillDrop({ pct, size = 20, color = "#5EEAD4" }: { pct: number; size?: number; color?: string }) {
  const id = useId();
  const y = 2 + 20 * (1 - Math.min(100, Math.max(0, pct)) / 100);
  const d = "M12 1.5C12 1.5 4 10.6 4 15.4a8 8 0 0 0 16 0C20 10.6 12 1.5 12 1.5Z";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs>
        <clipPath id={id}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} fill={color} opacity="0.22" />
      <rect x="0" y={y} width="24" height="24" fill={color} clipPath={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.4" />
    </svg>
  );
}

/** Wave progress bar used in expanded/lock layouts. */
export function WaveBar({ pct, color = "#5EEAD4", track = "rgba(255,255,255,0.14)", h = 8 }: { pct: number; color?: string; track?: string; h?: number }) {
  return (
    <div className="relative w-full overflow-hidden rounded-full" style={{ height: h, background: track }}>
      <div className="absolute inset-y-0 left-0 overflow-hidden rounded-full transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, pct)}%`, background: color }}>
        <div className="animate-wave absolute inset-y-0 left-0 w-[200%] bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.35)_0_6px,transparent_6px_18px)]" />
      </div>
    </div>
  );
}
