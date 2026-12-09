"use client";

/**
 * The Dynamic Island: one black shape that spring-morphs between Minimal (pill + detached 37 pt bubble),
 * Compact (leading | sensor | trailing) and Expanded (371 × 160, radius 44, HIG regions).
 * Shape animates first; content cross-fades in ~60 ms later with a soft blur, like iOS.
 * Tap cycles states, press-and-hold expands, Esc / tap outside collapses.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import type { OttiSipDict } from "@/lib/i18n/ottisip.en";
import type { SimView } from "@/lib/ottisip/sim";
import { CONTENT_DELAY, ISLAND, REGIONS, SPRING, type IslandState } from "./geometry";

/** Every surface renders from the same props; copy comes in as `t` so design parts stay hook-free. */
export type IslandProps = { v: SimView; t: OttiSipDict["studio"]; onDrink?: (d: "water" | "coffee" | "electrolyte") => void; still?: boolean };
export type Regions = { leading: React.ReactNode; trailing: React.ReactNode; center?: React.ReactNode; bottom: React.ReactNode };
export type IslandDesignParts = {
  Minimal: React.FC<IslandProps>;
  Leading: React.FC<IslandProps>;
  Trailing: React.FC<IslandProps>;
  expanded: (p: IslandProps) => Regions;
};

const NEXT: Record<IslandState, IslandState> = { minimal: "compact", compact: "expanded", expanded: "minimal" };
const fade = {
  initial: { opacity: 0, filter: "blur(4px)", scale: 0.94 },
  animate: { opacity: 1, filter: "blur(0px)", scale: 1, transition: { delay: CONTENT_DELAY, duration: 0.22 } },
  exit: { opacity: 0, filter: "blur(4px)", scale: 0.94, transition: { duration: 0.12 } },
};

export function IslandShell({
  design,
  state,
  onStateChange,
  label,
  ...p
}: IslandProps & { design: IslandDesignParts; state: IslandState; onStateChange?: (s: IslandState) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const hold = useRef<{ timer: number; fired: boolean }>({ timer: 0, fired: false });
  const interactive = !!onStateChange;
  const { Minimal, Leading, Trailing } = design;
  const size =
    state === "expanded"
      ? { width: ISLAND.expanded.w, height: ISLAND.expanded.h, borderRadius: ISLAND.expanded.radius }
      : state === "compact"
        ? { width: ISLAND.compact.w, height: ISLAND.compact.h, borderRadius: ISLAND.pill.h / 2 }
        : { width: ISLAND.pill.w, height: ISLAND.pill.h, borderRadius: ISLAND.pill.h / 2 };

  // Tap outside an expanded island collapses it back to compact (iOS behaviour).
  useEffect(() => {
    if (state !== "expanded" || !onStateChange) return;
    // Studio controls (drinks, pet, designs) stay usable while expanded; only taps on the phone screen collapse.
    const down = (e: PointerEvent) => {
      const el = e.target as Element;
      if (ref.current?.contains(el) || el.closest?.("[data-studio-controls]")) return;
      onStateChange("compact");
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onStateChange("compact");
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [state, onStateChange]);

  const handlers = interactive
    ? {
        role: "button" as const,
        tabIndex: 0,
        "aria-label": label,
        onPointerDown: (e: React.PointerEvent) => {
          if ((e.target as HTMLElement).closest("[data-island-action]")) return;
          hold.current.fired = false;
          hold.current.timer = window.setTimeout(() => {
            hold.current.fired = true;
            onStateChange("expanded");
          }, 400);
        },
        onPointerUp: () => clearTimeout(hold.current.timer),
        onPointerLeave: () => clearTimeout(hold.current.timer),
        onClick: (e: React.MouseEvent) => {
          if ((e.target as HTMLElement).closest("[data-island-action]") || hold.current.fired) return;
          onStateChange(NEXT[state]);
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
          e.preventDefault();
          onStateChange(NEXT[state]);
        },
      }
    : {};

  const regions = state === "expanded" ? design.expanded(p) : null;
  return (
    <div className="pointer-events-none absolute inset-x-0 z-10 flex justify-center" style={{ top: ISLAND.top }}>
      <div className="relative flex items-start" style={{ gap: ISLAND.minimal.gap }}>
        <motion.div
          ref={ref}
          {...handlers}
          initial={false}
          animate={size}
          transition={SPRING}
          className={`pointer-events-auto relative select-none overflow-hidden bg-black text-white shadow-[0_10px_30px_rgba(0,0,0,0.35)] outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4] ${interactive ? "cursor-pointer" : ""}`}
          style={{ touchAction: "manipulation" }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            {state === "compact" && (
              <motion.div key="compact" {...fade} className="absolute inset-0 flex items-center justify-between">
                <div className="flex h-full items-center justify-start pl-[10px]" style={{ width: ISLAND.slot }}>
                  <Leading {...p} />
                </div>
                <div className="flex h-full items-center justify-end pr-[12px]" style={{ width: ISLAND.slot }}>
                  <Trailing {...p} />
                </div>
              </motion.div>
            )}
            {regions && (
              <motion.div key="expanded" {...fade} className="absolute inset-0" style={{ width: ISLAND.expanded.w, height: ISLAND.expanded.h }}>
                <div className="absolute flex flex-col items-start" style={REGIONS.leading}>{regions.leading}</div>
                <div className="absolute flex flex-col items-end text-right" style={REGIONS.trailing}>{regions.trailing}</div>
                {regions.center && <div className="absolute flex items-center justify-center text-center" style={REGIONS.center}>{regions.center}</div>}
                <div className="absolute flex items-end" style={REGIONS.bottom}>{regions.bottom}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
        {/* Minimal: a second, detached bubble beside the pill */}
        <AnimatePresence initial={false}>
          {state === "minimal" && (
            <motion.div
              key="minimal"
              initial={{ opacity: 0, scale: 0.4, x: -24 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.4, x: -24 }}
              transition={SPRING}
              className="pointer-events-auto absolute grid place-items-center overflow-hidden rounded-full bg-black text-white shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
              style={{ width: ISLAND.minimal.d, height: ISLAND.minimal.d, left: ISLAND.pill.w + ISLAND.minimal.gap, top: 0 }}
              onClick={interactive ? () => onStateChange("compact") : undefined}
            >
              <Minimal {...p} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Tiny inline action button for expanded/compact regions; marked so taps don't cycle the island. */
export function IslandAction({ children, onClick, label, accent = "#5EEAD4", wide = false }: { children: React.ReactNode; onClick?: () => void; label: string; accent?: string; wide?: boolean }) {
  return (
    <button
      type="button"
      data-island-action
      aria-label={label}
      onClick={onClick}
      className={`flex h-[34px] items-center justify-center gap-1 rounded-full px-3 text-[13px] font-semibold tabular-nums transition active:scale-95 ${wide ? "flex-1" : ""}`}
      style={{ background: `${accent}33`, color: accent }}
    >
      {children}
    </button>
  );
}
