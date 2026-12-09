"use client";

/**
 * "Compare all": static, scaled thumbnails of every option on the current surface (3 designs × 3 island states,
 * 3 lock screens or 3 widgets). All loops are paused (.lagoon-still), so the grid costs no animation time.
 */
import type { OttiSipDict } from "@/lib/i18n/ottisip.en";
import type { SimView } from "@/lib/ottisip/sim";
import type { IslandDesign, IslandState, LockStyle, Surface, WidgetStyle } from "./geometry";
import { ISLAND, LOCK, WIDGET } from "./geometry";
import { IslandShell, type IslandDesignParts } from "./IslandShell";
import { LockActivity, LOCK_WALLPAPER } from "./LockScreens";
import { label, panel } from "./SimControls";
import { HomeWidget, HOME_WALLPAPER } from "./Widgets";

const STATES: IslandState[] = ["minimal", "compact", "expanded"];

function Scaled({ w, h, s, children, bg }: { w: number; h: number; s: number; children: React.ReactNode; bg: string }) {
  return (
    // inert: thumbnails are pictures, their inner buttons must not be focusable or nested inside the tile button
    <div inert className="lagoon-still pointer-events-none relative overflow-hidden rounded-2xl" style={{ width: w * s, height: h * s, background: bg }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: w, height: h, transform: `scale(${s})` }}>
        {children}
      </div>
    </div>
  );
}

function Tile({ on, onClick, title, children }: { on: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={on}
      aria-label={title}
      onClick={onClick}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onClick())}
      className={`shrink-0 cursor-pointer rounded-[20px] p-1.5 text-left transition ${on ? "bg-[#CCFBF1] ring-2 ring-[#14B8A6]" : "bg-[#10343B]/4 hover:bg-[#10343B]/8"}`}
    >
      {children}
      <span className="mt-1 block px-1 text-[11px] font-semibold text-[#10343B]/75">{title}</span>
    </div>
  );
}

export function DesignGallery({
  surface,
  v,
  t,
  designs,
  island,
  state,
  lock,
  widget,
  onIsland,
  onLock,
  onWidget,
}: {
  surface: Surface;
  v: SimView;
  t: OttiSipDict["studio"];
  designs: Record<IslandDesign, IslandDesignParts>;
  island: IslandDesign;
  state: IslandState;
  lock: LockStyle;
  widget: WidgetStyle;
  onIsland: (d: IslandDesign, s: IslandState) => void;
  onLock: (l: LockStyle) => void;
  onWidget: (w: WidgetStyle) => void;
}) {
  const p = { v, t, still: true };
  return (
    <section className={panel} aria-label={t.gallery}>
      <p className={label}>{t.gallery}</p>
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        {surface === "island" && (
          <div className="grid w-max grid-cols-3 gap-2">
            {(["A", "B", "C"] as IslandDesign[]).flatMap((d) =>
              STATES.map((st) => (
                <Tile key={d + st} on={island === d && state === st} onClick={() => onIsland(d, st)} title={`${d} · ${t.designs[d].name} · ${t.states[st]}`}>
                  <Scaled w={393} h={ISLAND.top + ISLAND.expanded.h + 12} s={0.5} bg="linear-gradient(180deg,#1E293B,#0F172A)">
                    <IslandShell design={designs[d]} state={st} label="" {...p} />
                  </Scaled>
                </Tile>
              )),
            )}
          </div>
        )}
        {surface === "lock" && (
          <div className="flex w-max gap-2">
            {(["glass", "ocean", "cream"] as LockStyle[]).map((l) => (
              <Tile key={l} on={lock === l} onClick={() => onLock(l)} title={t.locks[l].name}>
                <Scaled w={LOCK.w + 32} h={LOCK.maxH + 32} s={0.6} bg={LOCK_WALLPAPER}>
                  <div className="p-4">
                    <LockActivity style={l} {...p} />
                  </div>
                </Scaled>
              </Tile>
            ))}
          </div>
        )}
        {surface === "widget" && (
          <div className="flex w-max gap-2">
            {(["wave", "ring", "pour"] as WidgetStyle[]).map((w) => (
              <Tile key={w} on={widget === w} onClick={() => onWidget(w)} title={t.widgets[w].name}>
                <Scaled w={WIDGET.size + 24} h={WIDGET.size + 24} s={0.75} bg={HOME_WALLPAPER}>
                  <div className="p-3">
                    <HomeWidget style={w} {...p} />
                  </div>
                </Scaled>
              </Tile>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
