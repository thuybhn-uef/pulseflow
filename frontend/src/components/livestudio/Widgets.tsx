/** Small (2×2, 170 × 170 pt, radius 22) home-screen widgets in three styles + the home-screen grid around them. */
import { litres } from "@/lib/ottisip/sim";
import { MiniLagoon } from "../swim/MiniLagoon";
import { Ring } from "../ui";
import { WIDGET, type WidgetStyle } from "./geometry";
import type { IslandProps } from "./IslandShell";
import { moodOf, ofGoal } from "./islands/common";

export const HOME_WALLPAPER = "radial-gradient(110% 70% at 85% 0%, #FDE2C4 0%, transparent 55%), radial-gradient(100% 70% at 0% 100%, #5EEAD4 0%, transparent 60%), linear-gradient(180deg,#0E7490,#164E63)";

const box = { width: WIDGET.size, height: WIDGET.size, borderRadius: WIDGET.radius } as const;

function Wave({ v, still }: IslandProps) {
  return (
    <MiniLagoon species={v.species} mood={moodOf(v)} pct={v.shownPct} paired={v.paired} petSize={60} still={still} className="h-[170px] w-[170px] shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
      <div className="absolute left-3 top-2.5 text-[#10343B]">
        <p className="text-[30px] font-bold leading-none tabular-nums">{v.shownPct}%</p>
        <p className="mt-0.5 text-[11px] font-semibold tabular-nums opacity-75">{litres(v.effectiveMl)} L</p>
      </div>
      {v.caution && <span className="absolute right-2.5 top-2.5 rounded-full bg-[#FEF3C7] px-1.5 text-[11px] font-bold text-[#B45309]">!</span>}
    </MiniLagoon>
  );
}

function RingW({ v, t }: IslandProps) {
  return (
    <div className="flex flex-col items-center justify-center bg-[#04223A] text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)]" style={box}>
      <Ring value={v.shownPct / 100} size={112} stroke={11} color={v.accent} track="rgba(255,255,255,0.12)">
        <div className="text-center">
          <p className="text-[28px] font-bold leading-none tabular-nums">{v.shownPct}%</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">💧 OttiSip</p>
        </div>
      </Ring>
      <p className="mt-2 text-[12px] font-medium tabular-nums text-white/80">{ofGoal(v, t)}</p>
    </div>
  );
}

function Pour({ v, onDrink }: IslandProps) {
  const cell = "flex flex-col items-center justify-center rounded-[14px] text-[12px] font-bold tabular-nums transition active:scale-95";
  return (
    <div className="grid grid-cols-2 gap-1.5 bg-[#FFF8EC] p-2 shadow-[0_8px_24px_rgba(0,0,0,0.2)]" style={box}>
      <div className="flex flex-col items-center justify-center rounded-[14px] bg-[#14B8A6] text-white">
        <span className="text-[22px] font-bold leading-none tabular-nums">{v.shownPct}%</span>
        <span className="mt-0.5 text-[10px] font-semibold opacity-85">{litres(v.effectiveMl)} L</span>
      </div>
      <button type="button" aria-label="+250 ml" onClick={() => onDrink?.("water")} className={`${cell} bg-[#CCFBF1] text-[#0E7490]`}>
        💧<span>+250</span>
      </button>
      <button type="button" aria-label="+200 ml ☕" onClick={() => onDrink?.("coffee")} className={`${cell} bg-[#FDE7D3] text-[#A94B20]`}>
        ☕<span>+200</span>
      </button>
      <button type="button" aria-label="+350 ml ⚡" onClick={() => onDrink?.("electrolyte")} className={`${cell} bg-[#DCFCE7] text-[#2E7D5B]`}>
        ⚡<span>+350</span>
      </button>
    </div>
  );
}

const STYLES: Record<WidgetStyle, (p: IslandProps) => React.ReactElement> = { wave: Wave, ring: RingW, pour: Pour };

export function HomeWidget({ style, ...p }: IslandProps & { style: WidgetStyle }) {
  const Comp = STYLES[style];
  return (
    <div className="overflow-hidden" style={box}>
      <Comp {...p} />
    </div>
  );
}

const APPS = ["#F59E0B", "#22C55E", "#3B82F6", "#EC4899", "#8B5CF6", "#EF4444", "#0EA5E9", "#A3A3A3"];

/** Home screen: the widget top-left (2×2), app icons around it, OttiSip in the dock. */
export function HomeScreen({ children }: { children: React.ReactNode }) {
  const icon = (c: string, i: number) => <span key={i} className="h-[62px] w-[62px] rounded-[16px] shadow-sm" style={{ background: `linear-gradient(150deg, ${c}, ${c}cc)` }} aria-hidden />;
  const ottisip = (
    <span key="os" className="block h-[62px] w-[62px] overflow-hidden rounded-[16px] shadow-md ring-1 ring-white/25" aria-label="OttiSip">
      <img src="/pets/ottisip-icon.webp" alt="OttiSip" className="h-full w-full object-cover" />
    </span>
  );
  return (
    <div className="absolute inset-x-0 top-[66px] px-[26px]">
      <div className="grid grid-cols-[170px_1fr] gap-x-[23px]">
        {children}
        <div className="grid grid-cols-2 gap-x-[23px] gap-y-[22px]">{APPS.slice(0, 4).map(icon)}</div>
      </div>
      <div className="mt-[22px] grid grid-cols-4 gap-x-[23px] gap-y-[22px]">{APPS.slice(4).map(icon)}</div>
      <div className="absolute inset-x-[14px] top-[670px] flex justify-around rounded-[32px] bg-white/25 px-3 py-3 backdrop-blur-xl">
        {ottisip}
        {APPS.slice(0, 3).map(icon)}
      </div>
    </div>
  );
}
