/**
 * Android delivery for hydration reminders via Notifee, because expo-notifications can't put a
 * per-notification picture on Android (its large icon is one fixed manifest image).
 * iOS keeps using expo-notifications + attachments (see useReminders.tsx).
 */
import notifee, { TriggerType } from "@notifee/react-native";

export interface AndroidReminder {
  at: Date;
  title: string;
  body: string;
}

export async function cancelAndroidReminders(): Promise<void> {
  await notifee.cancelTriggerNotifications();
}

/** Replaces every pending reminder; the channel itself is created in useReminders before the permission prompt. */
export async function scheduleAndroidReminders(items: AndroidReminder[], petImage: number, channelId: string): Promise<void> {
  await cancelAndroidReminders();
  for (const r of items) {
    await notifee.createTriggerNotification(
      {
        title: r.title,
        body: r.body,
        android: { channelId, largeIcon: petImage, pressAction: { id: "default" } },
      },
      { type: TriggerType.TIMESTAMP, timestamp: r.at.getTime() },
    );
  }
}
