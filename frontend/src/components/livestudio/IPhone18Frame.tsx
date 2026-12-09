"use client";

/**
 * iPhone 18 hardware mockup at true 393 × 852 pt, scaled down to fit its container
 * (ResizeObserver) while reserving the scaled height so nothing overlaps.
 */
import { useEffect, useRef, useState } from "react";
import { SCREEN } from "./geometry";

const OUTER_W = SCREEN.w + SCREEN.band * 2;
const OUTER_H = SCREEN.h + SCREEN.band * 2;

export function useFitScale(width: number, max = 1) {
  const ref = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(max);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setS(Math.min(max, e.contentRect.width / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, max]);
  return [ref, s] as const;
}

export function IPhone18Frame({ children, wallpaper, dark = true, statusBar = true }: { children: React.ReactNode; wallpaper: string; dark?: boolean; statusBar?: boolean }) {
  const [ref, s] = useFitScale(OUTER_W + 8);
  const ink = dark ? "text-white" : "text-[#10171C]";
  const btn = "absolute w-[4px] bg-gradient-to-b from-[#A7AAAF] via-[#6E7176] to-[#A7AAAF]";
  return (
    <div ref={ref} className="mx-auto w-full max-w-[421px]" style={{ height: OUTER_H * s + 4 }}>
      <div className="relative origin-top-left" style={{ width: OUTER_W, height: OUTER_H, transform: `scale(${s})`, marginLeft: `calc((100% - ${OUTER_W * s}px) / 2)` }}>
        {/* side buttons: Action, volume up/down (left); side button + Camera Control (right) */}
        <span className={`${btn} -left-[3px] top-[126px] h-[30px] rounded-l`} />
        <span className={`${btn} -left-[3px] top-[180px] h-[52px] rounded-l`} />
        <span className={`${btn} -left-[3px] top-[242px] h-[52px] rounded-l`} />
        <span className={`${btn} -right-[3px] top-[206px] h-[86px] rounded-r`} />
        <span className="absolute -right-[2px] top-[406px] h-[40px] w-[3px] rounded-r bg-gradient-to-b from-[#3B3F45] to-[#1B1E22]" />
        {/* titanium band */}
        <div
          className="absolute inset-0 rounded-[65px] p-[9px] shadow-[0_2px_6px_rgba(16,23,28,0.12),0_50px_90px_-36px_rgba(11,85,99,0.55)]"
          style={{ background: "linear-gradient(150deg,#C9CCD1 0%,#8E9196 22%,#5B5E63 50%,#8E9196 78%,#C9CCD1 100%)" }}
        >
          <div className="h-full w-full rounded-[56px] bg-black p-[1px] ring-1 ring-white/30">
            <div className="relative h-full w-full overflow-hidden rounded-[55px]" style={{ background: wallpaper, width: SCREEN.w, height: SCREEN.h }}>
              {statusBar && (
                <div className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[48px] items-center justify-between pl-[30px] pr-[26px] text-[15px] font-semibold ${ink}`}>
                  <span className="tabular-nums">9:41</span>
                  <span className="flex items-center gap-[5px]" aria-hidden>
                    <span className="flex items-end gap-[1.5px]">
                      {[4, 6, 8, 10].map((h) => (
                        <span key={h} className="w-[3px] rounded-sm bg-current" style={{ height: h }} />
                      ))}
                    </span>
                    <span className="relative h-[11px] w-[22px] rounded-[3px] border border-current/60 p-[1px]">
                      <span className="block h-full w-[78%] rounded-[1.5px] bg-current" />
                    </span>
                  </span>
                </div>
              )}
              {children}
              <span className={`pointer-events-none absolute bottom-[8px] left-1/2 z-20 h-[5px] w-[134px] -translate-x-1/2 rounded-full ${dark ? "bg-white/80" : "bg-black/70"}`} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
