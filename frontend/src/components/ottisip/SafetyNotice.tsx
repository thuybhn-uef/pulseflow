"use client";

/** V13 safe-hydration banner (contract §10.1), moved from the retired RhythmCard. */
import { AlertTriangle, Hourglass } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { DashboardViewModel, HydrationSafety } from "@/lib/types";

type Hydration = DashboardViewModel["hydration"];

/** Pre-V13 BFFs send no `safety`, so derive the daily tiers (no hourly data → no pacing). */
export function hydrationSafety(h: Hydration): Pick<HydrationSafety, "status" | "lastHourVolumeMl"> {
  if (h.safety) return h.safety;
  const status =
    h.rawVolumeMl >= Math.max(4500, Math.round(h.goalMl * 2))
      ? "overhydration_high"
      : h.rawVolumeMl >= Math.max(3500, Math.round(h.goalMl * 1.5))
        ? "overhydration_caution"
        : "ok";
  return { status, lastHourVolumeMl: 0 };
}

export function SafetyNotice({ h, className = "" }: { h: Hydration; className?: string }) {
  const { t, locale } = useLanguage();
  const s = hydrationSafety(h);
  const ml = (n: number) => n.toLocaleString(locale);
  if (s.status === "pacing_fast")
    return (
      <p role="status" className={`flex items-start gap-2 rounded-2xl bg-honey-soft/95 p-3 text-xs leading-relaxed text-honey-ink shadow-sm ring-1 ring-honey/30 backdrop-blur ${className}`}>
        <Hourglass size={14} className="mt-0.5 shrink-0" /> {t.safety.pacing(ml(s.lastHourVolumeMl))}
      </p>
    );
  if (s.status === "overhydration_caution" || s.status === "overhydration_high")
    return (
      <p role="alert" className={`flex items-start gap-2 rounded-2xl bg-coral-soft/95 p-3 text-xs leading-relaxed text-coral-ink shadow-sm ring-1 ring-coral/30 backdrop-blur ${className}`}>
        <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {t.safety.over(ml(h.rawVolumeMl))}
      </p>
    );
  return null;
}
