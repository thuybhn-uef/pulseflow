/** Helpers shared by the island designs, lock screens and widgets (pure, hook-free). */
import { litres, type SimView } from "@/lib/ottisip/sim";
import { PAIR_INFO, SPECIES_INFO, type OttiDisplayMood } from "../../companion/catalog";
import type { IslandProps } from "../IslandShell";

export const petName = (v: SimView) => SPECIES_INFO[v.species]?.name ?? "Otti";
export const mateName = (v: SimView) => PAIR_INFO[v.species]?.mate ?? "";
/** Display mood: no celebration while safety pauses rewards. */
export const moodOf = (v: SimView): OttiDisplayMood => (v.caution ? "chill" : v.pct >= 100 ? "hydrated" : v.pct < 30 ? "thirsty" : "chill");
/** Status line: safety first, then the next-sip reminder. */
export const statusLine = ({ v, t }: Pick<IslandProps, "v" | "t">) => (v.safety === "pacing_fast" ? t.pacing : v.caution ? t.over : t.nextSip(v.nextSipMin));
export const ofGoal = (v: SimView, t: IslandProps["t"]) => `${litres(v.effectiveMl)} / ${litres(v.goalMl)} ${t.litre}`;
