import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { ReminderConfig } from './reminderConfig';
const CHANNEL_ID = 'wellness-reminders';
const IDENTIFIER_PREFIX = 'avelune-reminder-';
let handlerConfigured = false;
export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Wellness reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 180, 120, 180],
      lightColor: '#A98AC7',
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}
export function configureNotificationPresentation(): void {
  if (handlerConfigured) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  handlerConfigured = true;
}
export async function syncReminderNotifications(config: ReminderConfig[]): Promise<void> {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  const managed = existing.filter(item => item.identifier.startsWith(IDENTIFIER_PREFIX));
  await Promise.all(managed.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  for (const reminder of config) {
    if (!reminder.enabled) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${IDENTIFIER_PREFIX}${reminder.id}`,
      content: { title: reminder.title, body: reminder.body, sound: false },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: reminder.hour,
        minute: reminder.minute,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
    });
  }
}
export async function cancelAveluneReminders(): Promise<void> {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(existing.filter(item => item.identifier.startsWith(IDENTIFIER_PREFIX)).map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
}
