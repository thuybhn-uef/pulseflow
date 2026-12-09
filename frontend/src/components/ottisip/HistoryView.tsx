"use client";

/**
 * OttiSip Bento History View (Apple Health / Waterllama craft):
 * Row 1: Today's Water Hero Ring (with active pet artwork) + 7-Day Liquid-Fill Bar Chart & Check-in.
 * Row 2: Clean Tactile Drink Feed (1-tap Undo) + Daily Hydration Quests & Compact Caffeine/Sugar Summary.
 */
import { motion } from "framer-motion";
import { CalendarCheck, Check, ChevronDown, Clock, Coffee, Droplet, Flame, Lock, Plus, RotateCcw, Shield, Sparkles } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { DashboardViewModel, DrinkType, QuestId, UserSettings } from "@/lib/types";
import { SUGAR_COLOR, sugarOf } from "../desk";
import { FALLBACK_COMPANION, speciesName } from "../otti";
import { CaffeineCard } from "../studio/LogCards";
import { Ring, caffeineTone, fmtMl } from "../ui";

const fmtTime = (iso: string, loc: string) => {
  try {
    return new Date(iso).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", hour12: false });
  } catch {
    return "";
  }
};

const VISIBLE_QUESTS: QuestId[] = ["checkin", "hydration"];

const DRINK_BADGE: Record<string, { icon: string; bg: string }> = {
  water: { icon: "💧", bg: "bg-[#E0F7FA]" },
  electrolyte: { icon: "⚡", bg: "bg-[#E6F8EE]" },
  coconut_water: { icon: "🥥", bg: "bg-[#E8F7F2]" },
  herbal_tea: { icon: "🌿", bg: "bg-[#ECF6E8]" },
  iced_tea: { icon: "🧊", bg: "bg-[#E5F6FA]" },
  green_tea: { icon: "🍵", bg: "bg-[#E9F5E3]" },
  matcha_latte: { icon: "🍃", bg: "bg-[#E6F3E0]" },
  espresso: { icon: "☕", bg: "bg-[#FBECE2]" },
  cold_brew: { icon: "🧋", bg: "bg-[#F8EAE1]" },
  ca_phe_sua_da: { icon: "☕", bg: "bg-[#FAE8DC]" },
  bac_xiu: { icon: "🥛", bg: "bg-[#FBF1E4]" },
  bubble_tea: { icon: "🧋", bg: "bg-[#FCE8EE]" },
  soda: { icon: "🥤", bg: "bg-[#FDECE8]" },
};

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
  const { t, lang, locale, drink } = useLanguage();
  const vi = lang === "vi";
  const [showCurve, setShowCurve] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);

  const hyd = dash.hydration;
  const pct = Math.max(0, Math.round(hyd.percent));
  const c = dash.companion ?? FALLBACK_COMPANION;
  const species = c.species ?? "sea_otter";
  const name = speciesName(species);
  const p = dash.progression;
  const quests = p ? p.dailyQuests.filter((q) => VISIBLE_QUESTS.includes(q.id)) : [];
  const streakDays = dash.weeklyStreak ?? [];
  const streakCount = p?.currentStreak ?? streakDays.filter((d) => d.goalMet).length;
  const sugar = sugarOf(dash);
  const cafTone = caffeineTone[dash.caffeine.status];

  return (
    <div className="space-y-5">
      {/* ROW 1 — BALANCED 2-COLUMN BENTO HERO */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Card 1: Today's Hydration Ring + Active Pet */}
        <section className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#E6FBF8] via-white to-[#F4FBF9] p-5 shadow-[0_18px_42px_-26px_rgba(11,85,99,0.45)] ring-1 ring-[#0E8A9D]/15 sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#14B8A6]/15 blur-2xl" />
          <div className="relative flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#0E8A9D]">
                {vi ? "Hôm nay cùng " + name : "Today with " + name}
              </p>
              <h2 className="mt-0.5 font-display text-2xl font-bold tabular-nums text-[#10343B]">
                {fmtMl(hyd.effectiveHydrationMl)} <span className="text-base font-semibold text-[#10343B]/55">/ {fmtMl(hyd.goalMl)} ml</span>
              </h2>
            </div>
            <img
              src={`/pets/${species}-swim.webp`}
              alt={name}
              className="h-14 w-20 shrink-0 object-contain drop-shadow-sm"
            />
          </div>

          <div className="relative mt-5 flex flex-wrap items-center gap-5">
            <Ring value={Math.min(1, pct / 100)} size={116} stroke={11} color="#0E8A9D" track="rgba(14,138,157,0.12)">
              <div className="text-center">
                <p className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#10343B]">{pct}%</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[#0E8A9D]">{vi ? "Bù nước" : "Hydrated"}</p>
              </div>
            </Ring>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-white/85 px-3 py-2 ring-1 ring-[#0E8A9D]/10">
                  <p className="text-[11px] font-medium text-ink-2">{vi ? "Còn thiếu" : "Remaining"}</p>
                  <p className="font-display text-base font-bold tabular-nums text-[#10343B]">
                    {hyd.remainingMl > 0 ? `${fmtMl(hyd.remainingMl)} ml` : vi ? "Đủ rồi! 🎉" : "Done! 🎉"}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/85 px-3 py-2 ring-1 ring-[#0E8A9D]/10">
                  <p className="text-[11px] font-medium text-ink-2">{vi ? "Nhắc tiếp theo" : "Next sip"}</p>
                  <p className="flex items-center gap-1 font-display text-base font-bold tabular-nums text-[#0E8A9D]">
                    <Clock size={14} /> {hyd.nextReminderInMin} {vi ? "phút" : "min"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogNow}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#0E8A9D] px-4 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_-8px_rgba(14,138,157,0.75)] transition hover:bg-[#0B7485] active:scale-[0.98]"
              >
                <Plus size={16} strokeWidth={2.6} /> {vi ? "Rót nước ngay cho " + name : "Pour water for " + name}
              </button>
            </div>
          </div>
        </section>

        {/* Card 2: 7-Day Luminous Water-Fill Bar Chart + Integrated Check-in */}
        <section className="flex flex-col justify-between rounded-[30px] bg-white/90 p-5 shadow-[0_18px_42px_-26px_rgba(45,35,20,0.22)] ring-1 ring-line sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-ink-2">{vi ? "Chuỗi 7 ngày gần nhất" : "Last 7 days"}</p>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0E0] px-2.5 py-0.5 text-xs font-bold text-[#C85A17] ring-1 ring-[#F6C89F]">
                  <Flame size={13} fill="currentColor" /> {vi ? `Chuỗi ${streakCount} ngày` : `${streakCount}-day streak`}
                </span>
                {p && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F5F7] px-2.5 py-0.5 text-xs font-bold text-[#0B6D7C]">
                    <Shield size={12} /> {p.streakFreezes} {vi ? "Khiên" : "Shields"}
                  </span>
                )}
              </div>
            </div>
            {p && (
              <button
                type="button"
                disabled={busy || p.checkedInToday}
                onClick={onCheckIn}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition disabled:opacity-75 ${
                  p.checkedInToday
                    ? "bg-[#E6F8EE] text-[#22744D] ring-1 ring-[#22744D]/20"
                    : "bg-[#F59E0B] text-white shadow-sm hover:bg-[#D97706] active:scale-95"
                }`}
              >
                {p.checkedInToday ? <Check size={14} strokeWidth={3} /> : isGuest ? <Lock size={13} /> : <CalendarCheck size={14} />}
                {p.checkedInToday ? (vi ? `Đã điểm danh N${Math.max(1, p.checkinDayInCycle)}` : `Checked in D${Math.max(1, p.checkinDayInCycle)}`) : vi ? "Điểm danh" : "Check in"}
              </button>
            )}
          </div>

          {/* 7 liquid-fill vertical bars */}
          <div className="mt-5 grid grid-cols-7 gap-2">
            {streakDays.map((d) => {
              const fill = Math.max(8, Math.min(100, Math.round(d.hydrationPct)));
              return (
                <div key={d.date} className="flex flex-col items-center gap-1.5">
                  <div
                    className={`relative flex h-24 w-full items-end overflow-hidden rounded-2xl p-1 ring-1 ${
                      d.isToday ? "bg-[#E8F8FA] ring-[#0E8A9D]/40" : "bg-[#F4F6F5] ring-black/5"
                    }`}
                  >
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${fill}%` }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                      className={`w-full rounded-xl ${
                        d.goalMet
                          ? "bg-gradient-to-t from-[#0B7485] via-[#14B8A6] to-[#5EEAD4]"
                          : d.hydrationPct > 0
                            ? "bg-gradient-to-t from-[#38A8B8] to-[#8CE2EB]"
                            : "bg-[#DDE6E7]"
                      }`}
                    />
                    {d.goalMet && (
                      <span className="absolute right-1 top-1 text-[10px]" aria-hidden>
                        ✨
                      </span>
                    )}
                    <span className="pointer-events-none absolute inset-x-0 bottom-1.5 text-center text-[10px] font-bold tabular-nums text-[#10343B]/80">
                      {Math.round(d.hydrationPct)}%
                    </span>
                  </div>
                  <span className={`text-[11px] font-bold ${d.isToday ? "text-[#0E8A9D]" : "text-ink-2"}`}>{d.dayLabel}</span>
                </div>
              );
            })}
          </div>

          {/* Compact Level + 7-day check-in dots */}
          {p && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
              <span className="font-bold text-ink">
                Lv.{p.level} · <span className="font-semibold text-ink-2 tabular-nums">{p.xpInCurrentLevel}/{p.nextLevelXp} XP</span>
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                  const done = day <= p.checkinDayInCycle;
                  return (
                    <span
                      key={day}
                      className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${
                        done ? "bg-[#0E8A9D] text-white" : day === 7 ? "bg-[#FEF3C7] text-[#B45309] ring-1 ring-[#F59E0B]/40" : "bg-sand text-ink-2"
                      }`}
                    >
                      {done ? "✓" : `N${day}`}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ROW 2 — CLEAN TACTILE DRINK FEED + QUESTS & COMPACT CAFFEINE/SUGAR */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
        {/* Left: Today's Drinks Feed */}
        <section className="rounded-[30px] bg-white/90 p-5 shadow-[0_18px_42px_-26px_rgba(45,35,20,0.22)] ring-1 ring-line sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-ink">{vi ? "Nhật ký đồ uống hôm nay" : "Today's drinks"}</h3>
              <p className="text-xs text-ink-2">
                {dash.recentIntakes.length} {vi ? "lượt" : "drinks"} · {vi ? "Tổng rót" : "Total"} {fmtMl(hyd.rawVolumeMl)} ml
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSchedule((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-sand px-3 py-1.5 text-xs font-semibold text-ink-2 transition hover:bg-sand-2"
            >
              ☀️ {dash.settings.wakeTime} · 🌙 {dash.settings.sleepTime}
              <ChevronDown size={13} className={`transition ${showSchedule ? "rotate-180" : ""}`} />
            </button>
          </div>

          {showSchedule && (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-sand p-3 text-xs">
              <label className="flex items-center gap-2 font-semibold text-ink">
                ☀️ {vi ? "Thức dậy" : "Wake"}
                <input
                  type="time"
                  value={dash.settings.wakeTime}
                  disabled={busy}
                  onChange={(e) => e.target.value && onSaveSettings({ wakeTime: e.target.value })}
                  className="rounded-lg bg-white px-2 py-1 ring-1 ring-line"
                />
              </label>
              <label className="flex items-center gap-2 font-semibold text-ink">
                🌙 {vi ? "Đi ngủ" : "Sleep"}
                <input
                  type="time"
                  value={dash.settings.sleepTime}
                  disabled={busy}
                  onChange={(e) => e.target.value && onSaveSettings({ sleepTime: e.target.value })}
                  className="rounded-lg bg-white px-2 py-1 ring-1 ring-line"
                />
              </label>
            </div>
          )}

          {dash.recentIntakes.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-3xl bg-[#F4FBF9] px-4 py-8 text-center ring-1 ring-dashed ring-[#0E8A9D]/25">
              <img src={`/pets/${species}-swim.webp`} alt="" aria-hidden className="h-16 w-24 object-contain opacity-90" />
              <p className="mt-2 text-sm font-semibold text-ink">{vi ? `Chưa có ly nào hôm nay — rót ly đầu cho ${name} nhé!` : `No drinks yet — pour ${name}'s first glass!`}</p>
              <button type="button" onClick={onLogNow} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#0E8A9D] px-4 py-2 text-xs font-bold text-white hover:bg-[#0B7485]">
                <Droplet size={13} /> {vi ? "Rót +250 ml ngay" : "Pour +250 ml"}
              </button>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {dash.recentIntakes.map((item) => {
                const b = DRINK_BADGE[item.drinkType] ?? { icon: "💧", bg: "bg-[#E0F7FA]" };
                return (
                  <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-[#FAF8F4] px-3.5 py-3 ring-1 ring-black/5 transition hover:bg-[#F3F8F8]">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-lg ${b.bg}`} aria-hidden>
                      {b.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-2 ring-1 ring-black/5">
                          {fmtTime(item.loggedAt, locale)}
                        </span>
                        <p className="truncate text-sm font-bold text-ink">{drink(item.drinkType, item.label)}</p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="rounded-full bg-[#E0F7FA] px-2 py-0.5 text-[#0B6D7C] tabular-nums">
                          +{item.volumeMl} ml ({vi ? "bù" : "net"} {item.effectiveHydrationMl} ml)
                        </span>
                        {item.caffeineMg > 0 && (
                          <span className="rounded-full bg-[#FBECE2] px-2 py-0.5 text-[#A94B20] tabular-nums">⚡ {item.caffeineMg} mg</span>
                        )}
                        {(item.sugarG ?? 0) > 0 && (
                          <span className="rounded-full bg-[#FCE8EE] px-2 py-0.5 text-[#B0305A] tabular-nums">🍬 {item.sugarG}g</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUndo(item.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-2 ring-1 ring-line transition hover:bg-coral-soft hover:text-coral-ink disabled:opacity-50"
                    >
                      <RotateCcw size={12} /> {vi ? "Hoàn tác" : "Undo"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Daily Hydration Quests + Compact Caffeine & Sugar Summary */}
        <div className="min-w-0 space-y-5">
          {quests.length > 0 && (
            <section className="rounded-[30px] bg-white/90 p-5 shadow-[0_18px_42px_-26px_rgba(45,35,20,0.22)] ring-1 ring-line sm:p-6">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 font-display text-base font-bold text-ink">
                  <Sparkles size={16} className="text-[#F59E0B]" /> {vi ? "Nhiệm vụ hôm nay" : "Today's quests"}
                </h3>
                <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-bold tabular-nums text-ink-2">
                  {quests.filter((q) => q.completed).length}/{quests.length}
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {quests.map((q) => {
                  const ratio = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
                  const title =
                    q.id === "checkin"
                      ? vi
                        ? "Điểm danh hôm nay"
                        : "Check in today"
                      : vi
                        ? "Uống ≥ 50% mục tiêu nước"
                        : "Reach 50% water goal";
                  return (
                    <div key={q.id} className="rounded-2xl bg-[#FAF8F4] p-3 ring-1 ring-black/5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-ink">{title}</p>
                          <p className="text-[11px] font-semibold text-[#B45309]">
                            +{q.xp} XP · +{q.shells} 🐚
                          </p>
                        </div>
                        {q.claimed ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F8EE] px-2.5 py-1 text-[11px] font-bold text-[#22744D]">
                            <Check size={12} strokeWidth={3} /> {vi ? "Đã nhận" : "Claimed"}
                          </span>
                        ) : q.completed ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onClaim(q.id)}
                            className="rounded-full bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#D97706] active:scale-95 disabled:opacity-50"
                          >
                            {vi ? `Nhận +${q.shells} 🐚` : `Claim +${q.shells} 🐚`}
                          </button>
                        ) : (
                          <span className="text-xs font-bold tabular-nums text-ink-2">
                            {q.current}/{q.target}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/8">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#14B8A6] to-[#0E8A9D] transition-all" style={{ width: `${ratio}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Compact Caffeine & Sugar Glance Card (curve tucked neatly behind toggle) */}
          <section className="rounded-[30px] bg-white/90 p-5 shadow-[0_18px_42px_-26px_rgba(45,35,20,0.22)] ring-1 ring-line sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-display text-base font-bold text-ink">
                <Coffee size={16} className="text-[#C85A17]" /> {vi ? "Caffeine & Đường hôm nay" : "Caffeine & Sugar"}
              </h3>
              <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold" style={{ background: `${cafTone.color}1F`, color: cafTone.color }}>
                {t.caffeine[dash.caffeine.status]}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#FFF6EE] p-3 ring-1 ring-[#F6D5B8]">
                <p className="text-[11px] font-semibold text-[#9A4A1C]">☕ Caffeine {vi ? "còn lại" : "active"}</p>
                <p className="mt-0.5 font-display text-xl font-extrabold tabular-nums text-ink">~{dash.caffeine.activeCaffeineMg} mg</p>
                <p className="text-[10.5px] text-ink-2">{vi ? "Đã nạp" : "Logged"} {dash.caffeine.totalLoggedMg} / {dash.caffeine.limitMg} mg</p>
              </div>
              <div className="rounded-2xl p-3 ring-1" style={{ background: `${SUGAR_COLOR[sugar.status]}12`, borderColor: `${SUGAR_COLOR[sugar.status]}30` }}>
                <p className="text-[11px] font-semibold text-ink">🍬 {vi ? "Lượng đường" : "Sugar"}</p>
                <p className="mt-0.5 font-display text-xl font-extrabold tabular-nums text-ink">~{sugar.totalSugarG} g</p>
                <p className="text-[10.5px] font-semibold" style={{ color: SUGAR_COLOR[sugar.status] }}>
                  {t.desk.sugarStatus[sugar.status]} · /{sugar.limitG}g
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCurve((v) => !v)}
              className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-sand py-2 text-xs font-semibold text-ink-2 transition hover:bg-sand-2 hover:text-ink"
            >
              {showCurve ? (vi ? "Ẩn biểu đồ caffeine" : "Hide caffeine curve") : vi ? "Xem chi tiết biểu đồ caffeine" : "View caffeine curve details"}
              <ChevronDown size={14} className={`transition ${showCurve ? "rotate-180" : ""}`} />
            </button>
            {showCurve && (
              <div className="mt-3">
                <CaffeineCard dash={dash} />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
