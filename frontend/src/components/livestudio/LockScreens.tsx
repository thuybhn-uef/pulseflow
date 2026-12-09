/**
 * Lock Screen Live Activity banners (361 × ≤160 pt, radius 24, 16 pt from the screen edges) in three styles,
 * plus the lock-screen backdrop (date + 9:41 clock) they sit under.
 */
import { OttiAvatar } from "../companion/PetSvg";
import { MiniLagoon } from "../swim/MiniLagoon";
import { Ring } from "../ui";
import { LOCK, type LockStyle } from "./geometry";
import type { IslandProps } from "./IslandShell";
import { moodOf, ofGoal, petName, statusLine } from "./islands/common";
import { MiniGlass, WaveBar } from "./islands/glyphs";

export const LOCK_WALLPAPER =
  "radial-gradient(120% 70% at 15% 10%, #FBC9A8 0%, transparent 55%), radial-gradient(110% 70% at 90% 30%, #7DD3C8 0%, transparent 60%), radial-gradient(120% 80% at 50% 100%, #0B5563 0%, #14304A 70%)";

function PourButton({ onClick, className, children, label }: { onClick?: () => void; className: string; children: React.ReactNode; label: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`flex h-11 shrink-0 items-center justify-center rounded-full px-3.5 text-[14px] font-semibold tabular-nums transition active:scale-95 ${className}`}>
      {children}
    </button>
  );
}

function Glass(p: IslandProps) {
  const { v, t, onDrink, still } = p;
  return (
    <div
      className="relative overflow-hidden p-4 text-white"
      style={{
        borderRadius: LOCK.radius,
        background: "linear-gradient(160deg, rgba(255,255,255,0.32), rgba(255,255,255,0.12))",
        backdropFilter: "blur(24px) saturate(170%)",
        WebkitBackdropFilter: "blur(24px) saturate(170%)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.65), inset 0 -1px 0 rgba(255,255,255,0.12), 0 10px 30px rgba(0,0,0,0.18)",
        border: "1px solid rgba(255,255,255,0.28)",
      }}
    >
      {/* specular sweep */}
      <div className="pointer-events-none absolute -left-10 -top-16 h-32 w-56 rotate-[-18deg] rounded-full bg-white/25 blur-2xl" />
      <div className="relative flex items-center gap-3">
        <MiniLagoon species={v.species} mood={moodOf(v)} pct={v.shownPct} paired={v.paired} petSize={44} still={still} className="h-[60px] w-[60px] shrink-0 rounded-full ring-2 ring-white/50" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-white/85">OttiSip · {petName(v)}</p>
          <p className="text-[28px] font-bold leading-tight tabular-nums">{v.shownPct}%</p>
          <p className="text-[12px] tabular-nums text-white/80">{ofGoal(v, t)}</p>
        </div>
        <PourButton label="+250 ml" onClick={() => onDrink?.("water")} className="bg-white/30 text-white ring-1 ring-white/50 backdrop-blur">
          +250
        </PourButton>
      </div>
      <div className="relative mt-3">
        <WaveBar pct={v.shownPct} color={v.caution ? "#FBBF24" : "#FFFFFF"} track="rgba(255,255,255,0.25)" h={7} />
        <div className="mt-1.5 flex justify-between text-[11px] font-medium text-white/80">
          <span>{statusLine(p)}</span>
          <span>{t.updated}</span>
        </div>
      </div>
    </div>
  );
}

function Ocean(p: IslandProps) {
  const { v, t, onDrink } = p;
  return (
    <div className="relative overflow-hidden p-4 text-white shadow-[0_12px_30px_rgba(0,0,0,0.3)]" style={{ borderRadius: LOCK.radius, background: "linear-gradient(150deg,#04223A 0%,#0B4A63 60%,#0B5563 100%)" }}>
      <span className="caustic pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full" style={{ background: "radial-gradient(closest-side, rgba(94,234,212,0.35), transparent)" }} />
      {[18, 46, 72].map((l, i) => (
        <span key={l} className="otti-bubble absolute bottom-0 h-2 w-2 rounded-full border border-white/60" style={{ left: `${l}%`, animationDelay: `${-i * 1.7}s`, animationDuration: "5s" }} />
      ))}
      <div className="relative flex items-center gap-4">
        <Ring value={v.shownPct / 100} size={78} stroke={7} color={v.accent} track="rgba(255,255,255,0.14)">
          <div className="flex flex-col items-center">
            <OttiAvatar species={v.species} mood={moodOf(v)} accessory="none" size={30} />
            <span className="mt-0.5 text-[13px] font-bold tabular-nums">{v.shownPct}%</span>
          </div>
        </Ring>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#5EEAD4]">{t.sipWithOtti}</p>
          <p className="mt-0.5 text-[20px] font-semibold tabular-nums">{ofGoal(v, t)}</p>
          <p className={`mt-1 text-[12px] ${v.caution ? "text-[#FBBF24]" : "text-white/75"}`}>{statusLine(p)}</p>
        </div>
        <PourButton label="+250 ml" onClick={() => onDrink?.("water")} className="bg-[#5EEAD4] text-[#04223A]">
          💧
        </PourButton>
      </div>
    </div>
  );
}

function Cream(p: IslandProps) {
  const { v, t, onDrink } = p;
  return (
    <div className="relative overflow-hidden p-4 text-[#2B1A10] shadow-[0_12px_30px_rgba(43,26,16,0.18)]" style={{ borderRadius: LOCK.radius, background: "linear-gradient(170deg,#FFF8EC,#F6E8D2)" }}>
      <div className="flex items-center gap-3.5">
        <div className="relative shrink-0 pt-3">
          <span className="absolute left-1/2 top-0 z-10 -translate-x-1/2">
            <OttiAvatar species={v.species} mood={moodOf(v)} accessory="none" size={30} />
          </span>
          <MiniGlass pct={v.shownPct} w={50} h={62} color={v.caution ? "#F59E0B" : "#14B8A6"} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-[#A94B20]">OttiSip</p>
          <p className="text-[26px] font-bold leading-tight tabular-nums">{v.shownPct}%</p>
          <p className="text-[12px] tabular-nums text-[#5C4A3A]">
            {ofGoal(v, t)} · ☕ {v.caffeineMg} mg
          </p>
          <p className={`mt-0.5 text-[11.5px] font-medium ${v.caution ? "text-[#B45309]" : "text-[#5C4A3A]"}`}>{statusLine(p)}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <PourButton label="+250 ml" onClick={() => onDrink?.("water")} className="h-9 bg-[#14B8A6] text-white">
            +250
          </PourButton>
          <PourButton label="+200 ml ☕" onClick={() => onDrink?.("coffee")} className="h-9 bg-[#F6D2B8] text-[#A94B20]">
            ☕
          </PourButton>
        </div>
      </div>
    </div>
  );
}

const STYLES: Record<LockStyle, (p: IslandProps) => React.ReactElement> = { glass: Glass, ocean: Ocean, cream: Cream };

export function LockActivity({ style, ...p }: IslandProps & { style: LockStyle }) {
  const Comp = STYLES[style];
  return (
    <div style={{ width: LOCK.w }}>
      <Comp {...p} />
    </div>
  );
}

/** Lock-screen chrome: date + big clock, the Live Activity pinned near the bottom. */
export function LockScreen({ children, locale }: { children: React.ReactNode; locale: string }) {
  const date = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="absolute inset-0 text-white">
      <div className="absolute inset-x-0 top-[70px] text-center">
        <p className="text-[19px] font-semibold capitalize text-white/90">{date}</p>
        <p className="font-display text-[92px] font-bold leading-none tracking-tight">9:41</p>
      </div>
      <div className="absolute inset-x-0 flex justify-center" style={{ bottom: 120 }}>
        {children}
      </div>
      <div className="absolute inset-x-0 bottom-[42px] flex justify-between px-[46px]" aria-hidden>
        {["🔦", "📷"].map((g) => (
          <span key={g} className="grid h-[50px] w-[50px] place-items-center rounded-full bg-black/30 text-[20px] backdrop-blur">
            {g}
          </span>
        ))}
      </div>
    </div>
  );
}

