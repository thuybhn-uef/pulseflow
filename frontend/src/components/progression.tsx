"use client";

import { motion } from "framer-motion";
import { Check, Droplet, Eye, Flame, Gift, Lock, Shell, ShieldCheck, Sparkles, Timer } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { DailyQuestItem, ProgressionViewModel, QuestId } from "@/lib/types";

/* V7 daily check-in, streak + shield, XP level and 4 daily quests (docs/API_CONTRACT.md §6). */

const MAX_FREEZES = 3;

const QUEST: Record<QuestId, { icon: React.ReactNode; vi: string; en: string }> = {
  checkin: { icon: <Check size={14} />, vi: "Điểm danh hôm nay", en: "Check in today" },
  hydration: { icon: <Droplet size={14} />, vi: "Uống ≥ 50% mục tiêu nước", en: "Drink ≥ 50% of water goal" },
  focus: { icon: <Timer size={14} />, vi: "1 phiên Tập trung sâu", en: "1 deep-focus session" },
  wellness: { icon: <Eye size={14} />, vi: "1 lần Nghỉ mắt hoặc xong 1 việc", en: "1 eye break or 1 task done" },
};

const pct = (a: number, b: number) => Math.max(0, Math.min(100, (a / Math.max(1, b)) * 100));

function StreakPill({ p, vi }: { p: ProgressionViewModel; vi: boolean }) {
  const n = p.currentStreak;
  const [cls, text] =
    p.streakStatus === "at_risk"
      ? ["bg-coral-soft text-coral-ink ring-coral/30", vi ? `Chuỗi ${n} ngày · Sắp mất!` : `${n}-day streak · At risk!`]
      : p.streakStatus === "saved_by_freeze"
        ? ["bg-teal-soft text-teal-ink ring-teal/30", vi ? `Khiên đã cứu chuỗi! · ${n} ngày` : `Saved by a shield! · ${n} days`]
        : p.streakStatus === "broken"
          ? ["bg-sand text-ink-2 ring-line", vi ? `Mất chuỗi ${p.lastBrokenStreak} ngày` : `Lost a ${p.lastBrokenStreak}-day streak`]
          : p.streakStatus === "new"
            ? ["bg-sand text-ink-2 ring-line", vi ? "Bắt đầu chuỗi mới" : "Start a streak"]
            : ["bg-terra-soft text-terra-ink ring-terra/30", vi ? `Chuỗi ${n} ngày` : `${n}-day streak`];
  return (
    <span className={`inline-flex min-w-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${cls}`}>
      <Flame size={13} className="shrink-0" />
      <span className="truncate">{text}</span>
    </span>
  );
}

function QuestRow({ q, vi, busy, onClaim }: { q: DailyQuestItem; vi: boolean; busy: boolean; onClaim: (id: QuestId) => void }) {
  const meta = QUEST[q.id];
  return (
    <div className={`flex min-w-0 items-center gap-2.5 rounded-2xl p-2.5 ring-1 ${q.claimed ? "bg-sage-soft ring-sage/25" : "bg-sand ring-line"}`}>
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${q.completed ? "bg-sage text-white" : "bg-card text-ink-2 ring-1 ring-line"}`}>
        {q.completed ? <Check size={15} /> : meta?.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-semibold text-ink">{meta ? (vi ? meta.vi : meta.en) : q.id}</p>
        <div className="mt-1 flex items-center gap-1.5">
          <span className="rounded-md bg-honey-soft px-1.5 py-px text-[10px] font-bold text-honey-ink">+{q.xp} XP</span>
          <span className="flex items-center gap-0.5 rounded-md bg-teal-soft px-1.5 py-px text-[10px] font-bold text-teal-ink">
            +{q.shells} <Shell size={9} />
          </span>
          <div className="h-1.5 min-w-6 flex-1 overflow-hidden rounded-full bg-sand-2">
            <motion.div className="h-full rounded-full bg-sage" initial={false} animate={{ width: `${pct(q.current, q.target)}%` }} />
          </div>
          <span className="shrink-0 text-[10px] tabular-nums text-muted">
            {Math.min(q.current, q.target)}/{q.target}
          </span>
        </div>
      </div>
      {q.claimed ? (
        <span className="shrink-0 text-[11px] font-bold text-sage-ink">{vi ? "Đã nhận" : "Claimed"}</span>
      ) : q.completed ? (
        <motion.button
          type="button"
          disabled={busy}
          onClick={() => onClaim(q.id)}
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 1.2, repeat: Infinity }}
          className="shrink-0 rounded-xl bg-honey px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-honey-deep disabled:opacity-50"
        >
          {vi ? `Nhận +${q.shells} vỏ sò` : `Claim +${q.shells} shells`}
        </motion.button>
      ) : null}
    </div>
  );
}

/** Compact strip for Tab 1: level/XP, streak, shields, 1-tap check-in, 7-day cycle and the 4 daily quests. */
export function ProgressionStrip({
  p,
  isGuest,
  busy,
  onCheckIn,
  onClaim,
}: {
  p: ProgressionViewModel;
  isGuest: boolean;
  busy: boolean;
  /** Studio gates this for guests (opens sign-in). */
  onCheckIn: () => void;
  onClaim: (id: QuestId) => void;
}) {
  const { lang } = useLanguage();
  const vi = lang === "vi";
  const day = Math.max(1, Math.min(7, p.checkinDayInCycle));
  const checkinXp = p.dailyQuests.find((q) => q.id === "checkin")?.xp ?? (day === 7 ? 50 : 15);
  const doneCount = p.dailyQuests.filter((q) => q.completed).length;

  return (
    <div className="glass min-w-0 rounded-[26px] p-4 sm:p-5">
      {/* level + XP */}
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-honey text-sm font-bold text-white">{p.level}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
            <span className="truncate font-semibold text-ink">
              {vi ? `Cấp ${p.level} → Cấp ${p.level + 1}` : `Level ${p.level} → ${p.level + 1}`}
            </span>
            <span className="shrink-0 tabular-nums text-ink-2">
              {p.xpInCurrentLevel} / {p.nextLevelXp} XP
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-sand">
            <motion.div className="h-full rounded-full bg-honey" initial={false} animate={{ width: `${pct(p.xpInCurrentLevel, p.nextLevelXp)}%` }} />
          </div>
        </div>
      </div>

      {/* streak + shields + check-in */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StreakPill p={p} vi={vi} />
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal-soft px-2.5 py-1 text-[11px] font-bold text-teal-ink ring-1 ring-teal/25">
          <ShieldCheck size={13} /> {p.streakFreezes} {vi ? "Khiên" : p.streakFreezes === 1 ? "Shield" : "Shields"}
        </span>
        <div className="ml-auto">
          {p.checkedInToday ? (
            <span className="inline-flex items-center gap-1 rounded-xl bg-sage px-3 py-2 text-xs font-bold text-white">
              <Check size={14} /> {vi ? "Đã điểm danh" : "Checked in"}
            </span>
          ) : isGuest ? (
            <button
              type="button"
              onClick={onCheckIn}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sand-2 px-3 py-2 text-xs font-bold text-ink ring-1 ring-line transition hover:bg-line"
            >
              <Lock size={13} /> {vi ? "Đăng nhập để điểm danh" : "Sign in to check in"}
            </button>
          ) : (
            <motion.button
              type="button"
              disabled={busy}
              onClick={onCheckIn}
              whileTap={{ scale: 0.94 }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-terra px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-terra-deep disabled:opacity-60"
            >
              <Sparkles size={13} /> {vi ? `Điểm danh (+${checkinXp} XP)` : `Check in (+${checkinXp} XP)`}
            </motion.button>
          )}
        </div>
      </div>

      {p.streakStatus === "broken" && p.lastBrokenStreak > 0 && (
        <p className="mt-3 rounded-2xl bg-coral-soft px-3 py-2 text-xs leading-snug text-coral-ink ring-1 ring-coral/25">
          {vi
            ? `Chuỗi ${p.lastBrokenStreak} ngày vừa bị ngắt — điểm danh hôm nay để bắt đầu lại và mua Khiên bảo vệ nhé!`
            : `Your ${p.lastBrokenStreak}-day streak just broke — check in today to restart, and grab a Shield to protect it!`}
        </p>
      )}
      {p.streakStatus === "saved_by_freeze" && (
        <p className="mt-3 rounded-2xl bg-teal-soft px-3 py-2 text-xs font-medium leading-snug text-teal-ink ring-1 ring-teal/25">
          🛡️ {vi ? `Khiên bảo vệ đã cứu chuỗi ${p.currentStreak} ngày của bạn!` : `A Streak Shield saved your ${p.currentStreak}-day streak!`}
        </p>
      )}

      {/* 7-day check-in cycle */}
      <ol className="mt-3 grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, i) => i + 1).map((d) => {
          const done = d < day || (d === day && p.checkedInToday);
          const today = d === day;
          const gift = d === 7;
          return (
            <li
              key={d}
              className={`flex min-w-0 flex-col items-center rounded-xl py-1.5 text-[10px] font-bold ring-1 ${
                done
                  ? "bg-sage text-white ring-sage"
                  : today
                    ? "bg-terra-soft text-terra-ink ring-terra/50"
                    : gift
                      ? "bg-honey-soft text-honey-ink ring-honey/30"
                      : "bg-sand text-muted ring-line"
              }`}
              title={gift ? (vi ? "Ngày 7: Khiên + 50 XP" : "Day 7: Shield + 50 XP") : undefined}
            >
              <span>{vi ? `N${d}` : `D${d}`}</span>
              {done ? <Check size={12} /> : gift ? <Gift size={12} /> : <span className="h-3 leading-3">·</span>}
            </li>
          );
        })}
      </ol>
      <p className="mt-1 text-right text-[10px] text-muted">
        <Gift size={10} className="mr-0.5 inline" />
        {vi ? "Ngày 7: Khiên + 50 XP" : "Day 7: Shield + 50 XP"}
      </p>

      {/* 4 daily quests */}
      <div className="mt-2 flex items-center justify-between">
        <p className="font-display text-sm font-semibold text-ink">{vi ? "Nhiệm vụ hôm nay" : "Today's quests"}</p>
        <span className="text-[11px] tabular-nums text-ink-2">
          {doneCount}/{p.dailyQuests.length}
        </span>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {p.dailyQuests.map((q) => (
          <QuestRow key={q.id} q={q} vi={vi} busy={busy} onClaim={onClaim} />
        ))}
      </div>
    </div>
  );
}

/** Tab 4 card above the wardrobe: what a Streak Shield does + buy button. */
export function StreakShieldCard({
  p,
  shells,
  isGuest,
  busy,
  onBuy,
}: {
  p: ProgressionViewModel;
  shells: number;
  isGuest: boolean;
  busy: boolean;
  /** Studio gates this for guests (opens sign-in). */
  onBuy: () => void;
}) {
  const { lang } = useLanguage();
  const vi = lang === "vi";
  const full = p.streakFreezes >= MAX_FREEZES;
  const afford = shells >= p.streakFreezeCost;
  return (
    <div className="glass flex min-w-0 flex-wrap items-center gap-3 rounded-[24px] p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-teal-soft text-teal-ink ring-1 ring-teal/25">
        <ShieldCheck size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-semibold text-ink">
          {vi ? "Khiên bảo vệ chuỗi" : "Streak Shield"}{" "}
          <span className="tabular-nums text-teal-ink">
            {p.streakFreezes}/{MAX_FREEZES}
          </span>
        </p>
        <p className="text-xs leading-snug text-ink-2">
          {vi
            ? `Tự động cứu chuỗi nếu bạn lỡ quên điểm danh 1 ngày (tối đa ${MAX_FREEZES} khiên).`
            : `Automatically saves your streak if you miss one check-in day (max ${MAX_FREEZES}).`}
        </p>
        <div className="mt-1.5 flex gap-1" aria-hidden>
          {Array.from({ length: MAX_FREEZES }, (_, i) => (
            <ShieldCheck key={i} size={16} className={i < p.streakFreezes ? "text-teal" : "text-line"} />
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={!isGuest && (busy || full || !afford)}
        title={!isGuest && !afford ? (vi ? "Chưa đủ vỏ sò" : "Not enough shells") : undefined}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal px-3.5 py-2 text-xs font-bold text-white transition hover:bg-teal-deep disabled:opacity-50"
      >
        {isGuest ? <Lock size={13} /> : <Shell size={13} />}
        {full ? (vi ? "Đã đủ 3 Khiên" : "Shields full") : vi ? `Mua Khiên · ${p.streakFreezeCost} vỏ sò` : `Buy Shield · ${p.streakFreezeCost} shells`}
      </button>
    </div>
  );
}
