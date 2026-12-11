/**
 * Android delivery for hydration reminders via Notifee, because expo-notifications can't put a
 * per-notification picture on Android (its large icon is one fixed manifest image).
 * iOS keeps using expo-notifications + attachments (see useReminders.tsx).
 */
export interface AndroidReminder {
  at: Date;
  title: string;
  body: string;
}

type NotifeeLib = typeof import("@notifee/react-native");

// Lazy + guarded: Notifee throws "native module not found" in Expo Go, which must not crash the app.
function lib(): { notifee: NotifeeLib["default"]; TriggerType: NotifeeLib["TriggerType"]; AlarmType: NotifeeLib["AlarmType"] } | null {
  try {
    const { NativeModules } = require("react-native") as typeof import("react-native");
    if (!NativeModules.NotifeeApiModule) return null; // check first: requiring Notifee itself throws without it
    const mod = require("@notifee/react-native") as NotifeeLib;
    return { notifee: mod.default, TriggerType: mod.TriggerType, AlarmType: mod.AlarmType };
  } catch {
    return null;
  }
}

export async function cancelAndroidReminders(): Promise<void> {
  await lib()?.notifee.cancelTriggerNotifications();
}

/** Replaces every pending reminder; the channel itself is created in useReminders before the permission prompt. */
export async function scheduleAndroidReminders(
  items: AndroidReminder[],
  petImage: number,
  channelId: string,
  stillCurrent: () => boolean,
): Promise<void> {
  const n = lib();
  if (!n) return;
  await n.notifee.cancelTriggerNotifications();
  for (const r of items) {
    if (!stillCurrent()) return; // a newer reschedule (or the off switch) took over
    await n.notifee.createTriggerNotification(
      { title: r.title, body: r.body, android: { channelId, largeIcon: petImage, pressAction: { id: "default" } } },
      // Inexact but Doze-safe AlarmManager (WorkManager can be hours late); needs no exact-alarm permission.
      { type: n.TriggerType.TIMESTAMP, timestamp: r.at.getTime(), alarmManager: { type: n.AlarmType.SET_AND_ALLOW_WHILE_IDLE } },
    );
  }
}
