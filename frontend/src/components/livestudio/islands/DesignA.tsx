/** Design A, "Otti Glass": a literal water glass, glanceable %. */
import { MiniLagoon } from "../../swim/MiniLagoon";
import { IslandAction, type IslandDesignParts, type IslandProps } from "../IslandShell";
import { moodOf, ofGoal, petName, statusLine } from "./common";
import { FillDrop, MiniGlass, WaveBar } from "./glyphs";

const Minimal = ({ v }: IslandProps) => <FillDrop pct={v.shownPct} size={22} color={v.accent} />;
const Leading = ({ v }: IslandProps) => <MiniGlass pct={v.shownPct} color={v.accent} />;
const Trailing = ({ v }: IslandProps) => (
  <span className="text-[15px] font-semibold tabular-nums" style={{ color: v.accent }}>
    {v.shownPct}%
  </span>
);

export const DesignA: IslandDesignParts = {
  Minimal,
  Leading,
  Trailing,
  expanded: (p) => {
    const { v, t, onDrink, still } = p;
    return {
      leading: (
        <div className="flex items-center gap-2">
          <MiniLagoon species={v.species} mood={moodOf(v)} pct={v.shownPct} petSize={40} still={still} className="h-[52px] w-[52px] shrink-0 rounded-full ring-2 ring-white/15" />
          <span className="text-[12px] font-semibold text-white/75">{petName(v)}</span>
        </div>
      ),
      trailing: (
        <>
          <span className="text-[24px] font-semibold leading-none tabular-nums" style={{ color: v.accent }}>
            {v.shownPct}%
          </span>
          <span className="mt-1 text-[12px] tabular-nums text-white/70">{ofGoal(v, t)}</span>
        </>
      ),
      center: <span className={`text-[12px] font-medium leading-tight ${v.caution ? "text-[#FBBF24]" : "text-white/80"}`}>{statusLine(p)}</span>,
      bottom: (
        <div className="flex w-full flex-col gap-2">
          <WaveBar pct={v.shownPct} color={v.accent} h={6} />
          <div className="flex gap-2">
            <IslandAction wide label="+250 ml" accent={v.accent} onClick={() => onDrink?.("water")}>
              💧 +250 ml
            </IslandAction>
            <IslandAction wide label="+200 ml ☕" accent="#FDBA74" onClick={() => onDrink?.("coffee")}>
              ☕ +200 ml
            </IslandAction>
          </div>
        </div>
      ),
    };
  },
};
