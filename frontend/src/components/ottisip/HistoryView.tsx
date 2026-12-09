"use client";

/** History: check-in & streak, hydration + caffeine cards, 7-day streak and today's timeline (undo lives there). */
import type { DashboardViewModel, QuestId, UserSettings } from "@/lib/types";
import { ProgressionStrip } from "../progression";
import { CaffeineCard, HydrationCard, Timeline, WeeklyStreak } from "../studio/LogCards";

/** Focus & wellness quests have no UI after the OttiSip reboot (Coordinator ruling 1), so they're hidden, not shown as failed. */
const VISIBLE_QUESTS: QuestId[] = ["checkin", "hydration"];

export function HistoryView({
  dash,
  isGuest,
  busy,
  onCheckIn,
  onClaim,
  onUndo,
  onSaveSettings,
  onLogNow,
}: {
  dash: DashboardViewModel;
  isGuest: boolean;
  busy: boolean;
  onCheckIn: () => void;
  onClaim: (id: QuestId) => void;
  onUndo: (id: string) => void;
  onSaveSettings: (patch: Partial<UserSettings>) => Promise<unknown>;
  onLogNow: () => void;
}) {
  const p = dash.progression;
  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
      <div className="min-w-0 space-y-4">
        {p && (
          <ProgressionStrip
            p={{ ...p, dailyQuests: p.dailyQuests.filter((q) => VISIBLE_QUESTS.includes(q.id)) }}
            isGuest={isGuest}
            busy={busy}
            onCheckIn={onCheckIn}
            onClaim={onClaim}
          />
        )}
        <Timeline dash={dash} busy={busy} onUndo={onUndo} onSaveSettings={onSaveSettings} onLogNow={onLogNow} />
      </div>
      <div className="min-w-0 space-y-4">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
          <HydrationCard dash={dash} />
          <CaffeineCard dash={dash} />
        </div>
        <WeeklyStreak dash={dash} />
      </div>
    </div>
  );
}
