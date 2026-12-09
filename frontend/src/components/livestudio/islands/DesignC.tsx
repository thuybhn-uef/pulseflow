/** Design C, "Pet Peek": character-first, the companion swims across a live water strip. */
import { litres } from "@/lib/ottisip/sim";
import { OttiAvatar } from "../../companion/PetSvg";
import { MiniLagoon } from "../../swim/MiniLagoon";
import { Ring } from "../../ui";
import { IslandAction, type IslandDesignParts, type IslandProps } from "../IslandShell";
import { mateName, moodOf, petName, statusLine } from "./common";

const Face = ({ v, size }: Pick<IslandProps, "v"> & { size: number }) => <OttiAvatar species={v.species} mood={moodOf(v)} accessory="none" size={size} />;
const Minimal = ({ v }: IslandProps) => (
  <Ring value={v.shownPct / 100} size={35} stroke={2.6} color={v.accent} track="rgba(255,255,255,0.16)">
    <Face v={v} size={25} />
  </Ring>
);
const Leading = ({ v }: IslandProps) => <Face v={v} size={27} />;
const Trailing = ({ v, t }: IslandProps) => (
  <span className="text-[15px] font-semibold tabular-nums" style={{ color: v.accent }}>
    {litres(v.effectiveMl)}
    {t.litre}
  </span>
);

export const DesignC: IslandDesignParts = {
  Minimal,
  Leading,
  Trailing,
  expanded: (p) => {
    const { v, t, onDrink, still } = p;
    return {
      leading: (
        <span className="text-[26px] font-bold leading-none tabular-nums" style={{ color: v.accent }}>
          {v.shownPct}%
        </span>
      ),
      trailing: (
        <>
          <span className="text-[13px] font-semibold text-white">{v.paired ? `${petName(v)} & ${mateName(v)}` : petName(v)}</span>
          <span className="mt-0.5 text-[12px] tabular-nums text-white/65">
            {t.goal} {litres(v.goalMl)} {t.litre}
          </span>
        </>
      ),
      center: <span className={`text-[12px] font-medium leading-tight ${v.caution ? "text-[#FBBF24]" : "text-white/80"}`}>{statusLine(p)}</span>,
      bottom: (
        <div className="flex w-full items-center gap-2">
          <MiniLagoon species={v.species} mood={moodOf(v)} pct={v.shownPct} paired={v.paired} petSize={38} still={still} className="h-[46px] min-w-0 flex-1 rounded-2xl" />
          <IslandAction label="+250 ml" accent={v.accent} onClick={() => onDrink?.("water")}>
            +250
          </IslandAction>
        </div>
      ),
    };
  },
};
