"use client";

/**
 * All of /app's BFF wiring in one hook (moved from the retired PulseFlowStudio, minus focus / tasks / eye breaks):
 * load + 60 s refresh, write commands with snapshot apply, auth / OAuth greeting, guest gating, shop, check-in,
 * shields, quests, export & delete, and the soundEnabled-gated pour / pet / chime SFX.
 */
import { useCallback, useEffect, useState } from "react";
import { chime, pet as petSound, pour } from "@/lib/audio";
import { BFF_URL, BffError, bff } from "@/lib/bff";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, AuthMeResponse, AuthMutationResponse, CompanionSpecies, DashboardViewModel, DrinkType, HabitatId, LiveActivityViewModel, QuestId, Snapshots } from "@/lib/types";
import { useAuthText } from "../auth";
import { FALLBACK_COMPANION, HABITAT_INFO, PAIR_INFO, speciesName } from "../otti";
import type { ShopAction } from "../shop";
import type { Toast } from "../studio/Modals";
import { hydrationSafety } from "./SafetyNotice";

export function useOttiSip() {
  const [dash, setDash] = useState<DashboardViewModel | null>(null);
  const [live, setLive] = useState<LiveActivityViewModel | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [auth, setAuth] = useState<AuthMeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authNote, setAuthNote] = useState<string | null>(null);
  const [justDrankKey, setJustDrankKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const { t, tr, drink, lang } = useLanguage();
  const at = useAuthText();
  const isVi = lang === "vi";
  const isGuest = auth?.isGuest ?? false;
  const sound = dash?.settings.soundEnabled ?? false;

  const onRequireAuth = useCallback((reason?: string) => {
    setAuthNote(reason ?? null);
    setAuthOpen(true);
  }, []);
  const onAuthOpenChange = useCallback((open: boolean) => {
    setAuthOpen(open);
    if (!open) setAuthNote(null);
  }, []);
  const errText = useCallback(
    (e: unknown) =>
      !(e instanceof BffError)
        ? null
        : e.code === "NETWORK_ERROR"
          ? t.studio.networkError(BFF_URL)
          : e.code === "RATE_LIMITED" || e.status === 429
            ? t.studio.rateLimited
            : tr(e.message),
    [t, tr],
  );
  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x, { id, text, tone }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 2800);
  }, []);

  const load = useCallback(async () => {
    try {
      // authMe is best-effort so an older (pre-V4) BFF still renders.
      const [d, l, me] = await Promise.all([bff.dashboard(), bff.liveActivity(), bff.authMe().catch(() => null)]);
      setDash(d);
      setLive(l);
      if (me) setAuth(me);
      setLoadError(null);
    } catch (e) {
      setLoadError(e ?? new Error());
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 60_000); // keep caffeine decay & reminders fresh; the BFF owns the math
    return () => clearInterval(id);
  }, [load]);

  // OAuth callbacks (/app?auth=google_ok|facebook_ok) or /register merge (/app?merged=1): greet once, then clean the URL.
  useEffect(() => {
    const url = new URL(window.location.href);
    const ok = url.searchParams.get("auth");
    const merged = url.searchParams.get("merged");
    if (!ok?.endsWith("_ok") && merged !== "1") return;
    if (ok?.endsWith("_ok")) toast(at.toastOAuth(ok.startsWith("facebook") ? "Facebook" : "Google"));
    else toast(at.toastMerged);
    url.searchParams.delete("auth");
    url.searchParams.delete("merged");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onAuthed = (r: AuthMutationResponse) => {
    setAuth((prev) => (prev ? { ...prev, authenticated: true, isGuest: false, guestId: null, user: r.user } : prev));
    setDash(r.dashboard);
    setLive(r.liveActivity);
    toast(r.mergedFromGuest ? at.toastMerged : at.toastWelcome(r.user.name));
    bff.authMe().then(setAuth, () => {});
  };
  const onLogout = async () => {
    try {
      await bff.logout();
    } catch (e) {
      toast(errText(e) ?? t.studio.somethingWrong, "err");
      return;
    }
    await load();
    toast(at.toastLoggedOut);
  };
  /** App Store 5.1.1(v): erase the member, then reload as a fresh guest. */
  const onDeleteAccount = async () => {
    try {
      await bff.deleteAccount();
    } catch (e) {
      toast(errText(e) ?? t.studio.somethingWrong, "err");
      return false;
    }
    await load();
    toast(at.toastDeleted);
    return true;
  };
  /** V13 data portability: save the member's export as ottisip-data.json. */
  const onExportData = async () => {
    try {
      const data = await bff.exportAccountData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "ottisip-data.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(t.settings.exportDone);
    } catch (e) {
      toast(errText(e) ?? t.studio.somethingWrong, "err");
    }
  };

  /** Runs a write command and applies the snapshots it returns. */
  const run = useCallback(
    async <T extends Snapshots>(fn: () => Promise<T>, ok?: (r: T) => string) => {
      if (busy) return null;
      setBusy(true);
      try {
        const r = await fn();
        setDash(r.dashboard);
        setLive(r.liveActivity);
        if (ok) toast(ok(r));
        return r;
      } catch (e) {
        // Member-only endpoint hit as a guest (e.g. a stale session): ask to sign in instead of a raw error.
        if (e instanceof BffError && e.status === 401) onRequireAuth();
        else toast(errText(e) ?? t.studio.somethingWrong, "err");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [busy, toast, errText, t, onRequireAuth],
  );

  const shellsNote = (n?: number) => (n ? t.otti.shellsEarned(n) : "");
  const logDrink = async (type: DrinkType, ml: number, mg?: number, sugarG?: number, loggedAt?: string) => {
    if (busy) return null;
    const prevDash = dash;
    const before = dash?.hydration.percent ?? 0;

    // Instant 0 ms optimistic update so water rises, Otti leaps/gulps, and pour SFX plays immediately without waiting for network!
    if (dash) {
      const cat = dash.drinkCatalog?.find((c) => c.type === type);
      const factor = cat?.hydrationFactor ?? (type === "electrolyte" ? 1.05 : type === "water" ? 1 : 0.85);
      const addEff = Math.round(ml * factor);
      const nextEff = dash.hydration.effectiveHydrationMl + addEff;
      const nextRaw = dash.hydration.rawVolumeMl + ml;
      const nextPct = Math.round((nextEff / Math.max(1, dash.hydration.goalMl)) * 100);
      setDash({
        ...dash,
        hydration: {
          ...dash.hydration,
          effectiveHydrationMl: nextEff,
          rawVolumeMl: nextRaw,
          percent: nextPct,
          remainingMl: Math.max(0, dash.hydration.goalMl - nextEff),
        },
      });
    }
    setJustDrankKey((k) => k + 1);
    if (sound) pour();

    const r = await run(
      () => bff.logIntake(type, ml, mg, sugarG, loggedAt),
      (x) => t.studio.toastLogged(x.intake.volumeMl, drink(x.intake.drinkType, x.intake.label)) + shellsNote(x.shellsEarned),
    );
    if (r) {
      // One celebration when the goal is first crossed, never while the safety tiers pause rewards.
      const h = r.dashboard.hydration;
      if (before < 100 && h.percent >= 100 && hydrationSafety(h).status === "ok") {
        setCelebrateKey((k) => k + 1);
        if (sound) setTimeout(chime, 700);
      }
    } else if (prevDash) {
      // Roll back optimistic state if the server rejected the write.
      setDash(prevDash);
    }
    return r;
  };
  const petSfx = () => sound && petSound();

  const signIn = (vi: string, en: string) => onRequireAuth(isVi ? vi : en);
  const companion = dash?.companion ?? FALLBACK_COMPANION;
  const onAccessory = (action: ShopAction, id: AccessoryId) => {
    if (isGuest) return signIn("Đăng nhập miễn phí để mua & đeo phụ kiện cho Otti — vỏ sò của bạn được giữ nguyên!", "Sign in free to unlock & wear Otti's accessories — your shells are kept!");
    const name = t.otti.accessories[id];
    return run(() => bff.accessory(action, id), () => (action === "unlock" ? t.otti.toastUnlocked(name) : t.otti.toastEquipped(name)));
  };
  // V8 Cove Shop: species & habitats (member-only, §7.3) + V11 companion mates (§8).
  const onShop = (category: "species" | "habitat" | "pair", action: ShopAction, id: string) => {
    if (isGuest)
      return category === "pair"
        ? signIn("Đăng nhập miễn phí để rước bạn đôi thành đôi — vỏ sò của bạn được giữ nguyên!", "Sign in free to adopt a mate for your pet — your shells are kept!")
        : signIn("Đăng nhập miễn phí để rước thú cưng & hồ nước mới — vỏ sò của bạn được giữ nguyên!", "Sign in free to unlock new pets & habitats — your shells are kept!");
    if (category === "pair") {
      const sp = id as CompanionSpecies;
      const mate = companion.pairCatalog?.find((x) => x.species === sp)?.mateName ?? PAIR_INFO[sp].mate;
      const n = speciesName(sp);
      return run(
        () => bff.shop("pair", action, id),
        () => (action === "unlock" ? (isVi ? `${mate} đã về thành đôi cùng ${n}! 💞` : `${mate} and ${n} are now a pair! 💞`) : isVi ? `Cặp đôi ${n} & ${mate} đây rồi 💞` : `Here come ${n} & ${mate} 💞`),
      );
    }
    const name = category === "species" ? speciesName(id as CompanionSpecies) : HABITAT_INFO[id as HabitatId].name[isVi ? "vi" : "en"];
    return run(
      () => bff.shop(category, action, id),
      () => (action === "unlock" ? (isVi ? `Đã mở khóa ${name}! 🎉` : `Unlocked ${name}! 🎉`) : isVi ? `Đã chuyển sang ${name} ✨` : `Switched to ${name} ✨`),
    );
  };
  // V7 progression: check-in & shields are member-only (§6.1); quests are open to guests.
  const checkIn = () => {
    if (isGuest) return signIn("Đăng nhập miễn phí để điểm danh giữ chuỗi — toàn bộ vỏ sò & XP hôm nay sẽ được giữ nguyên!", "Sign in free to check in and keep your streak — all of today's shells & XP stay with you!");
    run(
      () => bff.checkIn(),
      (r) =>
        r.alreadyCheckedIn
          ? isVi
            ? "Hôm nay bạn đã điểm danh rồi nè!"
            : "Already checked in today!"
          : [
              isVi ? `Điểm danh ngày ${r.dayInCycle}: +${r.xpEarned} XP` : `Day ${r.dayInCycle} check-in: +${r.xpEarned} XP`,
              shellsNote(r.shellsEarned),
              r.usedFreeze ? (isVi ? " · Khiên đã cứu chuỗi!" : " · A shield saved your streak!") : "",
              r.freezeEarned ? (isVi ? " · +1 Khiên 🛡️" : " · +1 Shield 🛡️") : "",
            ].join(""),
    );
  };
  const buyFreeze = () => {
    if (isGuest) return signIn("Đăng nhập miễn phí để mua Khiên bảo vệ chuỗi — vỏ sò của bạn được giữ nguyên!", "Sign in free to buy Streak Shields — your shells are kept!");
    run(() => bff.buyStreakFreeze(), (r) => (isVi ? `Đã mua Khiên! Bạn có ${r.streakFreezes}/3 🛡️` : `Shield bought! You have ${r.streakFreezes}/3 🛡️`));
  };
  const claimQuest = (id: QuestId) => run(() => bff.claimQuest(id), (r) => (isVi ? "Đã nhận thưởng nhiệm vụ!" : "Quest reward claimed!") + shellsNote(r.shellsEarned));
  const shareGate = (open: () => void) =>
    isGuest ? signIn("Đăng nhập để tải thẻ tổng kết Otti có tên của bạn", "Sign in to download an Otti summary card with your name") : open();

  return {
    dash, live, auth, loadError, busy, toasts, isGuest, companion, justDrankKey, celebrateKey,
    load, errText, run, toast, logDrink, petSfx, onAccessory, onShop, checkIn, buyFreeze, claimQuest, shareGate,
    account: { auth, shells: companion.shells, onAuthed, onLogout, onDeleteAccount, modalOpen: authOpen, onModalOpenChange: onAuthOpenChange, note: authNote },
    onExportData, onDeleteAccount,
  };
}
