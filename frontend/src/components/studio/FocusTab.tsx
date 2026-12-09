"use client";

/**
 * V14 Tab 2 "Focus Sanctuary": live 3D aquarium stage + timer, tasks, soundscapes and eye breaks.
 * Desktop: stage + Top 3 (left) | timer, mixer, eye break (right). Mobile: stage, timer, mixer, Top 3, eye break.
 * One DOM tree for both: the column wrappers are `display: contents` below lg and `order-*` sets the mobile flow.
 */
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { DailyTaskRecord, DashboardViewModel } from "@/lib/types";
import { FocusDeskCard, TopTasksCard, type FocusTimer } from "../desk";
import type { OttiDisplayMood } from "../otti";
import { FocusStage } from "./FocusStage";
import { EyeBreakCard, type BreakMode } from "./Modals";
import { SoundscapeMixer } from "./SoundscapeMixer";

export function FocusTab({
  dash,
  timer,
  focusTask,
  mood,
  isLg,
  dreamOpen,
  busy,
  justDrankKey,
  nextSec,
  onPour,
  onOpenDream,
  tasks,
  eye,
}: {
  dash: DashboardViewModel;
  timer: FocusTimer;
  focusTask: DailyTaskRecord | null;
  mood: OttiDisplayMood;
  isLg: boolean;
  dreamOpen: boolean;
  busy: boolean;
  justDrankKey: number;
  nextSec: number;
  onPour: () => void;
  onOpenDream: () => void;
  tasks: {
    onSelect: (id: string | null) => void;
    onAdd: (title: string) => Promise<boolean>;
    onToggle: (task: DailyTaskRecord) => Promise<boolean>;
    onDelete: (task: DailyTaskRecord) => void;
  };
  eye: {
    mode: BreakMode;
    onModeChange: (m: BreakMode) => void;
    onRunningChange: (running: boolean) => void;
    onComplete: (durationSec: number) => Promise<unknown>;
  };
}) {
  const { t } = useLanguage();
  const list = dash.tasks ?? [];
  const done = list.filter((x) => x.done).length;
  const [tasksOpen, setTasksOpen] = useState(!timer.active);

  // Session starts: fold the Top 3 away and (on phones) bring the tank + clock into view.
  // Session ends/resets: reopen the Top 3.
  const wasActive = useRef(timer.active);
  useEffect(() => {
    if (timer.active === wasActive.current) return;
    wasActive.current = timer.active;
    setTasksOpen(!timer.active);
    if (timer.active && !isLg) document.getElementById("focus-stage")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [timer.active, isLg]);

  return (
    <div className="flex min-w-0 flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
        <div id="focus-stage" className="order-1 min-w-0 scroll-mt-20">
          <FocusStage
            dash={dash}
            timer={timer}
            task={focusTask}
            mood={mood}
            isLg={isLg}
            dreamOpen={dreamOpen}
            busy={busy}
            justDrankKey={justDrankKey}
            onPour={onPour}
            onOpenDream={onOpenDream}
          />
        </div>
        <div className="order-4 min-w-0">
          <button
            type="button"
            aria-expanded={tasksOpen}
            aria-controls="focus-top-tasks"
            onClick={() => setTasksOpen((v) => !v)}
            className="glass flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-ink"
          >
            <span className="truncate">🎯 {t.desk.tasksSummary(done, Math.max(3, list.length))}</span>
            <span aria-hidden className={`shrink-0 text-xs text-teal-ink transition ${tasksOpen ? "rotate-180" : ""}`}>▾</span>
          </button>
          {tasksOpen && (
            <div id="focus-top-tasks" className="mt-3">
              <TopTasksCard
                tasks={list}
                selectedId={focusTask?.id ?? null}
                onSelect={tasks.onSelect}
                onAdd={tasks.onAdd}
                onToggle={tasks.onToggle}
                onDelete={tasks.onDelete}
                busy={busy}
              />
            </div>
          )}
        </div>
      </div>

      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
        <div className="order-2 min-w-0">
          <FocusDeskCard timer={timer} task={focusTask} dash={dash} />
        </div>
        <div className="order-3 min-w-0">
          <SoundscapeMixer compact={timer.active} />
        </div>
        <div id="breaks" className="order-5 min-w-0 scroll-mt-24">
          <EyeBreakCard
            dash={dash}
            nextSec={nextSec}
            mode={eye.mode}
            onModeChange={eye.onModeChange}
            soundEnabled={dash.settings.soundEnabled}
            onRunningChange={eye.onRunningChange}
            onComplete={eye.onComplete}
          />
        </div>
      </div>
    </div>
  );
}
