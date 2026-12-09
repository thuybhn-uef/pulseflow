/** Design B, "Ring Pulse": data-forward ring and next-sip countdown. */
import { Droplet, Flame } from "lucide-react";
import { Ring } from "../../ui";
import { IslandAction, type IslandDesignParts, type IslandProps } from "../IslandShell";
import { ofGoal, statusLine } from "./common";

const TRACK = "rgba(255,255,255,0.16)";
const Minimal = ({ v }: IslandProps) => (
  <Ring value={v.shownPct / 100} size={27} stroke={3.5} color={v.accent} track={TRACK}>
    <Droplet size={11} style={{ color: v.accent }} fill="currentColor" />
  </Ring>
);
const Trailing = ({ v, t }: IslandProps) => (
  <span className="text-[15px] font-semibold tabular-nums" style={{ color: v.caution ? v.accent : "#fff" }}>
    {v.caution ? "!" : t.minShort(v.nextSipMin)}
  </span>
);

export const DesignB: IslandDesignParts = {
  Minimal,
  Leading: Minimal,
  Trailing,
  expanded: (p) => {
    const { v, t, onDrink } = p;
    return {
      leading: (
        <Ring value={v.shownPct / 100} size={64} stroke={6} color={v.accent} track={TRACK}>
          <span className="text-[17px] font-bold tabular-nums text-white">{v.shownPct}%</span>
        </Ring>
      ),
      trailing: (
        <div className="space-y-0.5 text-[12px] tabular-nums text-white/80">
          <p className="text-[15px] font-semibold text-white">{ofGoal(v, t)}</p>
          <p>☕ {v.caffeineMg} mg</p>
          <p className="flex items-center justify-end gap-1 text-[#FDBA74]">
            <Flame size={12} /> {t.streak(v.streakDays)}
          </p>
        </div>
      ),
      center: <span className={`text-[12px] font-medium leading-tight ${v.caution ? "text-[#FBBF24]" : "text-white/80"}`}>{statusLine(p)}</span>,
      bottom: (
        <div className="flex w-full gap-1.5">
          <IslandAction wide label="+250 ml" accent={v.accent} onClick={() => onDrink?.("water")}>
            💧 +250
          </IslandAction>
          <IslandAction wide label="+200 ml ☕" accent="#FDBA74" onClick={() => onDrink?.("coffee")}>
            ☕ +200
          </IslandAction>
          <IslandAction wide label="+350 ml ⚡" accent="#86EFAC" onClick={() => onDrink?.("electrolyte")}>
            ⚡ +350
          </IslandAction>
        </div>
      ),
    };
  },
};
