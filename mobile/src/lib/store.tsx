/**
 * Shared mobile hydration store (React Context) syncing with backend BFF + iOS ActivityKit.
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as Haptics from "expo-haptics";
import { applyLocalPour, fallbackDashboard, mobileApi, syncLiveActivity } from "./api";
import type { CompanionSpecies, DrinkType, MobileDashboard } from "./types";

interface OttiContextValue {
  dash: MobileDashboard;
  busy: boolean;
  offline: boolean;
  liveActivityOn: boolean;
  /** True once a dashboard has come from the server (until then `dash` is the offline placeholder). */
  synced: boolean;
  /** Epoch ms of the last drink logged from this device (null until the first pour). */
  lastPourAt: number | null;
  setLiveActivityOn: (on: boolean) => void;
  refresh: () => Promise<void>;
  pour: (type: DrinkType, ml: number) => Promise<void>;
  undo: (id: string) => Promise<void>;
  checkIn: () => Promise<void>;
  chooseSpecies: (species: CompanionSpecies) => Promise<void>;
}

const Ctx = createContext<OttiContextValue | null>(null);

export function OttiProvider({ children }: { children: React.ReactNode }) {
  const [dash, setDash] = useState<MobileDashboard>(() => fallbackDashboard());
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [liveActivityOn, setLiveActivityOnState] = useState(true);
  const [lastPourAt, setLastPourAt] = useState<number | null>(null);
  const [synced, setSynced] = useState(false);

  const pushActivity = useCallback((next: MobileDashboard, on: boolean) => {
    void syncLiveActivity(next, on);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const next = await mobileApi.getDashboard();
      setDash(next);
      setOffline(false);
      setSynced(true);
      pushActivity(next, liveActivityOn);
    } catch {
      setOffline(true);
    }
  }, [liveActivityOn, pushActivity]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setLiveActivityOn = useCallback(
    (on: boolean) => {
      setLiveActivityOnState(on);
      pushActivity(dash, on);
    },
    [dash, pushActivity],
  );

  const pour = useCallback(
    async (type: DrinkType, ml: number) => {
      setBusy(true);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      try {
        const res = await mobileApi.logIntake(type, ml);
        setDash(res.dashboard);
        setOffline(false);
        pushActivity(res.dashboard, liveActivityOn);
      } catch {
        setOffline(true);
        setDash((cur) => {
          const next = applyLocalPour(cur, type, ml);
          pushActivity(next, liveActivityOn);
          return next;
        });
      } finally {
        setLastPourAt(Date.now());
        setBusy(false);
      }
    },
    [liveActivityOn, pushActivity],
  );

  const undo = useCallback(
    async (id: string) => {
      setBusy(true);
      try {
        const res = await mobileApi.deleteIntake(id);
        setDash(res.dashboard);
        pushActivity(res.dashboard, liveActivityOn);
      } catch {
        setDash((cur) => ({ ...cur, intakes: cur.intakes.filter((i) => i.id !== id) }));
      } finally {
        setBusy(false);
      }
    },
    [liveActivityOn, pushActivity],
  );

  const checkIn = useCallback(async () => {
    setBusy(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const res = await mobileApi.checkIn();
      setDash(res.dashboard);
      pushActivity(res.dashboard, liveActivityOn);
    } catch {
      setDash((cur) => ({
        ...cur,
        progression: { ...cur.progression, checkedInToday: true, streakDays: cur.progression.streakDays + 1 },
      }));
    } finally {
      setBusy(false);
    }
  }, [liveActivityOn, pushActivity]);

  const chooseSpecies = useCallback(
    async (species: CompanionSpecies) => {
      setBusy(true);
      try {
        const unlocked = dash.companion.unlockedSpecies.includes(species);
        const res = await mobileApi.selectSpecies(species, unlocked);
        setDash(res.dashboard);
        pushActivity(res.dashboard, liveActivityOn);
      } catch {
        setDash((cur) => {
          // Offline/guest: only switch to a pet you already own; buying needs the server.
          if (!cur.companion.unlockedSpecies.includes(species)) return cur;
          const next = { ...cur, companion: { ...cur.companion, species } };
          pushActivity(next, liveActivityOn);
          return next;
        });
      } finally {
        setBusy(false);
      }
    },
    [dash.companion.unlockedSpecies, liveActivityOn, pushActivity],
  );

  return (
    <Ctx.Provider value={{ dash, busy, offline, synced, liveActivityOn, lastPourAt, setLiveActivityOn, refresh, pour, undo, checkIn, chooseSpecies }}>
      {children}
    </Ctx.Provider>
  );
}

export function useOtti(): OttiContextValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useOtti must be used inside <OttiProvider>");
  return ctx;
}
