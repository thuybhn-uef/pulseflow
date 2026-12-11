/**
 * Local hydration reminders (expo-notifications, no push server).
 * - Permission is asked once, from the reminders intro screen shown after the first logged drink.
 * - Every dashboard change (pour, undo, refresh, foreground) re-plans the queue via `planReminders`.
 * - Denied? The app keeps working; a dismissible banner points at Settings and the Live Activity/widget.
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import { router } from "expo-router";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { cancelAndroidReminders, scheduleAndroidReminders } from "./androidReminders";
import { evaluateSafety, petDisplayName } from "./hydration";
import { planReminders, withCopy } from "./reminders";
import { useOtti } from "./store";
import type { CompanionSpecies, MobileDashboard } from "./types";

type Perm = "granted" | "undetermined" | "denied";
interface Prefs {
  /** User wants reminders (in-app switch). Actual delivery also needs OS permission. */
  enabled: boolean;
  /** Intro screen already shown once — never auto-prompt again. */
  prompted: boolean;
  bannerDismissed: boolean;
}

interface RemindersValue {
  prefs: Prefs;
  perm: Perm;
  canAskAgain: boolean;
  /** Intro "Turn on" / settings switch on: asks the OS if it still can, else opens system settings. */
  enable: () => Promise<void>;
  disable: () => void;
  skipIntro: () => void;
  dismissBanner: () => void;
  openSystemSettings: () => void;
}

const PREFS_KEY = "ottisip.reminders.v1";
const CHANNEL_ID = "hydration-reminders";
/** iOS keeps at most 64 pending local notifications; two days of reminders fit easily. */
const MAX_PENDING = 20;
const DEFAULT_PREFS: Prefs = { enabled: false, prompted: false, bannerDismissed: false };

Notifications.setNotificationHandler({
  // In the foreground Otti is already on screen; don't stack a banner on top.
  handleNotification: async () => ({ shouldShowAlert: false, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Square PNG portraits (iOS attachments don't accept WebP); Android shows them as the large icon. */
const NOTIFY_IMAGES: Record<CompanionSpecies, number> = {
  sea_otter: require("../../assets/pets/notify/sea_otter.png"),
  axolotl: require("../../assets/pets/notify/axolotl.png"),
  seal: require("../../assets/pets/notify/seal.png"),
  penguin: require("../../assets/pets/notify/penguin.png"),
  capybara: require("../../assets/pets/notify/capybara.png"),
};

/** iOS moves an attachment file into its own store when scheduling, so each notification gets its own copy. */
async function petAttachment(species: CompanionSpecies, i: number): Promise<Notifications.NotificationContentAttachmentIos[] | undefined> {
  if (Platform.OS !== "ios" || !FileSystem.cacheDirectory) return undefined;
  try {
    const [asset] = await Asset.loadAsync(NOTIFY_IMAGES[species]);
    if (!asset.localUri) return undefined;
    const url = `${FileSystem.cacheDirectory}otti-notify-${i}.png`;
    await FileSystem.deleteAsync(url, { idempotent: true });
    await FileSystem.copyAsync({ from: asset.localUri, to: url });
    // expo-notifications 0.29's iOS code reads `uri` although its TS type says `url`; send both.
    return [{ identifier: species, url, uri: url, type: "public.png" } as Notifications.NotificationContentAttachmentIos];
  } catch {
    return undefined; // no picture is fine; the reminder text still goes out
  }
}

const deviceLocale = (): "vi" | "en" =>
  Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith("vi") ? "vi" : "en";

/** `stillCurrent()` turns false once a newer reschedule or the off switch supersedes this run. */
async function reschedule(dash: MobileDashboard, stillCurrent: () => boolean): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const h = dash.hydration;
  const wakeTime = dash.settings?.wakeTime ?? "07:30";
  const sleepTime = dash.settings?.sleepTime ?? "23:00";
  const last = dash.intakes.reduce<Date | null>((acc, i) => {
    const t = new Date(i.consumedAt);
    return !acc || t > acc ? t : acc;
  }, null);
  const times = planReminders({
    now: new Date(),
    wakeTime,
    sleepTime,
    lastDrinkAt: last,
    effectiveMl: h.effectiveHydrationMl,
    goalMl: h.goalMl,
    safetyStatus: h.safetyStatus ?? evaluateSafety(h.rawVolumeMl, h.lastHourMl ?? 0, h.goalMl),
    lastHourMl: h.lastHourMl ?? 0,
  }).slice(0, MAX_PENDING);
  const species = dash.companion.species;
  const planned = withCopy(times, deviceLocale(), wakeTime, { name: petDisplayName(species), species });
  if (Platform.OS === "android") return scheduleAndroidReminders(planned, NOTIFY_IMAGES[species], CHANNEL_ID, stillCurrent);
  for (const [i, r] of planned.entries()) {
    if (!stillCurrent()) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, sound: true, attachments: await petAttachment(species, i) },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL_ID },
    });
  }
}

const Ctx = createContext<RemindersValue | null>(null);

export function RemindersProvider({ children }: { children: React.ReactNode }) {
  const { dash, lastPourAt, refresh } = useOtti();
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);
  const [perm, setPerm] = useState<Perm>("undetermined");
  const [canAskAgain, setCanAskAgain] = useState(true);
  const prefsRef = useRef(prefs);
  // Reschedules run one at a time (cancel-all of run B must not interleave with run A's scheduling).
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefsState(next);
    void SecureStore.setItemAsync(PREFS_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const readPerm = useCallback(async () => {
    const p = await Notifications.getPermissionsAsync().catch(() => null);
    if (!p) return;
    setPerm(p.granted ? "granted" : p.status === "undetermined" ? "undetermined" : "denied");
    setCanAskAgain(p.canAskAgain);
  }, []);

  // Load prefs + permission once; create the Android channel (required before Android 13 prompts).
  useEffect(() => {
    void (async () => {
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: "Nhắc uống nước / Hydration reminders",
          importance: Notifications.AndroidImportance.DEFAULT,
        }).catch(() => {});
      }
      const raw = await SecureStore.getItemAsync(PREFS_KEY).catch(() => null);
      if (raw) {
        try {
          const saved = { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) };
          prefsRef.current = saved;
          setPrefsState(saved);
        } catch {
          /* corrupt prefs → defaults */
        }
      }
      await readPerm();
      setLoaded(true);
    })();
  }, [readPerm]);

  // Back from background (maybe from system settings): re-read permission and refresh data → re-plan.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      void readPerm();
      void refresh();
    });
    return () => sub.remove();
  }, [readPerm, refresh]);

  // First logged drink this install → show the explainer once (never on first launch).
  useEffect(() => {
    if (!loaded || lastPourAt === null || prefsRef.current.prompted) return;
    setPrefs({ prompted: true });
    if (perm !== "granted") router.push("/reminders-intro");
    else setPrefs({ enabled: true });
  }, [loaded, lastPourAt, perm, setPrefs]);

  // Keep the queue in sync with the latest data.
  useEffect(() => {
    if (!loaded) return;
    const gen = ++generation.current;
    const stillCurrent = () => gen === generation.current;
    const on = prefs.enabled && perm === "granted";
    queue.current = queue.current.then(async () => {
      if (!stillCurrent()) return; // superseded before it started
      try {
        if (on) return await reschedule(dash, stillCurrent);
        await Notifications.cancelAllScheduledNotificationsAsync();
        if (Platform.OS === "android") await cancelAndroidReminders();
      } catch {
        /* a failed reschedule only means fewer reminders; never break the app */
      }
    });
  }, [dash, loaded, prefs.enabled, perm]);

  const openSystemSettings = useCallback(() => void Linking.openSettings(), []);

  const enable = useCallback(async () => {
    setPrefs({ enabled: true, prompted: true, bannerDismissed: false });
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return void setPerm("granted");
    if (!cur.canAskAgain) return openSystemSettings();
    await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    await readPerm();
  }, [openSystemSettings, readPerm, setPrefs]);

  const value: RemindersValue = {
    prefs,
    perm,
    canAskAgain,
    enable,
    disable: () => setPrefs({ enabled: false }),
    skipIntro: () => setPrefs({ prompted: true }),
    dismissBanner: () => setPrefs({ bannerDismissed: true }),
    openSystemSettings,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReminders(): RemindersValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useReminders must be used inside <RemindersProvider>");
  return ctx;
}
